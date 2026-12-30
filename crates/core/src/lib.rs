pub fn application_label() -> String {
    format!("CueFlow v{}", env!("CARGO_PKG_VERSION"))
}

#[test]
fn label_includes_workspace_version() {
    assert_eq!(
        application_label(),
        concat!("CueFlow v", env!("CARGO_PKG_VERSION"))
    );
}
