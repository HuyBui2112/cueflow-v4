CREATE TABLE project (
 id TEXT PRIMARY KEY CHECK(length(id)=36),
 title TEXT NOT NULL CHECK(length(trim(title))>0),
 original_title TEXT,
 settings TEXT NOT NULL CHECK(json_valid(settings)),
 created_ms INTEGER NOT NULL,
 updated_ms INTEGER NOT NULL
) STRICT;
CREATE UNIQUE INDEX one_project ON project((1));
