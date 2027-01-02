CREATE TABLE registry (
 id TEXT PRIMARY KEY,
 location TEXT NOT NULL UNIQUE,
 title TEXT NOT NULL,
 state TEXT NOT NULL CHECK(state IN ('ready','offline','conflict','creating')),
 pinned INTEGER NOT NULL CHECK(pinned IN (0,1)),
 opened_ms INTEGER
) STRICT;
CREATE TABLE local_view (
 project_id TEXT NOT NULL REFERENCES registry(id),
 user_id TEXT NOT NULL,
 context TEXT NOT NULL,
 settings TEXT NOT NULL CHECK(json_valid(settings)),
 PRIMARY KEY(project_id,user_id,context)
) STRICT;
