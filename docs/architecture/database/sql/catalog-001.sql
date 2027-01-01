-- CueFlow V4 · Danh mục cục bộ · Bản thử thiết kế, chỉ chạy trên tệp mới.
PRAGMA foreign_keys = ON;
BEGIN IMMEDIATE;
PRAGMA application_id = 0x43463443;

-- Danh mục máy
CREATE TABLE registry (
  id TEXT NOT NULL,
  location TEXT NOT NULL,
  title TEXT NOT NULL,
  state TEXT NOT NULL,
  pinned INTEGER NOT NULL CHECK (pinned IN (0,1)),
  opened_ms INTEGER,
  PRIMARY KEY (id),
  CHECK (state IN ('ready','offline','conflict','creating')),
  UNIQUE (location)
) STRICT;

CREATE TABLE local_view (
  project_id TEXT NOT NULL REFERENCES registry(id),
  user_id TEXT NOT NULL,
  context TEXT NOT NULL,
  settings TEXT NOT NULL CHECK (json_valid(settings)),
  PRIMARY KEY (project_id,user_id,context)
) STRICT;

CREATE TABLE external_use (
  project_id TEXT NOT NULL REFERENCES registry(id),
  asset_key TEXT NOT NULL,
  locator TEXT NOT NULL,
  seen_ms INTEGER NOT NULL,
  PRIMARY KEY (project_id,asset_key)
) STRICT;

CREATE INDEX uses_by_location ON external_use(locator);
CREATE INDEX recent_projects ON registry(pinned DESC, opened_ms DESC);
PRAGMA user_version = 1;
COMMIT;
