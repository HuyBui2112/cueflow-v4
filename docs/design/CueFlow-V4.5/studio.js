const q = (s) => document.querySelector(s),
  all = (s) => [...document.querySelectorAll(s)];
all("[data-icon]").forEach((el) =>
  el.insertAdjacentHTML("afterbegin", icon(el.dataset.icon)),
);
const clamp = (n, min, max) => Math.min(max, Math.max(min, n));
const esc = (s) =>
  String(s)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
const pad = (n) => String(n).padStart(2, "0");
const clock = (t) =>
  [Math.floor(t / 3600), Math.floor(t / 60) % 60, Math.floor(t) % 60]
    .map(pad)
    .join(":");
const tc = (t) => clock(t) + ":" + pad(Math.floor(t * 30 + 1e-6) % 30);
const button = (action, name, title, active = false, extra = "") =>
  `<button data-act="${action}" title="${esc(title)}" aria-label="${esc(title)}" class="${active ? "active" : ""}" ${extra}>${icon(name)}</button>`;
let notice;
function toast(s) {
  q("#toast").textContent = s;
  clearTimeout(notice);
  notice = setTimeout(() => (q("#toast").textContent = ""), 3200);
}
const media = [
  { name: "Bình minh.mp4", pic: 0 },
  { name: "Ninh Bình.mp4", pic: 1 },
  { name: "Mùa lúa.mp4", pic: 2 },
  { name: "Chùa cổ.mp4", pic: 3 },
  { name: "Lời gốc.wav", lane: 2 },
  { name: "Nhạc nền.wav", lane: 3 },
].map((m, i) => ({ lane: 1, len: [8, 12, 6, 8, 34, 34][i], ...m }));
const lanes = ["Visual", "V1 · Video", "Lời gốc", "Nhạc nền"];
let serial = 0;
const props = {
  scale: ["Tỷ lệ %", 10, 260, 100],
  x: ["Vị trí X", -960, 960, 0],
  y: ["Vị trí Y", -540, 540, 0],
  angle: ["Xoay °", -180, 180, 0],
  opacity: ["Độ đậm %", 0, 100, 100],
  light: ["Độ sáng", 0, 200, 100],
  contrast: ["Tương phản", 0, 200, 100],
  saturation: ["Bão hòa", 0, 200, 100],
  volume: ["Âm lượng", 0, 100, 80],
  font: ["Cỡ chữ", 20, 120, 66],
};
function make(l, a, s, e, text = "") {
  return { id: ++serial, l, a, s, e, text, offset: 0, keys: {} };
}
let doc = {
  tracks: lanes.map(() => ({})),
  markers: [8, 20, 26],
  clips: [
    make(1, 0, 0, 8),
    make(1, 1, 8, 20),
    make(1, 2, 20, 26),
    make(1, 3, 26, 34),
    make(2, 4, 0, 34),
    make(3, 5, 0, 34),
    ...[
      "Bình minh trên đỉnh núi",
      "Giữa những dãy núi xanh,",
      "dòng sông lặng lẽ trôi.",
      "Mùa vàng trên đồng lúa",
      "Dấu thời gian",
    ].map((t, i) =>
      make(0, -1, [1, 9, 14, 21, 27][i], [7, 13.6, 18, 25, 33][i], t),
    ),
  ],
};
let selected = 2,
  time = 11.2,
  playing = false,
  zoom = 1,
  snap = true,
  filter = 0,
  tab = 0,
  rows = false,
  focus = false,
  frameId,
  lastTick,
  scale = 1;
const headWidth = 148,
  past = [],
  future = [];
const current = () => doc.clips.find((c) => c.id === selected);
const duration = () => Math.max(1, ...doc.clips.map((c) => c.e));
const nameOf = (c) => (c.l ? media[c.a].name : c.text);
const at = (l) => doc.clips.find((c) => c.l === l && c.s <= time && time < c.e);
const locked = (c) => doc.tracks[c.l].locked;
const frame = (t) => Math.round(t * 30) / 30;
function record() {
  past.push(structuredClone(doc));
  if (past.length > 80) past.shift();
  future.length = 0;
}
function historyStep(from, to) {
  if (!from.length) return;
  to.push(doc);
  doc = from.pop();
  if (!current()) {
    selected = doc.clips[0]?.id;
    tab = 0;
  }
  render();
}
const storeKey = "cueflow.ui45.layout";
let layout = { heights: [] };
try {
  layout = JSON.parse(localStorage.getItem(storeKey)) || layout;
} catch {}
function persist() {
  try {
    localStorage.setItem(storeKey, JSON.stringify(layout));
  } catch {}
}
function arrange() {
  const main = q("main"),
    w = main.clientWidth;
  let left =
    focus || layout.hideLeft
      ? 0
      : clamp(layout.left ?? w * 0.22, 218, Math.max(218, w * 0.34));
  let right =
    focus || layout.hideRight
      ? 0
      : clamp(layout.right ?? w * 0.24, 270, Math.max(270, w - 430 - left));
  if (left + right > w - 430) left = Math.max(218, w - 430 - right);
  const bottom = clamp(
    layout.bottom ?? main.clientHeight * 0.405,
    182,
    main.clientHeight - 262,
  );
  for (const [key, value] of Object.entries({ left, right, bottom }))
    main.style.setProperty("--" + key, value + "px");
  q("#library").style.visibility = left ? "visible" : "hidden";
  q("#inspector").style.visibility = right ? "visible" : "hidden";
  timeline();
}
function photo(p) {
  return `--x:${(p % 2) * 100}%;--y:${Math.floor(p / 2) * 100}%`;
}
function wave(k, n = 240) {
  let path = "";
  for (let i = 0; i < n; i++) {
    const h =
      1 +
      Math.abs(
        Math.sin(i * 1.42 + k) * Math.cos(i * 0.15) + 0.63 * Math.sin(i * 0.7),
      ) *
        10;
    path += "M" + i * 2 + " " + (18 - h) + "v" + 2 * h;
  }
  return `<svg class="wave" viewBox="0 0 ${n * 2} 36" preserveAspectRatio="none"><path stroke="currentColor" d="${path}"/></svg>`;
}
function library() {
  q("#categories").innerHTML = ["Tất cả", "Video", "Audio", "Ảnh"]
    .map(
      (s, i) =>
        `<button data-filter="${i}" class="${i === filter ? "active" : ""}">${s}</button>`,
    )
    .join("");
  const items = media
    .map((m, i) => {
      if (
        (filter && filter !== (m.image ? 3 : m.lane === 1 ? 1 : 2)) ||
        !m.name.toLowerCase().includes(q("#query").value.toLowerCase())
      )
        return "";
      const count = doc.clips.filter((c) => c.a === i).length;
      const content =
        m.lane > 1
          ? wave(i, 90)
          : m.url
            ? m.image
              ? `<img src="${m.url}">`
              : `<video muted preload="metadata" src="${m.url}#t=0.05"></video>`
            : "";
      return `<button draggable="true" class="tile ${current()?.a === i ? "current" : ""}" data-asset="${i}" title="Nối vào cuối track · ${esc(m.name)}"><div class="thumb ${m.lane > 1 ? (m.lane === 2 ? "speech" : "music") : m.url ? "" : "photo"}" style="${photo(m.pic ?? 0)}">${content}${count ? `<div class="used">Đã dùng${count > 1 ? " ×" + count : ""}</div>` : ""}<small>${clock(m.len).slice(m.len >= 3600 ? 0 : 3)}</small></div><span>${esc(m.name)}</span></button>`;
    })
    .filter(Boolean);
  q("#tiles").classList.toggle("rows", rows);
  q("#tiles").innerHTML =
    items.join("") || "<small>Không có tài nguyên phù hợp.</small>";
  q("#count").textContent = items.length + " tài nguyên";
}
function overlaps(c) {
  return doc.clips.some(
    (x) => c.id !== x.id && c.l === x.l && c.s < x.e - 1e-6 && c.e > x.s + 1e-6,
  );
}
function append(i, t, l) {
  const m = media[i];
  l ??= m.lane;
  if (!m || (l !== m.lane && !(m.lane > 1 && l > 1)))
    return toast("Hãy thả vào track cùng loại.");
  const s =
    t ?? Math.max(0, ...doc.clips.filter((c) => c.l === l).map((c) => c.e));
  const c = make(l, i, s, s + m.len);
  if (locked(c) || overlaps(c))
    return toast("Track bị khóa hoặc không đủ khoảng trống.");
  pause();
  record();
  doc.clips.push(c);
  selected = c.id;
  tab = 0;
  time = s;
  render();
  scrollBox.scrollLeft = Math.max(0, time * scale - scrollBox.clientWidth / 3);
}
q("#query").oninput = library;
q("#files").onchange = async (e) => {
  const files = [...e.target.files];
  e.target.value = "";
  for (const f of files) {
    const image = f.type.startsWith("image/"),
      audio = f.type.startsWith("audio/");
    const url = URL.createObjectURL(f),
      el = document.createElement(image ? "img" : audio ? "audio" : "video");
    try {
      await new Promise((yes, no) => {
        el[image ? "onload" : "onloadedmetadata"] = yes;
        el.onerror = no;
        el.src = url;
      });
      if (!image && (!Number.isFinite(el.duration) || el.duration <= 0))
        throw Error();
      media.push({
        url,
        image,
        lane: audio ? 2 : 1,
        name: f.name,
        len: image ? 5 : el.duration,
      });
    } catch {
      URL.revokeObjectURL(url);
      toast("Không đọc được " + f.name);
    }
  }
  filter = 0;
  q("#query").value = "";
  library();
  q(".list").scrollTop = q(".list").scrollHeight;
};
const local = (c) => Math.max(0, time - c.s);
function value(c, k, t = local(c)) {
  const list = c.keys[k];
  if (!list?.length) return c[k] ?? props[k][3];
  const b = list.findIndex((p) => p.t >= t);
  if (b <= 0) return list[b === 0 ? 0 : list.length - 1].v;
  const a = list[b - 1],
    z = list[b];
  return a.v + ((z.v - a.v) * (t - a.t)) / (z.t - a.t);
}
function keyAt(c, k) {
  return c.keys[k]?.find((p) => Math.abs(p.t - local(c)) < 0.001);
}
function field(k) {
  const [name, min, max] = props[k];
  return `<div class="field" data-field="${k}"><label for="num-${k}">${name}</label><input type="range" aria-label="${name}" min="${min}" max="${max}"><input id="num-${k}" type="number" min="${min}" max="${max}">${button("default", "reset", "Đặt lại " + name)}${button("key", "key", "Thêm hoặc bỏ keyframe")}</div>`;
}
const group = (name, body) =>
  `<details open><summary>${name}</summary>${body}</details>`;
const entry = (name, v) =>
  `<div class="entry">${name}<span>${esc(v)}</span></div>`;
function inspector() {
  const c = current(),
    el = q("#inspector");
  if (!c) {
    el.innerHTML = '<div class="bar">Chọn clip để chỉnh thuộc tính.</div>';
    return;
  }
  const tabs =
    c.l === 1
      ? ["Video", "Màu sắc", "Âm thanh", "Nguồn"]
      : c.l
        ? ["Âm thanh", "Nguồn"]
        : ["Phụ đề", "Vị trí"];
  tab = Math.min(tab, tabs.length - 1);
  let content;
  switch (tabs[tab]) {
    case "Video":
      content =
        group("Biến đổi", ["scale", "x", "y", "angle"].map(field).join("")) +
        group("Hòa trộn", field("opacity"));
      break;
    case "Vị trí":
      content = group("Biến đổi", field("x") + field("y"));
      break;
    case "Màu sắc":
      content = group(
        "Điều chỉnh",
        ["light", "contrast", "saturation"].map(field).join(""),
      );
      break;
    case "Âm thanh":
      content = group(
        "Âm lượng",
        field("volume") +
          `<label class="entry">Tắt tiếng<input type="checkbox" id="mute" ${c.mute ? "checked" : ""}></label>`,
      );
      break;
    case "Phụ đề":
      content = group(
        "Nội dung",
        `<textarea aria-label="Lời hiển thị" rows="3">${esc(c.text)}</textarea>` +
          field("font") +
          field("opacity"),
      );
      break;
    default:
      content = group(
        "Tệp tham chiếu",
        entry("Tên", nameOf(c)) +
          entry("Loại", media[c.a].url ? "Tệp cục bộ" : "Dữ liệu minh họa") +
          entry("Vào nguồn", tc(c.offset)) +
          entry("Ra nguồn", tc(c.offset + c.e - c.s)),
      );
      break;
  }
  el.innerHTML = `<div class="bar">${icon(c.l === 1 ? "video" : c.l ? "music" : "sub")}<span class="name">${esc(nameOf(c))}</span><div class="space"></div>${locked(c) ? icon("lock") : ""}</div><div class="tabs">${tabs.map((t, i) => `<button data-tab="${i}" class="${tab === i ? "active" : ""}">${t}</button>`).join("")}</div><div class="fields">${content}${group("Trên bản dựng", entry("Bắt đầu", tc(c.s)) + entry("Kết thúc", tc(c.e)) + entry("Thời lượng", tc(c.e - c.s)))}</div>`;
  if (locked(c))
    el.querySelectorAll(".fields input,textarea,.fields button").forEach(
      (e) => (e.disabled = true),
    );
  syncFields();
}
function syncFields() {
  const c = current();
  if (!c) return;
  all(".field").forEach((row) => {
    const k = row.dataset.field,
      v = Math.round(value(c, k));
    row.querySelectorAll("input").forEach((input) => {
      input.disabled = locked(c) || !!(c.keys[k]?.length && at(c.l) !== c);
      if (input !== document.activeElement || input.type === "range")
        input.value = v;
    });
    const key = row.querySelector("[data-act=key]");
    key.classList.toggle("keyed", !!keyAt(c, k));
    key.disabled = locked(c) || time < c.s || time >= c.e;
  });
  all("input[type=range]").forEach((i) =>
    i.style.setProperty(
      "--value",
      (100 * (i.value - i.min)) / (i.max - i.min) + "%",
    ),
  );
}
function setKey(c, k, v) {
  const list = (c.keys[k] ??= []),
    p = keyAt(c, k);
  if (p) p.v = v;
  else list.push({ t: local(c), v });
  list.sort((a, b) => a.t - b.t);
}
const ins = q("#inspector");
ins.oninput = (e) => {
  const el = e.target,
    c = current();
  if (!c || locked(c)) return;
  if (!el.dataset.dirty) {
    record();
    el.dataset.dirty = "1";
  }
  if (el.id === "mute") c.mute = el.checked;
  else if (el.tagName === "TEXTAREA") c.text = el.value;
  else {
    const k = el.closest(".field").dataset.field;
    if (!el.value || !el.validity.valid) return;
    if (c.keys[k]?.length) {
      if (at(c.l) !== c)
        return toast("Đặt đầu phát trong clip để sửa keyframe.");
      setKey(c, k, +el.value);
    } else c[k] = +el.value;
  }
  paint();
  syncFields();
};
ins.onchange = (e) => {
  const el = e.target;
  delete el.dataset.dirty;
  if (el.type === "number")
    el.value = Math.round(value(current(), el.closest(".field").dataset.field));
  timeline();
  if (el.tagName === "TEXTAREA") q(".name").textContent = current().text;
};
ins.addEventListener("focusout", syncFields);

const scrollBox = q("#scroll");
function timeline(keepTools = false) {
  const total = duration(),
    w = scrollBox.clientWidth - headWidth - 3;
  scale = (w * zoom) / total;
  const width = w * zoom + headWidth;
  const controls = [
    ["undo", "undo", "Hoàn tác (Ctrl+Z)"],
    ["redo", "redo", "Làm lại (Ctrl+Y)"],
    ["split", "cut", "Tách tại đầu phát (S)"],
    ["remove", "trash", "Xóa clip (Delete)"],
    ["marker", "marker", "Thêm hoặc bỏ dấu (M)"],
    ["snap", "snap", "Hút điểm", snap],
    ["caption", "sub", "Thêm câu vào chỗ trống"],
  ];
  if (!keepTools)
    q("#tools").innerHTML =
      controls.map((a) => button(...a)).join("") +
      "<em></em><small>" +
      doc.clips.length +
      ' clip</small><div class="space"></div>' +
      button("height", "scale", "Đặt lại chiều cao các track") +
      "<em></em>" +
      button("out", "minus", "Thu nhỏ") +
      `<input id="zoom" aria-label="Thu phóng timeline" type="range" min="1" max="8" step=".1" value="${zoom}">` +
      button("in", "plus", "Phóng to") +
      '<button data-act="fit">' +
      icon("fit") +
      "Vừa khung</button>";
  q("[data-act=undo]").disabled = !past.length;
  q("[data-act=redo]").disabled = !future.length;
  const step =
    [
      1 / 30,
      0.1,
      0.25,
      0.5,
      1,
      2,
      5,
      10,
      15,
      30,
      60,
      120,
      300,
      600,
      1800,
      3600,
    ].find((t) => t * scale > 65) || Math.ceil(80 / scale);
  const ticks = Array.from(
    { length: Math.ceil(total / step) },
    (_, i) =>
      `<span class="tick" style="left:${headWidth + i * step * scale}px">${step < 1 ? tc(i * step).slice(3) : clock(i * step).slice(total >= 3600 ? 0 : 3)}</span>`,
  ).join("");
  q("#bed").style.width = width + "px";
  const h = clamp((scrollBox.clientHeight - 34) / 4, 38, 92);
  q("#bed").innerHTML =
    `<div id="ruler">${ticks}${doc.markers.map((t) => `<button class="mark" title="Đến ${tc(t)}" data-time="${t}" style="left:${headWidth + t * scale}px">${icon("marker")}</button>`).join("")}<div class="lane" id="clock"></div></div>` +
    lanes
      .map((name, l) => {
        const tr = doc.tracks[l],
          height =
            layout.heights[l] ?? Math.round(h * [0.75, 1.35, 0.98, 0.92][l]);
        return `<div class="track ${tr.muted ? "dim" : ""}" data-row="${l}" style="height:${height}px"><div class="lane"><b>${name}</b>${button("lock", tr.locked ? "lock" : "unlock", "Khóa hoặc mở track", tr.locked)}${button("muteTrack", l < 2 ? (tr.muted ? "off" : "eye") : tr.muted ? "muted" : "volume", l < 2 ? "Ẩn hoặc hiện hình" : "Tắt hoặc bật tiếng", tr.muted)}${l > 1 ? `<button data-act="solo" title="Nghe riêng track" class="${tr.solo ? "active" : ""}">S</button>` : ""}<div class="grip" data-size="h${l}" title="Kéo chỉnh chiều cao track"></div></div>${doc.clips
          .filter((c) => c.l === l)
          .map((c) => clipHtml(c, height))
          .join("")}</div>`;
      })
      .join("") +
    '<div id="head"></div>';
  syncFields();
  positionHead();
}
function clipHtml(c, height) {
  const w = (c.e - c.s) * scale,
    m = media[c.a];
  let body = "";
  if (c.l === 1 && m.pic != null)
    body =
      '<div class="strip">' +
      `<div class="photo" style="${photo(m.pic)}"></div>`.repeat(
        Math.min(180, Math.ceil(w / Math.max(12, (height - 24) * 1.7))),
      ) +
      "</div>";
  if (c.l > 1 && !m.url) body = wave(c.l, clamp(Math.floor(w / 2), 12, 1300));
  const keys = [
    ...new Set(
      Object.values(c.keys)
        .flat()
        .map((p) => p.t),
    ),
  ].filter((t) => t >= 0 && t < c.e - c.s);
  return `<div class="clip ${c.id === selected ? "selected" : ""}" data-id="${c.id}" title="${esc(nameOf(c))} · ${tc(c.e - c.s)}" style="left:${headWidth + c.s * scale}px;width:${Math.max(3, w - 1)}px"><span>${esc(nameOf(c))}</span>${body}<i class="edge" data-edge="s"></i>${keys.map((t) => `<button class="diamond" title="Keyframe ${tc(c.s + t)}" data-time="${c.s + t}" style="left:${t * scale}px">${icon("key")}</button>`).join("")}<i class="edge" data-edge="e"></i></div>`;
}
function positionHead() {
  const x = headWidth + time * scale;
  q("#head").style.left = x + "px";
  q("#head").hidden = x - scrollBox.scrollLeft < headWidth;
  q("#clock").textContent = q("#time").textContent = tc(time);
  q("#total").textContent = "/ " + tc(duration());
}
scrollBox.onscroll = positionHead;
function zoomTo(z) {
  const anchor = time * scale - scrollBox.scrollLeft;
  zoom = clamp(z, 1, 8);
  scale = ((scrollBox.clientWidth - headWidth - 3) * zoom) / duration();
  const slider = q("#zoom");
  slider.value = zoom;
  syncFields();
  timeline(true);
  scrollBox.scrollLeft = Math.max(0, time * scale - anchor);
}
const sources = new Map();
function paint() {
  positionHead();
  const view = q("#picture").selectedIndex,
    listen = q("#listen").selectedIndex;
  const cap = at(0),
    vid = at(1),
    solo = doc.tracks.some((t) => t.solo);
  for (const l of [1, 2, 3]) {
    const c = at(l),
      m = media[c?.a],
      tr = doc.tracks[l];
    let el = sources.get(l);
    if (el?.ref !== c?.id) {
      el?.pause?.();
      el?.remove();
      sources.delete(l);
      if (!c) continue;
      el = document.createElement(
        m.url ? (m.image ? "img" : l === 1 ? "video" : "audio") : "div",
      );
      el.ref = c.id;
      if (l === 1) q("#image").append(el);
      sources.set(l, el);
      if (m.url) {
        el.src = m.url;
        el.onloadedmetadata = () => {
          if (sources.get(l) === el) paint();
        };
      } else if (l === 1) {
        el.className = "photo";
        el.style.cssText = photo(m.pic);
      }
    }
    if (!c) continue;
    if (l === 1) {
      el.hidden = view === 0 && !!tr.muted;
      el.style.transform = view
        ? ""
        : `translate(${value(c, "x") / 19.2}%,${value(c, "y") / 10.8}%) rotate(${value(c, "angle")}deg) scale(${value(c, "scale") / 100})`;
      el.style.filter = view
        ? ""
        : `brightness(${value(c, "light")}%) contrast(${value(c, "contrast")}%) saturate(${value(c, "saturation")}%)`;
      el.style.opacity = view ? 1 : value(c, "opacity") / 100;
    }
    if (el instanceof HTMLMediaElement) {
      const t = time - c.s + c.offset;
      el.muted = listen
        ? listen !== l
        : !!(c.mute || (l !== 1 && tr.muted) || (solo && !tr.solo));
      el.volume = value(c, "volume") / 100;
      el.playbackRate = parseFloat(q("#speed").value);
      if (
        el.readyState &&
        Math.abs(el.currentTime - t) > (playing ? 0.14 : 0.008)
      )
        el.currentTime = t;
      if (playing && el.paused) el.play().catch(() => {});
      if (!playing && !el.paused) el.pause();
    }
  }
  const sub = q("#caption"),
    isSample = vid && !media[vid.a].url;
  sub.textContent =
    view === 0 && !doc.tracks[0].muted
      ? cap?.text || ""
      : isSample && (view === 1 || view === 3) && cap
        ? "山水之间，河流静静流淌。"
        : "";
  sub.style.transform =
    !view && cap
      ? `translate(${value(cap, "x") / 19.2}cqw,${value(cap, "y") / 10.8}cqw)`
      : "";
  sub.style.fontSize = !view && cap ? value(cap, "font") / 19.2 + "cqw" : "";
  sub.style.opacity = !view && cap ? value(cap, "opacity") / 100 : 1;
  q("#guide").classList.toggle("safe", safe || view === 3);
  q("#info").textContent = vid
    ? nameOf(vid) + "  ·  " + tc(local(vid) + vid.offset)
    : "Khoảng trống";
  q("#source").textContent = isSample
    ? "Ảnh và sóng âm minh họa"
    : vid
      ? "Nguồn cục bộ · Không xử lý OCR"
      : "";
  if (playing) syncFields();
}
let safe = false;
function render() {
  time = clamp(time, 0, duration());
  library();
  inspector();
  timeline();
  paint();
}
function seek(t) {
  time = clamp(t, 0, duration());
  paint();
  syncFields();
}
function pause() {
  playing = false;
  cancelAnimationFrame(frameId);
  sources.forEach((el) => el.pause?.());
  q("#play").innerHTML = icon("play");
  paint();
}
function play() {
  if (playing) return pause();
  if (time >= duration()) time = 0;
  playing = true;
  lastTick = performance.now();
  q("#play").innerHTML = icon("pause");
  function next(now) {
    time = clamp(
      time +
        (Math.max(0, now - lastTick) * parseFloat(q("#speed").value)) / 1000,
      0,
      duration(),
    );
    lastTick = now;
    paint();
    if (time * scale - scrollBox.scrollLeft > scrollBox.clientWidth - headWidth)
      scrollBox.scrollLeft = time * scale - 50;
    if (time >= duration()) pause();
    else frameId = requestAnimationFrame(next);
  }
  next(lastTick);
}
function resize(key, delta, start, reset = false) {
  if (key.startsWith("h")) {
    const i = +key[1];
    layout.heights[i] = reset ? null : clamp(start + delta, 32, 155);
  } else {
    if (reset) delete layout[key];
    else
      layout[key] = clamp(
        start + (key === "left" ? delta : -delta),
        0,
        innerWidth,
      );
  }
  arrange();
}
function pointer(e, move, done) {
  e.preventDefault();
  const startX = e.clientX,
    startY = e.clientY;
  const drag = (ev) => move(ev.clientX - startX, ev.clientY - startY, ev);
  const end = () => {
    window.removeEventListener("pointermove", drag);
    window.removeEventListener("pointerup", end);
    window.removeEventListener("pointercancel", end);
    done?.();
  };
  window.addEventListener("pointermove", drag);
  window.addEventListener("pointerup", end);
  window.addEventListener("pointercancel", end);
}
function timeAt(e) {
  return clamp(
    frame(
      (e.clientX - q("#bed").getBoundingClientRect().left - headWidth) / scale,
    ),
    0,
    duration(),
  );
}
function trim(c, before, s, e) {
  const delta = s - before.s;
  c.offset = before.offset + delta;
  c.s = s;
  c.e = e;
  for (const [k, points] of Object.entries(before.keys)) {
    if (!points.length) continue;
    const start = value(before, k, delta),
      end = value(before, k, e - before.s);
    c.keys[k] = [
      { t: 0, v: start },
      ...points
        .filter((p) => p.t > delta && p.t < e - before.s)
        .map((p) => ({ t: p.t - delta, v: p.v })),
      { t: e - s, v: end },
    ];
  }
}
document.onpointerdown = (e) => {
  if (e.button !== 0 || e.target.closest("button")) return;
  const handle = e.target.closest("[data-size]");
  if (handle) {
    const key = handle.dataset.size,
      vertical = !["left", "right"].includes(key);
    const start = key.startsWith("h")
      ? handle.closest(".track").offsetHeight
      : vertical
        ? q("#timeline").offsetHeight
        : q(key === "left" ? "#library" : "#inspector").offsetWidth;
    pointer(e, (x, y) => resize(key, vertical ? y : x, start), persist);
    return;
  }
  if (!e.target.closest("#bed") || e.target.closest(".lane")) return;
  pause();
  const item = e.target.closest(".clip");
  if (!item) {
    seek(timeAt(e));
    pointer(e, (_, __, ev) => seek(timeAt(ev)));
    return;
  }
  selected = +item.dataset.id;
  tab = 0;
  const c = current(),
    edge = e.target.dataset.edge,
    base = structuredClone(c);
  if (at(c.l) !== c) seek(clamp(timeAt(e), c.s, Math.max(c.s, c.e - 0.001)));
  all(".clip").forEach((x) => x.classList.toggle("selected", x === item));
  inspector();
  library();
  if (locked(c)) return;
  const others = doc.clips.filter((x) => x.id !== c.id && x.l === c.l);
  const low = Math.max(0, ...others.filter((x) => x.e <= c.s).map((x) => x.e));
  const high = Math.min(
    Infinity,
    ...others.filter((x) => x.s >= c.e).map((x) => x.s),
  );
  const points = [
    0,
    time,
    ...doc.markers,
    ...doc.clips.filter((x) => x !== c).flatMap((x) => [x.s, x.e]),
  ];
  const stick = (t) =>
    snap ? (points.find((x) => Math.abs(x - t) * scale < 6) ?? t) : t;
  let moved = false;
  pointer(
    e,
    (x) => {
      if (!moved && Math.abs(x) < 3) return;
      if (!moved) {
        moved = true;
        record();
      }
      const delta = frame(x / scale),
        length = base.e - base.s;
      if (edge === "s")
        trim(
          c,
          base,
          clamp(
            stick(base.s + delta),
            Math.max(low, base.s - base.offset),
            base.e - 1 / 30,
          ),
          base.e,
        );
      else if (edge === "e")
        trim(
          c,
          base,
          base.s,
          clamp(
            stick(base.e + delta),
            base.s + 1 / 30,
            Math.min(
              high,
              base.s + (media[c.a]?.len ?? Infinity) - base.offset,
            ),
          ),
        );
      else {
        c.s = clamp(stick(base.s + delta), low, high - length);
        c.e = c.s + length;
      }
      item.style.left = headWidth + c.s * scale + "px";
      item.style.width = (c.e - c.s) * scale - 1 + "px";
      paint();
    },
    () => {
      if (moved) render();
    },
  );
};
document.ondblclick = (e) => {
  const h = e.target.closest("[data-size]");
  if (h) {
    resize(h.dataset.size, 0, 0, true);
    persist();
  }
};
document.ondragstart = (e) => {
  const a = e.target.closest("[data-asset]");
  if (a) e.dataTransfer.setData("text/cueflow", a.dataset.asset);
};
document.ondragover = (e) => {
  if (e.target.closest(".track")) e.preventDefault();
};
document.ondrop = (e) => {
  e.preventDefault();
  const l = e.target.closest(".track"),
    a = e.dataTransfer.getData("text/cueflow");
  if (l && a) append(+a, timeAt(e), +l.dataset.row);
};

function exportSrt() {
  const cues = doc.clips.filter((c) => !c.l).sort((a, b) => a.s - b.s);
  if (!cues.length || cues.some((c) => !c.text.trim()))
    return toast("Cần có phụ đề và nội dung từng câu.");
  const stamp = (t) =>
    clock(Math.round(t * 1000) / 1000) +
    "," +
    String(Math.round(t * 1000) % 1000).padStart(3, "0");
  const text = cues
    .map(
      (c, i) => `${i + 1}\r\n${stamp(c.s)} --> ${stamp(c.e)}\r\n${c.text}\r\n`,
    )
    .join("\r\n");
  const a = document.createElement("a");
  a.href = URL.createObjectURL(
    new Blob([text], { type: "text/plain;charset=utf-8" }),
  );
  a.download = "Visual.demo.srt";
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}
function action(act, b) {
  const c = current();
  if (["split", "remove", "key", "default"].includes(act) && (!c || locked(c)))
    return toast("Chọn clip trên track chưa khóa.");
  switch (act) {
    case "play":
      return play();
    case "prev":
    case "next":
      pause();
      return seek(frame(time + (act === "prev" ? -1 : 1) / 30));
    case "left":
    case "right":
      focus = false;
      layout[act === "left" ? "hideLeft" : "hideRight"] =
        !layout[act === "left" ? "hideLeft" : "hideRight"];
      persist();
      return arrange();
    case "reset":
      layout = { heights: [] };
      focus = false;
      persist();
      return arrange();
    case "focus":
      focus = !focus;
      return arrange();
    case "height":
      layout.heights = [];
      persist();
      return arrange();
    case "safe":
      safe = !safe;
      b.classList.toggle("active", safe);
      return paint();
    case "view":
      rows = !rows;
      b.innerHTML = icon(rows ? "grid" : "list");
      return library();
    case "import":
      return q("#files").click();
    case "export":
      return exportSrt();
    case "help":
      pause();
      return q("dialog").showModal();
    case "close":
      return q("dialog").close();
    case "undo":
      return historyStep(past, future);
    case "redo":
      return historyStep(future, past);
    case "in":
    case "out":
    case "fit":
      return zoomTo(
        act === "fit" ? 1 : zoom * (act === "in" ? 1.35 : 1 / 1.35),
      );
    case "marker": {
      record();
      const ix = doc.markers.findIndex((t) => Math.abs(t - time) < 1 / 60);
      if (ix < 0) doc.markers.push(time);
      else doc.markers.splice(ix, 1);
      break;
    }
    case "snap":
      snap = !snap;
      break;
    case "caption": {
      const end = Math.min(
        time + 3,
        ...doc.clips.filter((x) => x.l === 0 && x.s > time).map((x) => x.s),
      );
      if (doc.tracks[0].locked || at(0) || end - time < 1 / 30)
        return toast("Chọn khoảng trống trên track Visual chưa khóa.");
      record();
      const sub = make(0, -1, time, end, "Phụ đề mới");
      doc.clips.push(sub);
      selected = sub.id;
      tab = 0;
      break;
    }
    case "remove":
      record();
      doc.clips = doc.clips.filter((x) => x !== c);
      selected = undefined;
      break;
    case "split": {
      const t = frame(time);
      if (t - c.s < 1 / 30 - 1e-6 || c.e - t < 1 / 30 - 1e-6)
        return toast("Đặt đầu phát bên trong clip đã chọn.");
      record();
      const copy = structuredClone(c),
        before = structuredClone(c);
      copy.id = ++serial;
      trim(c, before, c.s, t);
      trim(copy, before, t, copy.e);
      doc.clips.push(copy);
      selected = copy.id;
      time = t;
      break;
    }
    case "key":
    case "default": {
      const k = b.closest(".field").dataset.field;
      record();
      if (act === "default") {
        delete c.keys[k];
        delete c[k];
      } else if (keyAt(c, k)) {
        const v = value(c, k);
        c.keys[k] = c.keys[k].filter((p) => p !== keyAt(c, k));
        if (!c.keys[k].length) c[k] = v;
      } else setKey(c, k, value(c, k));
      break;
    }
    case "solo":
    case "muteTrack":
    case "lock": {
      const tr = doc.tracks[b.closest(".track").dataset.row];
      const k = { solo: "solo", muteTrack: "muted", lock: "locked" }[act];
      record();
      tr[k] = !tr[k];
      break;
    }
    default:
      return;
  }
  render();
}
document.onclick = (e) => {
  const b = e.target.closest("button");
  if (!b) return;
  const d = b.dataset;
  if (d.act) return action(d.act, b);
  if (d.time != null) {
    pause();
    const item = b.closest(".clip");
    if (item) {
      selected = +item.dataset.id;
      inspector();
      library();
      timeline();
    }
    return seek(+d.time);
  }
  if (d.asset != null) return append(+d.asset);
  if (d.tab != null) {
    tab = +d.tab;
    return inspector();
  }
  if (d.filter != null) {
    filter = +d.filter;
    return library();
  }
};
q("#tools").oninput = (e) => {
  if (e.target.id === "zoom") zoomTo(+e.target.value);
};
q("#picture").onchange = () => {
  paint();
  if (q("#picture").selectedIndex === 2)
    toast("Ẩn lớp chữ mẫu. Bản thử không xóa chữ cháy trong video.");
};
q("#listen").onchange = () => {
  paint();
  if (![1, 2, 3].some((l) => media[at(l)?.a]?.url))
    toast("Nguồn mẫu không có tiếng. Hãy nhập tệp để nghe thử.");
};
document.onkeydown = (e) => {
  if (
    q("dialog").open ||
    e.target.matches("textarea,input:not([type=range])") ||
    (e.target.matches("input[type=range],select") && e.key.startsWith("Arrow"))
  )
    return;
  if (e.target.matches(".size") && e.key.startsWith("Arrow")) {
    e.preventDefault();
    const k = e.target.dataset.size;
    const start =
      k === "bottom"
        ? q("#timeline").clientHeight
        : q(k === "left" ? "#library" : "#inspector").clientWidth;
    resize(k, ["ArrowRight", "ArrowDown"].includes(e.key) ? 12 : -12, start);
    persist();
    return;
  }
  if (e.key === "Escape" && focus) return action("focus");
  const act = e.ctrlKey
    ? { z: "undo", y: "redo" }[e.key]
    : {
        " ": "play",
        ArrowLeft: "prev",
        ArrowRight: "next",
        s: "split",
        Delete: "remove",
        f: "focus",
        m: "marker",
        "?": "help",
      }[e.key];
  if (act) {
    e.preventDefault();
    action(act);
  }
};
window.addEventListener("resize", arrange);
arrange();
render();
