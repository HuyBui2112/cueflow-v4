#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

#[tauri::command]
fn application_label() -> String {
    cueflow_core::application_label()
}

fn main() {
    tauri::Builder::default()
        .invoke_handler(tauri::generate_handler![application_label])
        .run(tauri::generate_context!())
        .expect("Failed to start CueFlow");
}
