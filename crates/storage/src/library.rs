use super::*;

impl Entry {
    fn reader(&self) -> Result<Connection> {
        let path = self.folder.join("project.db");
        if !fs::symlink_metadata(&path).map_err(io_error)?.is_file() {
            return Err(Error::Offline);
        }
        let db =
            Connection::open_with_flags(path, OpenFlags::SQLITE_OPEN_READ_ONLY).map_err(sql)?;
        db.execute_batch("PRAGMA trusted_schema=OFF").map_err(sql)?;
        let id: String = db
            .query_row("SELECT id FROM project", [], |r| r.get(0))
            .map_err(sql)?;
        if id != self.project.id {
            return Err(Error::IdentityConflict);
        }
        Ok(db)
    }
    pub fn timeline_count(&self) -> Result<u32> {
        self.reader()?
            .query_row(
                "SELECT count(*) FROM document WHERE kind='timeline'",
                [],
                |r| r.get(0),
            )
            .map_err(sql)
    }
    pub fn cover(&self, index: u8) -> Result<(File, PathBuf, u64)> {
        if index > 3 {
            return Err(Error::InvalidInput);
        }
        let db = self.reader()?;
        let mut stmt = db
            .prepare(
                "SELECT v.id, coalesce(v.duration_us,0) FROM asset a
             JOIN asset_version v ON v.id=a.current_id AND v.asset_id=a.id
             WHERE a.kind IN ('video','image') AND v.availability='online'
             AND v.ownership='external' ORDER BY v.created_ms,v.id LIMIT 4",
            )
            .map_err(sql)?;
        let rows = stmt
            .query_map([], |r| Ok((r.get::<_, String>(0)?, r.get::<_, i64>(1)?)))
            .map_err(sql)?
            .collect::<rusqlite::Result<Vec<_>>>()
            .map_err(sql)?;
        if rows.is_empty() {
            return Err(Error::Offline);
        }
        let (version, duration) = &rows[index as usize % rows.len()];
        let (file, path) = Store::checked_source(&db, version)?;
        Ok((
            file,
            path,
            duration.unsigned_abs() / 8 * (2 * u64::from(index) + 1),
        ))
    }
}

impl Store {
    pub fn registered(&self, id: &str) -> Result<Entry> {
        self.list()?
            .into_iter()
            .find(|e| e.project.id == id)
            .ok_or(Error::Offline)
    }
    pub fn forget(&self, id: &str) -> Result<()> {
        if self.active.is_some() {
            return Err(Error::ProjectBusy);
        }
        let mut db = self.catalog()?;
        let tx = db.transaction().map_err(sql)?;
        tx.execute("DELETE FROM external_use WHERE project_id=?", [id])
            .map_err(sql)?;
        tx.execute("DELETE FROM local_view WHERE project_id=?", [id])
            .map_err(sql)?;
        tx.execute("DELETE FROM registry WHERE id=?", [id])
            .map_err(sql)?;
        tx.commit().map_err(sql)
    }
    pub fn change_registered(&mut self, id: &str, title: &str, duplicate: bool) -> Result<()> {
        let title = project_title(title)?;
        let entry = self.registered(id)?;
        let session = self.open(&entry.folder, Some(id))?.session;
        let result = if duplicate {
            self.clone_database(&session, title)
        } else {
            self.rename(&session, title).and_then(|s| {
                if s.catalog_pending {
                    Err(Error::Storage)
                } else {
                    Ok(None)
                }
            })
        };
        self.close(&session)?;
        if let Some((folder, new_id)) = result? {
            let copy = self.open(&folder, Some(&new_id))?;
            self.close(&copy.session)?;
            if copy.catalog_pending {
                return Err(Error::Storage);
            }
        }
        Ok(())
    }
    fn clone_database(&mut self, session: &str, title: &str) -> Result<Option<(PathBuf, String)>> {
        let active = self.current(session)?;
        let parent = active
            .snapshot
            .entry
            .folder
            .parent()
            .ok_or(Error::InvalidInput)?;
        let id = Uuid::new_v4().to_string();
        let tmp = parent.join(format!(".{id}.creating"));
        let folder = parent.join(format!("CueFlow-{id}"));
        fs::create_dir(&tmp).map_err(io_error)?;
        let path = tmp.join("project.db");
        let result = (|| {
            active
                .db
                .backup("main", &path, None::<fn(rusqlite::backup::Progress)>)
                .map_err(sql)?;
            let db = connect(&path, PROJECT, false)?;
            db.execute(
                "UPDATE project SET id=?1,title=?2,created_ms=?3,updated_ms=?3",
                params![id, title, now()?],
            )
            .map_err(sql)?;
            drop(db);
            fs::rename(&tmp, &folder).map_err(io_error)
        })();
        if result.is_err() {
            let _ = fs::remove_file(path);
            let _ = fs::remove_dir(tmp);
        }
        result?;
        Ok(Some((folder, id)))
    }
}
