use crate::{
    ProjectError,
    timeline::{Edit::*, Media, Time, Timeline},
};
fn pair() -> Timeline {
    let mut cut = Timeline::default();
    for name in ["A", "B"] {
        let m = Media {
            version: name.into(),
            name: name.into(),
            kind: "video".into(),
            duration: Time(10_000_000, 1),
            video: Some(0),
            audio: Some(1),
        };
        cut = cut
            .edited(
                Append {
                    asset: name.into(),
                    track: None,
                },
                Some(m),
            )
            .unwrap();
    }
    cut
}
#[test]
fn place_respects_track_boundaries() {
    let cut = pair();
    let track = &cut.tracks[0];
    let place = |at| {
        cut.edited(
            Place {
                asset: "A".into(),
                track: track.id.clone(),
                at: Time(at, 1),
            },
            Some(track.clips[0].media.clone()),
        )
    };
    assert!(place(19_999_999).is_err());
    for start in [20_000_000, 20_000_001] {
        assert_eq!(
            place(start).unwrap().tracks[0].clips[2].start,
            Time(start, 1)
        );
    }
    assert_eq!(track.clips.len(), 2);
}
#[test]
fn trim_extend_and_join() {
    let cut = pair();
    let a = cut.tracks[0].clips[0].id.clone();
    let b = cut.tracks[0].clips[1].id.clone();
    let trimmed = cut
        .edited(
            Trim {
                clip: a.clone(),
                left: Some(Time(2_000_000, 1)),
                right: None,
            },
            None,
        )
        .unwrap();
    assert_eq!(trimmed.tracks[0].clips[0].end, Time(10_000_000, 1));
    let extended = trimmed
        .edited(
            Trim {
                clip: a.clone(),
                left: Some(Time::ZERO),
                right: None,
            },
            None,
        )
        .unwrap();
    assert_eq!(extended, cut);
    assert_eq!(
        extended
            .edited(
                Trim {
                    clip: b.clone(),
                    left: Some(Time(9_000_000, 1)),
                    right: None
                },
                None
            )
            .unwrap_err(),
        ProjectError::InvalidRange
    );
    let gap = cut
        .edited(
            Delete {
                clip: a,
                ripple: false,
            },
            None,
        )
        .unwrap();
    assert_eq!(gap.tracks[0].clips[0].start, Time(10_000_000, 1));
    let joined = gap.edited(Join { clip: b }, None).unwrap();
    assert_eq!(joined.tracks[0].clips[0].start, Time::ZERO);
}
#[test]
fn ripple_and_move_across_tracks() {
    let cut = pair();
    let a = cut.tracks[0].clips[0].id.clone();
    let b = cut.tracks[0].clips[1].id.clone();
    let slow = cut
        .edited(
            Speed {
                clip: a,
                ppm: 750000,
                ripple: true,
            },
            None,
        )
        .unwrap();
    assert_eq!(slow.tracks[0].clips[1].start, Time(40_000_000, 3));
    let copy = slow.edited(Copy { clip: b.clone() }, None).unwrap();
    assert_ne!(copy.tracks[0].clips[2].id, b);
    let more = copy
        .edited(
            AddTrack {
                role: "video".into(),
            },
            None,
        )
        .unwrap();
    let moved = more
        .edited(
            Move {
                clip: b.clone(),
                track: more.tracks[1].id.clone(),
                at: Time::ZERO,
            },
            None,
        )
        .unwrap();
    assert_eq!(moved.tracks[1].clips[0].id, b);
    assert_eq!(
        moved.tracks[0].clips[1].media,
        moved.tracks[1].clips[0].media
    );
    assert!(Time::try_from([1, 0]).is_err());
    assert!(Time::us(i64::MAX).is_err());
}
