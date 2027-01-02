CREATE TABLE external_use (
  project_id TEXT NOT NULL REFERENCES registry(id),
  asset_key TEXT NOT NULL,
  locator TEXT NOT NULL,
  seen_ms INTEGER NOT NULL,
  PRIMARY KEY (project_id,asset_key)
) STRICT;

CREATE INDEX uses_by_location ON external_use(locator);
CREATE INDEX recent_projects ON registry(pinned DESC, opened_ms DESC);
