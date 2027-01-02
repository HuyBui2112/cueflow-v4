use super::*;
use cueflow_core::{DocumentChange, document_title};
use rusqlite::OptionalExtension;
use serde::Serialize;

#[derive(Serialize, Debug)]
#[serde(rename_all = "camelCase")]
pub struct WorkingCopy {
    pub document: String,
    pub title: String,
    pub kind: String,
    pub branch: String,
    pub name: String,
    pub head: String,
    pub generation: String,
    pub notes: String,
    pub dirty: bool,
    pub updated_ms: i64,
}
#[derive(Serialize, Debug)]
#[serde(rename_all = "camelCase")]
pub struct Revision {
    pub id: String,
    pub reason: String,
    pub created_ms: i64,
    pub notes: String,
}
const COPIES: &str = "SELECT d.id,d.title,d.kind,b.id,b.name,b.head_id,w.generation,
 json_extract(w.payload,'$.notes'),w.payload<>r.settings,w.updated_ms
 FROM document d JOIN branch b ON b.document_id=d.id
 JOIN draft w ON w.branch_id=b.id AND w.base_id=b.head_id
 JOIN revision r ON r.id=b.head_id AND r.sealed=1";
fn copy_row(r: &rusqlite::Row<'_>) -> rusqlite::Result<WorkingCopy> {
    Ok(WorkingCopy {
        document: r.get(0)?,
        title: r.get(1)?,
        kind: r.get(2)?,
        branch: r.get(3)?,
        name: r.get(4)?,
        head: r.get(5)?,
        generation: r.get::<_, i64>(6)?.to_string(),
        notes: r.get(7)?,
        dirty: r.get(8)?,
        updated_ms: r.get(9)?,
    })
}
fn read(db: &Connection, branch: &str) -> Result<WorkingCopy> {
    db.query_row(&format!("{COPIES} WHERE b.id=?"), [branch], copy_row)
        .optional()
        .map_err(sql)?
        .ok_or(Error::DraftConflict)
}
fn payload(notes: &str) -> String {
    serde_json::json!({"version":1,"notes":notes}).to_string()
}
fn seal(
    db: &Connection,
    doc: &str,
    parent: Option<&str>,
    reason: &str,
    body: &str,
) -> Result<String> {
    let id = Uuid::new_v4().to_string();
    db.execute(
        "INSERT INTO revision(id,document_id,parent_id,author,reason,created_ms,sealed,settings)
 VALUES(?,?,?,'local',?,?,0,?)",
        params![id, doc, parent, reason, now()?, body],
    )
    .map_err(sql)?;
    db.execute("UPDATE revision SET sealed=1 WHERE id=?", [&id])
        .map_err(sql)?;
    Ok(id)
}
fn branch(
    db: &Connection,
    doc: &str,
    name: &str,
    head: &str,
    main: bool,
    body: &str,
) -> Result<String> {
    if db
        .query_row(
            "SELECT EXISTS(SELECT 1 FROM branch WHERE document_id=? AND name=?)",
            params![doc, name],
            |r| r.get::<_, bool>(0),
        )
        .map_err(sql)?
    {
        return Err(Error::AlreadyExists);
    }
    let id = Uuid::new_v4().to_string();
    db.execute(
        "INSERT INTO branch(id,document_id,name,base_id,head_id,is_main) VALUES(?1,?2,?3,?4,?4,?5)",
        params![id, doc, name, head, main],
    )
    .map_err(sql)?;
    db.execute(
        "INSERT INTO draft(branch_id,base_id,generation,payload,updated_ms) VALUES(?,?,0,?,?)",
        params![id, head, body, now()?],
    )
    .map_err(sql)?;
    Ok(id)
}
fn finish(tx: rusqlite::Transaction<'_>, id: &str) -> Result<WorkingCopy> {
    tx.execute("UPDATE project SET updated_ms=?", [now()?])
        .map_err(sql)?;
    let saved = read(&tx, id)?;
    tx.commit().map_err(sql)?;
    Ok(saved)
}
const LINEAGE: &str = "WITH RECURSIVE lineage(id,parent_id,reason,created_ms,settings,depth) AS (
 SELECT r.id,r.parent_id,r.reason,r.created_ms,r.settings,0 FROM revision r
 JOIN branch b ON b.head_id=r.id WHERE b.id=?1 AND r.sealed=1
 UNION ALL
 SELECT r.id,r.parent_id,r.reason,r.created_ms,r.settings,l.depth+1
 FROM revision r JOIN lineage l ON r.id=l.parent_id WHERE r.sealed=1
 )";
// Never hide a missing working copy by silently dropping it from an inner join.
pub(super) fn verify_working_copies(db: &Connection) -> Result<()> {
    let invalid = db
        .query_row(
            "SELECT EXISTS(
       SELECT 1 FROM document d WHERE NOT EXISTS(
          SELECT 1 FROM branch b WHERE b.document_id=d.id AND b.is_main=1)
       UNION ALL
       SELECT 1 FROM branch b LEFT JOIN draft w ON w.branch_id=b.id
       LEFT JOIN revision r ON r.id=b.head_id
       WHERE w.branch_id IS NULL OR r.sealed IS NOT 1 OR w.base_id IS NOT b.head_id
          OR json_type(w.payload,'$.notes') IS NOT 'text'
          OR json_extract(w.payload,'$.version') IS NOT 1
       UNION ALL
       SELECT 1 FROM revision WHERE sealed<>1 OR json_type(settings,'$.notes') IS NOT 'text'
          OR json_extract(settings,'$.version') IS NOT 1
    )",
            [],
            |row| row.get::<_, bool>(0),
        )
        .map_err(sql)?;
    if invalid {
        return Err(Error::Corrupt);
    }
    Ok(())
}

impl Store {
    pub fn documents(&mut self, session: &str) -> Result<Vec<WorkingCopy>> {
        let db = &self.current(session)?.db;
        let mut q = db
            .prepare(&format!(
                "{COPIES} ORDER BY d.created_ms DESC,d.id,b.is_main DESC,b.name"
            ))
            .map_err(sql)?;
        q.query_map([], copy_row)
            .map_err(sql)?
            .collect::<rusqlite::Result<Vec<_>>>()
            .map_err(sql)
    }
    pub fn create_document(
        &mut self,
        session: &str,
        kind: &str,
        title: &str,
    ) -> Result<WorkingCopy> {
        let title = document_title(kind, title)?;
        let tx = self
            .current(session)?
            .db
            .transaction_with_behavior(TransactionBehavior::Immediate)
            .map_err(sql)?;
        let doc = Uuid::new_v4().to_string();
        tx.execute(
            "INSERT INTO document(id,kind,title,created_ms) VALUES(?,?,?,?)",
            params![doc, kind, title, now()?],
        )
        .map_err(sql)?;
        let body = payload("");
        let head = seal(&tx, &doc, None, "create", &body)?;
        let id = branch(&tx, &doc, "main", &head, true, &body)?;
        finish(tx, &id)
    }
    pub fn history(&mut self, session: &str, id: &str) -> Result<Vec<Revision>> {
        let db = &self.current(session)?.db;
        let mut q=db.prepare(&format!("{LINEAGE} SELECT id,reason,created_ms,json_extract(settings,'$.notes') FROM lineage ORDER BY depth")).map_err(sql)?;
        q.query_map([id], |r| {
            Ok(Revision {
                id: r.get(0)?,
                reason: r.get(1)?,
                created_ms: r.get(2)?,
                notes: r.get(3)?,
            })
        })
        .map_err(sql)?
        .collect::<rusqlite::Result<Vec<_>>>()
        .map_err(sql)
    }
    pub fn edit_document(
        &mut self,
        session: &str,
        id: &str,
        expected_head: &str,
        generation: &str,
        change: DocumentChange,
    ) -> Result<WorkingCopy> {
        let tx = self
            .current(session)?
            .db
            .transaction_with_behavior(TransactionBehavior::Immediate)
            .map_err(sql)?;
        let current = read(&tx, id)?;
        if current.head != expected_head || current.generation != generation {
            return Err(Error::DraftConflict);
        }
        let mut body = payload(&current.notes);
        let mut head = current.head.clone();
        match change {
            DocumentChange::SaveDraft(notes) => {
                body = payload(&notes);
            }
            DocumentChange::Fork(name) => {
                let fork = branch(
                    &tx,
                    &current.document,
                    project_title(&name)?,
                    &head,
                    false,
                    &body,
                )?;
                return finish(tx, &fork);
            }
            DocumentChange::Checkpoint => {
                if !current.dirty {
                    return Ok(current);
                }
                head = seal(&tx, &current.document, Some(&head), "checkpoint", &body)?;
            }
            DocumentChange::Restore(source) => {
                let restored: String = tx
                    .query_row(
                        &format!("{LINEAGE} SELECT settings FROM lineage WHERE id=?2"),
                        params![id, source],
                        |r| r.get(0),
                    )
                    .optional()
                    .map_err(sql)?
                    .ok_or(Error::InvalidInput)?;
                if current.dirty {
                    head = seal(&tx, &current.document, Some(&head), "before_restore", &body)?;
                }
                body = restored;
                head = seal(
                    &tx,
                    &current.document,
                    Some(&head),
                    &format!("restore:{source}"),
                    &body,
                )?;
            }
        }
        if head != current.head
            && tx
                .execute(
                    "UPDATE branch SET head_id=? WHERE id=? AND head_id=?",
                    params![head, id, expected_head],
                )
                .map_err(sql)?
                != 1
        {
            return Err(Error::DraftConflict);
        }
        if tx
            .execute(
                "UPDATE draft SET base_id=?,generation=generation+1,payload=?,updated_ms=?
 WHERE branch_id=? AND base_id=? AND generation=?",
                params![head, body, now()?, id, expected_head, generation],
            )
            .map_err(sql)?
            != 1
        {
            return Err(Error::DraftConflict);
        }
        finish(tx, id)
    }
}
