#![windows_subsystem = "windows"]

fn main() {
    tauri::Builder::default()
        .setup(|app| {
            let url = std::env::args().nth(1).unwrap().parse::<tauri::Url>()?;
            assert_eq!(url.host_str(), Some("127.0.0.1"));
            tauri::WebviewWindowBuilder::new(app, "probe", tauri::WebviewUrl::External(url))
                .title("CueFlow M01.02C • Windows preview")
                .inner_size(960., 620.)
                .additional_browser_args("--autoplay-policy=no-user-gesture-required")
                .build()?;
            let handle = app.handle().clone();
            std::thread::spawn(move || {
                while !std::path::Path::new("finished").exists() {
                    std::thread::sleep(std::time::Duration::from_millis(200));
                }
                handle.exit(0);
            });
            Ok(())
        })
        .run(tauri::generate_context!())
        .expect("preview");
}
