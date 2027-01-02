use crate::projects::Worker;
use cueflow_storage::{Asset, Source};
use serde::Serialize;
use std::path::PathBuf;
use tauri::State;

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Media {
    version: String,
    id: String,
    name: String,
    kind: String,
    path: String,
    status: String,
    size: String,
    duration_us: Option<String>,
    streams: Vec<String>,
}
impl From<Asset> for Media {
    fn from(a: Asset) -> Self {
        Self {
            id: a.id,
            version: a.version,
            name: a.name,
            kind: a.kind,
            path: a.path.strip_prefix(r"\\?\").unwrap_or(&a.path).into(),
            status: a.status,
            size: a.size.to_string(),
            duration_us: a.duration_us.map(|v| v.to_string()),
            streams: a.streams,
        }
    }
}
#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Library {
    items: Vec<Media>,
    catalog_pending: bool,
}

#[tauri::command]
pub async fn list_assets(
    worker: State<'_, Worker>,
    session: String,
    verify: bool,
) -> Result<Library, String> {
    worker
        .run(move |s| {
            let items = s
                .assets(&session, verify)?
                .into_iter()
                .map(Media::from)
                .collect();
            Ok(Library {
                items,
                catalog_pending: s.snapshot().is_some_and(|v| v.catalog_pending),
            })
        })
        .await
}
async fn pick(single: bool) -> Result<Vec<PathBuf>, String> {
    tauri::async_runtime::spawn_blocking(move || {
        let dialog = rfd::FileDialog::new().add_filter(
            "Media và phụ đề",
            &[
                "mp4", "mov", "mkv", "avi", "webm", "m4v", "mp3", "m4a", "wav", "ogg", "aac",
                "opus", "flac", "jpg", "jpeg", "png", "bmp", "webp", "srt",
            ],
        );
        if single {
            dialog
                .set_title("Chọn đúng nguồn để liên kết lại")
                .pick_file()
                .map(|p| vec![p])
        } else {
            dialog.set_title("Nhập bằng tham chiếu").pick_files()
        }
    })
    .await
    .map_err(|_| "Storage")?
    .ok_or_else(|| "Cancelled".to_string())
}
async fn inspect(path: PathBuf) -> Result<Source, String> {
    tauri::async_runtime::spawn_blocking(move || Source::inspect(&path))
        .await
        .map_err(|_| "Storage")?
        .map_err(|e| format!("{e:?}"))
}
async fn import_one(
    worker: &Worker,
    session: &str,
    path: PathBuf,
    name: &str,
) -> Result<(), String> {
    let source = inspect(path).await?;
    let candidate = source.clone();
    let key = session.to_owned();
    match worker.run(move |s| s.import(&key, candidate, false)).await {
        Ok(_) => Ok(()),
        Err(e) if e == "DuplicateContent" => {
            let message = format!(
                "{name} có nội dung trùng với nguồn khác trong Project. Chọn Yes để giữ riêng hoặc No để dùng mục hiện có."
            );
            let answer = tauri::async_runtime::spawn_blocking(move || {
                rfd::MessageDialog::new()
                    .set_title("Nguồn trùng nội dung")
                    .set_description(message)
                    .set_buttons(rfd::MessageButtons::YesNo)
                    .show()
            })
            .await
            .map_err(|_| "Storage")?;
            if answer == rfd::MessageDialogResult::Yes {
                let key = session.to_owned();
                worker.run(move |s| s.import(&key, source, true)).await?;
            }
            Ok(())
        }
        Err(e) => Err(e),
    }
}
#[tauri::command]
pub async fn import_assets(
    worker: State<'_, Worker>,
    session: String,
) -> Result<Vec<(String, String)>, String> {
    let mut errors = vec![];
    for path in pick(false).await? {
        let name = path
            .file_name()
            .unwrap_or_default()
            .to_string_lossy()
            .into_owned();
        if let Err(e) = import_one(&worker, &session, path, &name).await {
            errors.push((name, e))
        }
    }
    Ok(errors)
}
#[tauri::command]
pub async fn relink_asset(
    worker: State<'_, Worker>,
    session: String,
    id: String,
) -> Result<(), String> {
    let source = inspect(pick(true).await?.pop().ok_or("Cancelled")?).await?;
    worker
        .run(move |s| s.relink(&session, &id, source).map(|_| ()))
        .await
}
#[tauri::command]
pub async fn remove_asset(
    worker: State<'_, Worker>,
    session: String,
    id: String,
) -> Result<(), String> {
    worker.run(move |s| s.remove_asset(&session, &id)).await
}
