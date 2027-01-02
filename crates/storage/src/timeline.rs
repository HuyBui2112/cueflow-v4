use super::*;
use cueflow_core::timeline::{Edit, Media, Time, Timeline};
use rusqlite::OptionalExtension;
use serde_json::json;

#[derive(Default)]
pub(super) struct History {
    undo: Vec<Timeline>,
    redo: Vec<Timeline>,
}
pub(super) enum Step {
    Undo,
    Redo,
    Edit,
    Reset,
}
impl History {
    pub fn record(&mut self, step: Step, old: Timeline) {
        match step {
            Step::Undo => {
                self.undo.pop();
                self.redo.push(old);
            }
            Step::Redo => {
                self.redo.pop();
                self.undo.push(old);
            }
            Step::Reset => *self = Self::default(),
            Step::Edit => {
                self.redo.clear();
                if self.undo.len() >= 100 {
                    self.undo.remove(0);
                }
                self.undo.push(old);
            }
        }
    }
    pub fn apply(
        &self,
        db: &Connection,
        current: &Timeline,
        edit: Edit,
    ) -> Result<(Timeline, Step)> {
        let result = match edit {
            Edit::Undo => (
                self.undo.last().cloned().ok_or(Error::NoHistory)?,
                Step::Undo,
            ),
            Edit::Redo => (
                self.redo.last().cloned().ok_or(Error::NoHistory)?,
                Step::Redo,
            ),
            _ => {
                let media = if let Edit::Append { asset, .. } | Edit::Place { asset, .. } = &edit {
                    Some(source(db, asset)?)
                } else {
                    None
                };
                (current.edited(edit, media)?, Step::Edit)
            }
        };
        for clip in result.0.tracks.iter().flat_map(|t| &t.clips) {
            if matches!(clip.media.kind.as_str(), "text" | "shape") {
                continue;
            }
            if !db
                .query_row(
                    "SELECT EXISTS(SELECT 1 FROM asset_version WHERE id=?)",
                    [&clip.media.version],
                    |r| r.get::<_, bool>(0),
                )
                .map_err(sql)?
            {
                return Err(Error::Offline);
            }
        }
        Ok(result)
    }
}
fn source(db: &Connection, asset: &str) -> Result<Media> {
    let (version, name, kind, duration, availability, path): (
        String,
        String,
        String,
        Option<i64>,
        String,
        String,
    ) = db
        .query_row(
            "SELECT v.id,a.name,a.kind,v.duration_us,v.availability,v.locator
 FROM asset a JOIN asset_version v ON v.id=a.current_id WHERE a.id=?",
            [asset],
            |r| {
                Ok((
                    r.get(0)?,
                    r.get(1)?,
                    r.get(2)?,
                    r.get(3)?,
                    r.get(4)?,
                    r.get(5)?,
                ))
            },
        )
        .optional()
        .map_err(sql)?
        .ok_or(Error::InvalidInput)?;
    if availability != "online" || !Path::new(&path).is_file() {
        return Err(Error::Offline);
    }
    let stream = |role: &str| {
        db.query_row(
            "SELECT idx FROM stream WHERE version_id=? AND kind=? ORDER BY idx LIMIT 1",
            params![version, role],
            |r| r.get::<_, i64>(0),
        )
        .optional()
        .map_err(sql)
    };
    let video = if kind == "audio" {
        None
    } else {
        stream("video")?
    };
    let audio = stream("audio")?;
    let length = match kind.as_str() {
        "video" if video.is_some() => duration,
        "image" if video.is_some() => Some(5_000_000),
        "audio" if audio.is_some() => duration,
        _ => return Err(Error::UnsupportedMedia),
    }
    .filter(|d| *d > 0)
    .ok_or(Error::InvalidRange)?;
    Ok(Media {
        version,
        name,
        kind,
        video,
        audio,
        duration: Time::us(length)?,
    })
}
pub(super) fn write(db: &Connection, rev: &str, body: &str) -> Result<()> {
    let json: serde_json::Value = serde_json::from_str(body).map_err(|_| Error::Corrupt)?;
    let Some(value) = json.get("timeline") else {
        return Ok(());
    };
    let timeline: Timeline = serde_json::from_value(value.clone()).map_err(|_| Error::Corrupt)?;
    for (position, t) in timeline.tracks.iter().enumerate() {
        db.execute(
            "INSERT INTO track(rev,id,role,position,name,locked,hidden,muted,settings)
 VALUES(?,?,?,?,?,?,?,?,'{}')",
            params![
                rev,
                t.id,
                t.role,
                position as i64,
                t.name,
                t.locked,
                t.hidden,
                t.muted
            ],
        )
        .map_err(sql)?;
        for c in &t.clips {
            let m = &c.media;
            let length = c.length()?;
            let range = json!({"unit":"us","original":c.original,"keep":c.keep});
            let overlay = t.role == "text";
            let kind = if overlay {
                "text"
            } else if m.kind == "image" {
                "image"
            } else {
                "media"
            };
            db.execute("INSERT INTO clip(rev,id,track_id,kind,version_id,start_n,start_d,length_n,length_d,range_data,speed_ppm,settings)
 VALUES(?,?,?,?,?,?,?,?,?,?,?,?)",params![rev,c.id,t.id,kind,(!overlay).then_some(&m.version),c.start.0,c.start.1,length.0,length.1,range.to_string(),c.speed,json!({"parent":c.parent,"appearance":c.appearance,"overlay":overlay.then_some(m)}).to_string()]).map_err(sql)?;
            for (role, idx) in [("video", m.video), ("audio", m.audio)] {
                if let Some(idx) = idx {
                    db.execute("INSERT INTO binding(rev,clip_id,role,version_id,stream_idx,offset_us) VALUES(?,?,?,?,?,0)",params![rev,c.id,role,m.version,idx]).map_err(sql)?;
                }
            }
            if overlay {
                continue;
            }
            let key = Uuid::new_v4().to_string();
            db.execute(
                "INSERT INTO dependency(rev,id,purpose,version_id,scope) VALUES(?,?,'timing',?,?)",
                params![rev, key, m.version, json!({"clip":c.id}).to_string()],
            )
            .map_err(sql)?;
            db.execute("INSERT INTO path_hop(rev,dependency_id,position,clip_rev,clip_id,mapping) VALUES(?1,?2,0,?1,?3,?4)",params![rev,key,c.id,json!({"start":c.start,"keep":c.keep,"speedPpm":c.speed,"unit":"us"}).to_string()]).map_err(sql)?;
        }
    }
    for at in timeline.markers {
        db.execute("INSERT INTO note(rev,id,kind,anchor,start_us,body,author) VALUES(?,?,'marker','timeline',?,'','local')",params![rev,Uuid::new_v4().to_string(),at]).map_err(sql)?;
    }
    Ok(())
}
