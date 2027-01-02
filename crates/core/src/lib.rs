pub mod timeline;
#[cfg(test)]
mod timeline_tests;

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct Project {
    pub id: String,
    pub title: String,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum ProjectError {
    TrackLocked,
    Overlap,
    InvalidRange,
    AssetInUse,
    WrongTrack,
    NoHistory,
    DraftConflict,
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
    UnsupportedMedia,
    SourceChanged,
    ProbeUnavailable,
    ProbeFailed,
    DuplicateContent,
}

pub fn document_title(kind: &str, title: &str) -> Result<String, ProjectError> {
    if !matches!(kind, "timeline" | "subtitle" | "story" | "workflow") {
        return Err(ProjectError::InvalidInput);
    }
    project_title(title).map(str::to_owned)
}

pub enum DocumentChange {
    Timeline(timeline::Edit),
    SaveDraft(String),
    Checkpoint,
    Restore(String),
    Fork(String),
}

pub fn asset_kind(extension: &str) -> Result<&'static str, ProjectError> {
    match extension.to_ascii_lowercase().as_str() {
        "srt" => Ok("srt"),
        "mp4" | "mkv" | "mov" | "webm" | "avi" | "m4v" => Ok("video"),
        "wav" | "flac" | "mp3" | "aac" | "ogg" | "m4a" | "opus" => Ok("audio"),
        "png" | "jpg" | "jpeg" | "webp" | "bmp" => Ok("image"),
        _ => Err(ProjectError::UnsupportedMedia),
    }
}

pub fn validate_relink(expected: &str, actual: &str) -> Result<(), ProjectError> {
    if expected.is_empty() || expected != actual {
        Err(ProjectError::SourceChanged)
    } else {
        Ok(())
    }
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
