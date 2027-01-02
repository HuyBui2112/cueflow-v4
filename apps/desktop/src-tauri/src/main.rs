#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

mod projects;
use tauri::Manager;

#[tauri::command]
fn application_label() -> String {
    cueflow_core::application_label()
}

fn main() {
    tauri::Builder::default()
        .setup(|app| {
            app.manage(projects::Worker::start(app.path().app_local_data_dir()?));
            Ok(())
        })
        .on_window_event(|window, event| {
            if let tauri::WindowEvent::CloseRequested { .. } = event {
                window.state::<projects::Worker>().stop();
            }
        })
        .invoke_handler(tauri::generate_handler![
            application_label,
            projects::list_projects,
            projects::current_project,
            projects::create_project,
            projects::open_project,
            projects::update_project,
            projects::close_project
        ])
        .run(tauri::generate_context!())
        .expect("Failed to start CueFlow");
}
