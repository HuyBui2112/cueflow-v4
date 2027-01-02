use super::*;
use crate::documents::WorkingCopy;
use cueflow_core::{
    DocumentChange as Change,
    timeline::{Edit::*, Time},
};

#[test]
fn overlay_roundtrip() {
    let dir = Temp::new();
    let mut store = Store::new(dir.0.clone());
    let p = store.create(&dir.0, "Overlay").unwrap();
    let s = &p.session;
    let a = store.create_document(s, "timeline", "Master").unwrap();
    let b = store
        .edit_document(
            s,
            &a.branch,
            &a.head,
            &a.generation,
            Change::Timeline(Overlay {
                kind: "text".into(),
                name: "Thông báo".into(),
                at: Time(100, 1),
                appearance: cueflow_core::timeline::Appearance {
                    blur: 8,
                    ..Default::default()
                },
            }),
        )
        .unwrap();
    let c = store
        .edit_document(s, &b.branch, &b.head, &b.generation, Change::Checkpoint)
        .unwrap();
    store.close(s).unwrap();
    let reopened = store.open(&p.entry.folder, None).unwrap();
    assert_eq!(
        store.documents(&reopened.session).unwrap()[0].timeline,
        c.timeline
    );
}
#[test]
fn cut_and_recover() {
    let dir = Temp::new();
    let mut store = Store::new(dir.0.clone());
    let p = store.create(&dir.0, "Phim").unwrap();
    let s = &p.session;
    let a = store.create_document(s, "timeline", "A").unwrap();
    let db = &store.current(s).unwrap().db;
    // Only metadata is needed for this editing test. Real media is exercised separately.
    let path = dir.0.join("sample.mp4");
    File::create_new(&path).unwrap();
    db.execute_batch("INSERT INTO asset(id,name,kind) VALUES('a','V','video')")
        .unwrap();
    db.execute("INSERT INTO asset_version(id,asset_id,locator,origin,ownership,retention,availability,created_ms,duration_us)
 VALUES('v','a',?,'imported','external','protected','online',1,10000000)",[path.to_str()]).unwrap();
    db.execute_batch("UPDATE asset SET current_id='v';
 INSERT INTO stream VALUES('v',0,'video','h264',1,90000,0,'{}'),('v',1,'audio','aac',1,48000,0,'{}')").unwrap();
    let apply = |store: &mut Store, w: &WorkingCopy, cmd| {
        store.edit_document(s, &w.branch, &w.head, &w.generation, cmd)
    };
    let edit = |store: &mut Store, w: &WorkingCopy, cmd| apply(store, w, Change::Timeline(cmd));
    let b = edit(
        &mut store,
        &a,
        Append {
            asset: "a".into(),
            track: None,
        },
    )
    .unwrap();
    assert_eq!(store.remove_asset(s, "a"), Err(Error::AssetInUse));
    let clip = b.timeline.as_ref().unwrap().tracks[0].clips[0].id.clone();
    let fast = edit(
        &mut store,
        &b,
        Speed {
            clip: clip.clone(),
            ppm: 1_500_000,
            ripple: false,
        },
    )
    .unwrap();
    let split = edit(
        &mut store,
        &fast,
        Split {
            clip,
            at: Time(1_000_001, 1),
        },
    )
    .unwrap();
    let track = &split.timeline.as_ref().unwrap().tracks[0];
    let (l, r) = (&track.clips[0], &track.clips[1]);
    assert_eq!(l.keep[1], Time(3_000_003, 2));
    assert_eq!(l.keep[1], r.keep[0]);
    assert_eq!(track.at(Time(1_000_000, 1)), Some(l));
    assert_eq!(track.at(l.end), Some(r));
    assert_eq!(track.at(Time(1_000_002, 1)), Some(r));
    assert_eq!(r.end, Time(20_000_000, 3));
    assert_eq!(
        edit(
            &mut store,
            &split,
            Split {
                clip: r.id.clone(),
                at: r.start
            }
        )
        .unwrap_err(),
        Error::InvalidRange
    );
    assert_eq!(
        edit(
            &mut store,
            &split,
            Speed {
                clip: l.id.clone(),
                ppm: 500000,
                ripple: false
            }
        )
        .unwrap_err(),
        Error::Overlap
    );
    let locked = edit(
        &mut store,
        &split,
        Toggle {
            track: track.id.clone(),
            flag: "locked".into(),
        },
    )
    .unwrap();
    assert_eq!(
        edit(
            &mut store,
            &locked,
            Delete {
                clip: l.id.clone(),
                ripple: true
            }
        )
        .unwrap_err(),
        Error::TrackLocked
    );
    let undo = edit(&mut store, &locked, Undo).unwrap();
    assert_eq!(undo.timeline, split.timeline);
    let deleted = edit(
        &mut store,
        &undo,
        Delete {
            clip: l.id.clone(),
            ripple: true,
        },
    )
    .unwrap();
    assert_eq!(
        deleted.timeline.as_ref().unwrap().tracks[0].clips[0].start,
        Time::ZERO
    );
    assert_eq!(
        edit(&mut store, &deleted, Redo).unwrap_err(),
        Error::NoHistory
    );
    let undone = edit(&mut store, &deleted, Undo).unwrap();
    let notes = apply(&mut store, &undone, Change::SaveDraft("Ghi chú".into())).unwrap();
    let saved = apply(&mut store, &notes, Change::Checkpoint).unwrap();
    assert_eq!(store.remove_asset(s, "a"), Err(Error::AssetInUse));
    assert_eq!(saved.timeline, split.timeline);
    let db = &store.current(s).unwrap().db;
    assert_eq!(
        db.query_row("SELECT count(*) FROM binding", [], |r| r.get::<_, i64>(0))
            .unwrap(),
        4
    );
    assert!(db.execute("DELETE FROM clip", []).is_err());
    let isolated = edit(
        &mut store,
        &saved,
        Extract {
            start: Time(900000, 1),
            end: Time(2000000, 1),
            title: "Đoạn B".into(),
        },
    )
    .unwrap();
    assert_ne!(isolated.document, saved.document);
    assert_eq!(
        isolated.timeline.unwrap().tracks[0].clips[1].end,
        Time(1100000, 1)
    );
    let changed = edit(&mut store, &saved, Marker { at: 150 }).unwrap();
    let restored = apply(&mut store, &changed, Change::Restore(saved.head.clone())).unwrap();
    assert_eq!(restored.timeline, split.timeline);
    store.close(s).unwrap();
    let session = store.open(&p.entry.folder, None).unwrap().session;
    assert_eq!(
        store
            .documents(&session)
            .unwrap()
            .into_iter()
            .find(|w| w.branch == a.branch)
            .unwrap()
            .timeline,
        split.timeline
    );
}
