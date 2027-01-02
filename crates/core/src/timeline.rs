use crate::ProjectError::{self, *};
use serde::{Deserialize, Serialize};
use std::cmp::Ordering;
use uuid::Uuid;
type Result<T> = std::result::Result<T, ProjectError>;
const PPM: i64 = 1_000_000;
const MAX: i128 = 9_007_199_254_740_991;
fn id() -> String {
    Uuid::new_v4().to_string()
}

/// Reduced microseconds. Reject values that cannot cross IPC losslessly.
#[derive(Clone, Copy, Debug, Serialize, Deserialize, PartialEq, Eq)]
#[serde(try_from = "[i64;2]")]
pub struct Time(pub i64, pub i64);
impl TryFrom<[i64; 2]> for Time {
    type Error = &'static str;
    fn try_from([n, d]: [i64; 2]) -> std::result::Result<Self, Self::Error> {
        Self::ratio(n.into(), d.into()).map_err(|_| "invalid time")
    }
}
impl Ord for Time {
    fn cmp(&self, b: &Self) -> Ordering {
        (self.0 as i128 * b.1 as i128).cmp(&(b.0 as i128 * self.1 as i128))
    }
}
impl PartialOrd for Time {
    fn partial_cmp(&self, b: &Self) -> Option<Ordering> {
        Some(self.cmp(b))
    }
}
impl Time {
    pub const ZERO: Self = Self(0, 1);
    fn ratio(n: i128, d: i128) -> Result<Self> {
        if n < 0 || d <= 0 {
            return Err(InvalidRange);
        }
        let (mut a, mut b) = (n, d);
        while b != 0 {
            (a, b) = (b, a % b);
        }
        if n / a > MAX || d / a > MAX {
            return Err(InvalidRange);
        }
        Ok(Self((n / a) as i64, (d / a) as i64))
    }
    pub fn us(n: i64) -> Result<Self> {
        Self::ratio(n as i128, 1)
    }
    fn plus(self, t: Self) -> Result<Self> {
        Self::ratio(
            self.0 as i128 * t.1 as i128 + t.0 as i128 * self.1 as i128,
            self.1 as i128 * t.1 as i128,
        )
    }
    fn minus(self, t: Self) -> Result<Self> {
        self.plus(Self(-t.0, t.1))
    }
    fn scale(self, n: i64, d: i64) -> Result<Self> {
        Self::ratio(self.0 as i128 * n as i128, self.1 as i128 * d as i128)
    }
}
#[derive(Clone, Debug, Serialize, Deserialize, PartialEq, Eq)]
pub struct Media {
    pub version: String,
    pub name: String,
    pub kind: String,
    pub duration: Time,
    pub video: Option<i64>,
    pub audio: Option<i64>,
}
impl Media {
    fn role(&self) -> &str {
        if self.kind == "text" || self.kind == "shape" {
            "text"
        } else if self.kind == "audio" {
            "audio"
        } else {
            "video"
        }
    }
}
#[derive(Clone, Debug, Serialize, Deserialize, PartialEq, Eq)]
pub struct Appearance {
    pub scale: i64,
    pub x: i64,
    pub y: i64,
    pub rotation: i64,
    pub opacity: i64,
    pub blur: i64,
    pub volume: i64,
}
impl Default for Appearance {
    fn default() -> Self {
        Self {
            scale: 100,
            x: 0,
            y: 0,
            rotation: 0,
            opacity: 100,
            blur: 0,
            volume: 100,
        }
    }
}
#[derive(Clone, Debug, Serialize, Deserialize, PartialEq, Eq)]
pub struct Clip {
    #[serde(default)]
    pub appearance: Appearance,
    pub id: String,
    pub parent: Option<String>,
    pub media: Media,
    pub start: Time,
    pub end: Time,
    pub original: [Time; 2],
    pub keep: [Time; 2],
    pub speed: i64,
}
impl Clip {
    pub fn length(&self) -> Result<Time> {
        self.keep[1].minus(self.keep[0])?.scale(PPM, self.speed)
    }
    fn place(&mut self, start: Time) -> Result<()> {
        self.start = start;
        self.end = start.plus(self.length()?)?;
        Ok(())
    }
    pub fn source(&self, t: Time) -> Result<Time> {
        if t < self.start || t > self.end {
            return Err(InvalidRange);
        }
        self.keep[0].plus(t.minus(self.start)?.scale(self.speed, PPM)?)
    }
    fn part(&self, left: Time, right: Time, origin: Time) -> Result<Self> {
        let mut c = self.clone();
        c.parent = Some(self.id.clone());
        c.id = id();
        c.original = [self.source(left)?, self.source(right)?];
        c.keep = c.original;
        c.place(left.minus(origin)?)?;
        Ok(c)
    }
}
#[derive(Clone, Debug, Serialize, Deserialize, PartialEq, Eq)]
pub struct Track {
    pub id: String,
    pub role: String,
    pub name: String,
    pub locked: bool,
    pub hidden: bool,
    pub muted: bool,
    pub clips: Vec<Clip>,
}
impl Track {
    fn writable(&self) -> Result<()> {
        if self.locked {
            Err(TrackLocked)
        } else {
            Ok(())
        }
    }
    fn end(&self) -> Time {
        self.clips.last().map_or(Time::ZERO, |c| c.end)
    }
    pub fn at(&self, t: Time) -> Option<&Clip> {
        self.clips.iter().find(|c| c.start <= t && t < c.end)
    }
}
#[derive(Clone, Debug, Serialize, Deserialize, PartialEq, Eq)]
pub struct Timeline {
    pub canvas: [u32; 2],
    pub fps: [u32; 2],
    pub hz: u32,
    pub speed_ppm: i64,
    pub tracks: Vec<Track>,
    pub markers: Vec<i64>,
}
impl Default for Timeline {
    fn default() -> Self {
        Self {
            canvas: [1920, 1080],
            fps: [30, 1],
            hz: 48000,
            speed_ppm: PPM,
            tracks: vec![],
            markers: vec![],
        }
    }
}
#[derive(Debug, Deserialize)]
#[serde(tag = "op", rename_all = "camelCase")]
pub enum Edit {
    Overlay {
        appearance: Appearance,
        kind: String,
        name: String,
        at: Time,
    },
    Style {
        clip: String,
        appearance: Appearance,
        name: Option<String>,
    },
    Place {
        asset: String,
        track: String,
        at: Time,
    },
    AddTrack {
        role: String,
    },
    Toggle {
        track: String,
        flag: String,
    },
    Raise {
        track: String,
    },
    Append {
        asset: String,
        track: Option<String>,
    },
    Split {
        clip: String,
        at: Time,
    },
    Trim {
        clip: String,
        left: Option<Time>,
        right: Option<Time>,
    },
    Speed {
        clip: String,
        ppm: i64,
        ripple: bool,
    },
    Delete {
        clip: String,
        ripple: bool,
    },
    Move {
        clip: String,
        at: Time,
        track: String,
    },
    Copy {
        clip: String,
    },
    Join {
        clip: String,
    },
    Marker {
        at: i64,
    },
    Extract {
        start: Time,
        end: Time,
        title: String,
    },
    Undo,
    Redo,
}
impl Timeline {
    fn add_track(&mut self, role: &str) -> Result<usize> {
        let prefix = match role {
            "video" => "Video",
            "audio" => "Audio",
            "text" => "Lớp",
            _ => return Err(WrongTrack),
        };
        let num = self.tracks.iter().filter(|t| t.role == role).count() + 1;
        self.tracks.push(Track {
            id: id(),
            name: format!("{prefix} {num}"),
            role: role.into(),
            locked: false,
            hidden: false,
            muted: false,
            clips: vec![],
        });
        Ok(self.tracks.len() - 1)
    }
    fn index(&self, id: &str) -> Result<usize> {
        self.tracks
            .iter()
            .position(|t| t.id == id)
            .ok_or(WrongTrack)
    }
    fn append(&mut self, media: Media, track: Option<&str>) -> Result<()> {
        let role = media.role();
        let idx = if let Some(track) = track {
            self.index(track)?
        } else if let Some(i) = self.tracks.iter().position(|t| t.role == role && !t.locked) {
            i
        } else {
            self.add_track(role)?
        };
        let t = &mut self.tracks[idx];
        t.writable()?;
        if t.role != role {
            return Err(WrongTrack);
        }
        let range = [Time::ZERO, media.duration];
        let start = t.end();
        t.clips.push(Clip {
            appearance: Appearance::default(),
            id: id(),
            parent: None,
            start,
            end: start.plus(media.duration.scale(PPM, self.speed_ppm)?)?,
            original: range,
            keep: range,
            speed: self.speed_ppm,
            media,
        });
        Ok(())
    }
    pub fn extract(&self, start: Time, end: Time) -> Result<Self> {
        if start >= end {
            return Err(InvalidRange);
        }
        let mut result = Self {
            tracks: vec![],
            markers: vec![],
            ..*self
        };
        for t in &self.tracks {
            let mut track = t.clone();
            track.id = id();
            track.clips.clear();
            for c in &t.clips {
                let (l, r) = (start.max(c.start), end.min(c.end));
                if l < r {
                    track.clips.push(c.part(l, r, start)?);
                }
            }
            result.tracks.push(track);
        }
        if result.tracks.iter().all(|t| t.clips.is_empty()) {
            return Err(InvalidRange);
        }
        for &m in &self.markers {
            let at = Time::us(m)?;
            if start <= at && at < end {
                let offset = at.minus(start)?;
                if offset.1 != 1 {
                    return Err(InvalidRange);
                }
                result.markers.push(offset.0);
            }
        }
        Ok(result)
    }
    pub fn edited(&self, action: Edit, media: Option<Media>) -> Result<Self> {
        let mut next = self.clone();
        next.apply(action, media)?;
        for track in &mut next.tracks {
            track.clips.sort_by_key(|c| c.start);
            let mut last = Time::ZERO;
            for c in &track.clips {
                if c.start < last {
                    return Err(Overlap);
                }
                if c.end <= c.start
                    || c.keep[0] < c.original[0]
                    || c.keep[1] > c.original[1]
                    || c.keep[0] >= c.keep[1]
                {
                    return Err(InvalidRange);
                }
                last = c.end;
            }
        }
        Ok(next)
    }
    fn apply(&mut self, action: Edit, media: Option<Media>) -> Result<()> {
        use Edit::*;
        let target = match &action {
            Overlay {
                kind,
                name,
                at,
                appearance,
            } => {
                if !matches!(kind.as_str(), "text" | "shape")
                    || name.trim().is_empty()
                    || name.len() > 4096
                {
                    return Err(InvalidInput);
                }
                let i = self.add_track("text")?;
                let track = self.tracks[i].id.clone();
                self.append(
                    Media {
                        version: String::new(),
                        name: name.clone(),
                        kind: kind.clone(),
                        duration: Time(5_000_000, 1),
                        video: None,
                        audio: None,
                    },
                    Some(&track),
                )?;
                self.tracks[i].clips[0].place(*at)?;
                let clip = self.tracks[i].clips[0].id.clone();
                self.tracks.rotate_right(1);
                return self.apply(
                    Style {
                        clip,
                        appearance: appearance.clone(),
                        name: None,
                    },
                    None,
                );
            }
            Style { clip, .. } => clip,
            AddTrack { role } => {
                self.add_track(role)?;
                return Ok(());
            }
            Append { track, .. } => {
                return self.append(media.ok_or(InvalidInput)?, track.as_deref());
            }
            Place { track, at, .. } => {
                self.append(media.ok_or(InvalidInput)?, Some(track))?;
                let i = self.index(track)?;
                return self.tracks[i]
                    .clips
                    .last_mut()
                    .ok_or(InvalidInput)?
                    .place(*at);
            }
            Raise { track } => {
                let i = self.index(track)?;
                if i == 0 {
                    return Err(InvalidInput);
                }
                self.tracks[i].writable()?;
                self.tracks[i - 1].writable()?;
                self.tracks.swap(i, i - 1);
                return Ok(());
            }
            Toggle { track, flag } => {
                let idx = self.index(track)?;
                let t = &mut self.tracks[idx];
                match flag.as_str() {
                    "locked" => t.locked = !t.locked,
                    "hidden" => t.hidden = !t.hidden,
                    "muted" => t.muted = !t.muted,
                    _ => return Err(InvalidInput),
                }
                return Ok(());
            }
            Marker { at } => {
                Time::us(*at)?;
                match self.markers.binary_search(at) {
                    Ok(i) => {
                        self.markers.remove(i);
                    }
                    Err(i) => self.markers.insert(i, *at),
                }
                return Ok(());
            }
            Split { clip, .. }
            | Trim { clip, .. }
            | Speed { clip, .. }
            | Delete { clip, .. }
            | Move { clip, .. }
            | Copy { clip }
            | Join { clip } => clip,
            _ => return Err(InvalidInput),
        };
        let (i, j) = self
            .tracks
            .iter()
            .enumerate()
            .find_map(|(i, t)| t.clips.iter().position(|c| &c.id == target).map(|j| (i, j)))
            .ok_or(InvalidInput)?;
        self.tracks[i].writable()?;
        let t = &mut self.tracks[i];
        let mut c = t.clips.remove(j);
        let old_end = c.end;
        match action {
            Style {
                appearance: a,
                name,
                ..
            } => {
                if !(1..=500).contains(&a.scale)
                    || !(-100..=100).contains(&a.x)
                    || !(-100..=100).contains(&a.y)
                    || !(-360..=360).contains(&a.rotation)
                    || !(0..=100).contains(&a.opacity)
                    || !(0..=50).contains(&a.blur)
                    || !(0..=100).contains(&a.volume)
                {
                    return Err(InvalidInput);
                }
                if let Some(n) = name {
                    if c.media.role() != "text" || n.trim().is_empty() || n.len() > 4096 {
                        return Err(InvalidInput);
                    }
                    c.media.name = n;
                }
                c.appearance = a;
                t.clips.push(c);
            }
            Split { at, .. } => {
                if at <= c.start || at >= c.end {
                    return Err(InvalidRange);
                }
                t.clips.push(c.part(c.start, at, Time::ZERO)?);
                t.clips.push(c.part(at, c.end, Time::ZERO)?);
            }
            Trim { left, right, .. } => {
                if let Some(l) = left {
                    let value = if l >= c.start {
                        c.source(l)?
                    } else {
                        c.keep[0].minus(c.start.minus(l)?.scale(c.speed, PPM)?)?
                    };
                    c.keep[0] = value;
                    c.start = l;
                }
                if let Some(r) = right {
                    c.keep[1] = c.keep[0].plus(r.minus(c.start)?.scale(c.speed, PPM)?)?;
                }
                c.place(c.start)?;
                t.clips.push(c);
            }
            Speed { ppm, ripple, .. } => {
                if ppm <= 0 || ppm as i128 > MAX {
                    return Err(InvalidRange);
                }
                c.speed = ppm;
                c.place(c.start)?;
                if ripple {
                    shift(&mut t.clips[j..], old_end, c.end)?;
                }
                t.clips.push(c)
            }
            Delete { ripple, .. } => {
                if ripple {
                    shift(&mut t.clips[j..], old_end, c.start)?;
                }
            }
            Move { at, track, .. } => {
                let dest = self.index(&track)?;
                let row = &mut self.tracks[dest];
                row.writable()?;
                if row.role != c.media.role() {
                    return Err(WrongTrack);
                }
                c.place(at)?;
                row.clips.push(c)
            }
            Copy { .. } => {
                let mut copy = c.clone();
                copy.id = id();
                copy.parent = Some(c.id.clone());
                copy.place(t.end().max(old_end))?;
                t.clips.extend([c, copy]);
            }
            Join { .. } => {
                c.place(if j == 0 {
                    Time::ZERO
                } else {
                    t.clips[j - 1].end
                })?;
                t.clips.push(c);
            }
            _ => return Err(InvalidInput),
        }
        Ok(())
    }
}
fn shift(clips: &mut [Clip], old: Time, new: Time) -> Result<()> {
    for c in clips {
        c.place(new.plus(c.start.minus(old)?)?)?;
    }
    Ok(())
}
