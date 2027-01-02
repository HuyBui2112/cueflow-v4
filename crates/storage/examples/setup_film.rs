//! Create a Desktop project from a local film directory, without importing media.
use cueflow_core::{DocumentChange, project_title};
use cueflow_storage::Store;
use std::{env, fs, path::PathBuf};

fn main() -> Result<(), String> {
    let mut args = env::args_os().skip(1);
    let Some(parent) = args.next().filter(|_| args.next().is_none()) else {
        return Err("Cần đúng một thư mục phim".into());
    };
    let parent = fs::canonicalize(parent).map_err(|e| e.to_string())?;
    let metadata = fs::read_to_string(parent.join("metadata.txt")).map_err(|e| e.to_string())?;
    let notes = metadata.trim_start_matches('\u{feff}').trim();
    let title = notes
        .lines()
        .find_map(|line| line.trim().strip_prefix("Tên phim:"))
        .ok_or("Thiếu Tên phim trong metadata.txt")?
        .trim();
    project_title(title).map_err(|e| format!("{e:?}"))?;
    if !parent.join("original").is_dir() {
        return Err("Thiếu thư mục original".into());
    }
    for item in fs::read_dir(&parent).map_err(|e| e.to_string())? {
        let path = item.map_err(|e| e.to_string())?.path();
        if path.ends_with("project.db")
            || path
                .file_name()
                .is_some_and(|s| s.to_string_lossy().starts_with("CueFlow-"))
        {
            return Err("Thư mục đã chứa Project. Hãy mở lại trong Desktop.".into());
        }
    }
    let root = PathBuf::from(env::var_os("LOCALAPPDATA").ok_or("Thiếu LOCALAPPDATA")?)
        .join("com.cueflow.desktop");
    let mut store = Store::new(root);
    let error = |e| format!("{e:?}");
    if store
        .list()
        .map_err(error)?
        .iter()
        .any(|e| e.project.title == title)
    {
        return Err("Đã có Project cùng tên trong danh sách gần đây".into());
    }
    let project = store.create(&parent, title).map_err(error)?;
    let folder = &project.entry.folder;
    println!("{}", folder.display());
    let s = &project.session;
    let master = store
        .create_document(s, "timeline", "Master")
        .map_err(error)?;
    let draft = store
        .edit_document(
            s,
            &master.branch,
            &master.head,
            &master.generation,
            DocumentChange::SaveDraft(notes.into()),
        )
        .map_err(error)?;
    store
        .edit_document(
            s,
            &draft.branch,
            &draft.head,
            &draft.generation,
            DocumentChange::Checkpoint,
        )
        .map_err(error)?;
    store.close(s).map_err(error)?;
    let reopened = store
        .open(folder, Some(&project.entry.project.id))
        .map_err(error)?;
    let docs = store.documents(&reopened.session).map_err(error)?;
    let valid = !reopened.catalog_pending
        && matches!(docs.as_slice(), [doc] if doc.document == master.document && doc.timeline.is_some() && doc.notes == notes && !doc.dirty)
        && store
            .assets(&reopened.session, false)
            .map_err(error)?
            .is_empty();
    store.close(&reopened.session).map_err(error)?;
    if !valid {
        return Err("Cần kiểm tra lại Master hoặc danh sách gần đây".into());
    }
    println!("Đã mở lại và xác minh Master, ghi chú và kho media trống.");
    Ok(())
}
