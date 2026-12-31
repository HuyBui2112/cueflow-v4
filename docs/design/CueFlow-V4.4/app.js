const $ = (id) => document.getElementById(id),
  icons = {
    logo: "M20 6H9L3 12l6 6h11M9 12h12m-5-4 5 4-5 4",
    folder: "M3 5h7l2 3h9v12H3z",
    down: "m7 10 5 5 5-5",
    help: "M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M9 9a3 3 0 1 1 4 3l-1 1v1m0 3h.01",
    export: "M12 16V3m-5 5 5-5 5 5M4 14v6h16v-6",
    search: "M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0m-2 5 6 6",
    grid: "M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z",
    video: "M2 5h14v14H2zM16 10l6-4v12l-6-4z",
    music:
      "M9 17V5l12-3v13M9 17a3 3 0 1 1-6 0 3 3 0 1 1 6 0m12-2a3 3 0 1 1-6 0 3 3 0 1 1 6 0",
    sliders: "M3 6h8m4 0h6M3 12h2m4 0h12M3 18h11m4 0h3M11 4v4m-6 2v4m9 2v4",
    play: "M6 3l14 9-14 9z",
    pause: "M6 4h4v16H6zM14 4h4v16h-4z",
    next: "M5 5l10 7-10 7zM19 5v14",
    prev: "M19 5 9 12l10 7zM5 5v14",
    full: "M3 9V3h6m6 0h6v6m0 6v6h-6m-6 0H3v-6",
    undo: "M9 4 3 10l6 6M4 10h11a6 6 0 0 1 0 12",
    redo: "M15 4l6 6-6 6m5-6H9a6 6 0 0 0 0 12",
    cut: "M8 7a3 3 0 1 1-6 0 3 3 0 1 1 6 0m0 10a3 3 0 1 1-6 0 3 3 0 1 1 6 0M7 9l14 11M7 15 21 4",
    trash: "M3 6h18M9 6V3h6v3M5 6l1 15h12l1-15m-9 4v7m4-7v7",
    lock: "M5 10h14v11H5zM8 10V6a4 4 0 0 1 8 0v4",
    unlock: "M5 10h14v11H5zM8 10V6a4 4 0 0 1 8 0",
    eye: "M2 12Q12-3 22 12 12 27 2 12M15 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0",
    off: "M3 3l18 18M3 9l-1 3q5 8 13 7m-6-14q8-2 13 7l-2 3",
    plus: "M5 12h14M12 5v14",
    minus: "M5 12h14",
    close: "M5 5l14 14M19 5 5 19",
    sub: "M2 5h20v14H2zM5 12h5m3 0h6M5 15h14",
    snap: "M5 4v10a7 7 0 0 0 14 0V4h-4v10a3 3 0 0 1-6 0V4zM5 8h4m6 0h4",
    pointer: "M4 3l16 10-8 1-4 7z",
    reset: "M3 4v6h6M3 10a9 9 0 1 1 1 7",
    fit: "M2 4v16M22 4v16M6 12h12m-9-3-3 3 3 3m6-6 3 3-3 3",
    check: "m4 12 5 5L20 6",
  };
const I = (k) =>
  '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="' +
  (k == "logo" ? 2.8 : 1.7) +
  '" stroke-linecap="round" stroke-linejoin="round" class="' +
  k +
  '"><path d="' +
  icons[k] +
  '"/></svg>';

const esc = (s) =>
  String(s ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
const btn = (s, fn, c = "", icon = "", title = s) =>
  `<button class="${c}" title="${esc(title)}" aria-label="${esc(title)}" onclick="${esc(fn)}">${icon ? I(icon) : ""}${esc(s)}</button>`;
const icon = (i, f, t, c = "ghost") => btn("", f, c, i, t),
  menu = (s, f) => btn(s + "     ›", f, "menu");
const cats = [
    "Workspace",
    "Kho media",
    "Video Editor",
    "Subtitle Studio",
    "Voice Studio",
    "Workflow Studio",
    "Tác vụ và xuất",
    "Cài đặt",
  ],
  studios = [
    "Video Editor",
    "Subtitle Studio",
    "Voice Studio",
    "Remotion Studio",
    "Workflow Studio",
  ];
const clone = (x) => JSON.parse(JSON.stringify(x)),
  uid = () => Math.random().toString(36).slice(2),
  shot = (i) => `--x:${(i % 2) * 100}%;--y:${(Math.floor(i / 2) % 2) * 100}%`;
const pad = (x) => String(x).padStart(2, "0"),
  tc = (t) =>
    [
      Math.floor(t / 3600),
      Math.floor(t / 60) % 60,
      Math.floor(t) % 60,
      Math.floor(t * 30 + 0.001) % 30,
    ]
      .map(pad)
      .join(":");
const words = [
  "Mùa nước lên",
  "Nhìn từ trên cao",
  "Dòng sông uốn quanh chân núi.",
  "Giữa những cánh đồng",
  "Ninh Bình",
  "Sương tan trên núi.",
];
const lanes = [
  ["V2", "V1", "Lời gốc", "Nhạc nền", "Phụ đề"],
  ["OCR", "ASR", "Visual", "Voice", "Lời gốc"],
  ["Lời đọc", "Voice", "Lời gốc"],
  ["Tiêu đề", "Văn bản", "Đồ họa"],
  ["Video", "Phụ đề", "Giọng đọc"],
];
let P = null,
  studio = 0,
  selected = 0,
  trash = false,
  filter = "",
  query = "",
  search = "",
  asset = 0,
  pos = 12.25,
  zoom = 1,
  snap = true,
  sel = "",
  tim,
  playing = false,
  clipboard,
  undo = [],
  redo = [],
  links = {},
  tick,
  sortAsc = false;
const clip = (l, s, e, text, pic = 0, ref = "") => ({
  l,
  s,
  e,
  text,
  pic,
  ref,
  id: uid(),
  scale: 100,
  rate: 1,
  offset: 0,
});
function doc(name, k, sample = false) {
  let clips = [];
  if (sample && k === 0)
    clips = [
      clip(0, 3, 9, "Tiêu đề.png", 3),
      clip(1, 0, 16, "Ninh Bình.mp4", 1),
      clip(1, 16, 32, "Hạ Long.mp4", 0),
      clip(2, 0, 32, "Lời gốc.wav"),
      clip(3, 0, 30, "Nhạc nền.wav"),
      clip(4, 4, 8, "Việt Nam từ trên cao"),
      clip(4, 18, 24, "Dòng sông uốn quanh chân núi."),
    ];
  if (sample && (k === 1 || k === 2)) {
    lanes[k]
      .slice(0, -1)
      .forEach((_, l) =>
        words.forEach((s, j) =>
          clips.push(clip(l, j * 5.3, j * 5.3 + 5 - (l === 1 ? 0.4 : 0), s, 1)),
        ),
      );
    clips.push(clip(lanes[k].length - 1, 0, 32, "Lời gốc.wav"));
  }
  return {
    name,
    clips,
    locks: [],
    sample,
    sync: true,
    dirty: false,
    steps: ["Video Editor", "Subtitle Studio", "Voice Studio"],
  };
}
function project(name, path, sample = false, pic = 0) {
  let media = sample
    ? [
        "Bản dựng 01",
        "Ninh Bình.mp4",
        "Hạ Long.mp4",
        "Lời gốc.wav",
        "Lời Việt.srt",
        "Nhạc nền.wav",
        "Tiêu đề.png",
      ].map((name, i) => ({
        name,
        id: uid(),
        pic: [1, 1, 0, 2, 0, 1, 3][i],
        type: ["Bản dựng", "Video", "Video", "Audio", "SRT", "Audio", "Ảnh"][i],
      }))
    : [];
  let docs = studios.map((_, k) =>
    sample
      ? [
          [
            "Bản dựng 01",
            "Lời Việt.srt",
            "Lời đọc 01",
            "Đoạn mở đầu",
            "Quy trình 01",
          ][k],
          [
            "Đoạn mở đầu",
            "Tập 02.srt",
            "Lời đọc 02",
            "Bảng tên",
            "Quy trình 02",
          ][k],
        ].map((n) => doc(n, k, true))
      : [],
  );
  if (sample) media[0].clips = clone(docs[0][0].clips);
  return {
    name,
    path,
    pic,
    media,
    docs,
    active: [0, 0, 0, 0, 0],
    job: sample ? "Tạm dừng" : "",
    time: Date.now() - pic * 86400000,
  };
}
let list;
try {
  list = JSON.parse(localStorage.getItem("cf4.web"));
} catch {}
list ??= [
  "Việt Nam từ trên cao",
  "Chuyện rừng mùa mưa",
  "Bước trên con đường trường sinh",
  "Thất Tội Thẩm Phán",
  "Dấu chân miền núi",
].map((n, i) =>
  project(
    n,
    "E:/CueFlow/" +
      ["VietNam", "RungMua", "TruongSinh", "ThatToi", "MienNui"][i],
    true,
    i,
  ),
);
const persist = () => {
  try {
    localStorage.setItem("cf4.web", JSON.stringify(list));
  } catch {
    note("Trình duyệt không thể lưu thêm dữ liệu.");
  }
};
const D = () => P?.docs[studio][P.active[studio]],
  C = () => D()?.clips.find((c) => c.id === sel),
  at = (l) => D()?.clips.find((c) => c.l === l && c.s <= pos && c.e > pos);
function note(s) {
  $("toast").textContent = s;
  clearTimeout(tim);
  tim = setTimeout(() => ($("toast").textContent = ""), 2800);
}
function closeM() {
  $("modal").close();
}
function dialog(
  title,
  body,
  ok = "",
  fn = "",
  type = "primary",
  tag = "CueFlow",
  wide = false,
) {
  pause();
  let m = $("modal");
  m.className = wide ? "wide" : "";
  m.innerHTML = `<div class="flex"><b class="caption">${esc(tag)}</b><div class="end">${icon("close", "closeM()", "Đóng")}</div></div><h2>${esc(title)}</h2>${body}${ok ? `<div class="actions">${btn("Đóng", "closeM()") + btn(ok, fn, type)}</div>` : ""}`;
  if (!m.open) m.showModal();
  m.scrollTop = 0;
}
const field = (s, id, v = "") =>
  `<label class="formrow">${s}<input id="${id}" value="${esc(v)}"></label>`;
const brand = `<div class="flex logoText">${I("logo")}CueFlow</div>`;
function thumb(a) {
  return `<div class="thumb" style="${a.type === "Audio" || a.type === "SRT" ? "background-image:none" : shot(a.pic || 0)}">${a.type === "Audio" ? I("music") : a.type === "SRT" ? "SRT" : a.type === "Ảnh" && links[a.id] ? `<img src="${links[a.id]}" width="100%">` : ""}</div>`;
}
function formProject(i = -1) {
  dialog(
    i < 0 ? "Tạo dự án" : "Sửa thông tin",
    field("Tên dự án", "pname", list[i]?.name || "Dự án mới") +
      field("Thư mục tham chiếu", "ppath", list[i]?.path || "E:/CueFlow/") +
      '<p>Đường dẫn dùng làm nhãn. Trình duyệt không tạo thư mục trên máy.</p><span class="bad" id="err"></span>',
    i < 0 ? "Tạo dự án trống" : "Lưu thay đổi",
    "commitP(" + i + ")",
  );
}
function commitP(i) {
  let n = $("pname").value.trim(),
    path = $("ppath").value;
  if (
    !n ||
    list.some(
      (x, j) =>
        i !== j && !x.deleted && x.name.toLowerCase() === n.toLowerCase(),
    )
  )
    return ($("err").textContent =
      "Nhập tên khác, tên đang trống hoặc bị trùng.");
  closeM();
  if (i < 0) {
    list.push(project(n, path));
    trash = false;
    shelf = "all";
    query = "";
    openP(list.length - 1);
  } else {
    Object.assign(list[i], { name: n, path, time: Date.now() });
    persist();
    home();
  }
}
function removeP(i) {
  if (list[i].deleted) {
    list[i].deleted = false;
    persist();
    home();
    return;
  }
  dialog(
    "Xóa dự án?",
    "<p>" +
      esc(list[i].name) +
      " sẽ được chuyển vào mục Đã xóa. Tệp nguồn vẫn được giữ nguyên.</p>",
    "Chuyển vào Đã xóa",
    `list[${i}].deleted=true;persist();closeM();home()`,
    "danger",
  );
}
function openP(i) {
  category = "Video";
  closeM();
  selected = i;
  P = list[i];
  P.time = Date.now();
  asset = 0;
  filter = search = "";
  clipboard = null;
  persist();
  switchTo(Math.max(0, studios.indexOf(prefs.start)));
}
function leave() {
  if (!prefs.ask) return exitP();
  dialog(
    "Đóng dự án?",
    "<p>Lưu trạng thái tài liệu và tạm dừng tác vụ mô phỏng. Các tệp đã nhập cần được liên kết lại sau khi tải lại trang.</p>",
    "Tạm dừng và đóng",
    "exitP()",
  );
}
function exitP() {
  stopLayers(true);
  pause();
  closeM();
  if (P?.job) P.job = "Tạm dừng";
  persist();
  P = null;
  home();
}
function switchTo(k, j) {
  pause();
  widePreview = false;
  studio = k;
  showBin = false;
  subSearch = subFilter = "";
  if (j != null) P.active[k] = j;
  let d = D();
  if (d && !d.layout42) {
    d.layout42 = true;
    if (k === 1 && !d.sample) d.sync = prefs.sync;
    if (k === 3 && d.sample && !d.clips.length)
      d.clips = [
        clip(0, 0, 6, "Việt Nam từ trên cao"),
        clip(1, 0, 6, "Ninh Bình"),
        clip(2, 0, 6, "Cảnh nền"),
      ];
    if (k === 4 && !d.clips.length)
      d.clips = d.steps.map((x, i) => clip(i, i * 10, i * 10 + 10, x));
  }
  undo = [];
  redo = [];
  pos =
    D()?.clips.length &&
    D().clips.some((x) => x.text === "Ninh Bình.mp4" || x.text === words[2])
      ? 12.25
      : 0;
  sel = at(k === 1 ? 2 : k ? 0 : 1)?.id || D()?.clips[0]?.id;
  if (studio === 1 && d?.lastCue && d.clips.some((c) => c.id === d.lastCue)) {
    sel = d.lastCue;
    pos = C().s;
  }
  render();
}
function render() {
  pause();
  stopLayers(true);
  editor();
}
function newDoc() {
  dialog(
    "Tài liệu mới",
    field(
      "Tên",
      "dn",
      ["Bản dựng", "Phụ đề", "Lời đọc", "Đoạn mở đầu", "Quy trình"][studio] +
        " " +
        pad(P.docs[studio].length + 1),
    ),
    "Tạo",
    'pushDoc(doc($("dn").value||"Mới",studio))',
  );
}
function pushDoc(d) {
  closeM();
  P.docs[studio].push(d);
  switchTo(studio, P.docs[studio].length - 1);
  persist();
}
function closeDoc() {
  dialog(
    "Đóng tài liệu?",
    "<p>Những thay đổi chưa lưu vào kho sẽ mất khi đóng tab này.</p>",
    "Đóng tài liệu",
    "P.docs[studio].splice(P.active[studio],1);closeM();switchTo(studio,0);persist()",
    "danger",
  );
}
function assets() {
  if (!$("assets")) return;
  gridAssets();
}
function picker() {
  dialog(
    "Mở từ kho media",
    btn("Nhập tệp", "$('files').click()", "soft", "plus") +
      P.media
        .map((a, i) => menu(a.type + "　 /　 " + a.name, "useAsset(" + i + ")"))
        .join(""),
  );
}
function info(i) {
  let a = P.media[i];
  dialog(
    a.name,
    "<p>" +
      a.type +
      "</p>" +
      studios
        .slice(0, 3)
        .map((s, k) => menu("Mở trong " + s, `switchTo(${k});useAsset(${i})`))
        .join("") +
      menu("Sử dụng trong tài liệu hiện tại", "useAsset(" + i + ",true)") +
      menu("Liên kết lại tệp cùng tên", "$('files').click()"),
  );
}
function fileIn(files) {
  closeM();
  for (let f of files) {
    let type = /\.srt$/i.test(f.name)
      ? "SRT"
      : { video: "Video", audio: "Audio", image: "Ảnh" }[f.type.split("/")[0]];
    if (!type) {
      note("Không hỗ trợ " + f.name);
      continue;
    }
    let a = P.media.find(
      (a) => a.local && a.name === f.name && a.size === f.size,
    );
    if (!a) {
      a = { id: uid(), name: f.name, type, size: f.size, pic: 0, local: true };
      P.media.unshift(a);
    }
    if (links[a.id]) URL.revokeObjectURL(links[a.id]);
    links[a.id] = URL.createObjectURL(f);
    category = type;
    if (type === "Ảnh") {
      let im = new Image();
      im.onload = () => {
        a.dim = im.width + " × " + im.height;
        persist();
      };
      im.src = links[a.id];
    }
    if (type === "SRT")
      f.text().then((t) => {
        a.cues = parseSrt(t);
        persist();
      });
    if (type === "Video" || type === "Audio") {
      let el = document.createElement("video");
      el.onloadedmetadata = () => {
        if (el.videoWidth) a.dim = el.videoWidth + " × " + el.videoHeight;
        if (Number.isFinite(el.duration)) a.length = el.duration;
        if (type === "Audio") measureAudio(f, a);
        persist();
      };
      el.src = links[a.id];
    }
  }
  filter = search = "";
  asset = 0;
  persist();
  render();
  note(
    $("canvas")
      ? "Bấm vào tài nguyên để thêm vào timeline."
      : "Nhấp đúp vào tệp để mở.",
  );
}
$("files").onchange = (e) => {
  fileIn(e.target.files);
  e.target.value = "";
};
function parseSrt(t) {
  let sec = (s) =>
    s
      .replace(",", ".")
      .split(":")
      .reduce((a, v) => a * 60 + Number(v), 0);
  return t
    .replace(/\r/g, "")
    .trim()
    .split(/\n\s*\n/)
    .flatMap((b) => {
      let m = b.match(/([\d:,\.]+) --> ([\d:,\.]+)[^\n]*\n([\s\S]+)/);
      return m && sec(m[2]) > sec(m[1])
        ? [clip(2, sec(m[1]), sec(m[2]), m[3])]
        : [];
    });
}
function useAsset(i, insert = false, where = pos) {
  let a = P.media[i];
  if (!a) return;
  closeM();
  if (a.local && !links[a.id] && a.type !== "SRT")
    return note("Hãy nhập lại tệp nguồn cùng tên và dung lượng.");
  if (!studio && insert && D()) return insertMedia(i, where);
  let d = insert && D() ? D() : doc(a.name, studio);
  if (a.type === "SRT") {
    if (studio === 1 && insert) save();
    let cues =
      a.cues ??
      (a.local ? [] : words.map((s, i) => clip(2, i * 5.3, i * 5.3 + 5, s)));
    if (!cues.length) return note("Không đọc được câu nào từ SRT.");

    let ls = studio === 1 ? [2, 3] : [studio ? 0 : 4];
    if (studio === 1) {
      d.sub43 = false;
      d.phase = 1;
      d.sample = false;
      d.lastCue = null;
    }
    d.clips = d.clips
      .filter((c) => !ls.includes(c.l))
      .concat(ls.flatMap((l) => cues.map((c) => ({ ...c, l, id: uid() }))));
  } else if (a.type === "Bản dựng") {
    if (!studio) {
      if (insert) {
        save();
        d.clips.push(
          ...a.clips.map((c) => ({
            ...c,
            s: c.s + where,
            e: c.e + where,
            id: uid(),
          })),
        );
      } else d.clips = clone(a.clips);
    } else d.source = a.id;
  } else if (studio && a.type !== "Audio") d.source = a.id;
  else {
    let l =
      a.type === "Audio" ? (studio === 1 ? 4 : 2) : a.type === "Ảnh" ? 0 : 1;
    let s = insert ? where : 0;
    d.clips.push(clip(l, s, s + (a.length || 10), a.name, a.pic, a.id));
  }
  if (insert && D()) {
    d.dirty = true;
    persist();
    render();
  } else pushDoc(d);
}
function saveDoc() {
  dialog(
    studio ? "Lưu phụ đề vào kho" : "Lưu bản dựng vào kho",
    field(
      "Tên tài nguyên",
      "an",
      D().name.replace(/\.srt$/i, "") + (studio ? ".srt" : ""),
    ) +
      (studio === 1
        ? '<label class="formrow">Track<select id="lane"><option value="2">Visual</option><option value="3">Voice</option></select></label>'
        : "") +
      "<p>Tạo một phiên bản mới, giữ nguyên tài nguyên nguồn.</p>",
    "Lưu vào kho",
    "commitAsset()",
  );
}
function commitAsset() {
  let name = $("an").value.trim() || D().name,
    type = studio ? "SRT" : "Bản dựng",
    a = {
      id: uid(),
      type,
      name,
      pic: 1,
      v: P.media.filter((x) => x.name === name).length + 1,
    };
  if (!studio) {
    a.clips = clone(D().clips);
    category = "Video";
  } else
    a.cues = clone(
      D().clips.filter((c) => c.l === Number($("lane")?.value || 0)),
    );
  P.media.unshift(a);
  D().dirty = false;
  asset = 0;
  filter = search = "";
  persist();
  closeM();
  render();
  note("Đã lưu " + name + " vào kho chung");
}

function inspector() {
  if (studio === 1 && D()) return subInspector();
  if (!studio) properties();
  else customPanels();
}
function duration() {
  let d = D(),
    a = P.media.find((x) => x.id === d.source);
  return (
    Math.max(
      d.clips.length || a ? 1 : 32,
      ...d.clips.map((c) => c.e),
      a?.length || 0,
      ...(a?.clips || []).map((c) => c.e),
    ) || 32
  );
}
function paint() {
  if ($("screen") && D()) drawLayers();
}
function pause() {
  stopAt = Infinity;
  stopLayers();
  playing = false;
  $("player")?.pause();
  cancelAnimationFrame(tick);
  let b = document.querySelector(".rail button:nth-of-type(2)");
  if (b) b.innerHTML = I("play");
}
function play() {
  if (playing) return pause();
  if (pos >= duration()) pos = 0;
  playing = true;
  ac?.resume();
  document.querySelector(".rail button:nth-of-type(2)").innerHTML = I("pause");
  let t = performance.now();
  function frame(n) {
    if (!playing) return;
    seek(pos + ((n - t) / 1000) * playbackSpeed);
    t = n;
    if (pos >= stopAt) {
      seek(stopAt);
      pause();
    } else if (pos >= duration()) pause();
    else tick = requestAnimationFrame(frame);
  }
  tick = requestAnimationFrame(frame);
}
function seek(v) {
  pos = Math.min(duration(), Math.max(0, v));
  paint();
}
const pps = () =>
  Math.max(
    0.2,
    (($("tl").clientWidth - 112) / Math.max(32, duration())) * zoom,
  );
function wave() {
  let path = "";
  for (let j = 0; j < 320; j++) {
    let h = 3 + Math.abs(Math.sin(j * 0.14) * Math.cos(j * 0.72)) * 34;
    path += "M" + 3 * j + " " + (20 - h / 2) + "v" + h;
  }
  return `<svg class="wave" viewBox="0 0 960 40" preserveAspectRatio="none"><path d="${path}" stroke="#48e0c3" stroke-width="1.8"/></svg>`;
}
function timeline() {
  let d = D(),
    el = $("tl"),
    px = pps(),
    len = Math.max(32, duration()),
    w = len * px + 110,
    step = Math.max(1, Math.ceil(87 / px)),
    ticks = "";
  for (let j = 0; j < len - step * 0.45; j += step)
    ticks += `<small style="left:${110 + j * px}px">${tc(j).slice(j >= 3600 ? 0 : 3, 8)}</small>`;
  el.innerHTML = `<div class="tools">${icon("pointer", 'note("Kéo clip để di chuyển, kéo cạnh để đổi thời lượng.")', "Chọn", "on") + icon("cut", "split()", "Tách tại đầu phát · S") + icon("undo", "historyStep(undo,redo)", "Hoàn tác") + icon("redo", "historyStep(redo,undo)", "Làm lại") + icon("trash", "erase()", "Xóa") + icon("snap", "snap=!snap;timeline()", "Hút điểm", snap ? "on" : "ghost")}${studio === 1 ? btn("Visual + Voice", "D().sync=!D().sync;timeline();persist()", d.sync ? "soft" : "ghost") : ""}${!studio ? editorTools() : studioTools()}<span class="grow"></span>${icon("minus", "zoomBy(.8)", "Thu nhỏ")}<small>${Math.round(zoom * 100)}%</small>${icon("plus", "zoomBy(1.25)", "Phóng to") + icon("fit", "zoom=1;timeline()", "Vừa khung")}</div><div id="bed" class="bed" style="width:${w}px"><div class="ruler" style="--minor:${(px * step) / 5}px"><b>30 fps</b>${ticks}</div>${lanes[
    studio
  ]
    .map(
      (name, l) =>
        `<div class="track" data-lane="${l}"><b>${name}${icon(d.locks[l] ? "lock" : "unlock", `D().locks[${l}]=!D().locks[${l}];persist();timeline();inspector()`, "Khóa track")}</b>${d.clips
          .filter((c) => c.l === l)
          .map(
            (c) =>
              `<div class="clip ${sel === c.id ? "sel" : ""} ${!studio && l === 1 ? (c.ref ? "frames local" : "frames") : ""}" data-id="${c.id}" style="left:${110 + c.s * px}px;width:${Math.max(5, (c.e - c.s) * px - 2)}px;${shot(c.pic)};${name === "Visual" ? "background:#193c39;color:#48e0c3" : name === "Voice" ? "background:#493824;color:#ffbf69" : name === "ASR" ? "background:#413455;color:#dfcaff" : name === "Lời gốc" ? "background:none" : ""}">${!studio && l === 1 ? clipStrip(c) : ""}<i data-edge="s"></i>${name === "Lời gốc" ? audioShape(c) : `<span>${esc(c.text)}</span>`}<i data-edge="e"></i></div>`,
          )
          .join("")}</div>`,
    )
    .join(
      "",
    )}<div class="playhead" id="head" style="left:${110 + pos * px}px"></div></div>`;
  let tabs = el.querySelector(".docs"),
    active = tabs?.querySelector(".on");
  if (active) tabs.scrollLeft = active.offsetLeft - tabs.offsetLeft;
  $("bed").onpointerdown = drag;
  $("bed").oncontextmenu = (e) => {
    e.preventDefault();
    let a = e.target.closest(".clip");
    if (a) {
      sel = a.dataset.id;
      inspector();
      context();
    }
  };
}
function context() {
  dialog(
    "Thao tác trên " + (studio ? "câu" : "clip"),
    menu("Tách tại đầu phát   ·   S", "closeM();split()") +
      menu("Sao chép   ·   Ctrl+C", "closeM();copyClip()") +
      menu("Dán vào vị trí hiện tại   ·   Ctrl+V", "closeM();pasteClip()") +
      menu("Xóa và dồn khoảng trống", "closeM();erase(true)") +
      menu("Các tình huống mẫu", studio ? "demo('D6')" : "demo('C1')"),
  );
}
function zoomBy(n) {
  zoom = Math.min(16, Math.max(1, zoom * n));
  timeline();
}
function save() {
  undo.push(clone(D().clips));
  if (undo.length > 60) undo.shift();
  redo = [];
}
function change() {
  if (studio === 1) reconcile();
  D().dirty = true;
  persist();
  timeline();
  inspector();
  paint();
  let b = document.querySelector(".docs button:not(.ghost)");
  if (b) b.textContent = D().name + " •";
}
function historyStep(a, b) {
  if (!a.length) return;
  b.push(clone(D().clips));
  D().clips = a.pop();
  change();
}
function pair(c) {
  return studio === 1 && D().sync && [2, 3].includes(c.l)
    ? D().clips.find((q) => q.l === 5 - c.l && Math.abs(q.s - c.s) < 0.001)
    : null;
}
function drag(e) {
  if (e.button || e.target.closest("b")) return;
  pause();
  let el = e.target.closest(".clip"),
    px = pps(),
    left = $("bed").getBoundingClientRect().left + 110;
  if (!el) {
    let move = (a) => seek((a.clientX - left) / px);
    move(e);
    window.onpointermove = move;
    window.onpointerup = () => (window.onpointermove = null);
    return;
  }
  sel = el.dataset.id;
  if (studio === 1) D().lastCue = sel;
  let c = C();
  if (studio === 1 && (pos < c.s || pos >= c.e)) seek(c.s);
  if (!studio) {
    category = kind(c);
    search = "";
    document.querySelector(".editor .find input").value = "";
    document
      .querySelectorAll(".editor .filters button")
      .forEach((b) =>
        b.classList.toggle("on", b.textContent === names4[category]),
      );
    assets();
  }
  if (pos < c.s || pos >= c.e) seek(c.s);
  inspector();
  document
    .querySelectorAll(".clip")
    .forEach((x) => x.classList.toggle("sel", x === el));
  if (D().locks[c.l]) return note("Track đã khóa");
  let old = clone(c),
    peer = pair(c),
    orig = peer && clone(peer),
    edge = e.target.dataset.edge,
    moved = false;
  if (peer && D().locks[peer.l]) return note("Track liên kết đã khóa");
  window.onpointermove = (a) => {
    let delta = (a.clientX - e.clientX) / px;
    if (!moved && Math.abs(delta * px) < 3) return;
    if (!moved) save();
    moved = true;
    let value = old[edge || "s"] + delta;
    if (snap) {
      let near = [
        pos,
        ...D()
          .clips.filter((q) => q !== c && q.l === c.l)
          .flatMap((q) => [q.s, q.e]),
      ].find((t) => Math.abs(t - value) * px < 6);
      if (near != null) value = near;
    }
    value = Math.max(0, Math.round(value * 30) / 30);
    if (edge === "e") c.e = Math.max(c.s + 0.1, value);
    else {
      c.s = edge
        ? Math.min(value, c.e - 0.1, orig ? orig.e - 0.1 : Infinity)
        : value;
      if (!edge) c.e = old.e + c.s - old.s;
      else c.offset = Math.max(0, old.offset + (c.s - old.s) * c.rate);
      if (peer) {
        peer.s = c.s;
        if (!edge) peer.e = orig.e + c.s - old.s;
      }
    }
    for (let x of [c, peer].filter(Boolean)) {
      let t = document.querySelector('[data-id="' + x.id + '"]');
      t.style.left = 110 + x.s * px + "px";
      t.style.width = Math.max(5, (x.e - x.s) * px - 2) + "px";
    }
    paint();
  };
  window.onpointerup = () => {
    window.onpointerup = null;
    window.onpointermove = null;
    if (moved) change();
  };
}
function edit(k, v) {
  let c = C();
  if (!c || D().locks[c.l]) return inspector();
  let q = pair(c);
  save();
  if (k === "s") {
    v = Math.max(0, Math.min(v, c.e - 0.1, q ? q.e - 0.1 : Infinity));
    if (q) q.s = v;
    c.offset = Math.max(0, c.offset + (v - c.s) * c.rate);
  }
  if (k === "e") v = Math.max(c.s + 0.1, v);
  if (k === "rate") {
    v = Math.max(0.25, Math.min(4, v));
    c.e = c.s + ((c.e - c.s) * c.rate) / v;
  }
  c[k] = v;
  if (studio && k === "text") {
    D().dirty = true;
    persist();
    timeline();
    paint();
    return;
  }
  change();
}
function split() {
  let c = C();
  if (!c || pos <= c.s || pos >= c.e || D().locks[c.l])
    return note("Đặt đầu phát bên trong clip đã chọn.");
  save();
  let n = { ...c, id: uid(), s: pos, offset: c.offset + (pos - c.s) * c.rate };
  if (studio === 1) {
    n.link = uid();
    c.sent = n.sent = c.approved = n.approved = false;
    let peer = pair(c);
    if (peer && D().sync && pos < peer.e) {
      if (D().locks[peer.l]) return note("Track liên kết đã khóa");
      D().clips.push({
        ...peer,
        id: uid(),
        s: pos,
        link: n.link,
        approved: false,
        sent: false,
      });
      peer.e = pos;
      peer.approved = peer.sent = false;
    }
  }
  c.e = pos;
  D().clips.push(n);
  sel = n.id;
  change();
}
function erase(ripple = false) {
  let c = C();
  if (!c || D().locks[c.l]) return;
  save();
  D().clips = D().clips.filter((x) => x !== c);
  if (ripple)
    D()
      .clips.filter((x) => x.l === c.l && x.s >= c.e)
      .forEach((x) => {
        x.s -= c.e - c.s;
        x.e -= c.e - c.s;
      });
  sel = "";
  change();
}
function copyClip() {
  if (C()) {
    clipboard = { source: studio, clip: clone(C()) };
    note("Đã sao chép clip");
  }
}
function pasteClip() {
  if (!clipboard || clipboard.source !== studio)
    return note("Sao chép trong cùng studio.");
  let c = clipboard.clip;
  if (D().locks[c.l]) return;
  save();
  sel = uid();
  D().clips.push({ ...c, link: uid(), id: sel, s: pos, e: pos + c.e - c.s });
  change();
}
function addCue() {
  if ((studio === 1 ? [2, 3] : [0]).some((l) => D().locks[l]))
    return note("Track đã khóa");
  save();
  for (let l of studio === 1 ? [2, 3] : [0]) {
    let c = clip(l, pos, pos + 3, studio === 3 ? "Tiêu đề mới" : "Câu mới");
    D().clips.push(c);
    sel = c.id;
  }
  change();
}

function catalog() {
  dialog(
    "Thư viện thao tác",
    `<div class="catalog">${cats
      .map(
        (cat, j) =>
          `<section><h3><span class="accent">0${j + 1}　</span>${cat}</h3>${cases
            .slice(j * 7, j * 7 + 7)
            .map((a, i) =>
              menu(a[0], `demo('${String.fromCharCode(j + 65)}${i + 1}')`),
            )
            .join("")}</section>`,
      )
      .join("")}</div>`,
    "",
    "",
    "",
    "56 tình huống · Dữ liệu minh họa",
    true,
  );
}
function demo(k) {
  if (k.startsWith("#")) {
    let num = +k.slice(1);
    if (!P || num === 1) return catalog();
    closeM();
    if (num === 10 && D() && studio < 3) return saveDoc();
    if (num === 12) return demo("E1");
    if (num === 9) return leave();
    if (num === 8) return settings();
    if (num >= 3 && num <= 7) switchTo(num - 3);
    return;
  }
  let j = k.charCodeAt(0) - 65,
    [title, rows, desc, go] = cases[j * 7 + Number(k[1]) - 1],
    [s, to] = go.split(">");
  let body =
    k === "D1" || k === "D2"
      ? '<div class="stagepic roi" style="width:100%;aspect-ratio:auto"><span>河流环绕着山脚</span></div>'
      : k === "G1" || k === "F5"
        ? `<div class="mini"><progress value="${k === "G1" ? 64 : 25}" max="100"></progress></div>`
        : ["C2", "C7", "D5", "E4"].includes(k)
          ? `<div class="mini">00:00　　　　 00:05　　　　 00:10　　　　 00:15<div class="clip" style="width:70%">${k === "D5" ? "Visual · Dòng sông uốn quanh chân núi." : "Ninh Bình.mp4"}</div><div class="clip" style="width:60%;background:#193c39">${k === "D5" ? "Voice" : wave()}</div></div>`
          : "";
  body += rows
    .split(";")
    .map((row) => {
      let [a, b] = row.trim().split("=");
      if (!b) {
        b = a;
        a = "";
      }
      let [v, key] = b.split(">");
      let content =
        v[0] === "+"
          ? menu(v.slice(1), `demo('${key}')`)
          : v[0] === "?"
            ? `<span><input type="checkbox" checked> ${esc(v.slice(1))}</span>`
            : `<input style="${v[0] === "!" ? "border-color:#ff837e" : ""}" value="${esc(v.replace(/^!/, ""))}">`;
      return a ? `<label class="formrow">${esc(a)}${content}</label>` : content;
    })
    .join("");
  body += `<p class="${desc.startsWith("!") ? "warn" : ""}">${esc(desc.replace(/^!/, ""))}</p>${btn("Thư viện thao tác", "catalog()", "ghost", "grid")}`;
  dialog(
    title,
    body,
    s,
    `demo('${to}')`,
    ["C6", "G4"].includes(k) ? "danger" : "primary",
    k + "　/　" + cats[j] + "　·　Mô phỏng",
  );
}
function download(name, text) {
  let url = URL.createObjectURL(
      new Blob([text], { type: "text/plain;charset=utf-8" }),
    ),
    a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}
function downloadSrt(forced) {
  if (studio === 1 && !forced) return exportSub();
  let fmt = (n) =>
    new Date(Math.round(n * 1000))
      .toISOString()
      .slice(11, 23)
      .replace(".", ",");
  let l = !studio ? 4 : studio === 1 && C()?.l === 3 ? 3 : studio === 1 ? 2 : 0;
  if (forced) l = forced;
  let rows = D()
    .clips.filter((c) => c.l === l)
    .sort((a, b) => a.s - b.s)
    .map((c, i) => `${i + 1}\n${fmt(c.s)} --> ${fmt(c.e)}\n${c.text}\n`);
  if (!rows.length) return note("Chưa có câu để xuất.");
  download(
    D().name.replace(/\.srt$/i, "") + "-" + lanes[studio][l] + ".srt",
    rows.join("\n"),
  );
}
function backup(i) {
  download(
    list[i].name + ".json",
    JSON.stringify({ version: "CF4-web", project: list[i] }, null, 2),
  );
}
let fileJSON = document.createElement("input");
fileJSON.type = "file";
fileJSON.accept = ".json";
fileJSON.id = "openJSON";
fileJSON.hidden = true;
document.body.append(fileJSON);
fileJSON.onchange = async () => {
  try {
    let { version, project: p } = JSON.parse(await fileJSON.files[0].text());
    if (
      version !== "CF4-web" ||
      p.docs?.length !== 5 ||
      !Array.isArray(p.media)
    )
      throw Error();
    let clean = (x) => {
      if (
        !Number.isInteger(x.l) ||
        !Number.isFinite(x.offset) ||
        !/^[a-z0-9]+$/.test(x.id) ||
        typeof x.id !== "string" ||
        !Number.isInteger(x.pic) ||
        !Number.isFinite(x.s) ||
        !Number.isFinite(x.e) ||
        x.e < x.s ||
        x.e > 86400 ||
        !Number.isFinite(x.scale) ||
        !Number.isFinite(x.rate)
      )
        throw Error();
    };
    p.docs.flat().forEach((d) => {
      d.clips.forEach(clean);
      d.steps = studios.filter((_, i) => [0, 1, 2].includes(i));
    });
    p.media.forEach((a) => {
      if (
        !["Video", "SRT", "Audio", "Bản dựng", "Ảnh"].includes(a.type) ||
        !Number.isInteger(a.pic) ||
        (a.v && !Number.isInteger(a.v))
      )
        throw Error();
      a.clips?.forEach(clean);
      a.cues?.forEach(clean);
    });
    if (
      !p.active ||
      !p.docs.every(
        (docs, k) =>
          Number.isInteger(p.active[k]) &&
          p.active[k] >= 0 &&
          p.active[k] < Math.max(1, docs.length) &&
          docs.every(
            (d) => typeof d.name === "string" && Array.isArray(d.locks),
          ),
      )
    )
      throw Error();
    p.media.forEach((a) => {
      if (
        typeof a.name !== "string" ||
        typeof a.id !== "string" ||
        !a.id.match(/^[a-z0-9]+$/) ||
        (a.length != null && (!Number.isFinite(a.length) || a.length > 86400))
      )
        throw Error();
    });
    p.deleted = false;
    p.name += " (nhập)";
    p.pic = 0;
    list.push(p);
    trash = false;
    shelf = "all";
    selected = list.length - 1;
    persist();
    home();
  } catch {
    note("JSON không đúng định dạng CueFlow Web.");
  }
  fileJSON.value = "";
};
document.ondragover = (e) => e.preventDefault();
document.ondrop = (e) => {
  e.preventDefault();
  if (!P || settingPage) return;
  if (e.dataTransfer.files.length) return fileIn(e.dataTransfer.files);
  let idx = e.dataTransfer.getData("cf");
  if (idx !== "" && (studio || !D())) return addToStudio(+idx);
  if (idx !== "" && $("canvas"))
    return insertMedia(
      +idx,
      Math.max(
        0,
        (e.clientX - $("bed").getBoundingClientRect().left - 110) / pps(),
      ),
      Number(e.target.closest(".track")?.dataset.lane),
    );
  if (idx !== "")
    useAsset(
      +idx,
      !!D(),
      $("bed")
        ? Math.max(
            0,
            (e.clientX - $("bed").getBoundingClientRect().left - 110) / pps(),
          )
        : 0,
    );
};
document.onkeydown = (e) => {
  if (
    $("modal").open ||
    /INPUT|TEXTAREA|SELECT/.test(e.target.tagName) ||
    !D() ||
    settingPage ||
    studio > 2
  )
    return;
  if (e.altKey) return;
  if (e.target.role === "tab" && e.key.startsWith("Arrow")) return;
  let action = (
    e.ctrlKey || e.metaKey
      ? {
          s: studio >= 3 ? persist : saveDoc,
          c: copyClip,
          v: pasteClip,
          z: () => historyStep(undo, redo),
          y: () => historyStep(redo, undo),
        }
      : {
          " ": play,
          s: split,
          delete: () => erase(),
          arrowleft: () => seek(pos - 1 / 30),
          arrowright: () => seek(pos + 1 / 30),
        }
  )[e.key.toLowerCase()];
  if (action) {
    e.preventDefault();
    action();
  }
};
