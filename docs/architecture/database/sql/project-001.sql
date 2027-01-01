-- CueFlow V4 · Một Project · Bản thử thiết kế, chỉ chạy trên tệp mới.
PRAGMA foreign_keys = ON;
PRAGMA recursive_triggers = ON;
BEGIN IMMEDIATE;
PRAGMA application_id = 0x43463450;

-- Project và nguồn
CREATE TABLE project (
  id TEXT NOT NULL,
  title TEXT NOT NULL,
  original_title TEXT,
  cover_id TEXT REFERENCES asset(id),
  settings TEXT NOT NULL CHECK (json_valid(settings)),
  created_ms INTEGER NOT NULL,
  updated_ms INTEGER NOT NULL,
  PRIMARY KEY (id)
) STRICT;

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


-- Phiên bản và tài liệu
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


-- Dựng và phụ thuộc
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


-- Câu chuyện và phụ đề
CREATE TABLE story_point (
  rev TEXT NOT NULL REFERENCES revision(id),
  id TEXT NOT NULL,
  position INTEGER NOT NULL,
  label TEXT NOT NULL,
  evidence TEXT NOT NULL CHECK (json_valid(evidence)),
  PRIMARY KEY (rev,id),
  CHECK (position>=0),
  UNIQUE (rev,position)
) STRICT;

CREATE TABLE character (
  rev TEXT NOT NULL REFERENCES revision(id),
  id TEXT NOT NULL,
  label TEXT NOT NULL,
  details TEXT NOT NULL CHECK (json_valid(details)),
  PRIMARY KEY (rev,id)
) STRICT;

CREATE TABLE knowledge_version (
  rev TEXT NOT NULL REFERENCES revision(id),
  id TEXT NOT NULL,
  kind TEXT NOT NULL,
  subject_id TEXT,
  object_id TEXT,
  holder_id TEXT,
  visible_from TEXT,
  visible_until TEXT,
  value_json TEXT NOT NULL CHECK (json_valid(value_json)),
  PRIMARY KEY (rev,id),
  CHECK (kind IN ('fact','belief','awareness','disclosure','identity','alias','relationship','address','glossary')),
  FOREIGN KEY (rev,subject_id) REFERENCES character(rev,id),
  FOREIGN KEY (rev,object_id) REFERENCES character(rev,id),
  FOREIGN KEY (rev,holder_id) REFERENCES character(rev,id),
  FOREIGN KEY (rev,visible_from) REFERENCES story_point(rev,id),
  FOREIGN KEY (rev,visible_until) REFERENCES story_point(rev,id),
  CHECK (kind NOT IN ('belief','awareness') OR holder_id IS NOT NULL)
) STRICT;

CREATE TABLE subtitle_basis (
  rev TEXT NOT NULL REFERENCES revision(id),
  timeline_rev TEXT REFERENCES revision(id),
  scope TEXT NOT NULL CHECK (json_valid(scope)),
  brief TEXT,
  PRIMARY KEY (rev)
) STRICT;

CREATE TABLE capture (
  rev TEXT NOT NULL REFERENCES revision(id),
  id TEXT NOT NULL,
  role TEXT NOT NULL,
  method TEXT NOT NULL,
  version_id TEXT REFERENCES asset_version(id),
  result_id TEXT REFERENCES result(id),
  raw_text TEXT,
  encoding TEXT,
  diagnostics TEXT NOT NULL CHECK (json_valid(diagnostics)),
  PRIMARY KEY (rev,id),
  CHECK (role IN ('ocr','asr')),
  CHECK (method IN ('srt','engine'))
) STRICT;

CREATE TABLE scene (
  rev TEXT NOT NULL REFERENCES revision(id),
  id TEXT NOT NULL,
  story_rev TEXT,
  point_id TEXT,
  start_us INTEGER NOT NULL,
  end_us INTEGER NOT NULL,
  context TEXT NOT NULL CHECK (json_valid(context)),
  PRIMARY KEY (rev,id),
  CHECK (start_us>=0),
  CHECK (end_us>start_us),
  CHECK ((story_rev IS NULL) = (point_id IS NULL)),
  FOREIGN KEY (story_rev,point_id) REFERENCES story_point(rev,id)
) STRICT;

CREATE TABLE turn (
  rev TEXT NOT NULL REFERENCES revision(id),
  id TEXT NOT NULL,
  scene_id TEXT NOT NULL,
  mode TEXT NOT NULL,
  story_rev TEXT,
  point_id TEXT,
  position INTEGER NOT NULL,
  PRIMARY KEY (rev,id),
  CHECK (mode IN ('dialogue','internal','narration','screen')),
  CHECK (position>=0),
  CHECK ((story_rev IS NULL) = (point_id IS NULL)),
  FOREIGN KEY (story_rev,point_id) REFERENCES story_point(rev,id),
  FOREIGN KEY (rev,scene_id) REFERENCES scene(rev,id),
  UNIQUE (rev,scene_id,position)
) STRICT;

CREATE TABLE participant (
  rev TEXT NOT NULL REFERENCES revision(id),
  turn_id TEXT NOT NULL,
  story_rev TEXT NOT NULL,
  character_id TEXT NOT NULL,
  role TEXT NOT NULL,
  PRIMARY KEY (rev,turn_id,role,character_id),
  CHECK (role IN ('speaker','listener','mentioned')),
  FOREIGN KEY (story_rev,character_id) REFERENCES character(rev,id),
  FOREIGN KEY (rev,turn_id) REFERENCES turn(rev,id)
) STRICT;

CREATE TABLE cue (
  rev TEXT NOT NULL REFERENCES revision(id),
  id TEXT NOT NULL,
  track_id TEXT NOT NULL,
  capture_rev TEXT,
  capture_id TEXT,
  turn_id TEXT,
  original_idx INTEGER,
  position INTEGER NOT NULL,
  start_us INTEGER NOT NULL,
  end_us INTEGER NOT NULL,
  body TEXT NOT NULL,
  details TEXT NOT NULL CHECK (json_valid(details)),
  PRIMARY KEY (rev,id),
  CHECK (position>=0),
  CHECK (start_us>=0),
  CHECK (end_us>start_us),
  FOREIGN KEY (rev,track_id) REFERENCES track(rev,id),
  UNIQUE (rev,track_id,position),
  CHECK ((capture_rev IS NULL) = (capture_id IS NULL)),
  FOREIGN KEY (capture_rev,capture_id) REFERENCES capture(rev,id),
  FOREIGN KEY (rev,turn_id) REFERENCES turn(rev,id)
) STRICT;

CREATE TABLE cue_origin (
  rev TEXT NOT NULL REFERENCES revision(id),
  cue_id TEXT NOT NULL,
  origin_rev TEXT NOT NULL,
  origin_id TEXT NOT NULL,
  PRIMARY KEY (rev,cue_id,origin_rev,origin_id),
  FOREIGN KEY (rev,cue_id) REFERENCES cue(rev,id),
  FOREIGN KEY (origin_rev,origin_id) REFERENCES cue(rev,id),
  CHECK (origin_rev<>rev OR cue_id<>origin_id)
) STRICT;

CREATE TABLE evidence (
  rev TEXT NOT NULL REFERENCES revision(id),
  id TEXT NOT NULL,
  cue_id TEXT NOT NULL,
  dependency_id TEXT NOT NULL,
  timeline_range TEXT NOT NULL CHECK (json_valid(timeline_range)),
  source_range TEXT NOT NULL CHECK (json_valid(source_range)),
  observation TEXT NOT NULL,
  PRIMARY KEY (rev,id),
  FOREIGN KEY (rev,cue_id) REFERENCES cue(rev,id),
  FOREIGN KEY (rev,dependency_id) REFERENCES dependency(rev,id)
) STRICT;

CREATE TABLE alignment (
  rev TEXT NOT NULL REFERENCES revision(id),
  id TEXT NOT NULL,
  method TEXT NOT NULL,
  state TEXT NOT NULL,
  PRIMARY KEY (rev,id),
  CHECK (state IN ('unmatched','suggested','confirmed','rejected'))
) STRICT;

CREATE TABLE align_member (
  rev TEXT NOT NULL REFERENCES revision(id),
  alignment_id TEXT NOT NULL,
  cue_id TEXT NOT NULL,
  position INTEGER NOT NULL,
  PRIMARY KEY (rev,alignment_id,cue_id),
  CHECK (position>=0),
  FOREIGN KEY (rev,cue_id) REFERENCES cue(rev,id),
  FOREIGN KEY (rev,alignment_id) REFERENCES alignment(rev,id),
  UNIQUE (rev,alignment_id,position)
) STRICT;

CREATE TABLE translation_unit (
  rev TEXT NOT NULL REFERENCES revision(id),
  id TEXT NOT NULL,
  turn_id TEXT,
  visual_only INTEGER NOT NULL CHECK (visual_only IN (0,1)),
  intent TEXT,
  PRIMARY KEY (rev,id),
  FOREIGN KEY (rev,turn_id) REFERENCES turn(rev,id)
) STRICT;

CREATE TABLE unit_part (
  rev TEXT NOT NULL REFERENCES revision(id),
  id TEXT NOT NULL,
  unit_id TEXT NOT NULL,
  position INTEGER NOT NULL,
  body TEXT NOT NULL,
  PRIMARY KEY (rev,id),
  CHECK (position>=0),
  FOREIGN KEY (rev,unit_id) REFERENCES translation_unit(rev,id),
  UNIQUE (rev,unit_id,position)
) STRICT;

CREATE TABLE part_cue (
  rev TEXT NOT NULL REFERENCES revision(id),
  part_id TEXT NOT NULL,
  cue_id TEXT NOT NULL,
  role TEXT NOT NULL,
  in_cue INTEGER NOT NULL,
  in_part INTEGER NOT NULL,
  PRIMARY KEY (rev,part_id,cue_id,role),
  CHECK (role IN ('source','anchor','visual','voice')),
  CHECK (in_cue>=0),
  CHECK (in_part>=0),
  FOREIGN KEY (rev,cue_id) REFERENCES cue(rev,id),
  FOREIGN KEY (rev,part_id) REFERENCES unit_part(rev,id),
  UNIQUE (rev,cue_id,role,in_cue),
  UNIQUE (rev,part_id,role,in_part)
) STRICT;

CREATE TABLE start_link (
  rev TEXT NOT NULL REFERENCES revision(id),
  voice_id TEXT NOT NULL,
  visual_id TEXT NOT NULL,
  enabled INTEGER NOT NULL CHECK (enabled IN (0,1)),
  PRIMARY KEY (rev,voice_id),
  FOREIGN KEY (rev,voice_id) REFERENCES cue(rev,id),
  FOREIGN KEY (rev,visual_id) REFERENCES cue(rev,id),
  UNIQUE (rev,visual_id),
  CHECK (voice_id<>visual_id)
) STRICT;

CREATE TABLE context_snapshot (
  rev TEXT NOT NULL REFERENCES revision(id),
  unit_id TEXT NOT NULL,
  story_rev TEXT REFERENCES revision(id),
  policy_version TEXT NOT NULL,
  choices TEXT NOT NULL CHECK (json_valid(choices)),
  PRIMARY KEY (rev,unit_id),
  FOREIGN KEY (rev,unit_id) REFERENCES translation_unit(rev,id),
  UNIQUE (rev,unit_id,story_rev)
) STRICT;

CREATE TABLE context_item (
  rev TEXT NOT NULL REFERENCES revision(id),
  unit_id TEXT NOT NULL,
  story_rev TEXT NOT NULL,
  knowledge_id TEXT NOT NULL,
  applied TEXT NOT NULL CHECK (json_valid(applied)),
  PRIMARY KEY (rev,unit_id,story_rev,knowledge_id),
  FOREIGN KEY (rev,unit_id,story_rev) REFERENCES context_snapshot(rev,unit_id,story_rev),
  FOREIGN KEY (story_rev,knowledge_id) REFERENCES knowledge_version(rev,id)
) STRICT;

CREATE TABLE review (
  id TEXT NOT NULL,
  sequence_no INTEGER NOT NULL UNIQUE CHECK(sequence_no>0),
  target_rev TEXT NOT NULL REFERENCES revision(id),
  unit_id TEXT,
  knowledge_id TEXT,
  decision TEXT NOT NULL,
  reason TEXT,
  actor TEXT NOT NULL,
  created_ms INTEGER NOT NULL,
  PRIMARY KEY (id),
  CHECK (decision IN ('approved','rejected','withdrawn')),
  CHECK ((unit_id IS NULL) <> (knowledge_id IS NULL)),
  FOREIGN KEY (target_rev,unit_id) REFERENCES translation_unit(rev,id),
  FOREIGN KEY (target_rev,knowledge_id) REFERENCES knowledge_version(rev,id),
  CHECK (decision='approved' OR length(trim(coalesce(reason,'')))>0)
) STRICT;

CREATE TABLE finding (
  id TEXT NOT NULL,
  target_rev TEXT NOT NULL REFERENCES revision(id),
  code TEXT NOT NULL,
  severity TEXT NOT NULL,
  scope TEXT NOT NULL CHECK (json_valid(scope)),
  note TEXT NOT NULL,
  PRIMARY KEY (id)
) STRICT;

CREATE TABLE finding_event (
  id TEXT NOT NULL,
  finding_id TEXT NOT NULL REFERENCES finding(id),
  state TEXT NOT NULL,
  actor TEXT NOT NULL,
  reason TEXT NOT NULL,
  created_ms INTEGER NOT NULL,
  PRIMARY KEY (id),
  CHECK (state IN ('suspected','confirmed','rejected','resolved'))
) STRICT;


-- Lần chạy, kết quả và giao tệp
CREATE TABLE run (
  id TEXT NOT NULL,
  workflow_rev TEXT REFERENCES revision(id),
  target_rev TEXT REFERENCES revision(id),
  scope TEXT NOT NULL CHECK (json_valid(scope)),
  created_ms INTEGER NOT NULL,
  PRIMARY KEY (id)
) STRICT;

CREATE TABLE step_run (
  id TEXT NOT NULL,
  run_id TEXT NOT NULL REFERENCES run(id),
  step_key TEXT NOT NULL,
  round INTEGER NOT NULL,
  state TEXT NOT NULL,
  choices TEXT NOT NULL CHECK (json_valid(choices)),
  PRIMARY KEY (id),
  CHECK (round>0),
  UNIQUE (run_id,step_key,round)
) STRICT;

CREATE TABLE manual_decision (
  id TEXT NOT NULL,
  step_id TEXT NOT NULL REFERENCES step_run(id),
  target_rev TEXT REFERENCES revision(id),
  actor TEXT NOT NULL,
  choice TEXT NOT NULL,
  reason TEXT,
  created_ms INTEGER NOT NULL,
  PRIMARY KEY (id)
) STRICT;

CREATE TABLE job (
  id TEXT NOT NULL,
  step_id TEXT NOT NULL REFERENCES step_run(id),
  operation_key TEXT NOT NULL,
  state TEXT NOT NULL,
  intent TEXT NOT NULL,
  scope TEXT NOT NULL CHECK (json_valid(scope)),
  requested TEXT NOT NULL CHECK (json_valid(requested)),
  created_ms INTEGER NOT NULL,
  PRIMARY KEY (id),
  CHECK (intent IN ('run','pause','cancel')),
  UNIQUE (operation_key),
  CHECK (state IN ('waiting','queued','running','pausing','paused','interrupted','blocked','failed','cancelling','cancelled','succeeded')),
  CHECK (intent<>'cancel' OR state IN ('cancelling','interrupted','cancelled')),
  CHECK (state NOT IN ('cancelling','cancelled') OR intent='cancel')
) STRICT;

CREATE TABLE job_input (
  job_id TEXT NOT NULL REFERENCES job(id),
  position INTEGER NOT NULL,
  role TEXT NOT NULL,
  source_rev TEXT REFERENCES revision(id),
  version_id TEXT REFERENCES asset_version(id),
  scope TEXT NOT NULL CHECK (json_valid(scope)),
  PRIMARY KEY (job_id,position),
  CHECK (position>=0),
  CHECK ((source_rev IS NULL) <> (version_id IS NULL))
) STRICT;

CREATE TABLE attempt (
  id TEXT NOT NULL,
  job_id TEXT NOT NULL REFERENCES job(id),
  number INTEGER NOT NULL,
  worker_session TEXT NOT NULL,
  active INTEGER NOT NULL CHECK (active IN (0,1)),
  actual TEXT NOT NULL CHECK (json_valid(actual)),
  request_ref TEXT,
  error_code TEXT,
  created_ms INTEGER NOT NULL,
  PRIMARY KEY (id),
  CHECK (number>0),
  UNIQUE (job_id,number),
  UNIQUE (job_id,id)
) STRICT;

CREATE TABLE checkpoint (
  id TEXT NOT NULL,
  attempt_id TEXT NOT NULL REFERENCES attempt(id),
  position INTEGER NOT NULL,
  locator TEXT,
  completed TEXT NOT NULL CHECK (json_valid(completed)),
  created_ms INTEGER NOT NULL,
  PRIMARY KEY (id),
  CHECK (position>=0),
  UNIQUE (attempt_id,position)
) STRICT;

CREATE TABLE result (
  id TEXT NOT NULL,
  job_id TEXT NOT NULL REFERENCES job(id),
  attempt_id TEXT NOT NULL,
  role TEXT NOT NULL,
  region_key TEXT NOT NULL,
  state TEXT NOT NULL,
  version_id TEXT REFERENCES asset_version(id),
  payload TEXT NOT NULL CHECK (json_valid(payload)),
  created_ms INTEGER NOT NULL,
  PRIMARY KEY (id),
  CHECK (state IN ('partial','available','missing','invalid')),
  FOREIGN KEY (job_id,attempt_id) REFERENCES attempt(job_id,id),
  UNIQUE (job_id,role,region_key)
) STRICT;

CREATE TABLE acceptance (
  id TEXT NOT NULL,
  result_id TEXT NOT NULL REFERENCES result(id),
  document_id TEXT NOT NULL REFERENCES document(id),
  branch_id TEXT NOT NULL REFERENCES branch(id),
  region_key TEXT NOT NULL,
  base_id TEXT,
  applied_id TEXT,
  scope TEXT NOT NULL CHECK (json_valid(scope)),
  state TEXT NOT NULL,
  actor TEXT NOT NULL,
  created_ms INTEGER NOT NULL,
  PRIMARY KEY (id),
  CHECK (state IN ('pending','applied','rejected')),
  FOREIGN KEY (document_id,base_id) REFERENCES revision(document_id,id),
  FOREIGN KEY (document_id,applied_id) REFERENCES revision(document_id,id),
  CHECK ((state='applied')=(applied_id IS NOT NULL))
) STRICT;

CREATE TABLE export_batch (
  id TEXT NOT NULL,
  source_rev TEXT NOT NULL REFERENCES revision(id),
  mode TEXT NOT NULL,
  scope TEXT NOT NULL CHECK (json_valid(scope)),
  settings TEXT NOT NULL CHECK (json_valid(settings)),
  created_ms INTEGER NOT NULL,
  PRIMARY KEY (id),
  CHECK (mode IN ('draft','final'))
) STRICT;

CREATE TABLE export_file (
  batch_id TEXT NOT NULL REFERENCES export_batch(id),
  role TEXT NOT NULL,
  operation_key TEXT NOT NULL,
  locator TEXT NOT NULL,
  staging TEXT,
  state TEXT NOT NULL,
  fingerprint TEXT,
  version_id TEXT REFERENCES asset_version(id),
  PRIMARY KEY (batch_id,role),
  CHECK (state IN ('planned','writing','verified','failed')),
  UNIQUE (operation_key),
  UNIQUE (batch_id,locator)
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

-- Khóa nghiệp vụ và các truy vấn theo chiều ngược
CREATE UNIQUE INDEX one_project ON project((1));
CREATE UNIQUE INDEX one_main ON branch(document_id) WHERE is_main=1;
CREATE UNIQUE INDEX apply_once ON acceptance(result_id,branch_id,region_key) WHERE state='applied';
CREATE UNIQUE INDEX one_attempt ON attempt(job_id) WHERE active=1;
CREATE INDEX asset_lookup ON asset_version(fingerprint) WHERE fingerprint IS NOT NULL;
CREATE INDEX timeline_order ON clip(rev,track_id);
CREATE INDEX clip_asset ON clip(version_id);
CREATE INDEX clip_source ON clip(source_rev);
CREATE INDEX binding_source ON binding(version_id,stream_idx);
CREATE INDEX dependency_revision ON dependency(source_rev,purpose);
CREATE INDEX dependency_asset ON dependency(version_id,purpose);
CREATE INDEX reverse_path ON path_hop(clip_rev,clip_id);
CREATE INDEX track_range ON cue(rev,track_id,start_us,end_us);
CREATE INDEX matching ON align_member(rev,cue_id);
CREATE INDEX utterances ON translation_unit(rev,turn_id);
CREATE INDEX context_use ON context_item(story_rev,knowledge_id);
CREATE INDEX review_unit ON review(target_rev,unit_id,created_ms);
CREATE INDEX knowledge_review ON review(target_rev,knowledge_id,created_ms);
CREATE INDEX ready_work ON job(state,created_ms) WHERE state IN ('queued','interrupted','pausing','cancelling');
CREATE INDEX input_version ON job_input(version_id);
CREATE INDEX acceptance_target ON acceptance(document_id,base_id);
CREATE INDEX exports_by_revision ON export_batch(source_rev);
CREATE INDEX file_recovery ON file_operation(state);

-- Chỉ đóng băng sau khi đã dựng đủ các phần của mốc.
CREATE TRIGGER revision_start BEFORE INSERT ON revision
WHEN NEW.sealed<>0
BEGIN SELECT RAISE(ABORT,'start open'); END;
CREATE TRIGGER revision_once BEFORE UPDATE ON revision
WHEN OLD.sealed=1 OR NEW.id<>OLD.id OR NEW.document_id<>OLD.document_id
BEGIN SELECT RAISE(ABORT,'immutable revision'); END;
CREATE TRIGGER revision_keep BEFORE DELETE ON revision
WHEN OLD.sealed=1
BEGIN SELECT RAISE(ABORT,'immutable revision'); END;
CREATE TRIGGER revision_inputs BEFORE UPDATE OF sealed ON revision
WHEN NEW.sealed=1
BEGIN
  SELECT RAISE(ABORT,'unsealed dependency') WHERE EXISTS (
    SELECT 1 FROM revision r WHERE r.sealed=0 AND r.id IN (
      SELECT source_rev FROM clip WHERE rev=OLD.id
      UNION ALL SELECT source_rev FROM dependency WHERE rev=OLD.id
      UNION ALL SELECT timeline_rev FROM subtitle_basis WHERE rev=OLD.id
      UNION ALL SELECT clip_rev FROM path_hop WHERE rev=OLD.id AND clip_rev<>OLD.id
      UNION ALL SELECT story_rev FROM context_snapshot WHERE rev=OLD.id
      UNION ALL SELECT story_rev FROM scene WHERE rev=OLD.id
      UNION ALL SELECT story_rev FROM turn WHERE rev=OLD.id
      UNION ALL SELECT story_rev FROM participant WHERE rev=OLD.id
      UNION ALL SELECT capture_rev FROM cue WHERE rev=OLD.id AND capture_rev<>OLD.id
      UNION ALL SELECT origin_rev FROM cue_origin WHERE rev=OLD.id AND origin_rev<>OLD.id
    )
  );
  SELECT RAISE(ABORT,'invalid subtitle basis') WHERE
    ((SELECT kind FROM document WHERE id=OLD.document_id)='subtitle')
    <> EXISTS(SELECT 1 FROM subtitle_basis WHERE rev=OLD.id);
  SELECT RAISE(ABORT,'empty alignment') WHERE EXISTS(
    SELECT 1 FROM alignment a WHERE a.rev=OLD.id AND NOT EXISTS
      (SELECT 1 FROM align_member m WHERE m.rev=a.rev AND m.alignment_id=a.id)
  );
  SELECT RAISE(ABORT,'empty unit') WHERE EXISTS(
    SELECT 1 FROM translation_unit u WHERE u.rev=OLD.id AND NOT EXISTS
      (SELECT 1 FROM unit_part p WHERE p.rev=u.rev AND p.unit_id=u.id)
  );
  SELECT RAISE(ABORT,'invalid start pair') WHERE EXISTS(
    SELECT 1 FROM start_link s
      JOIN cue w ON w.rev=s.rev AND w.id=s.voice_id
      JOIN cue v ON v.rev=s.rev AND v.id=s.visual_id
      JOIN track a ON a.rev=w.rev AND a.id=w.track_id
      JOIN track b ON b.rev=v.rev AND b.id=v.track_id
    WHERE s.rev=OLD.id AND (a.role<>'voice' OR b.role<>'visual' OR (s.enabled=1 AND w.start_us<>v.start_us))
  );
  SELECT RAISE(ABORT,'non-source alignment') WHERE EXISTS(
    SELECT 1 FROM align_member m JOIN cue c ON c.rev=m.rev AND c.id=m.cue_id
    JOIN track t ON t.rev=c.rev AND t.id=c.track_id
    WHERE m.rev=OLD.id AND t.role NOT IN ('ocr','asr')
  );
  SELECT RAISE(ABORT,'wrong output track') WHERE EXISTS(
    SELECT 1 FROM part_cue m JOIN cue c ON c.rev=m.rev AND c.id=m.cue_id
    JOIN track t ON t.rev=c.rev AND t.id=c.track_id
    JOIN unit_part p ON p.rev=m.rev AND p.id=m.part_id
    JOIN translation_unit u ON u.rev=p.rev AND u.id=p.unit_id
    WHERE m.rev=OLD.id AND (
      (m.role IN ('source','anchor') AND t.role NOT IN ('ocr','asr'))
      OR (m.role IN ('visual','voice') AND t.role<>m.role)
      OR (u.visual_only=1 AND m.role='voice')
    )
  );
END;

CREATE TRIGGER review_sequence BEFORE INSERT ON review
WHEN NEW.sequence_no <= coalesce((SELECT max(sequence_no) FROM review),0)
BEGIN SELECT RAISE(ABORT,'review sequence'); END;

-- Ghi sự kiện nhận sau khi đổi đầu nhánh trong cùng giao dịch.
CREATE TRIGGER acceptance_target_guard BEFORE INSERT ON acceptance
WHEN NOT EXISTS (
  SELECT 1 FROM branch b WHERE b.id=NEW.branch_id AND b.document_id=NEW.document_id
) OR (NEW.state='applied' AND (
  NOT EXISTS (SELECT 1 FROM branch b JOIN revision r ON r.id=b.head_id
    WHERE b.id=NEW.branch_id AND b.head_id=NEW.applied_id AND r.parent_id IS NEW.base_id)
  OR NOT EXISTS (SELECT 1 FROM result WHERE id=NEW.result_id AND state='available')
  OR EXISTS (SELECT 1 FROM draft WHERE branch_id=NEW.branch_id)
))
BEGIN SELECT RAISE(ABORT,'acceptance conflict'); END;

CREATE TRIGGER draft_owner BEFORE INSERT ON draft
WHEN NEW.base_id IS NOT NULL AND
 (SELECT document_id FROM revision WHERE id=NEW.base_id)<>(SELECT document_id FROM branch WHERE id=NEW.branch_id)
BEGIN SELECT RAISE(ABORT,'draft owner'); END;
CREATE TRIGGER draft_next BEFORE UPDATE ON draft
WHEN NEW.branch_id<>OLD.branch_id OR NEW.generation<=OLD.generation OR
 (SELECT document_id FROM revision WHERE id=NEW.base_id)<>(SELECT document_id FROM branch WHERE id=NEW.branch_id)
BEGIN SELECT RAISE(ABORT,'draft conflict'); END;

CREATE TRIGGER version_identity BEFORE UPDATE OF id,asset_id,origin,ownership,fingerprint ON asset_version
WHEN NEW.id<>OLD.id OR NEW.asset_id<>OLD.asset_id OR NEW.origin<>OLD.origin OR NEW.ownership<>OLD.ownership
 OR (OLD.fingerprint IS NOT NULL AND NEW.fingerprint IS NOT OLD.fingerprint)
BEGIN SELECT RAISE(ABORT,'replace requires new version'); END;

CREATE TRIGGER job_input_add BEFORE INSERT ON job_input
WHEN EXISTS(SELECT 1 FROM attempt WHERE job_id=NEW.job_id)
BEGIN SELECT RAISE(ABORT,'inputs frozen'); END;
CREATE TRIGGER job_input_change BEFORE UPDATE ON job_input
BEGIN SELECT RAISE(ABORT,'inputs frozen'); END;
CREATE TRIGGER job_input_remove BEFORE DELETE ON job_input
BEGIN SELECT RAISE(ABORT,'inputs frozen'); END;
CREATE TRIGGER job_identity BEFORE UPDATE OF id,step_id,operation_key,scope,requested ON job
BEGIN SELECT RAISE(ABORT,'new job required'); END;
CREATE TRIGGER job_terminal BEFORE UPDATE OF state,intent ON job
WHEN OLD.state IN ('cancelled','succeeded') OR (OLD.intent='cancel' AND NEW.intent<>'cancel')
 OR (OLD.state<>NEW.state AND NOT (
    (OLD.state='waiting' AND NEW.state IN ('queued','blocked','cancelled'))
 OR (OLD.state='queued' AND NEW.state IN ('running','paused','cancelled'))
 OR (OLD.state='running' AND NEW.state IN ('succeeded','failed','blocked','pausing','cancelling','interrupted'))
 OR (OLD.state='pausing' AND NEW.state IN ('paused','interrupted','cancelling','failed','succeeded'))
 OR (OLD.state='paused' AND NEW.state IN ('queued','blocked','cancelled'))
 OR (OLD.state='interrupted' AND NEW.state IN ('cancelling','cancelled','succeeded','paused','blocked','failed'))
 OR (OLD.state='blocked' AND NEW.state IN ('waiting','queued','cancelled'))
 OR (OLD.state='failed' AND NEW.state='queued')
 OR (OLD.state='cancelling' AND NEW.state IN ('cancelled','interrupted'))
 ))
BEGIN SELECT RAISE(ABORT,'invalid recovery'); END;
CREATE TRIGGER attempt_authority BEFORE INSERT ON attempt
WHEN NOT EXISTS(SELECT 1 FROM job_input WHERE job_id=NEW.job_id)
 OR NOT EXISTS(SELECT 1 FROM job WHERE id=NEW.job_id AND state='running' AND intent='run')
BEGIN SELECT RAISE(ABORT,'job not ready'); END;
CREATE TRIGGER attempt_keep BEFORE UPDATE OF id,job_id,number,worker_session,actual ON attempt
BEGIN SELECT RAISE(ABORT,'immutable attempt'); END;
CREATE TRIGGER attempt_reactivate BEFORE UPDATE OF active ON attempt
WHEN OLD.active=0 AND NEW.active=1
BEGIN SELECT RAISE(ABORT,'expired attempt'); END;
CREATE TRIGGER result_authority BEFORE INSERT ON result
WHEN NOT EXISTS (
 SELECT 1 FROM attempt a JOIN job j ON j.id=a.job_id
 WHERE a.id=NEW.attempt_id AND j.id=NEW.job_id AND a.active=1
 AND j.state IN ('running','pausing') AND j.intent<>'cancel'
)
BEGIN SELECT RAISE(ABORT,'stale attempt'); END;
CREATE TRIGGER result_identity BEFORE UPDATE OF id,job_id,attempt_id,role,region_key,payload,version_id ON result
BEGIN SELECT RAISE(ABORT,'immutable result'); END;

-- Các dòng dưới mốc đã đóng không được thêm, sửa, chuyển hoặc xóa.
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
CREATE TRIGGER story_point_insert_sealed BEFORE INSERT ON story_point
WHEN (SELECT sealed FROM revision WHERE id=NEW.rev)=1
BEGIN SELECT RAISE(ABORT, 'sealed revision'); END;
CREATE TRIGGER story_point_update_sealed BEFORE UPDATE ON story_point
WHEN (SELECT sealed FROM revision WHERE id=OLD.rev)=1 OR (SELECT sealed FROM revision WHERE id=NEW.rev)=1
BEGIN SELECT RAISE(ABORT, 'sealed revision'); END;
CREATE TRIGGER story_point_delete_sealed BEFORE DELETE ON story_point
WHEN (SELECT sealed FROM revision WHERE id=OLD.rev)=1
BEGIN SELECT RAISE(ABORT, 'sealed revision'); END;
CREATE TRIGGER character_insert_sealed BEFORE INSERT ON character
WHEN (SELECT sealed FROM revision WHERE id=NEW.rev)=1
BEGIN SELECT RAISE(ABORT, 'sealed revision'); END;
CREATE TRIGGER character_update_sealed BEFORE UPDATE ON character
WHEN (SELECT sealed FROM revision WHERE id=OLD.rev)=1 OR (SELECT sealed FROM revision WHERE id=NEW.rev)=1
BEGIN SELECT RAISE(ABORT, 'sealed revision'); END;
CREATE TRIGGER character_delete_sealed BEFORE DELETE ON character
WHEN (SELECT sealed FROM revision WHERE id=OLD.rev)=1
BEGIN SELECT RAISE(ABORT, 'sealed revision'); END;
CREATE TRIGGER knowledge_version_insert_sealed BEFORE INSERT ON knowledge_version
WHEN (SELECT sealed FROM revision WHERE id=NEW.rev)=1
BEGIN SELECT RAISE(ABORT, 'sealed revision'); END;
CREATE TRIGGER knowledge_version_update_sealed BEFORE UPDATE ON knowledge_version
WHEN (SELECT sealed FROM revision WHERE id=OLD.rev)=1 OR (SELECT sealed FROM revision WHERE id=NEW.rev)=1
BEGIN SELECT RAISE(ABORT, 'sealed revision'); END;
CREATE TRIGGER knowledge_version_delete_sealed BEFORE DELETE ON knowledge_version
WHEN (SELECT sealed FROM revision WHERE id=OLD.rev)=1
BEGIN SELECT RAISE(ABORT, 'sealed revision'); END;
CREATE TRIGGER subtitle_basis_insert_sealed BEFORE INSERT ON subtitle_basis
WHEN (SELECT sealed FROM revision WHERE id=NEW.rev)=1
BEGIN SELECT RAISE(ABORT, 'sealed revision'); END;
CREATE TRIGGER subtitle_basis_update_sealed BEFORE UPDATE ON subtitle_basis
WHEN (SELECT sealed FROM revision WHERE id=OLD.rev)=1 OR (SELECT sealed FROM revision WHERE id=NEW.rev)=1
BEGIN SELECT RAISE(ABORT, 'sealed revision'); END;
CREATE TRIGGER subtitle_basis_delete_sealed BEFORE DELETE ON subtitle_basis
WHEN (SELECT sealed FROM revision WHERE id=OLD.rev)=1
BEGIN SELECT RAISE(ABORT, 'sealed revision'); END;
CREATE TRIGGER capture_insert_sealed BEFORE INSERT ON capture
WHEN (SELECT sealed FROM revision WHERE id=NEW.rev)=1
BEGIN SELECT RAISE(ABORT, 'sealed revision'); END;
CREATE TRIGGER capture_update_sealed BEFORE UPDATE ON capture
WHEN (SELECT sealed FROM revision WHERE id=OLD.rev)=1 OR (SELECT sealed FROM revision WHERE id=NEW.rev)=1
BEGIN SELECT RAISE(ABORT, 'sealed revision'); END;
CREATE TRIGGER capture_delete_sealed BEFORE DELETE ON capture
WHEN (SELECT sealed FROM revision WHERE id=OLD.rev)=1
BEGIN SELECT RAISE(ABORT, 'sealed revision'); END;
CREATE TRIGGER scene_insert_sealed BEFORE INSERT ON scene
WHEN (SELECT sealed FROM revision WHERE id=NEW.rev)=1
BEGIN SELECT RAISE(ABORT, 'sealed revision'); END;
CREATE TRIGGER scene_update_sealed BEFORE UPDATE ON scene
WHEN (SELECT sealed FROM revision WHERE id=OLD.rev)=1 OR (SELECT sealed FROM revision WHERE id=NEW.rev)=1
BEGIN SELECT RAISE(ABORT, 'sealed revision'); END;
CREATE TRIGGER scene_delete_sealed BEFORE DELETE ON scene
WHEN (SELECT sealed FROM revision WHERE id=OLD.rev)=1
BEGIN SELECT RAISE(ABORT, 'sealed revision'); END;
CREATE TRIGGER turn_insert_sealed BEFORE INSERT ON turn
WHEN (SELECT sealed FROM revision WHERE id=NEW.rev)=1
BEGIN SELECT RAISE(ABORT, 'sealed revision'); END;
CREATE TRIGGER turn_update_sealed BEFORE UPDATE ON turn
WHEN (SELECT sealed FROM revision WHERE id=OLD.rev)=1 OR (SELECT sealed FROM revision WHERE id=NEW.rev)=1
BEGIN SELECT RAISE(ABORT, 'sealed revision'); END;
CREATE TRIGGER turn_delete_sealed BEFORE DELETE ON turn
WHEN (SELECT sealed FROM revision WHERE id=OLD.rev)=1
BEGIN SELECT RAISE(ABORT, 'sealed revision'); END;
CREATE TRIGGER participant_insert_sealed BEFORE INSERT ON participant
WHEN (SELECT sealed FROM revision WHERE id=NEW.rev)=1
BEGIN SELECT RAISE(ABORT, 'sealed revision'); END;
CREATE TRIGGER participant_update_sealed BEFORE UPDATE ON participant
WHEN (SELECT sealed FROM revision WHERE id=OLD.rev)=1 OR (SELECT sealed FROM revision WHERE id=NEW.rev)=1
BEGIN SELECT RAISE(ABORT, 'sealed revision'); END;
CREATE TRIGGER participant_delete_sealed BEFORE DELETE ON participant
WHEN (SELECT sealed FROM revision WHERE id=OLD.rev)=1
BEGIN SELECT RAISE(ABORT, 'sealed revision'); END;
CREATE TRIGGER cue_insert_sealed BEFORE INSERT ON cue
WHEN (SELECT sealed FROM revision WHERE id=NEW.rev)=1
BEGIN SELECT RAISE(ABORT, 'sealed revision'); END;
CREATE TRIGGER cue_update_sealed BEFORE UPDATE ON cue
WHEN (SELECT sealed FROM revision WHERE id=OLD.rev)=1 OR (SELECT sealed FROM revision WHERE id=NEW.rev)=1
BEGIN SELECT RAISE(ABORT, 'sealed revision'); END;
CREATE TRIGGER cue_delete_sealed BEFORE DELETE ON cue
WHEN (SELECT sealed FROM revision WHERE id=OLD.rev)=1
BEGIN SELECT RAISE(ABORT, 'sealed revision'); END;
CREATE TRIGGER cue_origin_insert_sealed BEFORE INSERT ON cue_origin
WHEN (SELECT sealed FROM revision WHERE id=NEW.rev)=1
BEGIN SELECT RAISE(ABORT, 'sealed revision'); END;
CREATE TRIGGER cue_origin_update_sealed BEFORE UPDATE ON cue_origin
WHEN (SELECT sealed FROM revision WHERE id=OLD.rev)=1 OR (SELECT sealed FROM revision WHERE id=NEW.rev)=1
BEGIN SELECT RAISE(ABORT, 'sealed revision'); END;
CREATE TRIGGER cue_origin_delete_sealed BEFORE DELETE ON cue_origin
WHEN (SELECT sealed FROM revision WHERE id=OLD.rev)=1
BEGIN SELECT RAISE(ABORT, 'sealed revision'); END;
CREATE TRIGGER evidence_insert_sealed BEFORE INSERT ON evidence
WHEN (SELECT sealed FROM revision WHERE id=NEW.rev)=1
BEGIN SELECT RAISE(ABORT, 'sealed revision'); END;
CREATE TRIGGER evidence_update_sealed BEFORE UPDATE ON evidence
WHEN (SELECT sealed FROM revision WHERE id=OLD.rev)=1 OR (SELECT sealed FROM revision WHERE id=NEW.rev)=1
BEGIN SELECT RAISE(ABORT, 'sealed revision'); END;
CREATE TRIGGER evidence_delete_sealed BEFORE DELETE ON evidence
WHEN (SELECT sealed FROM revision WHERE id=OLD.rev)=1
BEGIN SELECT RAISE(ABORT, 'sealed revision'); END;
CREATE TRIGGER alignment_insert_sealed BEFORE INSERT ON alignment
WHEN (SELECT sealed FROM revision WHERE id=NEW.rev)=1
BEGIN SELECT RAISE(ABORT, 'sealed revision'); END;
CREATE TRIGGER alignment_update_sealed BEFORE UPDATE ON alignment
WHEN (SELECT sealed FROM revision WHERE id=OLD.rev)=1 OR (SELECT sealed FROM revision WHERE id=NEW.rev)=1
BEGIN SELECT RAISE(ABORT, 'sealed revision'); END;
CREATE TRIGGER alignment_delete_sealed BEFORE DELETE ON alignment
WHEN (SELECT sealed FROM revision WHERE id=OLD.rev)=1
BEGIN SELECT RAISE(ABORT, 'sealed revision'); END;
CREATE TRIGGER align_member_insert_sealed BEFORE INSERT ON align_member
WHEN (SELECT sealed FROM revision WHERE id=NEW.rev)=1
BEGIN SELECT RAISE(ABORT, 'sealed revision'); END;
CREATE TRIGGER align_member_update_sealed BEFORE UPDATE ON align_member
WHEN (SELECT sealed FROM revision WHERE id=OLD.rev)=1 OR (SELECT sealed FROM revision WHERE id=NEW.rev)=1
BEGIN SELECT RAISE(ABORT, 'sealed revision'); END;
CREATE TRIGGER align_member_delete_sealed BEFORE DELETE ON align_member
WHEN (SELECT sealed FROM revision WHERE id=OLD.rev)=1
BEGIN SELECT RAISE(ABORT, 'sealed revision'); END;
CREATE TRIGGER translation_unit_insert_sealed BEFORE INSERT ON translation_unit
WHEN (SELECT sealed FROM revision WHERE id=NEW.rev)=1
BEGIN SELECT RAISE(ABORT, 'sealed revision'); END;
CREATE TRIGGER translation_unit_update_sealed BEFORE UPDATE ON translation_unit
WHEN (SELECT sealed FROM revision WHERE id=OLD.rev)=1 OR (SELECT sealed FROM revision WHERE id=NEW.rev)=1
BEGIN SELECT RAISE(ABORT, 'sealed revision'); END;
CREATE TRIGGER translation_unit_delete_sealed BEFORE DELETE ON translation_unit
WHEN (SELECT sealed FROM revision WHERE id=OLD.rev)=1
BEGIN SELECT RAISE(ABORT, 'sealed revision'); END;
CREATE TRIGGER unit_part_insert_sealed BEFORE INSERT ON unit_part
WHEN (SELECT sealed FROM revision WHERE id=NEW.rev)=1
BEGIN SELECT RAISE(ABORT, 'sealed revision'); END;
CREATE TRIGGER unit_part_update_sealed BEFORE UPDATE ON unit_part
WHEN (SELECT sealed FROM revision WHERE id=OLD.rev)=1 OR (SELECT sealed FROM revision WHERE id=NEW.rev)=1
BEGIN SELECT RAISE(ABORT, 'sealed revision'); END;
CREATE TRIGGER unit_part_delete_sealed BEFORE DELETE ON unit_part
WHEN (SELECT sealed FROM revision WHERE id=OLD.rev)=1
BEGIN SELECT RAISE(ABORT, 'sealed revision'); END;
CREATE TRIGGER part_cue_insert_sealed BEFORE INSERT ON part_cue
WHEN (SELECT sealed FROM revision WHERE id=NEW.rev)=1
BEGIN SELECT RAISE(ABORT, 'sealed revision'); END;
CREATE TRIGGER part_cue_update_sealed BEFORE UPDATE ON part_cue
WHEN (SELECT sealed FROM revision WHERE id=OLD.rev)=1 OR (SELECT sealed FROM revision WHERE id=NEW.rev)=1
BEGIN SELECT RAISE(ABORT, 'sealed revision'); END;
CREATE TRIGGER part_cue_delete_sealed BEFORE DELETE ON part_cue
WHEN (SELECT sealed FROM revision WHERE id=OLD.rev)=1
BEGIN SELECT RAISE(ABORT, 'sealed revision'); END;
CREATE TRIGGER start_link_insert_sealed BEFORE INSERT ON start_link
WHEN (SELECT sealed FROM revision WHERE id=NEW.rev)=1
BEGIN SELECT RAISE(ABORT, 'sealed revision'); END;
CREATE TRIGGER start_link_update_sealed BEFORE UPDATE ON start_link
WHEN (SELECT sealed FROM revision WHERE id=OLD.rev)=1 OR (SELECT sealed FROM revision WHERE id=NEW.rev)=1
BEGIN SELECT RAISE(ABORT, 'sealed revision'); END;
CREATE TRIGGER start_link_delete_sealed BEFORE DELETE ON start_link
WHEN (SELECT sealed FROM revision WHERE id=OLD.rev)=1
BEGIN SELECT RAISE(ABORT, 'sealed revision'); END;
CREATE TRIGGER context_snapshot_insert_sealed BEFORE INSERT ON context_snapshot
WHEN (SELECT sealed FROM revision WHERE id=NEW.rev)=1
BEGIN SELECT RAISE(ABORT, 'sealed revision'); END;
CREATE TRIGGER context_snapshot_update_sealed BEFORE UPDATE ON context_snapshot
WHEN (SELECT sealed FROM revision WHERE id=OLD.rev)=1 OR (SELECT sealed FROM revision WHERE id=NEW.rev)=1
BEGIN SELECT RAISE(ABORT, 'sealed revision'); END;
CREATE TRIGGER context_snapshot_delete_sealed BEFORE DELETE ON context_snapshot
WHEN (SELECT sealed FROM revision WHERE id=OLD.rev)=1
BEGIN SELECT RAISE(ABORT, 'sealed revision'); END;
CREATE TRIGGER context_item_insert_sealed BEFORE INSERT ON context_item
WHEN (SELECT sealed FROM revision WHERE id=NEW.rev)=1
BEGIN SELECT RAISE(ABORT, 'sealed revision'); END;
CREATE TRIGGER context_item_update_sealed BEFORE UPDATE ON context_item
WHEN (SELECT sealed FROM revision WHERE id=OLD.rev)=1 OR (SELECT sealed FROM revision WHERE id=NEW.rev)=1
BEGIN SELECT RAISE(ABORT, 'sealed revision'); END;
CREATE TRIGGER context_item_delete_sealed BEFORE DELETE ON context_item
WHEN (SELECT sealed FROM revision WHERE id=OLD.rev)=1
BEGIN SELECT RAISE(ABORT, 'sealed revision'); END;
CREATE TRIGGER review_update BEFORE UPDATE ON review
WHEN 1
BEGIN SELECT RAISE(ABORT, 'append only'); END;
CREATE TRIGGER review_delete BEFORE DELETE ON review
WHEN 1
BEGIN SELECT RAISE(ABORT, 'append only'); END;
CREATE TRIGGER finding_event_update BEFORE UPDATE ON finding_event
WHEN 1
BEGIN SELECT RAISE(ABORT, 'append only'); END;
CREATE TRIGGER finding_event_delete BEFORE DELETE ON finding_event
WHEN 1
BEGIN SELECT RAISE(ABORT, 'append only'); END;
CREATE TRIGGER manual_decision_update BEFORE UPDATE ON manual_decision
WHEN 1
BEGIN SELECT RAISE(ABORT, 'append only'); END;
CREATE TRIGGER manual_decision_delete BEFORE DELETE ON manual_decision
WHEN 1
BEGIN SELECT RAISE(ABORT, 'append only'); END;
CREATE TRIGGER acceptance_update BEFORE UPDATE ON acceptance
WHEN 1
BEGIN SELECT RAISE(ABORT, 'append only'); END;
CREATE TRIGGER acceptance_delete BEFORE DELETE ON acceptance
WHEN 1
BEGIN SELECT RAISE(ABORT, 'append only'); END;
CREATE TRIGGER branch_insert_head_id BEFORE INSERT ON branch
WHEN NEW.head_id IS NOT NULL AND (SELECT sealed FROM revision WHERE id=NEW.head_id)<>1
BEGIN SELECT RAISE(ABORT, 'unsealed input'); END;
CREATE TRIGGER branch_update_head_id BEFORE UPDATE OF head_id ON branch
WHEN NEW.head_id IS NOT NULL AND (SELECT sealed FROM revision WHERE id=NEW.head_id)<>1
BEGIN SELECT RAISE(ABORT, 'unsealed input'); END;
CREATE TRIGGER branch_insert_base_id BEFORE INSERT ON branch
WHEN NEW.base_id IS NOT NULL AND (SELECT sealed FROM revision WHERE id=NEW.base_id)<>1
BEGIN SELECT RAISE(ABORT, 'unsealed input'); END;
CREATE TRIGGER branch_update_base_id BEFORE UPDATE OF base_id ON branch
WHEN NEW.base_id IS NOT NULL AND (SELECT sealed FROM revision WHERE id=NEW.base_id)<>1
BEGIN SELECT RAISE(ABORT, 'unsealed input'); END;
CREATE TRIGGER draft_insert_base_id BEFORE INSERT ON draft
WHEN NEW.base_id IS NOT NULL AND (SELECT sealed FROM revision WHERE id=NEW.base_id)<>1
BEGIN SELECT RAISE(ABORT, 'unsealed input'); END;
CREATE TRIGGER draft_update_base_id BEFORE UPDATE OF base_id ON draft
WHEN NEW.base_id IS NOT NULL AND (SELECT sealed FROM revision WHERE id=NEW.base_id)<>1
BEGIN SELECT RAISE(ABORT, 'unsealed input'); END;
CREATE TRIGGER export_batch_insert_source_rev BEFORE INSERT ON export_batch
WHEN NEW.source_rev IS NOT NULL AND (SELECT sealed FROM revision WHERE id=NEW.source_rev)<>1
BEGIN SELECT RAISE(ABORT, 'unsealed input'); END;
CREATE TRIGGER export_batch_update_source_rev BEFORE UPDATE OF source_rev ON export_batch
WHEN NEW.source_rev IS NOT NULL AND (SELECT sealed FROM revision WHERE id=NEW.source_rev)<>1
BEGIN SELECT RAISE(ABORT, 'unsealed input'); END;
CREATE TRIGGER review_insert_target_rev BEFORE INSERT ON review
WHEN NEW.target_rev IS NOT NULL AND (SELECT sealed FROM revision WHERE id=NEW.target_rev)<>1
BEGIN SELECT RAISE(ABORT, 'unsealed input'); END;
CREATE TRIGGER review_update_target_rev BEFORE UPDATE OF target_rev ON review
WHEN NEW.target_rev IS NOT NULL AND (SELECT sealed FROM revision WHERE id=NEW.target_rev)<>1
BEGIN SELECT RAISE(ABORT, 'unsealed input'); END;
CREATE TRIGGER job_input_insert_source_rev BEFORE INSERT ON job_input
WHEN NEW.source_rev IS NOT NULL AND (SELECT sealed FROM revision WHERE id=NEW.source_rev)<>1
BEGIN SELECT RAISE(ABORT, 'unsealed input'); END;
CREATE TRIGGER job_input_update_source_rev BEFORE UPDATE OF source_rev ON job_input
WHEN NEW.source_rev IS NOT NULL AND (SELECT sealed FROM revision WHERE id=NEW.source_rev)<>1
BEGIN SELECT RAISE(ABORT, 'unsealed input'); END;
CREATE TRIGGER run_insert_workflow_rev BEFORE INSERT ON run
WHEN NEW.workflow_rev IS NOT NULL AND (SELECT sealed FROM revision WHERE id=NEW.workflow_rev)<>1
BEGIN SELECT RAISE(ABORT, 'unsealed input'); END;
CREATE TRIGGER run_update_workflow_rev BEFORE UPDATE OF workflow_rev ON run
WHEN NEW.workflow_rev IS NOT NULL AND (SELECT sealed FROM revision WHERE id=NEW.workflow_rev)<>1
BEGIN SELECT RAISE(ABORT, 'unsealed input'); END;
CREATE TRIGGER run_insert_target_rev BEFORE INSERT ON run
WHEN NEW.target_rev IS NOT NULL AND (SELECT sealed FROM revision WHERE id=NEW.target_rev)<>1
BEGIN SELECT RAISE(ABORT, 'unsealed input'); END;
CREATE TRIGGER run_update_target_rev BEFORE UPDATE OF target_rev ON run
WHEN NEW.target_rev IS NOT NULL AND (SELECT sealed FROM revision WHERE id=NEW.target_rev)<>1
BEGIN SELECT RAISE(ABORT, 'unsealed input'); END;
CREATE TRIGGER acceptance_insert_applied_id BEFORE INSERT ON acceptance
WHEN NEW.applied_id IS NOT NULL AND (SELECT sealed FROM revision WHERE id=NEW.applied_id)<>1
BEGIN SELECT RAISE(ABORT, 'unsealed input'); END;
CREATE TRIGGER acceptance_update_applied_id BEFORE UPDATE OF applied_id ON acceptance
WHEN NEW.applied_id IS NOT NULL AND (SELECT sealed FROM revision WHERE id=NEW.applied_id)<>1
BEGIN SELECT RAISE(ABORT, 'unsealed input'); END;
CREATE TRIGGER acceptance_insert_base_id BEFORE INSERT ON acceptance
WHEN NEW.base_id IS NOT NULL AND (SELECT sealed FROM revision WHERE id=NEW.base_id)<>1
BEGIN SELECT RAISE(ABORT, 'unsealed input'); END;
CREATE TRIGGER acceptance_update_base_id BEFORE UPDATE OF base_id ON acceptance
WHEN NEW.base_id IS NOT NULL AND (SELECT sealed FROM revision WHERE id=NEW.base_id)<>1
BEGIN SELECT RAISE(ABORT, 'unsealed input'); END;
CREATE TRIGGER revision_insert_parent_id BEFORE INSERT ON revision
WHEN NEW.parent_id IS NOT NULL AND (SELECT sealed FROM revision WHERE id=NEW.parent_id)<>1
BEGIN SELECT RAISE(ABORT, 'unsealed input'); END;
CREATE TRIGGER revision_update_parent_id BEFORE UPDATE OF parent_id ON revision
WHEN NEW.parent_id IS NOT NULL AND (SELECT sealed FROM revision WHERE id=NEW.parent_id)<>1
BEGIN SELECT RAISE(ABORT, 'unsealed input'); END;

PRAGMA user_version = 1;
COMMIT;
