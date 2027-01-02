#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

mod assets;
mod documents;
mod media_detail;
mod preview;
mod projects;
use tauri::Manager;

#[tauri::command]
fn application_label() -> String {
    cueflow_core::application_label()
}

fn main() {
    tauri::Builder::default()
        .register_asynchronous_uri_scheme_protocol("cuepreview", preview::serve)
        .setup(|app| {
            app.manage(projects::Worker::start(app.path().app_local_data_dir()?));
            Ok(())
        })
        .on_window_event(|window, event| {
            if let tauri::WindowEvent::Destroyed = event {
                window.state::<projects::Worker>().stop();
            }
        })
        .invoke_handler(tauri::generate_handler![
            application_label,
            media_detail::media_detail,
            documents::list_documents,
            documents::create_document,
            documents::document_history,
            documents::edit_document,
            assets::list_assets,
            assets::import_assets,
            assets::relink_asset,
            assets::remove_asset,
            projects::list_projects,
            projects::library_change,
            projects::library_cover,
            projects::current_project,
            projects::create_project,
            projects::open_project,
            projects::update_project,
            projects::close_project
        ])
        .run(tauri::generate_context!())
        .expect("Failed to start CueFlow");
}
