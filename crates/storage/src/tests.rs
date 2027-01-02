use super::*;
mod documents;
mod library;
mod timeline;

#[test]
fn library_actions_preserve_original_and_copy() {
    let dir = Temp::new();
    let mut store = Store::new(dir.0.clone());
    let p = store.create(&dir.0, "A").unwrap();
    store
        .create_document(&p.session, "timeline", "Master")
        .unwrap();
    let id = &p.entry.project.id;
    assert_eq!(store.forget(id), Err(Error::ProjectBusy));
    store.close(&p.session).unwrap();
    store.change_registered(id, "B", false).unwrap();
    store.change_registered(id, "C", true).unwrap();
    let copy = store
        .list()
        .unwrap()
        .into_iter()
        .find(|e| e.project.title == "C")
        .unwrap();
    assert_ne!(&copy.project.id, id);
    assert_eq!(copy.timeline_count().unwrap(), 1);
    store.forget(id).unwrap();
    assert_eq!(store.list().unwrap().len(), 1);
    let reopened = store.open(&p.entry.folder, Some(id)).unwrap();
    assert_eq!(reopened.entry.project.title, "B");
    assert_eq!(
        store.documents(&reopened.session).unwrap()[0].title,
        "Master"
    );
}

#[test]
fn process_lock_and_restart() {
    const KEY: &str = "CUEFLOW_TEST_PROCESS_DIR";
    if let Some(dir) = std::env::var_os(KEY) {
        let mut other = Store::new(PathBuf::from(dir));
        let item = other.list().unwrap().pop().unwrap();
        let result = other.open(&item.folder, Some(&item.project.id));
        if std::env::var_os("CUEFLOW_TEST_BUSY").is_some() {
            assert_eq!(result.unwrap_err(), Error::ProjectBusy);
        } else {
            assert_eq!(result.unwrap().entry.project.title, "Đã lưu");
        }
        return;
    }
    let dir = Temp::new();
    let mut store = Store::new(dir.0.clone());
    let p = store.create(&dir.0, "Ban đầu").unwrap();
    store.rename(&p.session, "Đã lưu").unwrap();
    let mut cmd = std::process::Command::new(std::env::current_exe().unwrap());
    cmd.args(["--exact", "tests::process_lock_and_restart"])
        .env(KEY, &dir.0);
    assert!(
        cmd.env("CUEFLOW_TEST_BUSY", "1")
            .status()
            .unwrap()
            .success()
    );
    drop(store);
    assert!(
        cmd.env_remove("CUEFLOW_TEST_BUSY")
            .status()
            .unwrap()
            .success()
    );
}
struct Temp(PathBuf);
impl Temp {
    fn new() -> Self {
        let path = std::env::temp_dir().join(format!("cueflow-thử-{}", Uuid::new_v4()));
        fs::create_dir(&path).unwrap();
        Self(path)
    }
}
impl Drop for Temp {
    fn drop(&mut self) {
        fs::remove_dir_all(&self.0).unwrap();
    }
}
#[test]
fn lifecycle() {
    let dir = Temp::new();
    let root = dir.0.join("catalog");
    let mut a = Store::new(root.clone());
    let mut b = Store::new(root);
    assert!(a.list().unwrap().is_empty());
    assert_eq!(a.create(&dir.0, " ").unwrap_err(), Error::InvalidInput);
    let p = a.create(&dir.0, " Phim ").unwrap();
    assert_eq!(p.entry.project.title, "Phim");
    let path = &p.entry.folder;
    assert_eq!(b.open(path, None).unwrap_err(), Error::ProjectBusy);
    a.rename(&p.session, "Tập mới").unwrap();
    a.close(&p.session).unwrap();
    let item = b.list().unwrap().pop().unwrap();
    assert_eq!(item.project.title, "Tập mới");
    let next = b.open(path, Some(&p.entry.project.id)).unwrap();
    assert_eq!(next.entry.project, item.project);
    assert_eq!(
        b.rename(&p.session, "stale").unwrap_err(),
        Error::StaleSession
    );
    b.close(&next.session).unwrap();
    let mut fresh = Store::new(dir.0.join("empty"));
    assert_eq!(fresh.open(path, None).unwrap().entry.project, item.project);
    assert_eq!(fresh.list().unwrap().len(), 1);
}
#[test]
fn refuses_wrong_newer_and_duplicate() {
    let dir = Temp::new();
    let mut a = Store::new(dir.0.join("registry"));
    let p = a.create(&dir.0, "A").unwrap();
    let copy = dir.0.join("project.db");
    a.active
        .as_ref()
        .unwrap()
        .db
        .backup("main", &copy, None::<fn(rusqlite::backup::Progress)>)
        .unwrap();
    a.close(&p.session).unwrap();
    assert_eq!(a.open(&dir.0, None).unwrap_err(), Error::IdentityConflict);
    let db = Connection::open(&copy).unwrap();
    db.execute_batch("PRAGMA user_version=5").unwrap();
    assert_eq!(a.open(&dir.0, None).unwrap_err(), Error::NewerSchema);
    db.execute_batch("PRAGMA application_id=0").unwrap();
    assert_eq!(a.open(&dir.0, None).unwrap_err(), Error::WrongDatabase);
}
#[test]
fn rollback_and_catalog_failure() {
    let dir = Temp::new();
    let mut a = Store::new(dir.0.join("reg"));
    let p = a.create(&dir.0, "A").unwrap();
    let db = &mut a.active.as_mut().unwrap().db;
    {
        let tx = db.transaction().unwrap();
        assert!(
            tx.execute_batch(
                "CREATE TABLE partial(id); INSERT INTO project SELECT * FROM project;"
            )
            .is_err()
        );
    }
    verify(db, PROJECT).unwrap();
    a.catalog().unwrap().execute_batch("CREATE TRIGGER reject BEFORE UPDATE ON registry BEGIN SELECT RAISE(ABORT,'test'); END;").unwrap();
    assert!(a.rename(&p.session, "B").unwrap().catalog_pending);
    a.close(&p.session).unwrap();
    let mut fresh = Store::new(dir.0.join("new"));
    assert_eq!(
        fresh
            .open(&p.entry.folder, None)
            .unwrap()
            .entry
            .project
            .title,
        "B"
    );
}
