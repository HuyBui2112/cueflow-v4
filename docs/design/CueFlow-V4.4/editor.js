let shelf = "all",
  category = "Video",
  sectionOpen = {},
  playbackSpeed = 1;
icons.gear =
  "M10 2h4l.5 2.5 2 1.2L19 5l2 3-2 2v4l2 2-2 3-2.5-.7-2 1.2L14 22h-4l-.5-2.5-2-1.2L5 19l-2-3 2-2v-4L3 8l2-3 2.5.7 2-1.2z M16 12a4 4 0 1 1-8 0 4 4 0 1 1 8 0";
icons.star = "M12 2l3 6 7 1-5 5 1 7-6-3-6 3 1-7-5-5 7-1z";
const names4 = { Video: "Video", Audio: "Âm thanh", Ảnh: "Ảnh", SRT: "Phụ đề" };
const kind = (c) => ["Ảnh", "Video", "Audio", "Audio", "SRT"][c.l];
const statusBar = () =>
  `<footer><span>${P ? esc(P.name) : list.filter((p) => !p.deleted).length + " dự án"}</span><span class="grow"></span>${P ? btn(P.job || "Tác vụ", "demo('G1')", "ghost", "reset") : ""}${btn("Phím tắt", "hotkeys()", "ghost", "keyboard")}</footer>`;
function appHeader() {
  return `<header>${brand}<span class="muted">/</span>${btn("Thư viện", P ? "leave()" : "shelf='all';home()", "ghost")}${P ? '<span class="muted">/　' + esc(P.name) + "</span>" : ""}<div class="grow"></div>${icon("help", "catalog()", "56 tình huống mẫu") + icon("gear", "settings()", "Cài đặt")}</header>`;
}
const folderPick = document.createElement("input");
folderPick.type = "file";
folderPick.webkitdirectory = true;
folderPick.hidden = true;
folderPick.id = "folderPick";
document.body.append(folderPick);
folderPick.onchange = () => {
  let files = [...folderPick.files];
  if (!files.length) return;
  let name = files[0].webkitRelativePath.split("/")[0];
  list.push(project(name, name));
  shelf = "all";
  openP(list.length - 1);
  fileIn(files);
  folderPick.value = "";
};
function editor() {
  let d = D();
  if (studio === 1 && d) initSub();
  $("app").innerHTML =
    `<div class="studio editor s${studio} ${widePreview && d ? "focusMode" : ""}">${appHeader()}<nav>${studios.map((n, i) => btn(n, "switchTo(" + i + ")", i !== studio ? "ghost" : "on", ["video", "sub", "sound", "motion", "nodes"][i])).join("")}<div class="grow"></div>${btn("Kho media", "picker()", "", "folder")}</nav>${studio === 1 ? '<div id="phaseBar"></div>' : ""}<main><section class="media"><div class="flex"><label class="find">${I("search")}<input oninput="search=this.value;assets()" value="${esc(search)}" placeholder="Tìm tài nguyên"></label>${icon("plus", "$('files').click()", "Nhập media", "soft")}</div><div class="filters">${["Video", "Audio", "Ảnh", "SRT"].map((k) => btn(names4[k], `category='${k}';search='';render()`, category === k ? "on" : "")).join("")}</div><div id="assets"></div></section><section class="preview"><div class="screen" id="screen"><div id="canvas"></div></div><div class="rail"><b class="accent" id="time"></b><small id="total" class="grow"></small>${icon("prev", "seek(pos-1/30)", "Lùi một khung") + icon("play", "play()", "Phát / dừng") + icon("next", "seek(pos+1/30)", "Tiến một khung")}<span class="grow"></span><select aria-label="Tốc độ xem" onchange="playbackSpeed=+this.value">${[0.5, 1, 1.25, 1.5, 2].map((n) => `<option value="${n}" ${playbackSpeed === n ? "selected" : ""}>${n}×</option>`).join("")}</select>${icon("pane", "toggleFocus()", "Mở rộng vùng xem · F")}${icon("full", "$('screen').requestFullscreen()", "Toàn màn hình")}</div></section><div class="inspect" id="ins"></div><section class="timeline" id="tl"></section></main>${statusBar()}</div>`;
  assets();
  if (!d) return blank();
  attachHandle();
  if (studio === 1) subSide();
  timeline();
  inspector();
  paint();
}
function gridAssets() {
  $("assets").innerHTML =
    P.media
      .map((a, i) => {
        if (
          !(
            a.type === category ||
            (category === "Video" && a.type === "Bản dựng")
          ) ||
          !a.name.toLowerCase().includes(search.toLowerCase())
        )
          return "";
        let url = links[a.id],
          piece =
            url && a.type === "Ảnh"
              ? `<img src="${url}">`
              : url && a.type === "Video"
                ? `<video muted preload="metadata" src="${url}#t=0.1"></video>`
                : a.type === "Audio"
                  ? I("music")
                  : a.type === "SRT"
                    ? "SRT"
                    : "";
        return mediaTile(a, i, piece);
      })
      .join("") +
    btn("Nhập", "$('files').click()", "addTile", "plus") +
    (!studio && category === "SRT"
      ? btn("Viết câu", "newLine()", "soft", "sub")
      : "");
}
function insertMedia(i, where = pos, lane) {
  const a = P.media[i],
    d = D();
  if (!a) return;
  if (a.local && !links[a.id] && a.type !== "SRT")
    return note("Nhập lại tệp gốc để liên kết.");
  let batch;
  if (a.type === "SRT") {
    const cues =
      a.cues ??
      (a.local ? [] : words.map((s, i) => clip(4, i * 5.3, i * 5.3 + 5, s)));
    if (!cues.length) return note("Không có câu SRT hợp lệ.");
    batch = cues.map((c) => ({ ...c, id: uid(), l: 4 }));
  } else if (a.type === "Bản dựng")
    batch = clone(a.clips).map((c) => ({
      ...c,
      id: uid(),
      s: c.s + where,
      e: c.e + where,
    }));
  else {
    let l =
      a.type === "Ảnh"
        ? 0
        : a.type === "Video"
          ? 1
          : lane === 3 || lane === 2
            ? lane
            : 2;
    let start = where;
    if (lane == null && d.clips.some((c) => c.l === l && c.e > where))
      start = Math.max(
        where,
        ...d.clips.filter((c) => c.l === l).map((c) => c.e),
      );
    batch = [
      clip(
        l,
        start,
        start + (a.length || (l === 0 ? prefs.still : 10)),
        a.name,
        a.pic,
        a.id,
      ),
    ];
  }
  if (!batch.length || batch.some((c) => d.locks[c.l]))
    return note("Bản dựng trống hoặc track đã khóa.");
  save();
  d.clips.push(...batch);
  sel = batch[0].id;
  pos = batch[0].s;
  change();
}
function newLine() {
  if (D().locks[4]) return note("Track phụ đề đã khóa.");
  save();
  let c = clip(4, pos, pos + 3, "Nhập phụ đề");
  D().clips.push(c);
  sel = c.id;
  change();
  $("ins").querySelector("textarea")?.select();
}

const defaults = {
  scale: 100,
  x: 0,
  y: 0,
  angle: 0,
  opacity: 100,
  flipX: false,
  flipY: false,
  bright: 100,
  contrast: 100,
  sat: 100,
  blur: 0,
  left: 0,
  right: 0,
  top: 0,
  bottom: 0,
  mode: "contain",
  vol: 100,
  mute: false,
  pan: 0,
  fadeIn: 0,
  fadeOut: 0,
  appear: 0,
  disappear: 0,
  pitch: true,
  font: "Arial",
  size: 52,
  color: "#ffffff",
  stroke: "#111111",
  outline: 3,
  back: "#101317",
  alpha: 48,
  bold: true,
  italic: false,
  align: "center",
  upper: false,
  base: 85,
  spacing: 0,
};
const fonts = [
  "Arial",
  "Segoe UI",
  "Oswald",
  "Times New Roman",
  "Georgia",
  "Verdana",
  "monospace",
];
function properties() {
  let c = C(),
    ins = $("ins");
  if (!c) {
    ins.innerHTML =
      '<h3>Thuộc tính</h3><p class="muted">Chọn một clip hoặc thêm tài nguyên từ kho.</p>' +
      btn("Thêm phụ đề", "newLine()", "soft", "sub");
    return;
  }
  const a = P.media.find((a) => a.id === c.ref),
    k = kind(c),
    v = { ...defaults, ...c },
    audio = k === "Audio",
    sub = k === "SRT",
    video = k === "Video";
  let val = (key) => (key === "len" ? +(c.e - c.s).toFixed(3) : v[key]);
  const num = (id, label, min, max, step = 1, slide = false) => {
    let attrs = `data-key="${id}" min="${min}" max="${max}" step="${step}" value="${+Number(val(id)).toFixed(3)}"`;
    return `<label>${label}<span>${slide ? `<input aria-label="${label}" type="range" ${attrs}>` : ""}<input type="number" ${attrs}></span></label>`;
  };
  const toggle = (id, t) =>
    `<label>${t}<input type="checkbox" data-key="${id}" ${v[id] ? "checked" : ""}></label>`;
  const color = (id, t) =>
    `<label>${t}<input type="color" data-key="${id}" value="${esc(v[id])}"></label>`;
  const pick = (id, t, opts) =>
    `<label>${t}<select data-key="${id}">${opts
      .map((o) => {
        let [x, s] = typeof o === "string" ? [o, o] : o;
        return `<option value="${x}" ${v[id] === x ? "selected" : ""}>${s}</option>`;
      })
      .join("")}</select></label>`;
  const group = (label, body) => {
    panels[label] = body;
    return "";
  };
  const panels = {};
  let position =
    num("x", "Vị trí X", -1920, 1920) + num("y", "Vị trí Y", -1080, 1080);
  let speed = num("rate", "Tốc độ ×", 0.25, 4, 0.05);
  let sound =
    num("vol", "Âm lượng %", 0, 200, 1, true) +
    toggle("mute", "Tắt tiếng") +
    num("pan", "Trái / phải", -100, 100, 1, true) +
    num("fadeIn", "Vào dần (s)", 0, 60, 0.1) +
    num("fadeOut", "Ra dần (s)", 0, 60, 0.1) +
    toggle("pitch", "Giữ cao độ");
  let timing =
    num("s", "Bắt đầu (s)", 0, 86400, 0.001) +
    num("e", "Kết thúc (s)", 0.033, 86400, 0.001) +
    num("len", "Độ dài (s)", 0.033, 86400, 0.001);
  let style =
    pick("font", "Phông chữ", fonts) +
    num("size", "Cỡ chữ", 10, 180, 1, true) +
    color("color", "Màu chữ") +
    toggle("bold", "In đậm") +
    toggle("italic", "In nghiêng") +
    toggle("upper", "Viết hoa") +
    num("spacing", "Giãn chữ", -5, 30);
  let html = `<div class="flex"><b>Thuộc tính</b><span class="accent cut grow" style="text-align:right">${esc(sub ? "Phụ đề" : c.text)}</span>${icon("reset", "resetProps()", "Đặt lại thuộc tính")}</div><small>${names4[k]}　·　${a?.dim ? esc(a.dim) : video && !c.ref ? "1920 × 1080　/　30 fps" : (c.e - c.s).toFixed(2) + " giây"}</small>`;
  html += `<fieldset ${D().locks[c.l] ? "disabled" : ""}>`;
  if (sub)
    html +=
      `<textarea data-key="text" aria-label="Nội dung phụ đề" rows="2">${esc(c.text)}</textarea>` +
      group("Văn bản", style, true) +
      group(
        "Viền và nền",
        color("stroke", "Màu viền") +
          num("outline", "Độ dày", 0, 15, 0.5, true) +
          color("back", "Màu nền") +
          num("alpha", "Nền %", 0, 100, 1, true),
      ) +
      group(
        "Bố cục",
        pick("align", "Căn chữ", [
          ["left", "Trái"],
          ["center", "Giữa"],
          ["right", "Phải"],
        ]) +
          num("base", "Vị trí dọc %", 0, 100, 1, true) +
          position,
      ) +
      btn("Áp dụng kiểu cho tất cả", "allStyle()", "soft");
  else if (audio)
    html +=
      group("Âm thanh", sound, true) +
      group("Tốc độ", speed, true) +
      btn(
        c.l === 2 ? "Chuyển sang nhạc nền" : "Chuyển sang lời gốc",
        "swapAudio()",
        "soft",
      );
  else
    html +=
      group(
        "Biến đổi",
        num("scale", "Tỉ lệ %", 1, 400, 1, true) +
          position +
          (video ? speed : num("len", "Độ dài (s)", 0.033, 86400, 0.01)) +
          num("angle", "Xoay °", -180, 180, 1, true) +
          num("opacity", "Hiển thị %", 0, 100, 1, true) +
          pick("mode", "Khung hình", [
            ["contain", "Vừa khung"],
            ["cover", "Lấp đầy"],
            ["fill", "Kéo giãn"],
          ]) +
          toggle("flipX", "Lật ngang") +
          toggle("flipY", "Lật dọc"),
        true,
      ) +
      group(
        "Cắt khung",
        ["left", "right", "top", "bottom"]
          .map((key, i) =>
            num(
              key,
              ["Trái %", "Phải %", "Trên %", "Dưới %"][i],
              0,
              95,
              1,
              true,
            ),
          )
          .join(""),
      ) +
      group(
        "Ánh sáng và màu",
        num("bright", "Độ sáng", 0, 200, 1, true) +
          num("contrast", "Tương phản", 0, 200, 1, true) +
          num("sat", "Bão hòa", 0, 200, 1, true) +
          num("blur", "Làm mờ", 0, 20, 0.5, true),
      ) +
      (video
        ? group("Âm thanh", sound + btn("Tách âm thanh", "detach()", "soft"))
        : "");
  if (!audio)
    html += group(
      "Hiện và ẩn",
      num("appear", "Hiện dần (s)", 0, 60, 0.1) +
        num("disappear", "Ẩn dần (s)", 0, 60, 0.1),
    );
  html += group("Thời gian", timing, sub) + "</fieldset>";
  ins.innerHTML = html;
  let fieldset = ins.querySelector("fieldset");
  let txt = fieldset.querySelector("textarea"),
    action = fieldset.querySelector("button");
  if (txt) panels["Văn bản"] = txt.outerHTML + panels["Văn bản"];
  fieldset.innerHTML = tabsHTML(k, panels) + (action ? action.outerHTML : "");

  ins.scrollTop = 0;
  ins.oninput = updateProp;
  ins.onchange = (e) => {
    if (e.target.dataset.key) {
      e.target.dataset.saved = "";
      persist();
      paint();
    }
  };
  ins.onfocusin = (e) => {
    if (e.target.dataset.key) e.target.dataset.saved = "";
  };
}
function updateProp(e) {
  let el = e.target,
    c = C(),
    key = el.dataset.key;
  if (!key || !c || D().locks[c.l]) return;
  let value = el.type === "checkbox" ? el.checked : el.value;
  if (el.type === "number" || el.type === "range") {
    if (value === "") return;
    value = Math.min(+el.max, Math.max(+el.min, +value));
  }
  if (!el.dataset.saved) {
    save();
    el.dataset.saved = "1";
  }
  if (key === "rate") c.e = c.s + ((c.e - c.s) * c.rate) / value;
  if (key === "s") {
    let diff = Math.min(value, c.e - 0.033) - c.s;
    c.s += diff;
    c.offset = Math.max(0, c.offset + diff * c.rate);
  } else if (key === "e") c.e = Math.max(c.s + 0.033, value);
  else if (key === "len") c.e = c.s + value;
  else c[key] = value;
  D().dirty = true;
  for (let input of $("ins").querySelectorAll(
    "input[type=number],input[type=range]",
  )) {
    let id = input.dataset.key,
      val = id === "len" ? c.e - c.s : c[id];
    if (input !== el && val != null) input.value = +val.toFixed(3);
  }
  if (pos < c.s || pos >= c.e) pos = c.s;
  timeline();
  paint();
  persist();
}
function allStyle() {
  let c = C();
  save();
  for (let q of D().clips.filter((x) => x.l === 4))
    for (let key of Object.keys(defaults)) q[key] = c[key] ?? defaults[key];
  change();
}
function resetProps() {
  if (D().locks[C().l]) return;
  save();
  let c = C();
  c.e = c.s + (c.e - c.s) * c.rate;
  Object.assign(c, defaults, { rate: 1 });
  change();
}
function swapAudio() {
  let c = C(),
    l = 5 - c.l;
  if (D().locks[l]) return note("Track đích đã khóa");
  save();
  c.l = l;
  change();
}
function detach() {
  let c = C();
  if (D().locks[2]) return note("Track lời gốc đã khóa");
  if (!links[c.ref]) return note("Hãy nhập video có âm thanh để tách.");
  save();
  let n = { ...c, id: uid(), l: 2, text: "Âm thanh · " + c.text, mute: false };
  c.mute = true;
  D().clips.push(n);
  sel = n.id;
  change();
}
let ac,
  pool = new Map();
function stopLayers(clear = false) {
  for (let [id, item] of pool) {
    item.el.pause();
    if (clear) {
      item.el.remove();
      item.source?.disconnect();
      item.gain?.disconnect();
      item.pan?.disconnect();
      pool.delete(id);
    }
  }
}
function envelope(c, a, b) {
  return Math.min(1, a ? (pos - c.s) / a : 1, b ? (c.e - pos) / b : 1);
}
function drawLayers() {
  if (studio === 4) {
    workflowView();
    $("time").textContent = tc(pos);
    $("head").style.left = 110 + pos * pps() + "px";
    $("total").textContent = "/ " + tc(duration());
    return;
  }
  const canvas = $("canvas");
  if (!canvas) return;
  let live = D().clips.filter((c) => c.s <= pos && c.e > pos);
  live = sourceLayers(live);
  let visible = [1, 0, 4]
    .map((l) => live.filter((c) => c.l === l).at(-1))
    .filter(Boolean)
    .concat(live.filter((c) => c.l === 2 || c.l === 3));
  for (let [id, o] of pool)
    if (!visible.some((c) => c.id === id)) {
      o.el.pause();
      o.el.remove();
      o.source?.disconnect();
      o.gain?.disconnect();
      o.pan?.disconnect();
      pool.delete(id);
    }
  canvas.querySelectorAll(".still,.labelLayer").forEach((el) => el.remove());
  for (let c of visible) {
    let v = { ...defaults, ...c },
      url = links[c.ref],
      audio = [2, 3].includes(c.l),
      el;
    if (c.l === 4) {
      let t = document.createElement("div");
      t.className = "labelLayer";
      el = document.createElement("span");
      t.append(el);
      canvas.append(t);
      Object.assign(t.style, {
        top: v.base + v.y / 10.8 + "%",
        left: 5 + v.x / 19.2 + "%",
        textAlign: v.align,
        opacity: envelope(c, v.appear, v.disappear),
      });
      Object.assign(el.style, {
        fontFamily: fonts.includes(v.font) ? v.font : "Arial",
        fontWeight: v.bold ? "bold" : "normal",
        fontStyle: v.italic ? "italic" : "normal",
        fontSize: v.size / 19.2 + "cqw",
        letterSpacing: v.spacing / 19.2 + "cqw",
        color: v.color,
        webkitTextStroke: v.outline / 19.2 + "cqw " + v.stroke,
        backgroundColor:
          v.back +
          Math.round(v.alpha * 2.55)
            .toString(16)
            .padStart(2, "0"),
      });
      el.textContent = v.upper ? c.text.toUpperCase() : c.text;
      continue;
    }
    if (url && (audio || c.l === 1)) {
      let item = pool.get(c.id);
      if (!item) {
        el = document.createElement(audio ? "audio" : "video");
        el.src = url;
        el.preload = "auto";
        canvas.append(el);
        item = { el };
        pool.set(c.id, item);
        try {
          ac ??= new AudioContext();
          item.source = ac.createMediaElementSource(el);
          item.gain = ac.createGain();
          item.pan = ac.createStereoPanner();
          item.source
            .connect(item.gain)
            .connect(item.pan)
            .connect(ac.destination);
        } catch {}
      } else el = item.el;
      let target = (pos - c.s) * c.rate + c.offset,
        level = (v.mute ? 0 : v.vol / 100) * envelope(c, v.fadeIn, v.fadeOut);
      if (item.gain) {
        item.gain.gain.value = level;
        item.pan.pan.value = v.pan / 100;
      } else el.volume = Math.min(1, level);
      if (!playing || Math.abs(el.currentTime - target) > 0.16)
        el.currentTime = target;
      el.playbackRate = Math.min(16, Math.max(0.0625, c.rate * playbackSpeed));
      el.preservesPitch = v.pitch;
      if (playing && el.paused && !(target >= el.duration))
        el.play().catch(() => {});
      if (audio) continue;
    } else if (audio) continue;
    else {
      el = document.createElement(url ? "img" : "div");
      el.className = "still";
      el.style.cssText = sceneStyle(c.pic);
      if (url) el.src = url;
      else if (c.ref) el.textContent = "Nhập lại tệp nguồn";
      canvas.append(el);
    }
    Object.assign(el.style, {
      zIndex: c.l === 0 ? 2 : 1,
      objectFit: v.mode,
      opacity: (v.opacity / 100) * envelope(c, v.appear, v.disappear),
      transform: `translate(${v.x / 19.2}%,${v.y / 10.8}%) rotate(${v.angle}deg) scale(${(v.scale / 100) * (v.flipX ? -1 : 1)},${(v.scale / 100) * (v.flipY ? -1 : 1)})`,
      filter: `brightness(${v.bright}%) contrast(${v.contrast}%) saturate(${v.sat}%) blur(${v.blur}px)`,
      clipPath: `inset(${v.top}% ${v.right}% ${v.bottom}% ${v.left}%)`,
    });
  }
  $("time").textContent = tc(pos);
  $("total").textContent = "/ " + tc(duration());
  $("head").style.left = 110 + pos * pps() + "px";
}

function editorTools() {
  return `<div class="docs">${P.docs[0].map((d, i) => btn(d.name + (d.dirty ? " •" : ""), `switchTo(0,${i})`, d === D() ? "on" : "ghost")).join("")}</div>${icon("plus", "newDoc()", "Tài liệu mới") + icon("close", "closeDoc()", "Đóng tài liệu") + icon("sub", "newLine()", "Thêm phụ đề") + btn("SRT", "downloadSrt()", "ghost", "export", "Tải phụ đề SRT") + btn("Lưu vào kho", "saveDoc()", "soft", "check") + icon("export", "demo('G5')", "Xuất video mô phỏng")}`;
}
window.addEventListener("resize", () => {
  if ($("canvas") && D()) {
    timeline();
    paint();
  }
});

async function measureAudio(file, a) {
  if (file.size > 32 * 1024 * 1024 || a.length > 900 || !a.length) return;
  try {
    let ctx = new OfflineAudioContext(1, 1, 8000);
    let b = await ctx.decodeAudioData(await file.arrayBuffer()),
      x = b.getChannelData(0),
      step = Math.max(1, Math.ceil(x.length / 900)),
      peaks = [];
    for (let j = 0; j < x.length; j += step) {
      let peak = 0;
      for (let i = j; i < Math.min(j + step, x.length); i++)
        peak = Math.max(peak, Math.abs(x[i]));
      peaks.push(Math.round(peak * 100));
    }
    a.peaks = peaks;
    persist();
    if ($("canvas")) timeline();
  } catch {}
}
function audioShape(c) {
  if (!c.ref) return wave();
  let a = P.media.find((a) => a.id === c.ref);
  if (!Array.isArray(a?.peaks)) return `<span>${esc(c.text)}</span>`;
  let path = "";
  for (let i = 0; i < 480; i++) {
    let t = c.offset + (((c.e - c.s) * i) / 480) * c.rate,
      h = Math.max(
        1,
        (a.peaks[Math.floor((t / a.length) * a.peaks.length)] || 0) * 0.39,
      );
    path += "M" + i + " " + (20 - h / 2) + "v" + h;
  }
  return `<svg class="wave" viewBox="0 0 480 40" preserveAspectRatio="none"><path d="${path}" stroke="#48e0c3" stroke-width=".7"/></svg>`;
}
