CREATE TABLE folder (
  id TEXT NOT NULL,
  parent_id TEXT REFERENCES folder(id),
  name TEXT NOT NULL,
  PRIMARY KEY (id),
  CHECK (id<>parent_id)
) STRICT;

CREATE TABLE tag (
  id TEXT NOT NULL,
  name TEXT NOT NULL,
  PRIMARY KEY (id),
  UNIQUE (name)
) STRICT;

CREATE TABLE asset (
  id TEXT NOT NULL,
  folder_id TEXT REFERENCES folder(id),
  name TEXT NOT NULL,
  kind TEXT NOT NULL,
  category TEXT,
  current_id TEXT,
  PRIMARY KEY (id),
  CHECK (kind IN ('video','audio','image','srt')),
  FOREIGN KEY (id,current_id) REFERENCES asset_version(asset_id,id)
) STRICT;

CREATE TABLE asset_version (
  id TEXT NOT NULL,
  asset_id TEXT NOT NULL REFERENCES asset(id),
  locator TEXT NOT NULL,
  fingerprint TEXT,
  size_bytes INTEGER,
  mtime_ms INTEGER,
  duration_us INTEGER,
  origin TEXT NOT NULL,
  ownership TEXT NOT NULL,
  retention TEXT NOT NULL,
  availability TEXT NOT NULL,
  created_ms INTEGER NOT NULL,
  PRIMARY KEY (id),
  CHECK (size_bytes>=0),
  CHECK (duration_us>=0),
  CHECK (origin IN ('imported','generated','exported')),
  CHECK (ownership IN ('external','managed')),
  CHECK (retention IN ('protected','retained','regenerable')),
  CHECK (availability IN ('online','offline','changed','unknown')),
  UNIQUE (asset_id,id),
  CHECK (ownership='managed' OR retention='protected'),
  CHECK (origin='generated' OR (ownership='external' AND retention='protected'))
) STRICT;

CREATE TABLE stream (
  version_id TEXT NOT NULL REFERENCES asset_version(id),
  idx INTEGER NOT NULL,
  kind TEXT NOT NULL,
  codec TEXT,
  tb_num INTEGER NOT NULL,
  tb_den INTEGER NOT NULL,
  first_pts INTEGER,
  metadata TEXT NOT NULL CHECK (json_valid(metadata)),
  PRIMARY KEY (version_id,idx),
  CHECK (idx>=0),
  CHECK (tb_num>0),
  CHECK (tb_den>0)
) STRICT;

CREATE TABLE source_group (
  id TEXT NOT NULL,
  original_id TEXT NOT NULL REFERENCES asset_version(id),
  name TEXT NOT NULL,
  PRIMARY KEY (id)
) STRICT;

CREATE TABLE source_default (
  group_id TEXT NOT NULL REFERENCES source_group(id),
  role TEXT NOT NULL,
  version_id TEXT NOT NULL,
  stream_idx INTEGER NOT NULL,
  offset_us INTEGER NOT NULL,
  PRIMARY KEY (group_id,role),
  FOREIGN KEY (version_id,stream_idx) REFERENCES stream(version_id,idx)
) STRICT;


CREATE TABLE file_operation (
  id TEXT NOT NULL,
  kind TEXT NOT NULL,
  locator TEXT NOT NULL,
  staging TEXT NOT NULL,
  fingerprint TEXT,
  state TEXT NOT NULL,
  created_ms INTEGER NOT NULL,
  PRIMARY KEY (id),
  CHECK (state IN ('planned','writing','verified','failed'))
) STRICT;
ALTER TABLE project ADD COLUMN cover_id TEXT REFERENCES asset(id);
CREATE INDEX fingerprints ON asset_version(fingerprint);
CREATE UNIQUE INDEX source_locator ON asset_version(locator) WHERE origin='imported';
CREATE TRIGGER version_identity BEFORE UPDATE OF id,asset_id,origin,ownership,fingerprint ON asset_version
WHEN NEW.id<>OLD.id OR NEW.asset_id<>OLD.asset_id OR NEW.origin<>OLD.origin OR NEW.ownership<>OLD.ownership
 OR (OLD.fingerprint IS NOT NULL AND NEW.fingerprint IS NOT OLD.fingerprint)
BEGIN SELECT RAISE(ABORT,'replace requires new version'); END;
