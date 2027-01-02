use crate::projects::Worker;
use cueflow_core::DocumentChange;
use cueflow_storage::documents::{Revision, WorkingCopy};
use tauri::State;

#[tauri::command]
pub async fn list_documents(
    worker: State<'_, Worker>,
    session: String,
) -> Result<Vec<WorkingCopy>, String> {
    worker.run(move |s| s.documents(&session)).await
}
#[tauri::command]
pub async fn create_document(
    worker: State<'_, Worker>,
    session: String,
    kind: String,
    title: String,
) -> Result<WorkingCopy, String> {
    worker
        .run(move |s| s.create_document(&session, &kind, &title))
        .await
}
#[tauri::command]
pub async fn document_history(
    worker: State<'_, Worker>,
    session: String,
    branch: String,
) -> Result<Vec<Revision>, String> {
    worker.run(move |s| s.history(&session, &branch)).await
}
#[derive(serde::Deserialize)]
#[serde(tag = "type", content = "value", rename_all = "camelCase")]
pub enum Change {
    Timeline(cueflow_core::timeline::Edit),
    Draft(String),
    Checkpoint,
    Restore(String),
    Fork(String),
}

#[tauri::command]
pub async fn edit_document(
    worker: State<'_, Worker>,
    session: String,
    branch: String,
    head: String,
    generation: String,
    change: Change,
) -> Result<WorkingCopy, String> {
    let edit = match change {
        Change::Timeline(edit) => DocumentChange::Timeline(edit),
        Change::Draft(text) => DocumentChange::SaveDraft(text),
        Change::Checkpoint => DocumentChange::Checkpoint,
        Change::Restore(id) => DocumentChange::Restore(id),
        Change::Fork(name) => DocumentChange::Fork(name),
    };
    worker
        .run(move |s| s.edit_document(&session, &branch, &head, &generation, edit))
        .await
}
