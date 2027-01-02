use super::*;
use crate::documents::WorkingCopy;
use cueflow_core::DocumentChange::*;

#[test]
fn draft_recovery_and_immutable_history() {
    let dir = Temp::new();
    let mut store = Store::new(dir.0.clone());
    let p = store.create(&dir.0, "Project").unwrap();
    let s = &p.session;
    let a = store.create_document(s, "timeline", "A").unwrap();
    let b = store.create_document(s, "subtitle", "B").unwrap();
    let edit = |store: &mut Store, w: &WorkingCopy, change| {
        store.edit_document(s, &w.branch, &w.head, &w.generation, change)
    };
    let saved = edit(&mut store, &a, SaveDraft("Nháp".into())).unwrap();
    assert_eq!(
        edit(&mut store, &a, SaveDraft("cũ".into())).unwrap_err(),
        Error::DraftConflict
    );
    assert_eq!(store.history(s, &a.branch).unwrap().len(), 1);
    let first = edit(&mut store, &saved, Checkpoint).unwrap();
    assert!(!first.dirty);
    let db = &store.current(s).unwrap().db;
    assert!(
        db.execute(
            "UPDATE revision SET settings='{}' WHERE id=?",
            [&first.head]
        )
        .is_err()
    );
    assert!(
        db.execute("DELETE FROM revision WHERE id=?", [&first.head])
            .is_err()
    );
    assert!(
        db.execute(
            "UPDATE draft SET base_id=?,generation=generation+1 WHERE branch_id=?",
            params![b.head, first.branch]
        )
        .is_err()
    );
    let changed = edit(&mut store, &first, SaveDraft("Lời mới".into())).unwrap();
    let fork = edit(&mut store, &changed, Fork("Bản riêng".into())).unwrap();
    assert_eq!(
        edit(&mut store, &changed, Restore(b.head.clone())).unwrap_err(),
        Error::InvalidInput
    );
    let restored = edit(&mut store, &changed, Restore(a.head.clone())).unwrap();
    assert_eq!(restored.notes, "");
    assert_ne!(restored.head, a.head);
    assert_eq!(
        edit(&mut store, &changed, Checkpoint).unwrap_err(),
        Error::DraftConflict
    );
    let history = store.history(s, &a.branch).unwrap();
    assert_eq!(history.len(), 4);
    assert_eq!(history[1].notes, "Lời mới");
    assert_eq!(history[2].id, first.head);
    assert_eq!(store.history(s, &fork.branch).unwrap().len(), 2);
    store.close(s).unwrap();
    let next = store.open(&p.entry.folder, None).unwrap();
    let list = store.documents(&next.session).unwrap();
    assert_eq!(list.len(), 3);
    assert!(
        list.iter()
            .any(|w| w.branch == fork.branch && w.notes == "Lời mới" && w.dirty)
    );
    assert!(
        list.iter()
            .any(|w| w.branch == b.branch && w.notes.is_empty() && !w.dirty)
    );
    assert_eq!(
        store.history(s, &a.branch).unwrap_err(),
        Error::StaleSession
    );
}

#[test]
fn failed_restore_rolls_back_both_revisions() {
    let dir = Temp::new();
    let mut store = Store::new(dir.0.clone());
    let session = store.create(&dir.0, "A").unwrap().session;
    let w = store.create_document(&session, "story", "B").unwrap();
    let draft = store
        .edit_document(&session, &w.branch, &w.head, "0", SaveDraft("C".into()))
        .unwrap();
    store
        .current(&session)
        .unwrap()
        .db
        .execute_batch(
            "CREATE TEMP TRIGGER interrupt_restore BEFORE UPDATE ON draft
       BEGIN SELECT RAISE(ABORT,'interrupted'); END;",
        )
        .unwrap();
    assert!(
        store
            .edit_document(
                &session,
                &w.branch,
                &w.head,
                &draft.generation,
                Restore(w.head.clone())
            )
            .is_err()
    );
    assert_eq!(store.history(&session, &w.branch).unwrap().len(), 1);
    assert_eq!(store.documents(&session).unwrap()[0].notes, "C");
    let db = &store.current(&session).unwrap().db;
    db.execute("DELETE FROM draft", []).unwrap();
    assert_eq!(verify(db, PROJECT), Err(Error::Corrupt));
}

#[test]
fn upgrade_v2_preserves_references() {
    let dir = Temp::new();
    let path = dir.0.join("project.db");
    let id = Uuid::new_v4().to_string();
    let db = connect(&path, PROJECT, true).unwrap();
    db.execute_batch(PROJECT_SQL).unwrap();
    db.execute_batch(step_two(PROJECT)).unwrap();
    db.pragma_update(None, "application_id", PROJECT).unwrap();
    db.pragma_update(None, "user_version", 2).unwrap();
    db.execute(
        "INSERT INTO project(id,title,settings,created_ms,updated_ms) VALUES(?,'V2','{}',1,2)",
        [&id],
    )
    .unwrap();
    db.execute_batch("INSERT INTO asset(id,name,kind) VALUES('a','V3','srt');
 INSERT INTO asset_version(id,asset_id,locator,fingerprint,size_bytes,mtime_ms,origin,ownership,retention,availability,created_ms)
 VALUES('v','a','missing.srt','hash',1,1,'imported','external','protected','offline',1);
 UPDATE asset SET current_id='v';").unwrap();
    drop(db);
    let mut store = Store::new(dir.0.join("catalog"));
    let s = store.open(&dir.0, Some(&id)).unwrap().session;
    assert!(store.documents(&s).unwrap().is_empty());
    assert_eq!(store.assets(&s, false).unwrap()[0].version, "v");
    assert!(fs::read_dir(&dir.0).unwrap().any(|f| {
        f.unwrap()
            .file_name()
            .to_string_lossy()
            .starts_with("project.v2-")
    }));
}
