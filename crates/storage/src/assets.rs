use super::*;
use cueflow_core::{asset_kind, validate_relink};
use rusqlite::OptionalExtension;
use serde_json::Value;
use sha2::{Digest, Sha256};
use std::{io::Read, process::Command};

pub struct Asset {
    pub id: String,
    pub version: String,
    pub name: String,
    pub kind: String,
    pub path: String,
    pub size: i64,
    pub duration_us: Option<i64>,
    pub status: String,
    pub streams: Vec<String>,
}
#[derive(Clone)]
pub struct Source {
    path: String,
    name: String,
    kind: &'static str,
    hash: String,
    size: i64,
    mtime: i64,
    duration: Option<i64>,
    streams: Vec<Value>,
}
fn stamp(path: &Path) -> Result<(i64, i64)> {
    let meta = path.metadata().map_err(io_error)?;
    metadata_stamp(meta)
}
fn metadata_stamp(meta: fs::Metadata) -> Result<(i64, i64)> {
    if !meta.is_file() {
        return Err(Error::UnsupportedMedia);
    }
    Ok((
        meta.len() as i64,
        meta.modified()
            .map_err(io_error)?
            .duration_since(UNIX_EPOCH)
            .map_err(|_| Error::InvalidInput)?
            .as_millis() as i64,
    ))
}
fn fingerprint(path: &Path) -> Result<String> {
    let mut file = File::open(path).map_err(io_error)?;
    let mut sha = Sha256::new();
    let mut buf = vec![0; 256 * 1024];
    loop {
        let n = file.read(&mut buf).map_err(io_error)?;
        if n == 0 {
            break;
        }
        sha.update(&buf[..n]);
    }
    Ok(sha.finalize().iter().map(|b| format!("{b:02x}")).collect())
}
fn probe(path: &Path, kind: &str) -> Result<(Option<i64>, Vec<Value>)> {
    if kind == "srt" {
        return Ok((None, vec![]));
    }
    let mut cmd = Command::new("ffprobe");
    #[cfg(windows)]
    {
        use std::os::windows::process::CommandExt;
        cmd.creation_flags(0x08000000);
    }
    let out=cmd.args(["-v","error","-protocol_whitelist","file","-format_whitelist","mov,matroska,webm,avi,wav,flac,mp3,aac,ogg,png_pipe,jpeg_pipe,webp_pipe,bmp_pipe,image2","-show_entries","format=duration:stream=index,codec_type,codec_name,time_base,start_pts,width,height,sample_rate,channels,avg_frame_rate","-of","json","-i"]).arg(path).output().map_err(|_|Error::ProbeUnavailable)?;
    if !out.status.success() {
        return Err(Error::ProbeFailed);
    }
    let data: Value = serde_json::from_slice(&out.stdout).map_err(|_| Error::ProbeFailed)?;
    let streams = data["streams"].as_array().ok_or(Error::ProbeFailed)?;
    let expected = if kind == "image" { "video" } else { kind };
    if !streams.iter().any(|s| s["codec_type"] == expected) {
        return Err(Error::ProbeFailed);
    }
    let duration = data["format"]["duration"].as_str().and_then(|s| {
        let (seconds, fraction) = s.split_once('.').unwrap_or((s, ""));
        let us = format!("{fraction:0<6}");
        seconds
            .parse::<i64>()
            .ok()?
            .checked_mul(1_000_000)?
            .checked_add(us.get(..6)?.parse().ok()?)
    });
    Ok((duration, streams.clone()))
}
impl Source {
    pub fn inspect(path: &Path) -> Result<Self> {
        let path = path.canonicalize().map_err(io_error)?;
        let kind = asset_kind(path.extension().and_then(|e| e.to_str()).unwrap_or(""))?;
        let name = path
            .file_name()
            .and_then(|s| s.to_str())
            .ok_or(Error::InvalidInput)?
            .to_owned();
        let (size, mtime) = stamp(&path)?;
        let (duration, streams) = probe(&path, kind)?;
        let hash = fingerprint(&path)?;
        if stamp(&path)? != (size, mtime) {
            return Err(Error::SourceChanged);
        }
        Ok(Self {
            path: path.to_str().ok_or(Error::InvalidInput)?.into(),
            name,
            kind,
            size,
            mtime,
            hash,
            duration,
            streams,
        })
    }
    fn insert(&self, tx: &Connection, id: &str, version: &str) -> Result<()> {
        tx.execute(
            "INSERT INTO asset(id,name,kind) VALUES(?,?,?)",
            params![id, self.name, self.kind],
        )
        .map_err(sql)?;
        tx.execute("INSERT INTO asset_version(id,asset_id,locator,fingerprint,size_bytes,mtime_ms,duration_us,origin,ownership,retention,availability,created_ms) VALUES(?,?,?,?,?,?,?,'imported','external','protected','online',?)",params![version,id,self.path,self.hash,self.size,self.mtime,self.duration,now()?]).map_err(sql)?;
        tx.execute(
            "UPDATE asset SET current_id=? WHERE id=?",
            params![version, id],
        )
        .map_err(sql)?;
        for s in &self.streams {
            let (n, d) = s["time_base"]
                .as_str()
                .and_then(|v| v.split_once('/'))
                .ok_or(Error::ProbeFailed)?;
            let number = |x: &str| x.parse::<i64>().map_err(|_| Error::ProbeFailed);
            tx.execute("INSERT INTO stream(version_id,idx,kind,codec,tb_num,tb_den,first_pts,metadata) VALUES(?,?,?,?,?,?,?,?)",params![version,s["index"].as_i64(),s["codec_type"].as_str(),s["codec_name"].as_str(),number(n)?,number(d)?,s["start_pts"].as_i64(),s.to_string()]).map_err(sql)?;
        }
        Ok(())
    }
}
fn status(
    path: &str,
    size: i64,
    mtime: i64,
    hash: &str,
    deep: bool,
) -> (&'static str, Option<i64>) {
    let path = Path::new(path);
    match stamp(path) {
        Err(Error::Offline) => ("offline", None),
        Err(_) => ("unknown", None),
        Ok((len, _)) if len != size => ("changed", None),
        Ok((_, time)) if deep || time != mtime => match fingerprint(path) {
            Ok(v) if v == hash && stamp(path) == Ok((size, time)) => ("online", Some(time)),
            Ok(_) => ("changed", None),
            Err(_) => ("unknown", None),
        },
        _ => ("online", None),
    }
}
impl Store {
    /// Resolve a version within the active project. The webview never supplies a path.
    pub fn preview_file(&mut self, session: &str, version: &str) -> Result<(File, String)> {
        let (file, path) = self.media_source(session, version)?;
        let ext = path
            .extension()
            .and_then(|e| e.to_str())
            .ok_or(Error::InvalidInput)?
            .to_ascii_lowercase();
        Ok((file, ext))
    }
    pub fn media_source(&mut self, session: &str, version: &str) -> Result<(File, PathBuf)> {
        let db = &self.current(session)?.db;
        Self::checked_source(db, version)
    }
    pub(crate) fn checked_source(db: &Connection, version: &str) -> Result<(File, PathBuf)> {
        let (locator, size, mtime, kind): (String, i64, i64, String) = db
            .query_row(
                "SELECT v.locator,v.size_bytes,v.mtime_ms,a.kind FROM asset_version v
             JOIN asset a ON a.id=v.asset_id
             WHERE v.id=? AND v.availability='online' AND a.kind IN ('audio','video','image')",
                [version],
                |r| Ok((r.get(0)?, r.get(1)?, r.get(2)?, r.get(3)?)),
            )
            .optional()
            .map_err(sql)?
            .ok_or(Error::Offline)?;
        let path = Path::new(&locator);
        let ext = path
            .extension()
            .and_then(|e| e.to_str())
            .ok_or(Error::InvalidInput)?
            .to_ascii_lowercase();
        if !path.is_absolute()
            || asset_kind(&ext)? != kind
            || !fs::symlink_metadata(path).map_err(io_error)?.is_file()
        {
            return Err(Error::UnsupportedMedia);
        }
        let file = File::open(path).map_err(io_error)?;
        let meta = file.metadata().map_err(io_error)?;
        if metadata_stamp(meta)? != (size, mtime) {
            return Err(Error::SourceChanged);
        }
        Ok((file, path.to_owned()))
    }

    pub fn assets(&mut self, session: &str, deep: bool) -> Result<Vec<Asset>> {
        let db = &self.current(session)?.db;
        let mut stmt = db
            .prepare(
                "SELECT a.id,v.id,a.name,a.kind,v.locator,v.size_bytes,v.duration_us,
                    v.mtime_ms,v.fingerprint,v.availability
             FROM asset a JOIN asset_version v ON v.id=a.current_id
             ORDER BY v.created_ms DESC,a.id",
            )
            .map_err(sql)?;
        let mut streams = db
            .prepare("SELECT coalesce(codec,kind) FROM stream WHERE version_id=? ORDER BY idx")
            .map_err(sql)?;
        let rows = stmt
            .query_map([], |r| {
                let path: String = r.get(4)?;
                let size = r.get(5)?;
                let version: String = r.get(1)?;
                let codecs = streams
                    .query_map([&version], |s| s.get(0))?
                    .collect::<rusqlite::Result<Vec<String>>>()?;
                let (availability, verified) = status(
                    &path,
                    size,
                    r.get(7)?,
                    &r.get::<_, String>(8)?,
                    deep || r.get::<_, String>(9)? != "online",
                );
                Ok((
                    Asset {
                        id: r.get(0)?,
                        version,
                        name: r.get(2)?,
                        kind: r.get(3)?,
                        status: availability.into(),
                        path,
                        size,
                        duration_us: r.get(6)?,
                        streams: codecs,
                    },
                    verified,
                ))
            })
            .map_err(sql)?
            .collect::<rusqlite::Result<Vec<_>>>()
            .map_err(sql)?;
        let tx = db.unchecked_transaction().map_err(sql)?;
        for (item, verified_time) in &rows {
            tx.execute(
                "UPDATE asset_version SET availability=?1,mtime_ms=coalesce(?3,mtime_ms)
                 WHERE id=?2 AND (availability<>?1 OR (?3 IS NOT NULL AND mtime_ms<>?3))",
                params![item.status, item.version, verified_time],
            )
            .map_err(sql)?;
        }
        tx.commit().map_err(sql)?;
        Ok(rows.into_iter().map(|(item, _)| item).collect())
    }
    pub fn import(&mut self, session: &str, source: Source, keep_separate: bool) -> Result<String> {
        self.write_source(session, source, None, keep_separate)
    }
    pub fn relink(&mut self, session: &str, id: &str, source: Source) -> Result<String> {
        self.write_source(session, source, Some(id), false)
    }
    fn write_source(
        &mut self,
        session: &str,
        source: Source,
        target: Option<&str>,
        keep: bool,
    ) -> Result<String> {
        let active = self.current(session)?;
        if stamp(Path::new(&source.path))? != (source.size, source.mtime) {
            return Err(Error::SourceChanged);
        }
        let tx = active
            .db
            .transaction_with_behavior(TransactionBehavior::Immediate)
            .map_err(sql)?;
        let existing=tx.query_row("SELECT asset_id,fingerprint FROM asset_version WHERE locator=? AND origin='imported'",[&source.path],|r|Ok((r.get::<_,String>(0)?,r.get::<_,String>(1)?))).optional().map_err(sql)?;
        if let Some((id, hash)) = existing {
            if target.is_some_and(|t| t != id) {
                return Err(Error::IdentityConflict);
            }
            validate_relink(&hash, &source.hash)?;
            return Ok(id);
        }
        let id = if let Some(id) = target {
            let (version,hash,kind):(String,String,String)=tx.query_row("SELECT v.id,v.fingerprint,a.kind FROM asset a JOIN asset_version v ON v.id=a.current_id WHERE a.id=?",[id],|r|Ok((r.get(0)?,r.get(1)?,r.get(2)?))).optional().map_err(sql)?.ok_or(Error::InvalidInput)?;
            validate_relink(&hash, &source.hash)?;
            if source.kind != kind {
                return Err(Error::SourceChanged);
            }
            tx.execute(
                "UPDATE asset_version SET locator=?,mtime_ms=?,availability='online' WHERE id=?",
                params![source.path, source.mtime, version],
            )
            .map_err(sql)?;
            id.to_owned()
        } else {
            if !keep
                && tx
                    .query_row(
                        "SELECT EXISTS(SELECT 1 FROM asset_version WHERE fingerprint=?)",
                        [&source.hash],
                        |r| r.get::<_, bool>(0),
                    )
                    .map_err(sql)?
            {
                return Err(Error::DuplicateContent);
            }
            let id = Uuid::new_v4().to_string();
            source.insert(&tx, &id, &Uuid::new_v4().to_string())?;
            id
        };
        tx.execute("UPDATE project SET updated_ms=?", [now()?])
            .map_err(sql)?;
        tx.commit().map_err(sql)?;
        self.sync_sources(session)?;
        Ok(id)
    }
    pub fn remove_asset(&mut self, session: &str, id: &str) -> Result<()> {
        let tx = self
            .current(session)?
            .db
            .transaction_with_behavior(TransactionBehavior::Immediate)
            .map_err(sql)?;
        let used=tx.query_row("SELECT EXISTS(
            SELECT 1 FROM clip c JOIN asset_version v ON v.id=c.version_id WHERE v.asset_id=?1
            UNION ALL
            SELECT 1 FROM draft d,json_each(d.payload,'$.timeline.tracks') t,json_each(t.value,'$.clips') c
            JOIN asset_version v ON v.id=json_extract(c.value,'$.media.version') WHERE v.asset_id=?1
        )",[id],|r|r.get::<_,bool>(0)).map_err(sql)?;
        if used {
            return Err(Error::AssetInUse);
        }
        if tx
            .execute("UPDATE asset SET current_id=NULL WHERE id=?", [id])
            .map_err(sql)?
            != 1
        {
            return Err(Error::InvalidInput);
        }
        tx.execute("DELETE FROM stream WHERE version_id IN (SELECT id FROM asset_version WHERE asset_id=?)",[id]).map_err(sql)?;
        tx.execute("DELETE FROM asset_version WHERE asset_id=?", [id])
            .map_err(sql)?;
        tx.execute("DELETE FROM asset WHERE id=?", [id])
            .map_err(sql)?;
        tx.execute("UPDATE project SET updated_ms=?", [now()?])
            .map_err(sql)?;
        tx.commit().map_err(sql)?;
        self.sync_sources(session)
    }
    pub fn sync_sources(&mut self, session: &str) -> Result<()> {
        let entry = self.current(session)?.snapshot.entry.clone();
        let sync = || -> Result<()> {
            self.register(&entry)?;
            let mut catalog = self.catalog()?;
            let tx = catalog.transaction().map_err(sql)?;
            tx.execute(
                "DELETE FROM external_use WHERE project_id=?",
                [&entry.project.id],
            )
            .map_err(sql)?;
            let db = &self.active.as_ref().ok_or(Error::StaleSession)?.db;
            let mut stmt = db
                .prepare("SELECT asset_id,locator FROM asset_version WHERE ownership='external'")
                .map_err(sql)?;
            let mut rows = stmt.query([]).map_err(sql)?;
            while let Some(row) = rows.next().map_err(sql)? {
                tx.execute(
                    "INSERT INTO external_use VALUES(?,?,?,?)",
                    params![
                        entry.project.id,
                        row.get::<_, String>(0).map_err(sql)?,
                        row.get::<_, String>(1).map_err(sql)?,
                        now()?
                    ],
                )
                .map_err(sql)?;
            }
            tx.commit().map_err(sql)
        };
        let pending = sync().is_err();
        self.current(session)?.snapshot.catalog_pending = pending;
        Ok(())
    }
}
