use cueflow_core::ProjectError;
use cueflow_storage::{Entry, Snapshot, Store};
use serde::Serialize;
use std::{
    path::PathBuf,
    sync::{Mutex, mpsc},
    thread,
};
use tauri::State;
type Task = Box<dyn FnOnce(&mut Store) + Send>;
pub struct Worker {
    sender: mpsc::SyncSender<Option<Task>>,
    handle: Mutex<Option<thread::JoinHandle<()>>>,
}
impl Worker {
    pub fn start(root: PathBuf) -> Self {
        let (sender, rx) = mpsc::sync_channel::<Option<Task>>(16);
        let handle = thread::spawn(move || {
            let mut store = Store::new(root);
            while let Ok(Some(task)) = rx.recv() {
                task(&mut store)
            }
        });
        Self {
            sender,
            handle: Mutex::new(Some(handle)),
        }
    }
    pub fn stop(&self) {
        if let Ok(mut guard) = self.handle.lock()
            && let Some(handle) = guard.take()
        {
            let _ = self.sender.send(None);
            let _ = handle.join();
        }
    }
    pub(crate) async fn run<T: Send + 'static>(
        &self,
        f: impl FnOnce(&mut Store) -> Result<T, ProjectError> + Send + 'static,
    ) -> Result<T, String> {
        let (tx, rx) = tokio::sync::oneshot::channel();
        self.sender
            .try_send(Some(Box::new(move |store| {
                let _ = tx.send(f(store));
            })))
            .map_err(|_| "ProjectBusy")?;
        rx.await
            .map_err(|_| "Storage")?
            .map_err(|e| format!("{e:?}"))
    }
}
#[derive(Serialize)]
pub struct Item {
    opened: Option<i64>,
    timelines: Option<u32>,
    id: String,
    title: String,
    folder: String,
    offline: bool,
}
impl From<Entry> for Item {
    fn from(e: Entry) -> Self {
        let path = e.folder.to_string_lossy();
        Self {
            opened: e.opened,
            timelines: e.timeline_count().ok(),
            id: e.project.id,
            title: e.project.title,
            folder: path.strip_prefix(r"\\?\").unwrap_or(&path).into(),
            offline: !e.folder.join("project.db").is_file(),
        }
    }
}
#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Current {
    project: Item,
    session: String,
    catalog_pending: bool,
}
impl From<Snapshot> for Current {
    fn from(s: Snapshot) -> Self {
        Self {
            project: s.entry.into(),
            session: s.session,
            catalog_pending: s.catalog_pending,
        }
    }
}
#[tauri::command]
pub async fn current_project(worker: State<'_, Worker>) -> Result<Option<Current>, String> {
    worker.run(|s| Ok(s.snapshot().map(Current::from))).await
}

#[tauri::command]
pub async fn list_projects(worker: State<'_, Worker>) -> Result<Vec<Item>, String> {
    worker
        .run(|s| Ok(s.list()?.into_iter().map(Item::from).collect()))
        .await
}
async fn folder(title: &'static str) -> Result<PathBuf, String> {
    tauri::async_runtime::spawn_blocking(move || {
        rfd::FileDialog::new().set_title(title).pick_folder()
    })
    .await
    .map_err(|_| "Storage")?
    .ok_or_else(|| "Cancelled".into())
}
#[tauri::command]
pub async fn create_project(worker: State<'_, Worker>, title: String) -> Result<Current, String> {
    let path = folder("Chọn nơi tạo thư mục Project mới").await?;
    worker
        .run(move |s| s.create(&path, &title).map(Current::from))
        .await
}
#[tauri::command]
pub async fn open_project(
    worker: State<'_, Worker>,
    id: Option<String>,
) -> Result<Current, String> {
    if let Some(id) = id {
        worker
            .run(move |s| {
                let item = s
                    .list()?
                    .into_iter()
                    .find(|e| e.project.id == id)
                    .ok_or(ProjectError::Offline)?;
                s.open(&item.folder, Some(&id)).map(Current::from)
            })
            .await
    } else {
        let path = folder("Chọn thư mục chứa project.db").await?;
        worker
            .run(move |s| s.open(&path, None).map(Current::from))
            .await
    }
}
#[tauri::command]
pub async fn update_project(
    worker: State<'_, Worker>,
    session: String,
    title: String,
) -> Result<Current, String> {
    worker
        .run(move |s| s.rename(&session, &title).map(Current::from))
        .await
}
#[tauri::command]
pub async fn close_project(worker: State<'_, Worker>, session: String) -> Result<(), String> {
    worker.run(move |s| s.close(&session)).await
}

#[tauri::command]
pub async fn library_change(
    worker: State<'_, Worker>,
    id: String,
    action: String,
    title: String,
) -> Result<(), String> {
    worker
        .run(move |s| match action.as_str() {
            "forget" => s.forget(&id),
            "rename" | "duplicate" => s.change_registered(&id, &title, action == "duplicate"),
            _ => Err(ProjectError::InvalidInput),
        })
        .await
}
#[tauri::command]
pub async fn library_cover(
    worker: State<'_, Worker>,
    id: String,
    index: u8,
) -> Result<tauri::ipc::Response, String> {
    let entry = worker.run(move |s| s.registered(&id)).await?;
    tauri::async_runtime::spawn_blocking(move || {
        let (_file, path, at) = entry.cover(index).map_err(|_| "Offline".to_string())?;
        crate::media_detail::decode(&path, Some(at)).map(tauri::ipc::Response::new)
    })
    .await
    .map_err(|_| "DecodeFailed".to_string())?
}
