const video = document.querySelector("video"),
  bar = document.querySelector("input"),
  label = document.querySelector("output"),
  cue = document.querySelector("strong");
const log = {
  requests: [],
  frames: [],
  events: [],
  markers: [],
  lifecycle: [],
};
const now = () => performance.now(),
  sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const event = (type, value) => log.events.push({ ms: now(), type, value });
const save = async (status, done = false) => {
  await fetch("result", {
    method: "POST",
    body: JSON.stringify({ ...log, status, done }),
  });
};
let pts,
  source,
  last,
  current,
  id = 0,
  play,
  watcher,
  generation = 0,
  ctx,
  node;
const cover = (t) => pts.findLast((x) => x <= t);
function frame(time, m) {
  watcher = video.requestVideoFrameCallback(frame);
  const actual = m.mediaTime * 1000,
    presented = m.presentationTime;
  last = actual;
  const row = {
    source,
    id: current?.id,
    play: play?.name,
    callback: time,
    presented,
    expectedDisplay: m.expectedDisplayTime,
    actual,
    number: m.presentedFrames,
  };
  log.frames.push(row);
  if (play) {
    if (actual >= 8000 && actual < 10000 && play.cut && !play.right)
      play.right = presented;
    if (!play.cut && actual < 5000) play.left = presented;
    for (const [i, x] of [3200, 8000, 8800].entries()) {
      if (actual >= x - 0.1 && actual < x + 160 && !play.rows[i].video) {
        play.rows[i].video = presented - play.zero;
        play.rows[i].pts = actual;
      }
    }
  }
  if (!current || presented < current.request) return;
  current.callbacks++;
  current.last = actual;
  if (current.presented != null) {
    if (Math.abs(actual - current.goal) > 0.1) current.stale++;
  } else if (Math.abs(actual - current.goal) <= 0.1) {
    current.presented = presented;
    current.latency = presented - current.request;
    current.actual = actual;
    current.status = "match";
  } else current.wrongFrames++;
}
async function load(name) {
  if (watcher != null) video.cancelVideoFrameCallback(watcher);
  source = name;
  pts = data.sources[name];
  last = null;
  current = null;
  video.src = name;
  await new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(Error("load timeout")), 8000);
    video.onloadeddata = () => {
      clearTimeout(timer);
      resolve();
    };
    video.onerror = () => reject(Error("media " + video.error.code));
  });
  watcher = video.requestVideoFrameCallback(frame);
  bar.max = pts.at(-1);
  await sleep(150);
  event("load", name + " " + video.videoWidth + "x" + video.videoHeight);
}
let action;
function issue(e) {
  const target = +bar.value,
    goal = cover(target);
  const same = last != null && Math.abs(last - goal) < 0.1;
  if (current?.status === "pending") current.status = "superseded";
  current = {
    id: ++id,
    source,
    ...action,
    kind: e.type,
    target,
    goal,
    same,
    callbacks: 0,
    wrongFrames: 0,
    stale: 0,
    status: "pending",
    request: now(),
  };
  log.requests.push(current);
  video.currentTime = target / 1000;
}
for (const type of ["pointerdown", "pointermove", "pointerup"])
  bar.addEventListener(type, (e) => {
    if (!e.isTrusted) issue(e);
  });
function send(target, phase, trial, step = 0, type = "pointerup", timeline) {
  action = { phase, trial, step, timeline };
  bar.value = target;
  bar.dispatchEvent(
    new PointerEvent(type, { buttons: type === "pointerup" ? 0 : 1 }),
  );
}
async function settle() {
  const r = current;
  while (r.status === "pending" && now() - r.request < 750) await sleep(5);
  if (r.status === "pending")
    r.status =
      r.same && !r.callbacks
        ? "same-no-callback"
        : r.callbacks
          ? "wrong"
          : "timeout";
  await sleep(100);
  r.end = now();
  current = null;
}
let seed = 44;
function random() {
  seed = (1664525 * seed + 1013904223) >>> 0;
  return seed / 4294967296;
}
async function seeks(name) {
  await load(name);
  const max = pts.at(-2);
  for (const [phase, n] of [
    ["warm", 5],
    ["even", 30],
    ["random", 30],
  ]) {
    label.value = name + " · " + phase;
    for (let i = 0; i < n; i++) {
      send(max * (phase === "even" ? (i + 0.5) / n : random()), phase, i);
      await settle();
    }
  }
  for (let i = 0; i < 10; i++) {
    label.value = name + " · drag " + (i + 1);
    const a = random() * 0.35,
      b = 0.65 + random() * 0.35;
    for (let j = 0; j < 20; j++) {
      send(
        max * (a + ((b - a) * (i % 2 ? 19 - j : j)) / 19),
        "drag",
        i,
        j,
        j === 0 ? "pointerdown" : "pointermove",
      );
      await sleep(16);
    }
    send(max * (i % 2 ? a : b), "release", i, 20);
    await settle();
  }
  send(log.requests.at(-1).target, "same", 0);
  await settle();
  event("quality", JSON.stringify(video.getVideoPlaybackQuality()));
  event("heap", performance.memory?.usedJSHeapSize);
  await save(name);
}
async function audio() {
  ctx = new AudioContext();
  await ctx.audioWorklet.addModule("pulse.js");
  node = new AudioWorkletNode(ctx, "pulse");
  ctx.createMediaElementSource(video).connect(node).connect(ctx.destination);
  await ctx.resume();
  event("audio", ctx.state + " " + ctx.sampleRate);
  node.port.onmessage = (e) => {
    if (!play) return;
    const t = now() + (e.data - ctx.currentTime) * 1000 - play.zero;
    event("pulse", play.name + " " + t);
    const r = play.rows.find((r) => Math.abs(t - r.srt) < 300);
    if (r && r.audio == null) r.audio = t;
  };
}
async function join(speed, trial) {
  video.pause();
  video.playbackRate = speed;
  const name = speed + "x-" + trial;
  label.value = "join " + name;
  send(2613, "preroll", name);
  await settle();
  const rows = data.cues[speed].map(([srt, end, text]) => ({
    name,
    speed,
    text,
    srt,
    end,
  }));
  const before = video.getVideoPlaybackQuality();
  const zero = now() - 2600 / speed;
  play = { name, rows, zero };
  await video.play();
  await new Promise((resolve) => {
    function tick() {
      const t = now() - zero,
        x = t * speed;
      if (x >= 4000 && !play.cut) {
        play.cut = t;
        video.currentTime = (7973 + x - 4000) / 1000;
      }
      bar.value = x < 4000 ? 13 + x : 7973 + x - 4000;
      const active = rows.find((r) => t >= r.srt && t < r.end);
      if (active && active.cue == null) active.cue = t;
      cue.textContent = active?.text ?? "";
      if (x >= 5400) resolve();
      else requestAnimationFrame(tick);
    }
    requestAnimationFrame(tick);
  });
  video.pause();
  const after = video.getVideoPlaybackQuality();
  for (const r of rows) {
    for (const key of ["video", "audio", "cue"])
      if (r[key] != null) r[key + "Delta"] = r[key] - r.srt;
    if (r.audio != null && r.video != null) r.av = r.audio - r.video;
    r.switchMs = play.cut;
    r.dropped = after.droppedVideoFrames - before.droppedVideoFrames;
    r.total = after.totalVideoFrames - before.totalVideoFrames;
    if (play.left && play.right) r.lastLeftToPulse = play.right - play.left;
    log.markers.push(r);
  }
  play = null;
  await sleep(120);
  await save(name);
}
async function lifecycle(type) {
  const g = ++generation;
  const row = { type, request: now(), late: 0, accepted: 0 };
  log.lifecycle.push(row);
  video.requestVideoFrameCallback((_, m) => {
    row.callback = now();
    row.pts = m.mediaTime * 1000;
    if (g !== generation) {
      row.late++;
      return;
    }
    row.accepted++;
  });
  video.currentTime = 9.3;
  row.seeking = video.seeking;
  generation++;
  row.invalidated = now();
  video.pause();
  if (type === "switch") await load("vietsub");
  if (type === "close") {
    video.cancelVideoFrameCallback(watcher);
    video.removeAttribute("src");
    video.load();
    video.remove();
  }
  await sleep(500);
  row.end = now();
}
let data;
try {
  event("browser", navigator.userAgent);
  event(
    "screen",
    [
      screen.width,
      screen.height,
      devicePixelRatio,
      innerWidth,
      innerHeight,
    ].join(" "),
  );
  document.onvisibilitychange = () =>
    event("visibility", document.visibilityState);
  event("visibility", document.visibilityState);
  data = await (await fetch("data")).json();
  for (const name of Object.keys(data.sources)) await seeks(name);
  await load("vfr");
  for (const t of [3999, 4000, 4001]) {
    send(t < 4000 ? t + 13 : t + 3973, "boundary", t, 0, "pointerup", t);
    await settle();
  }
  try {
    await audio();
  } catch (e) {
    event("audio error", e.name);
  }
  for (const speed of [1, 0.8, 1.25])
    for (let i = 1; i <= 3; i++) await join(speed, i);
  await video.play();
  await sleep(100);
  await lifecycle("pause");
  video.currentTime = 1;
  await sleep(200);
  if (data.sources.vietsub) await lifecycle("switch");
  await lifecycle("close");
  await save("complete", true);
} catch (e) {
  event("exception", e.name + " " + e.message.split("http")[0]);
  await save("failed", true);
}
