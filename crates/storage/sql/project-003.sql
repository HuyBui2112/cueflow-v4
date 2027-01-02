CREATE TABLE document (
  id TEXT NOT NULL,
  folder_id TEXT REFERENCES folder(id),
  kind TEXT NOT NULL,
  title TEXT NOT NULL,
  created_ms INTEGER NOT NULL,
  PRIMARY KEY (id),
  CHECK (kind IN ('timeline','subtitle','story','workflow'))
) STRICT;

CREATE TABLE tag_link (
  tag_id TEXT NOT NULL REFERENCES tag(id),
  asset_id TEXT REFERENCES asset(id),
  document_id TEXT REFERENCES document(id),
  CHECK ((document_id IS NULL) <> (asset_id IS NULL)),
  UNIQUE (tag_id,asset_id),
  UNIQUE (tag_id,document_id)
) STRICT;

CREATE TABLE revision (
  id TEXT NOT NULL,
  document_id TEXT NOT NULL REFERENCES document(id),
  parent_id TEXT,
  author TEXT NOT NULL,
  reason TEXT NOT NULL,
  created_ms INTEGER NOT NULL,
  sealed INTEGER NOT NULL CHECK (sealed IN (0,1)),
  settings TEXT NOT NULL CHECK (json_valid(settings)),
  PRIMARY KEY (id),
  UNIQUE (document_id,id),
  FOREIGN KEY (document_id,parent_id) REFERENCES revision(document_id,id),
  CHECK (id<>parent_id)
) STRICT;

CREATE TABLE branch (
  id TEXT NOT NULL,
  document_id TEXT NOT NULL REFERENCES document(id),
  name TEXT NOT NULL,
  base_id TEXT,
  head_id TEXT,
  is_main INTEGER NOT NULL CHECK (is_main IN (0,1)),
  PRIMARY KEY (id),
  UNIQUE (document_id,name),
  FOREIGN KEY (document_id,base_id) REFERENCES revision(document_id,id),
  FOREIGN KEY (document_id,head_id) REFERENCES revision(document_id,id)
) STRICT;

CREATE TABLE draft (
  branch_id TEXT NOT NULL REFERENCES branch(id),
  base_id TEXT REFERENCES revision(id),
  generation INTEGER NOT NULL,
  payload TEXT NOT NULL CHECK (json_valid(payload)),
  updated_ms INTEGER NOT NULL,
  PRIMARY KEY (branch_id),
  CHECK (generation>=0)
) STRICT;


CREATE UNIQUE INDEX one_main ON branch(document_id) WHERE is_main=1;
CREATE INDEX revision_history ON revision(document_id,created_ms);
CREATE TRIGGER head_sealed BEFORE UPDATE OF head_id ON branch
WHEN NEW.head_id IS NOT NULL AND NOT EXISTS
 (SELECT 1 FROM revision WHERE id=NEW.head_id AND document_id=NEW.document_id AND sealed=1)
BEGIN SELECT RAISE(ABORT,'unsealed head'); END;
CREATE TRIGGER branch_start BEFORE INSERT ON branch
WHEN NEW.head_id IS NOT NULL AND NOT EXISTS
 (SELECT 1 FROM revision WHERE id=NEW.head_id AND document_id=NEW.document_id AND sealed=1)
BEGIN SELECT RAISE(ABORT,'unsealed head'); END;
CREATE TRIGGER revision_start BEFORE INSERT ON revision
WHEN NEW.sealed<>0
BEGIN SELECT RAISE(ABORT,'start open'); END;
CREATE TRIGGER revision_once BEFORE UPDATE ON revision
WHEN OLD.sealed=1 OR NEW.id<>OLD.id OR NEW.document_id<>OLD.document_id
BEGIN SELECT RAISE(ABORT,'immutable revision'); END;
CREATE TRIGGER revision_keep BEFORE DELETE ON revision
WHEN OLD.sealed=1
BEGIN SELECT RAISE(ABORT,'immutable revision'); END;
CREATE TRIGGER draft_owner BEFORE INSERT ON draft
WHEN NEW.base_id IS NOT (SELECT head_id FROM branch WHERE id=NEW.branch_id) OR NEW.base_id IS NOT NULL AND
 (SELECT document_id FROM revision WHERE id=NEW.base_id)<>(SELECT document_id FROM branch WHERE id=NEW.branch_id)
BEGIN SELECT RAISE(ABORT,'draft owner'); END;
CREATE TRIGGER draft_next BEFORE UPDATE ON draft
WHEN NEW.branch_id<>OLD.branch_id OR NEW.generation<=OLD.generation OR
 NEW.base_id IS NOT (SELECT head_id FROM branch WHERE id=NEW.branch_id) OR
 (SELECT document_id FROM revision WHERE id=NEW.base_id)<>(SELECT document_id FROM branch WHERE id=NEW.branch_id)
BEGIN SELECT RAISE(ABORT,'draft conflict'); END;
