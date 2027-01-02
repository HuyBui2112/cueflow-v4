use super::*;
#[test]
fn upgrade_preserves_v1_and_snapshots() {
    let dir = Temp::new();
    let folder = dir.0.join("old");
    fs::create_dir(&folder).unwrap();
    let id = Uuid::new_v4().to_string();
    for (path, kind, ddl) in [
        (folder.join("project.db"), PROJECT, PROJECT_SQL),
        (dir.0.join("catalog.db"), CATALOG, CATALOG_SQL),
    ] {
        let db = connect(&path, kind, true).unwrap();
        db.execute_batch(ddl).unwrap();
        db.pragma_update(None, "application_id", kind).unwrap();
        db.pragma_update(None, "user_version", 1).unwrap();
        if kind == PROJECT {
            db.execute("INSERT INTO project VALUES(?,'Cũ',NULL,'{}',1,2)", [&id])
                .unwrap();
        } else {
            db.execute(
                "INSERT INTO registry VALUES(?,?,'Cũ','ready',1,2)",
                params![id, folder.canonicalize().unwrap().to_str()],
            )
            .unwrap();
        }
    }
    let mut store = Store::new(dir.0.clone());
    let p = store.open(&folder, Some(&id)).unwrap();
    assert_eq!(p.entry.project.title, "Cũ");
    assert_eq!(store.assets(&p.session, false).unwrap().len(), 0);
    for (path, kind) in [(&folder, PROJECT), (&dir.0, CATALOG)] {
        let snapshot = fs::read_dir(path)
            .unwrap()
            .map(|e| e.unwrap().path())
            .find(|p| p.extension().is_some_and(|e| e == "backup"))
            .unwrap();
        let db = connect(&snapshot, kind, false).unwrap();
        assert_eq!(
            db.query_row("PRAGMA user_version", [], |r| r.get::<_, i64>(0))
                .unwrap(),
            1
        );
    }
}
#[test]
fn referenced_files() {
    let dir = Temp::new();
    let mut store = Store::new(dir.0.clone());
    let p = store.create(&dir.0, "A").unwrap();
    let s = &p.session;
    let path = dir.0.join("tập 1.srt");
    let moved = dir.0.join("moved.srt");
    let other = dir.0.join("other.srt");
    fs::write(&path, b"first").unwrap();
    fs::copy(&path, &other).unwrap();
    let id = store
        .import(s, Source::inspect(&path).unwrap(), false)
        .unwrap();
    assert_eq!(
        store
            .import(s, Source::inspect(&path).unwrap(), false)
            .unwrap(),
        id
    );
    assert_eq!(
        store.import(s, Source::inspect(&other).unwrap(), false),
        Err(Error::DuplicateContent)
    );
    let duplicate = store
        .import(s, Source::inspect(&other).unwrap(), true)
        .unwrap();
    store.remove_asset(s, &duplicate).unwrap();
    fs::write(&other, b"wrong").unwrap();
    let version = store.assets(s, false).unwrap().pop().unwrap().version;
    fs::rename(&path, &moved).unwrap();
    assert_eq!(store.assets(s, false).unwrap()[0].status, "offline");
    assert_eq!(
        store.relink(s, &id, Source::inspect(&other).unwrap()),
        Err(Error::SourceChanged)
    );
    store
        .relink(s, &id, Source::inspect(&moved).unwrap())
        .unwrap();
    store.close(s).unwrap();
    let s = store.open(&p.entry.folder, None).unwrap().session;
    let a = store.assets(&s, true).unwrap().pop().unwrap();
    assert_eq!(a.version, version);
    assert_eq!(a.id, id);
    assert_eq!(a.status, "online");
    let time = fs::metadata(&moved).unwrap().modified().unwrap();
    fs::write(&moved, b"other").unwrap();
    File::options()
        .write(true)
        .open(&moved)
        .unwrap()
        .set_modified(time)
        .unwrap();
    assert_eq!(store.assets(&s, true).unwrap()[0].status, "changed");
    assert_eq!(store.assets(&s, false).unwrap()[0].status, "changed");
    store.remove_asset(&s, &id).unwrap();
    assert_eq!(fs::read(&moved).unwrap(), b"other");
    assert!(store.assets(&s, false).unwrap().is_empty());
    assert_eq!(
        store
            .catalog()
            .unwrap()
            .query_row("SELECT count(*) FROM external_use", [], |r| r
                .get::<_, i64>(0))
            .unwrap(),
        0
    );
}
#[test]
#[ignore = "Local read-only sources via CUEFLOW_SAMPLE_FILES and installed ffprobe"]
fn local_sources() {
    let dir = Temp::new();
    let mut store = Store::new(dir.0.clone());
    let p = store.create(&dir.0, "V3").unwrap();
    let paths = std::env::var_os("CUEFLOW_SAMPLE_FILES").unwrap();
    let mut count = 0;
    for path in std::env::split_paths(&paths) {
        store
            .import(&p.session, Source::inspect(&path).unwrap(), true)
            .unwrap();
        count += 1;
    }
    assert!(count >= 2);
    store.close(&p.session).unwrap();
    let s = store.open(&p.entry.folder, None).unwrap().session;
    let items = store.assets(&s, true).unwrap();
    assert_eq!(items.len(), count);
    if items
        .iter()
        .any(|a| matches!(a.kind.as_str(), "video" | "image"))
    {
        for index in 0..4 {
            let (file, _, _) = p.entry.cover(index).unwrap();
            assert!(file.metadata().unwrap().len() > 0);
        }
        assert!(p.entry.cover(4).is_err());
    }
    let mut cut = store.create_document(&s, "timeline", "Media").unwrap();
    for a in items {
        assert_eq!(a.status, "online");
        assert!(matches!(
            store.preview_file(&p.session, &a.version),
            Err(Error::StaleSession)
        ));
        if a.kind == "srt" {
            assert!(store.preview_file(&s, &a.version).is_err());
        }
        if a.kind != "srt" {
            let (file, _) = store.preview_file(&s, &a.version).unwrap();
            assert_eq!(file.metadata().unwrap().len() as i64, a.size);
            assert!(!a.streams.is_empty());
            cut = store
                .edit_document(
                    &s,
                    &cut.branch,
                    &cut.head,
                    &cut.generation,
                    cueflow_core::DocumentChange::Timeline(cueflow_core::timeline::Edit::Append {
                        asset: a.id,
                        track: None,
                    }),
                )
                .unwrap();
        }
        println!("{} streams {}", a.kind, a.streams.len());
    }
    let saved = store
        .edit_document(
            &s,
            &cut.branch,
            &cut.head,
            &cut.generation,
            cueflow_core::DocumentChange::Checkpoint,
        )
        .unwrap();
    store.close(&s).unwrap();
    let reopened = store.open(&p.entry.folder, None).unwrap();
    assert_eq!(
        store.documents(&reopened.session).unwrap()[0].timeline,
        saved.timeline
    );
}
