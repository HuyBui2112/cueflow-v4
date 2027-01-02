#[derive(Debug, Clone, PartialEq, Eq)]
pub struct Project {
    pub id: String,
    pub title: String,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum ProjectError {
    InvalidInput,
    StaleSession,
    ProjectBusy,
    WrongDatabase,
    NewerSchema,
    IdentityConflict,
    PermissionDenied,
    DiskFull,
    Corrupt,
    Offline,
    Storage,
    AlreadyExists,
}

pub fn project_title(value: &str) -> Result<&str, ProjectError> {
    let title = value.trim();
    if title.is_empty() || title.chars().any(char::is_control) {
        return Err(ProjectError::InvalidInput);
    }
    Ok(title)
}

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
