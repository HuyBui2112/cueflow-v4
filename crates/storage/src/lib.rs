mod assets;
pub mod documents;
mod library;
mod timeline;
pub use assets::{Asset, Source};
use cueflow_core::{Project, ProjectError as Error, project_title};
use rusqlite::{Connection, OpenFlags, TransactionBehavior, params};
use std::{
    fs::{self, File},
    io,
    path::{Path, PathBuf},
    time::{Duration, SystemTime, UNIX_EPOCH},
};
use uuid::Uuid;

type Result<T> = std::result::Result<T, Error>;
const PROJECT: i64 = 0x43463450;
const CATALOG: i64 = 0x43463443;
const PROJECT_SQL: &str = include_str!("../sql/project-001.sql");
const CATALOG_SQL: &str = include_str!("../sql/catalog-001.sql");

fn io_error(e: io::Error) -> Error {
    match e.kind() {
        io::ErrorKind::NotFound => Error::Offline,
        io::ErrorKind::AlreadyExists => Error::AlreadyExists,
        io::ErrorKind::PermissionDenied => Error::PermissionDenied,
        io::ErrorKind::StorageFull => Error::DiskFull,
        _ => Error::Storage,
    }
}
fn sql(e: rusqlite::Error) -> Error {
    use rusqlite::ErrorCode::*;
    match e.sqlite_error_code() {
        Some(DatabaseBusy | DatabaseLocked) => Error::ProjectBusy,
        Some(ReadOnly | PermissionDenied) => Error::PermissionDenied,
        Some(DiskFull) => Error::DiskFull,
        Some(DatabaseCorrupt | NotADatabase) => Error::Corrupt,
        _ => Error::Storage,
    }
}
fn lock(path: PathBuf) -> Result<File> {
    let file = File::options()
        .create(true)
        .truncate(false)
        .write(true)
        .open(path)
        .map_err(io_error)?;
    file.try_lock().map_err(|e| match e {
        fs::TryLockError::WouldBlock => Error::ProjectBusy,
        fs::TryLockError::Error(e) => io_error(e),
    })?;
    Ok(file)
}
fn now() -> Result<i64> {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map_err(|_| Error::Storage)?
        .as_millis()
        .try_into()
        .map_err(|_| Error::Storage)
}
fn schema(db: &Connection) -> Result<Vec<String>> {
    db.prepare("SELECT sql FROM sqlite_schema WHERE sql IS NOT NULL AND name NOT LIKE 'sqlite_%' ORDER BY name").map_err(sql)?
 .query_map([],|row|row.get(0)).map_err(sql)?.collect::<rusqlite::Result<_>>().map_err(sql)
}
fn verify(db: &Connection, kind: i64) -> Result<()> {
    let pragma = |key| {
        db.pragma_query_value(None, key, |r| r.get::<_, i64>(0))
            .map_err(sql)
    };
    if pragma("application_id")? != kind {
        return Err(Error::WrongDatabase);
    }
    let version = pragma("user_version")?;
    if version > latest(kind) {
        return Err(Error::NewerSchema);
    }
    if version < 1 {
        return Err(Error::WrongDatabase);
    }
    // The design prototype also uses user_version 1. Reject any different layout.
    let expected = Connection::open_in_memory().map_err(sql)?;
    expected
        .execute_batch(if kind == PROJECT {
            PROJECT_SQL
        } else {
            CATALOG_SQL
        })
        .map_err(sql)?;
    if version >= 2 {
        expected.execute_batch(step_two(kind)).map_err(sql)?;
    }
    if version >= 3 {
        expected.execute_batch(DOCUMENT_SQL).map_err(sql)?;
    }
    if version >= 4 {
        expected.execute_batch(TIMELINE_SQL).map_err(sql)?;
    }
    if schema(db)? != schema(&expected)? {
        return Err(Error::WrongDatabase);
    }
    if kind == PROJECT && version >= 3 {
        documents::verify_working_copies(db)?;
    }
    if db
        .query_row("PRAGMA quick_check", [], |r| r.get::<_, String>(0))
        .map_err(sql)?
        != "ok"
        || db
            .query_row(
                "SELECT EXISTS(SELECT 1 FROM pragma_foreign_key_check)",
                [],
                |r| r.get::<_, bool>(0),
            )
            .map_err(sql)?
    {
        return Err(Error::Corrupt);
    }
    Ok(())
}
fn connect(path: &Path, kind: i64, create: bool) -> Result<Connection> {
    if create {
        File::create_new(path).map_err(io_error)?;
    } else {
        fs::metadata(path).map_err(io_error)?;
    }
    let db = Connection::open_with_flags(path, OpenFlags::SQLITE_OPEN_READ_WRITE).map_err(sql)?;
    db.busy_timeout(Duration::from_secs(2)).map_err(sql)?;
    db.execute_batch(
        "PRAGMA trusted_schema=OFF;PRAGMA foreign_keys=ON;PRAGMA recursive_triggers=ON;",
    )
    .map_err(sql)?;
    if !create {
        verify(&db, kind)?;
    }
    Ok(db)
}
fn step_two(kind: i64) -> &'static str {
    if kind == PROJECT {
        include_str!("../sql/project-002.sql")
    } else {
        include_str!("../sql/catalog-002.sql")
    }
}
const DOCUMENT_SQL: &str = include_str!("../sql/project-003.sql");
const TIMELINE_SQL: &str = include_str!("../sql/project-004.sql");
fn latest(kind: i64) -> i64 {
    if kind == PROJECT { 4 } else { 2 }
}
fn migrate(tx: &Connection, kind: i64, from: i64) -> Result<()> {
    if from < 2 {
        tx.execute_batch(step_two(kind)).map_err(sql)?;
    }
    if kind == PROJECT && from < 3 {
        tx.execute_batch(DOCUMENT_SQL).map_err(sql)?;
    }
    if kind == PROJECT && from < 4 {
        tx.execute_batch(TIMELINE_SQL).map_err(sql)?;
    }
    tx.pragma_update(None, "user_version", latest(kind))
        .map_err(sql)?;
    verify(tx, kind)
}
fn upgrade(db: &mut Connection, path: &Path, kind: i64) -> Result<()> {
    let version = db
        .pragma_query_value(None, "user_version", |r| r.get::<_, i64>(0))
        .map_err(sql)?;
    if version == latest(kind) {
        return Ok(());
    }
    let snapshot = path.with_extension(format!("v{version}-{}.backup", Uuid::new_v4()));
    File::create_new(&snapshot).map_err(io_error)?;
    db.backup("main", &snapshot, None::<fn(rusqlite::backup::Progress)>)
        .map_err(sql)?;
    drop(connect(&snapshot, kind, false)?);
    let tx = db
        .transaction_with_behavior(TransactionBehavior::Immediate)
        .map_err(sql)?;
    verify(&tx, kind)?;
    migrate(&tx, kind, version)?;
    tx.commit().map_err(sql)
}
fn writable(db: &Connection) -> Result<()> {
    let mode: String = db
        .query_row("PRAGMA journal_mode=WAL", [], |r| r.get(0))
        .map_err(sql)?;
    if mode != "wal" {
        return Err(Error::Storage);
    }
    db.execute_batch("PRAGMA synchronous=FULL").map_err(sql)
}
fn init(path: &Path, p: Option<&Project>) -> Result<()> {
    let kind = if p.is_some() { PROJECT } else { CATALOG };
    let mut db = connect(path, kind, true)?;
    let tx = db
        .transaction_with_behavior(TransactionBehavior::Immediate)
        .map_err(sql)?;
    tx.pragma_update(None, "application_id", kind)
        .map_err(sql)?;
    if let Some(p) = p {
        tx.execute_batch(PROJECT_SQL).map_err(sql)?;
        tx.execute(
            "INSERT INTO project(id,title,settings,created_ms,updated_ms) VALUES(?1,?2,'{}',?3,?3)",
            params![p.id, p.title, now()?],
        )
        .map_err(sql)?;
    } else {
        tx.execute_batch(CATALOG_SQL).map_err(sql)?;
    }
    migrate(&tx, kind, 1)?;
    tx.commit().map_err(sql)?;
    db.close().map_err(|(_, e)| sql(e))
}

#[derive(Debug, Clone)]
pub struct Entry {
    pub opened: Option<i64>,
    pub project: Project,
    pub folder: PathBuf,
}
#[derive(Debug, Clone)]
pub struct Snapshot {
    pub entry: Entry,
    pub session: String,
    pub catalog_pending: bool,
}
struct Active {
    edits: std::collections::HashMap<String, timeline::History>,
    db: Connection,
    snapshot: Snapshot,
    _folder: File,
    _identity: File,
}
pub struct Store {
    root: PathBuf,
    active: Option<Active>,
}
impl Store {
    pub fn snapshot(&self) -> Option<Snapshot> {
        self.active.as_ref().map(|a| a.snapshot.clone())
    }
    pub fn new(root: PathBuf) -> Self {
        Self { root, active: None }
    }
    fn catalog(&self) -> Result<Connection> {
        fs::create_dir_all(&self.root).map_err(io_error)?;
        let _guard = lock(self.root.join("catalog.lock"))?;
        let path = self.root.join("catalog.db");
        if !path.try_exists().map_err(io_error)? {
            let temp = self.root.join(format!("{}.tmp", Uuid::new_v4()));
            init(&temp, None)?;
            fs::rename(temp, &path).map_err(io_error)?;
        }
        let mut db = connect(&path, CATALOG, false)?;
        upgrade(&mut db, &path, CATALOG)?;
        writable(&db)?;
        Ok(db)
    }
    pub fn list(&self) -> Result<Vec<Entry>> {
        self.catalog()?
            .prepare(
                "SELECT id,title,location,opened_ms FROM registry ORDER BY pinned DESC,opened_ms DESC,id",
            )
            .map_err(sql)?
            .query_map([], |r| {
                Ok(Entry {
                    opened: r.get(3)?,
                    project: Project {
                        id: r.get(0)?,
                        title: r.get(1)?,
                    },
                    folder: PathBuf::from(r.get::<_, String>(2)?),
                })
            })
            .map_err(sql)?
            .collect::<rusqlite::Result<_>>()
            .map_err(sql)
    }
    fn register(&self, entry: &Entry) -> Result<()> {
        self.catalog()?.execute("INSERT INTO registry(id,title,location,state,pinned,opened_ms) VALUES(?1,?2,?3,'ready',0,?4)
 ON CONFLICT(id) DO UPDATE SET location=excluded.location,title=excluded.title,state='ready',opened_ms=excluded.opened_ms",
 params![entry.project.id,entry.project.title,entry.folder.to_str().ok_or(Error::InvalidInput)?,now()?]).map_err(sql)?;
        Ok(())
    }
    pub fn create(&mut self, parent: &Path, title: &str) -> Result<Snapshot> {
        if self.active.is_some() {
            return Err(Error::ProjectBusy);
        }
        let title = project_title(title)?;
        let id = Uuid::new_v4().to_string();
        let p = Project {
            id: id.clone(),
            title: title.into(),
        };
        let temp = parent.join(format!(".{id}.creating"));
        let folder = parent.join(format!("CueFlow-{id}"));
        fs::create_dir(&temp).map_err(io_error)?;
        init(&temp.join("project.db"), Some(&p))?;
        fs::rename(temp, &folder).map_err(io_error)?;
        self.open(&folder, Some(&id))
    }
    pub fn open(&mut self, path: &Path, expected: Option<&str>) -> Result<Snapshot> {
        if self.active.is_some() {
            return Err(Error::ProjectBusy);
        }
        let folder = path.canonicalize().map_err(io_error)?;
        let file = folder.join("project.db");
        if !fs::symlink_metadata(&file).map_err(io_error)?.is_file() {
            return Err(Error::WrongDatabase);
        }
        let mut db = connect(&file, PROJECT, false)?;
        let folder_lock = lock(folder.join(".cueflow.lock"))?;
        let read = || {
            db.query_row("SELECT id,title FROM project", [], |r| {
                Ok(Project {
                    id: r.get(0)?,
                    title: r.get(1)?,
                })
            })
            .map_err(|_| Error::Corrupt)
        };
        let project = read()?;
        if Uuid::parse_str(&project.id)
            .map(|id| id.to_string())
            .ok()
            .as_ref()
            != Some(&project.id)
            || project_title(&project.title)? != project.title
        {
            return Err(Error::Corrupt);
        }
        if expected.is_some_and(|id| id != project.id) {
            return Err(Error::IdentityConflict);
        }
        fs::create_dir_all(&self.root).map_err(io_error)?;
        let identity = lock(self.root.join(format!("{}.lock", project.id)))?;
        if read()? != project {
            return Err(Error::IdentityConflict);
        }
        let entries = self.list()?;
        for old in entries {
            if old.project.id == project.id
                && old.folder != folder
                && old
                    .folder
                    .join("project.db")
                    .try_exists()
                    .map_err(io_error)?
                || old.folder == folder && old.project.id != project.id
            {
                return Err(Error::IdentityConflict);
            }
        }
        upgrade(&mut db, &file, PROJECT)?;
        writable(&db)?;
        let entry = Entry {
            project,
            folder,
            opened: None,
        };
        let snapshot = Snapshot {
            catalog_pending: false,
            entry,
            session: Uuid::new_v4().to_string(),
        };
        self.active = Some(Active {
            edits: Default::default(),
            db,
            snapshot: snapshot.clone(),
            _folder: folder_lock,
            _identity: identity,
        });
        self.sync_sources(&snapshot.session)?;
        Ok(self.current(&snapshot.session)?.snapshot.clone())
    }
    fn current(&mut self, session: &str) -> Result<&mut Active> {
        self.active
            .as_mut()
            .filter(|a| a.snapshot.session == session)
            .ok_or(Error::StaleSession)
    }
    pub fn rename(&mut self, session: &str, title: &str) -> Result<Snapshot> {
        let a = self.current(session)?;
        let title = project_title(title)?;
        let tx =
            a.db.transaction_with_behavior(TransactionBehavior::Immediate)
                .map_err(sql)?;
        if tx
            .execute(
                "UPDATE project SET title=?1,updated_ms=?2 WHERE id=?3 AND title=?4",
                params![
                    title,
                    now()?,
                    a.snapshot.entry.project.id,
                    a.snapshot.entry.project.title
                ],
            )
            .map_err(sql)?
            != 1
        {
            return Err(Error::IdentityConflict);
        }
        tx.commit().map_err(sql)?;
        a.snapshot.entry.project.title = title.into();
        self.sync_sources(session)?;
        let a = self.current(session)?;
        Ok(a.snapshot.clone())
    }
    pub fn close(&mut self, session: &str) -> Result<()> {
        self.current(session)?;
        self.active = None;
        Ok(())
    }
}
#[cfg(test)]
mod tests;
