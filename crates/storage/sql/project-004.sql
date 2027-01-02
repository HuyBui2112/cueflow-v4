CREATE TABLE track (
  rev TEXT NOT NULL REFERENCES revision(id),
  id TEXT NOT NULL,
  role TEXT NOT NULL,
  position INTEGER NOT NULL,
  name TEXT NOT NULL,
  locked INTEGER NOT NULL CHECK (locked IN (0,1)),
  hidden INTEGER NOT NULL CHECK (hidden IN (0,1)),
  muted INTEGER NOT NULL CHECK (muted IN (0,1)),
  settings TEXT NOT NULL CHECK (json_valid(settings)),
  PRIMARY KEY (rev,id),
  CHECK (role IN ('video','audio','text','ocr','asr','visual','voice')),
  CHECK (position>=0),
  UNIQUE (rev,position)
) STRICT;

CREATE TABLE clip (
  rev TEXT NOT NULL REFERENCES revision(id),
  id TEXT NOT NULL,
  track_id TEXT NOT NULL,
  kind TEXT NOT NULL,
  version_id TEXT REFERENCES asset_version(id),
  source_rev TEXT REFERENCES revision(id),
  start_n INTEGER NOT NULL,
  start_d INTEGER NOT NULL,
  length_n INTEGER NOT NULL,
  length_d INTEGER NOT NULL,
  range_data TEXT CHECK (json_valid(range_data)),
  speed_ppm INTEGER,
  settings TEXT NOT NULL CHECK (json_valid(settings)),
  PRIMARY KEY (rev,id),
  CHECK (kind IN ('media','image','nested','visual','text')),
  CHECK (start_n>=0),
  CHECK (start_d>0),
  CHECK (length_n>0),
  CHECK (length_d>0),
  CHECK (speed_ppm>0),
  FOREIGN KEY (rev,track_id) REFERENCES track(rev,id),
  CHECK ((kind IN ('media','image') AND version_id IS NOT NULL AND source_rev IS NULL) OR (kind IN ('nested','visual') AND version_id IS NULL AND source_rev IS NOT NULL) OR (kind='text' AND version_id IS NULL AND source_rev IS NULL)),
  CHECK (kind NOT IN ('media','nested','visual') OR range_data IS NOT NULL)
) STRICT;

CREATE TABLE binding (
  rev TEXT NOT NULL REFERENCES revision(id),
  clip_id TEXT NOT NULL,
  role TEXT NOT NULL,
  version_id TEXT NOT NULL,
  stream_idx INTEGER NOT NULL,
  offset_us INTEGER NOT NULL,
  PRIMARY KEY (rev,clip_id,role),
  FOREIGN KEY (version_id,stream_idx) REFERENCES stream(version_id,idx),
  FOREIGN KEY (rev,clip_id) REFERENCES clip(rev,id)
) STRICT;

CREATE TABLE effect (
  rev TEXT NOT NULL REFERENCES revision(id),
  id TEXT NOT NULL,
  clip_id TEXT NOT NULL,
  position INTEGER NOT NULL,
  kind TEXT NOT NULL,
  implementation TEXT NOT NULL,
  enabled INTEGER NOT NULL CHECK (enabled IN (0,1)),
  parameters TEXT NOT NULL CHECK (json_valid(parameters)),
  PRIMARY KEY (rev,id),
  CHECK (position>=0),
  FOREIGN KEY (rev,clip_id) REFERENCES clip(rev,id),
  UNIQUE (rev,clip_id,position)
) STRICT;

CREATE TABLE keyframe (
  rev TEXT NOT NULL REFERENCES revision(id),
  effect_id TEXT NOT NULL,
  property TEXT NOT NULL,
  time_n INTEGER NOT NULL,
  time_d INTEGER NOT NULL,
  value_json TEXT NOT NULL CHECK (json_valid(value_json)),
  interpolation TEXT NOT NULL,
  PRIMARY KEY (rev,effect_id,property,time_n,time_d),
  CHECK (time_n>=0),
  CHECK (time_d>0),
  FOREIGN KEY (rev,effect_id) REFERENCES effect(rev,id)
) STRICT;

CREATE TABLE transition (
  rev TEXT NOT NULL REFERENCES revision(id),
  left_id TEXT NOT NULL,
  right_id TEXT NOT NULL,
  kind TEXT NOT NULL,
  before_us INTEGER NOT NULL,
  after_us INTEGER NOT NULL,
  parameters TEXT NOT NULL CHECK (json_valid(parameters)),
  PRIMARY KEY (rev,left_id,right_id),
  CHECK (before_us>=0),
  CHECK (after_us>=0),
  FOREIGN KEY (rev,left_id) REFERENCES clip(rev,id),
  FOREIGN KEY (rev,right_id) REFERENCES clip(rev,id),
  CHECK (left_id<>right_id AND (before_us>0 OR after_us>0))
) STRICT;

CREATE TABLE dependency (
  rev TEXT NOT NULL REFERENCES revision(id),
  id TEXT NOT NULL,
  purpose TEXT NOT NULL,
  source_rev TEXT REFERENCES revision(id),
  version_id TEXT REFERENCES asset_version(id),
  scope TEXT NOT NULL CHECK (json_valid(scope)),
  PRIMARY KEY (rev,id),
  CHECK (purpose IN ('timing','visual','audio','text','context','presentation','provenance')),
  CHECK ((source_rev IS NULL) <> (version_id IS NULL))
) STRICT;

CREATE TABLE path_hop (
  rev TEXT NOT NULL REFERENCES revision(id),
  dependency_id TEXT NOT NULL,
  position INTEGER NOT NULL,
  clip_rev TEXT NOT NULL REFERENCES revision(id),
  clip_id TEXT NOT NULL,
  mapping TEXT NOT NULL CHECK (json_valid(mapping)),
  PRIMARY KEY (rev,dependency_id,position),
  CHECK (position>=0),
  FOREIGN KEY (rev,dependency_id) REFERENCES dependency(rev,id),
  FOREIGN KEY (clip_rev,clip_id) REFERENCES clip(rev,id)
) STRICT;

CREATE TABLE note (
  rev TEXT NOT NULL REFERENCES revision(id),
  id TEXT NOT NULL,
  kind TEXT NOT NULL,
  anchor TEXT NOT NULL,
  clip_id TEXT,
  start_us INTEGER NOT NULL,
  end_us INTEGER,
  body TEXT NOT NULL,
  author TEXT NOT NULL,
  PRIMARY KEY (rev,id),
  CHECK (kind IN ('marker','annotation')),
  CHECK (anchor IN ('timeline','clip')),
  CHECK (start_us>=0),
  FOREIGN KEY (rev,clip_id) REFERENCES clip(rev,id),
  CHECK ((anchor='clip')=(clip_id IS NOT NULL)),
  CHECK (kind<>'marker' OR end_us IS NULL),
  CHECK (end_us>start_us)
) STRICT;
CREATE INDEX clip_asset ON clip(version_id);
CREATE INDEX clip_source ON clip(source_rev);
CREATE INDEX binding_source ON binding(version_id,stream_idx);
CREATE INDEX dependency_revision ON dependency(source_rev,purpose);
CREATE INDEX dependency_asset ON dependency(version_id,purpose);
CREATE INDEX reverse_path ON path_hop(clip_rev,clip_id);
CREATE TRIGGER track_insert_sealed BEFORE INSERT ON track
WHEN (SELECT sealed FROM revision WHERE id=NEW.rev)=1
BEGIN SELECT RAISE(ABORT, 'sealed revision'); END;
CREATE TRIGGER track_update_sealed BEFORE UPDATE ON track
WHEN (SELECT sealed FROM revision WHERE id=OLD.rev)=1 OR (SELECT sealed FROM revision WHERE id=NEW.rev)=1
BEGIN SELECT RAISE(ABORT, 'sealed revision'); END;
CREATE TRIGGER track_delete_sealed BEFORE DELETE ON track
WHEN (SELECT sealed FROM revision WHERE id=OLD.rev)=1
BEGIN SELECT RAISE(ABORT, 'sealed revision'); END;
CREATE TRIGGER clip_insert_sealed BEFORE INSERT ON clip
WHEN (SELECT sealed FROM revision WHERE id=NEW.rev)=1
BEGIN SELECT RAISE(ABORT, 'sealed revision'); END;
CREATE TRIGGER clip_update_sealed BEFORE UPDATE ON clip
WHEN (SELECT sealed FROM revision WHERE id=OLD.rev)=1 OR (SELECT sealed FROM revision WHERE id=NEW.rev)=1
BEGIN SELECT RAISE(ABORT, 'sealed revision'); END;
CREATE TRIGGER clip_delete_sealed BEFORE DELETE ON clip
WHEN (SELECT sealed FROM revision WHERE id=OLD.rev)=1
BEGIN SELECT RAISE(ABORT, 'sealed revision'); END;
CREATE TRIGGER binding_insert_sealed BEFORE INSERT ON binding
WHEN (SELECT sealed FROM revision WHERE id=NEW.rev)=1
BEGIN SELECT RAISE(ABORT, 'sealed revision'); END;
CREATE TRIGGER binding_update_sealed BEFORE UPDATE ON binding
WHEN (SELECT sealed FROM revision WHERE id=OLD.rev)=1 OR (SELECT sealed FROM revision WHERE id=NEW.rev)=1
BEGIN SELECT RAISE(ABORT, 'sealed revision'); END;
CREATE TRIGGER binding_delete_sealed BEFORE DELETE ON binding
WHEN (SELECT sealed FROM revision WHERE id=OLD.rev)=1
BEGIN SELECT RAISE(ABORT, 'sealed revision'); END;
CREATE TRIGGER effect_insert_sealed BEFORE INSERT ON effect
WHEN (SELECT sealed FROM revision WHERE id=NEW.rev)=1
BEGIN SELECT RAISE(ABORT, 'sealed revision'); END;
CREATE TRIGGER effect_update_sealed BEFORE UPDATE ON effect
WHEN (SELECT sealed FROM revision WHERE id=OLD.rev)=1 OR (SELECT sealed FROM revision WHERE id=NEW.rev)=1
BEGIN SELECT RAISE(ABORT, 'sealed revision'); END;
CREATE TRIGGER effect_delete_sealed BEFORE DELETE ON effect
WHEN (SELECT sealed FROM revision WHERE id=OLD.rev)=1
BEGIN SELECT RAISE(ABORT, 'sealed revision'); END;
CREATE TRIGGER keyframe_insert_sealed BEFORE INSERT ON keyframe
WHEN (SELECT sealed FROM revision WHERE id=NEW.rev)=1
BEGIN SELECT RAISE(ABORT, 'sealed revision'); END;
CREATE TRIGGER keyframe_update_sealed BEFORE UPDATE ON keyframe
WHEN (SELECT sealed FROM revision WHERE id=OLD.rev)=1 OR (SELECT sealed FROM revision WHERE id=NEW.rev)=1
BEGIN SELECT RAISE(ABORT, 'sealed revision'); END;
CREATE TRIGGER keyframe_delete_sealed BEFORE DELETE ON keyframe
WHEN (SELECT sealed FROM revision WHERE id=OLD.rev)=1
BEGIN SELECT RAISE(ABORT, 'sealed revision'); END;
CREATE TRIGGER transition_insert_sealed BEFORE INSERT ON transition
WHEN (SELECT sealed FROM revision WHERE id=NEW.rev)=1
BEGIN SELECT RAISE(ABORT, 'sealed revision'); END;
CREATE TRIGGER transition_update_sealed BEFORE UPDATE ON transition
WHEN (SELECT sealed FROM revision WHERE id=OLD.rev)=1 OR (SELECT sealed FROM revision WHERE id=NEW.rev)=1
BEGIN SELECT RAISE(ABORT, 'sealed revision'); END;
CREATE TRIGGER transition_delete_sealed BEFORE DELETE ON transition
WHEN (SELECT sealed FROM revision WHERE id=OLD.rev)=1
BEGIN SELECT RAISE(ABORT, 'sealed revision'); END;
CREATE TRIGGER dependency_insert_sealed BEFORE INSERT ON dependency
WHEN (SELECT sealed FROM revision WHERE id=NEW.rev)=1
BEGIN SELECT RAISE(ABORT, 'sealed revision'); END;
CREATE TRIGGER dependency_update_sealed BEFORE UPDATE ON dependency
WHEN (SELECT sealed FROM revision WHERE id=OLD.rev)=1 OR (SELECT sealed FROM revision WHERE id=NEW.rev)=1
BEGIN SELECT RAISE(ABORT, 'sealed revision'); END;
CREATE TRIGGER dependency_delete_sealed BEFORE DELETE ON dependency
WHEN (SELECT sealed FROM revision WHERE id=OLD.rev)=1
BEGIN SELECT RAISE(ABORT, 'sealed revision'); END;
CREATE TRIGGER path_hop_insert_sealed BEFORE INSERT ON path_hop
WHEN (SELECT sealed FROM revision WHERE id=NEW.rev)=1
BEGIN SELECT RAISE(ABORT, 'sealed revision'); END;
CREATE TRIGGER path_hop_update_sealed BEFORE UPDATE ON path_hop
WHEN (SELECT sealed FROM revision WHERE id=OLD.rev)=1 OR (SELECT sealed FROM revision WHERE id=NEW.rev)=1
BEGIN SELECT RAISE(ABORT, 'sealed revision'); END;
CREATE TRIGGER path_hop_delete_sealed BEFORE DELETE ON path_hop
WHEN (SELECT sealed FROM revision WHERE id=OLD.rev)=1
BEGIN SELECT RAISE(ABORT, 'sealed revision'); END;
CREATE TRIGGER note_insert_sealed BEFORE INSERT ON note
WHEN (SELECT sealed FROM revision WHERE id=NEW.rev)=1
BEGIN SELECT RAISE(ABORT, 'sealed revision'); END;
CREATE TRIGGER note_update_sealed BEFORE UPDATE ON note
WHEN (SELECT sealed FROM revision WHERE id=OLD.rev)=1 OR (SELECT sealed FROM revision WHERE id=NEW.rev)=1
BEGIN SELECT RAISE(ABORT, 'sealed revision'); END;
CREATE TRIGGER note_delete_sealed BEFORE DELETE ON note
WHEN (SELECT sealed FROM revision WHERE id=OLD.rev)=1
BEGIN SELECT RAISE(ABORT, 'sealed revision'); END;
