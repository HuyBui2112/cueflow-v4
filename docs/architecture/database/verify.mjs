// Node 24. Chỉ tạo tệp trong thư mục mới, không mở Project của người dùng.
import { DatabaseSync, backup } from "node:sqlite";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import assert from "node:assert/strict";
const root = mkdtempSync(join(tmpdir(), "cueflow-design-"));
const read = (name) => readFileSync(new URL(name, import.meta.url), "utf8");
const dictionary = read("03-dictionary.md");
const connections = new Set();
function open(file) {
  const db = new DatabaseSync(join(root, file));
  connections.add(db);
  db.exec(
    "PRAGMA foreign_keys=ON; PRAGMA recursive_triggers=ON; PRAGMA journal_mode=WAL; PRAGMA synchronous=FULL;",
  );
  return db;
}
function close(db) {
  db.close();
  connections.delete(db);
}
let checks = 0,
  negative = 0,
  columns = 0,
  tables = 0;
function eq(actual, want) {
  assert.deepEqual(actual, want);
  checks++;
}
function reject(fn, pattern) {
  assert.throws(fn, pattern);
  negative++;
}
function inspect(db) {
  eq(db.prepare("PRAGMA foreign_key_check").all(), []);
  eq(db.prepare("PRAGMA integrity_check").get().integrity_check, "ok");
  eq(db.prepare("PRAGMA user_version").get().user_version, 1);
}
function init(name) {
  const db = open(name + ".db");
  db.exec(read("sql/" + name + "-001.sql"));
  const names = db
    .prepare("SELECT name FROM sqlite_schema WHERE type='table'")
    .all();
  for (const { name: table } of names) {
    const row = dictionary
      .split("\n")
      .find((s) => s.startsWith("| **" + table + "**"));
    assert.ok(row, table);
    const fields = db.prepare("PRAGMA table_info(" + table + ")").all();
    eq(
      [...row.matchAll(/\x60(\w+)\x60\s+([TIBJ])(\??)/g)].map((m) => [
        m[1],
        "IB".includes(m[2]) ? "INTEGER" : "TEXT",
        m[3] === "?",
      ]),
      fields.map((f) => [f.name, f.type, !f.notnull]),
    );
    columns += fields.length;
    tables++;
    db.prepare("DELETE FROM " + table);
  }
  inspect(db);
  return db;
}
try {
  const catalog = init("catalog");
  catalog.exec(
    "INSERT INTO registry VALUES ('p','fixture','Test','ready',0,NULL)",
  );
  reject(
    () =>
      catalog.exec(
        "INSERT INTO registry VALUES ('other','fixture','Test','ready',0,NULL)",
      ),
    /UNIQUE/,
  );
  const db = init("project");
  const exec = (s) => db.exec(s);
  const value = (s, connection = db) =>
    Object.values(connection.prepare(s).get())[0];
  function put(table, ...args) {
    return db
      .prepare(
        "INSERT INTO " + table + " VALUES (" + args.map(() => "?").join() + ")",
      )
      .run(...args);
  }
  const fk = /FOREIGN KEY/,
    check = /CHECK constraint/,
    unique = /UNIQUE/;
  put("project", "p", "Test", null, null, "{}", 1, 1);
  reject(() => put("project", "q", "Test", null, null, "{}", 1, 1), unique);
  put("asset", "x", null, "Sample", "video", null, null);
  const asset = (id, policy) =>
    put(
      "asset_version",
      id,
      "x",
      "sample.mp4",
      "orig",
      100,
      1,
      30000000,
      "imported",
      "external",
      policy,
      "online",
      1,
    );
  reject(() => asset("illegal", "regenerable"), check);
  asset("x5", "protected");
  exec(
    "UPDATE asset SET current_id='x5'; UPDATE asset_version SET locator='moved.mp4'",
  );
  reject(
    () => exec("UPDATE asset_version SET fingerprint='replacement'"),
    /new version/,
  );
  put("stream", "x5", 0, "video", "h264", 1, 90000, 0, "{}");
  const start = (doc, rev, kind = "timeline", parent = null) => {
    if (!parent) put("document", doc, null, kind, doc, 1);
    put("revision", rev, doc, parent, "po", "sample", 1, 0, "{}");
  };
  const seal = (r) =>
    db.prepare("UPDATE revision SET sealed=1 WHERE id=?").run(r);
  const track = (r, id, role, n = 0) =>
    put("track", r, id, role, n, id, 0, 0, 0, "{}");
  const clip = (r, id, child, t, rate) =>
    put(
      "clip",
      r,
      id,
      "v",
      child ? "nested" : "media",
      child ? null : "x5",
      child,
      t * 1e6,
      1,
      1e13 / rate,
      1,
      JSON.stringify({
        keep: child ? [0, 10000000] : [20000000, 30000000],
        original: child ? [0, 10000000] : [20000000, 30000000],
      }),
      rate,
      "{}",
    );
  start("B", "b7");
  track("b7", "v", "video");
  clip("b7", "b3", null, 0, 1000000);
  reject(() => put("binding", "b7", "b3", "ocr", "x5", 2, 0), fk);
  put("binding", "b7", "b3", "ocr", "x5", 0, 0);
  seal("b7");
  reject(() => exec("UPDATE clip SET start_n=1 WHERE rev='b7'"), /sealed/);
  reject(() => exec("DELETE FROM clip WHERE rev='b7'"), /sealed/);
  reject(() => track("b7", "extra", "video", 1), /sealed/);
  start("A", "a4");
  track("a4", "v", "video");
  clip("a4", "a1", "b7", 5, 1000000);
  clip("a4", "a2", "b7", 30, 2000000);
  put("dependency", "a4", "cycle", "visual", "a4", null, "{}");
  reject(() => seal("a4"), /unsealed dependency/);
  exec("DELETE FROM dependency WHERE id='cycle'");
  for (const id of ["a1", "a2"]) {
    put("dependency", "a4", id, "visual", null, "x5", "{}");
    put("path_hop", "a4", id, 0, "a4", id, "{}");
    put("path_hop", "a4", id, 1, "b7", "b3", "{}");
  }
  seal("a4");
  eq(
    db
      .prepare(
        "SELECT c.start_n/1000000 + 4*1000000/c.speed_ppm AS t FROM path_hop h JOIN clip c ON c.rev=h.clip_rev AND c.id=h.clip_id WHERE h.position=0 ORDER BY t",
      )
      .all()
      .map((r) => r.t),
    [9, 32],
  );
  put("branch", "main", "A", "main", null, "a4", 1);
  reject(() => exec("UPDATE branch SET head_id='b7'"), fk);
  put("draft", "main", "a4", 1, "{}", 1);
  reject(() => exec("UPDATE draft SET generation=1"), /draft conflict/);
  const reader = open("project.db");
  exec("BEGIN IMMEDIATE;UPDATE draft SET generation=2");
  eq(value("SELECT generation FROM draft", reader), 1);
  exec("ROLLBACK");
  eq(value("SELECT generation FROM draft"), 1);
  close(reader);
  start("S", "s1", "subtitle");
  put("subtitle_basis", "s1", "a4", "{}", null);
  for (const [i, k] of ["ocr", "asr", "visual", "voice"].entries())
    track("s1", k, k, i);
  put(
    "capture",
    "s1",
    "raw",
    "ocr",
    "srt",
    null,
    null,
    "1\nLời lỗi\n1\nLời đúng",
    "UTF-8",
    '{"badLines":[2]}',
  );
  const cue = (id, k, i, s, e) =>
    put(
      "cue",
      "s1",
      id,
      k,
      k === "ocr" ? "s1" : null,
      k === "ocr" ? "raw" : null,
      null,
      1,
      i,
      s * 1e6,
      e * 1e6,
      id,
      "{}",
    );
  reject(() => cue("invalid", "ocr", 0, 4, 2), check);
  cue("o7", "ocr", 0, 10, 11);
  cue("o8", "ocr", 1, 11, 13);
  cue("a4", "asr", 0, 10, 13);
  cue("v1", "visual", 0, 10, 11);
  cue("v2", "visual", 1, 11, 13);
  cue("w1", "voice", 0, 10, 13);
  put("alignment", "s1", "g", "manual", "confirmed");
  for (const [i, id] of ["o7", "o8", "a4"].entries())
    put("align_member", "s1", "g", id, i);
  put("translation_unit", "s1", "u", null, 0, null);
  put("unit_part", "s1", "p", "u", 0, "Đợi tôi 5 phút.");
  for (const [id, role, i] of [
    ["o7", "anchor", 0],
    ["o8", "anchor", 1],
    ["a4", "source", 0],
    ["v1", "visual", 0],
    ["v2", "visual", 1],
    ["w1", "voice", 0],
  ])
    put("part_cue", "s1", "p", id, role, 0, i);
  put("start_link", "s1", "v1", "w1", 1);
  reject(() => seal("s1"), /invalid start pair/);
  exec("DELETE FROM start_link");
  put("start_link", "s1", "w1", "v1", 1);
  reject(() => put("start_link", "s1", "w1", "v2", 1), unique);
  exec("UPDATE translation_unit SET visual_only=1");
  reject(() => seal("s1"), /wrong output track/);
  exec("UPDATE translation_unit SET visual_only=0");
  seal("s1");
  eq(
    value("SELECT count(*) FROM cue WHERE original_idx=1 AND track_id='ocr'"),
    2,
  );
  reject(() => exec("UPDATE cue SET body='overwrite'"), /sealed/);
  reject(
    () => put("review", "r", 1, "s1", "u", null, "rejected", null, "po", 1),
    check,
  );
  put("review", "r", 1, "s1", "u", null, "approved", null, "po", 2);
  reject(
    () =>
      put("review", "later", 1, "s1", "u", null, "withdrawn", "fix", "po", 2),
    /review sequence/,
  );
  reject(() => exec("DELETE FROM review"), /append only/);
  start("story", "st1", "story");
  put("character", "st1", "B", "Lan", "{}");
  reject(
    () =>
      put(
        "knowledge_version",
        "st1",
        "belief",
        "belief",
        null,
        null,
        null,
        null,
        null,
        "{}",
      ),
    check,
  );
  put(
    "knowledge_version",
    "st1",
    "belief",
    "belief",
    null,
    null,
    "B",
    null,
    null,
    "{}",
  );
  seal("st1");
  put("run", "r", null, "a4", "{}", 1);
  put("step_run", "sr", "r", "ocr", 1, "running", "{}");
  const begin = (id) => {
    put("job", id, "sr", id, "queued", "run", "{}", "{}", 1);
    put("job_input", id, 0, "timeline", "a4", null, "{}");
    db.prepare("UPDATE job SET state='running' WHERE id=?").run(id);
    put("attempt", id, id, 1, "worker", 1, "{}", null, null, 1);
  };
  const result = (id, j) =>
    put("result", id, j, j, "ocr", "0-10", "available", null, "{}", 1);
  begin("j1");
  reject(
    () => put("attempt", "other", "j1", 2, "worker2", 1, "{}", null, null, 1),
    unique,
  );
  reject(() => exec("UPDATE job SET scope='{}'"), /new job/);
  exec(
    "UPDATE job SET state='cancelling',intent='cancel';UPDATE job SET state='interrupted'",
  );
  reject(
    () => exec("UPDATE job SET state='queued', intent='run'"),
    /invalid recovery/,
  );
  reject(() => result("late", "j1"), /stale attempt/);
  exec("UPDATE attempt SET active=0;UPDATE job SET state='cancelled'");
  begin("j2");
  result("ok", "j2");
  reject(() => result("dup", "j2"), unique);
  exec(
    "UPDATE attempt SET active=0;UPDATE job SET state='succeeded' WHERE id='j2'",
  );
  eq(value("SELECT count(*) FROM acceptance"), 0);
  put("branch", "sub", "S", "main", null, "s1", 1);
  start("S", "s2", "subtitle", "s1");
  put("subtitle_basis", "s2", "a4", "{}", null);
  put("capture", "s2", "r2", "ocr", "engine", null, "ok", "result", null, "{}");
  seal("s2");
  const receive = (id) =>
    put(
      "acceptance",
      id,
      "ok",
      "S",
      "sub",
      "0-10",
      "s1",
      "s2",
      "{}",
      "applied",
      "po",
      3,
    );
  reject(() => receive("wrong-head"), /acceptance conflict/);
  put("draft", "sub", "s1", 1, "{}", 3);
  exec(
    "BEGIN IMMEDIATE;UPDATE branch SET head_id='s2' WHERE id='sub' AND head_id='s1'",
  );
  reject(() => receive("dirty"), /acceptance conflict/);
  exec("ROLLBACK");
  eq(value("SELECT head_id FROM branch WHERE id='sub'"), "s1");
  exec(
    "BEGIN IMMEDIATE;DELETE FROM draft WHERE branch_id='sub';UPDATE branch SET head_id='s2' WHERE id='sub' AND head_id='s1'",
  );
  receive("received");
  exec("COMMIT");
  reject(() => receive("duplicate"), unique);
  eq(
    db
      .prepare("UPDATE branch SET head_id='s1' WHERE id='sub' AND head_id='s1'")
      .run().changes,
    0,
  );
  put("export_batch", "batch", "s1", "final", "{}", "{}", 1);
  for (const [role, state] of [
    ["visual", "verified"],
    ["voice", "failed"],
  ])
    put(
      "export_file",
      "batch",
      role,
      role,
      role + ".srt",
      null,
      state,
      null,
      null,
    );
  eq(value("SELECT count(*) FROM export_file WHERE state<>'verified'"), 1);
  inspect(db);
  await backup(db, join(root, "snapshot.db"));
  close(db);
  for (const file of ["project.db", "snapshot.db"]) {
    const restored = open(file);
    inspect(restored);
    eq(
      value("SELECT body FROM unit_part WHERE id='p'", restored),
      "Đợi tôi 5 phút.",
    );
    eq(value("SELECT state FROM job WHERE id='j1'", restored), "cancelled");
    eq(value("SELECT count(*) FROM result", restored), 1);
  }
  console.log({
    sqlite: value("SELECT sqlite_version()", catalog),
    tables,
    columns,
    checks,
    negative,
  });
} finally {
  for (const db of connections) close(db);
  rmSync(root, { recursive: true, force: true, maxRetries: 3 });
}
