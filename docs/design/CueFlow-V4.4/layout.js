let order = "recent",
  settingPage = false,
  activeTabs = {};
const groups = [
  "Chung",
  "Giao diện",
  "Video Editor",
  "Subtitle Studio",
  "Voice Studio",
  "Remotion Studio",
  "Workflow Studio",
  "AI Agents",
  "Máy chủ MCP",
  "Worker trên máy",
];
const settingsFields = [
  [
    ["start", "Khi mở dự án", studios],
    ["sort", "Sắp xếp mặc định", ["Sửa gần nhất", "Tên A–Z", "Số tài nguyên"]],
    ["ask", "Xác nhận khi đóng dự án", true],
    ["tips", "Hiện thư viện thao tác", true],
  ],
  [
    ["density", "Mật độ", ["Gọn", "Thoáng"]],
    ["accent", "Màu nhấn", ["Ngọc", "Lam", "Tím"]],
    ["tiles", "Số cột kho media", ["2", "3"]],
    ["grid", "Số cột thư viện", ["3", "4", "2"]],
  ],
  [
    ["snap", "Hút điểm khi khởi động", true],
    ["still", "Thời lượng ảnh (giây)", 5],
    ["rate", "Tốc độ xem", ["1", "0.5", "1.25", "1.5", "2"]],
    ["font", "Phông phụ đề", fonts],
  ],
  [
    ["sync", "Liên kết Visual và Voice cho tài liệu mới", true],
    [
      "lang",
      "Ngôn ngữ OCR",
      ["Trung giản thể", "Trung phồn thể", "Tiếng Việt", "Tiếng Anh"],
    ],
    [
      "model",
      "Mô hình ASR",
      ["Whisper small", "Whisper base", "Whisper medium"],
    ],
    ["ruleSub", "Hướng dẫn mặc định", "Giữ tên riêng và mốc lời thoại."],
  ],
  [
    ["speaker", "Giọng đọc", ["Nữ dễ thương", "Cô gái hoạt ngôn", "Giọng nam"]],
    ["gap", "Khoảng nghỉ (ms)", 180],
    ["ruleVoice", "Hướng dẫn mặc định", "Giữ nhịp câu theo SRT."],
  ],
  [
    ["motion", "Hiệu ứng chữ", ["Hiện dần", "Trượt lên", "Không"]],
    ["titleSize", "Cỡ tiêu đề", 64],
  ],
  [
    ["approve", "Chờ duyệt trước khi tạo giọng", true],
    ["ruleFlow", "Hướng dẫn mặc định", "Kiểm tra phụ đề trước khi chạy TTS."],
  ],
  [
    ["agent", "Tên kết nối", "Trợ lý biên tập"],
    ["provider", "Nhà cung cấp", ["Cục bộ", "Tùy chỉnh"]],
    ["endpoint", "Địa chỉ dịch vụ", "http://localhost:11434"],
    ["ruleAgent", "Hướng dẫn chung", "Hỏi trước khi thay thế tài nguyên."],
  ],
  [
    ["server", "Tên máy chủ", "CueFlow Local"],
    ["protocol", "Giao thức", ["Streamable HTTP", "stdio"]],
    ["url", "Địa chỉ / lệnh", "http://localhost:8080/mcp"],
    ["read", "Chỉ đọc tài nguyên", true],
  ],
  [
    ["gpu", "Thiết bị", ["GPU", "CPU"]],
    ["path", "Thư mục mô hình", "E:/CueFlow/models"],
    ["ocr", "OCR · Subtitle Studio", true],
    ["asr", "ASR · Subtitle Studio", true],
    ["tts", "TTS · Voice Studio", true],
  ],
];
const initial = Object.fromEntries(
  settingsFields.flat().map(([k, l, v]) => [k, Array.isArray(v) ? v[0] : v]),
);
let prefs = { ...initial };
try {
  Object.assign(
    prefs,
    JSON.parse(localStorage.getItem("cf42.settings") || "{}"),
  );
} catch {}
function applyPrefs() {
  let root = document.body;
  root.style.setProperty(
    "--a",
    { Lam: "#83c1ff", Tím: "#c4a9ff" }[prefs.accent] || "#73dfc1",
  );
  root.style.setProperty("--cols", prefs.grid);
  root.style.setProperty("--tiles", prefs.tiles);
  root.classList.toggle("roomy", prefs.density === "Thoáng");
  root.classList.toggle("noTips", !prefs.tips);
  defaults.font = prefs.font;
}
function initPrefs() {
  applyPrefs();
  order =
    ["recent", "alpha", "count"][settingsFields[0][1][2].indexOf(prefs.sort)] ||
    "recent";
  snap = prefs.snap;
  playbackSpeed = Number(prefs.rate);
}
function changePref(el) {
  let k = el.dataset.pref;
  if (!k) return;
  prefs[k] =
    el.type === "checkbox"
      ? el.checked
      : el.type === "number"
        ? Math.min(+el.max, Math.max(+el.min, +el.value))
        : el.value;
  if (el.type === "number") el.value = prefs[k];
  applyPrefs();
  if (k === "sort") order = ["recent", "alpha", "count"][el.selectedIndex];
  if (k === "rate") playbackSpeed = Number(prefs.rate);
  if (k === "snap") snap = prefs.snap;
  try {
    localStorage.setItem("cf42.settings", JSON.stringify(prefs));
    $("saved").textContent = "✓ Đã lưu trên máy";
  } catch {
    $("saved").textContent = "Không thể lưu trong trình duyệt";
  }
}
function settings(i = 0) {
  closeM();
  pause();
  stopLayers(true);
  settingPage = true;
  let fields = settingsFields[i]
    .map(([k, l, v]) => {
      let a = `data-pref="${k}"`;
      let c = Array.isArray(v)
        ? `<select ${a}>${v.map((x) => `<option ${prefs[k] === x ? "selected" : ""}>${esc(x)}</option>`).join("")}</select>`
        : typeof v === "boolean"
          ? `<input type="checkbox" ${a} ${prefs[k] ? "checked" : ""}>`
          : k.startsWith("rule")
            ? `<textarea rows="4" ${a}>${esc(prefs[k])}</textarea>`
            : `<input ${a} type="${typeof v === "number" ? "number" : "text"}" min="${k === "gap" ? 0 : 1}" max="${k === "titleSize" ? 180 : 10000}" value="${esc(prefs[k])}">`;
      return `<label class="${k.startsWith("rule") ? "full" : ""}">${l}${c}</label>`;
    })
    .join("");
  $("app").innerHTML =
    `<div class="settings"><header>${brand}<span class="muted">/　 Cài đặt</span><span class="grow"></span>${btn("Quay lại", "backSettings()", "", "close")}</header><div class="prefBody"><aside>${groups.map((s, j) => ([0, 2, 7].includes(j) ? `<small>${j === 0 ? "ỨNG DỤNG" : j === 2 ? "STUDIO" : "KẾT NỐI"}</small>` : "") + btn(s, "settings(" + j + ")", i === j ? "on" : "ghost", ["gear", "grid", "video", "sub", "music", "grid", "snap", "sliders", "folder", "reset"][j])).join("")}</aside><section><div class="flex"><h2 class="grow">${groups[i]}</h2><small class="accent" id="saved">Tự động lưu</small></div><p class="muted">${i >= 7 ? "Cấu hình mô phỏng dùng chung cho các dự án. Không nhập thông tin bí mật." : i >= 3 ? "Mặc định cho tài liệu mới. Các dịch vụ xử lý đang được mô phỏng." : "Áp dụng cho CueFlow trong trình duyệt này."}</p><div class="prefGrid" onchange="changePref(event.target)">${fields}</div><div class="flex">${i >= 7 ? btn("Xem thử trạng thái", `demo('${i === 9 ? "H6" : "H3"}')`, "soft") : ""}${btn("Khôi phục mặc định", `resetSettings(${i})`, "ghost", "reset")}</div></section></div></div>`;
}
function resetSettings(i) {
  for (let [k] of settingsFields[i]) prefs[k] = initial[k];
  try {
    localStorage.setItem("cf42.settings", JSON.stringify(prefs));
  } catch {}
  initPrefs();
  settings(i);
}
function backSettings() {
  settingPage = false;
  if (P) render();
  else home();
}
function home() {
  settingPage = false;
  trash = shelf === "trash";
  $("app").innerHTML =
    `<div class="library">${appHeader()}<section class="workspace"><div class="flex"><h1 class="grow">${trash ? "Đã xóa" : shelf === "fav" ? "Đánh dấu" : "Dự án"}</h1>${btn("Tạo dự án", "formProject()", "primary", "plus") + btn("Mở thư mục", "$('folderPick').click()", "", "folder")}</div><div class="bar"><label class="find">${I("search")}<input placeholder="Tìm theo tên dự án…" value="${esc(query)}" oninput="query=this.value;rows()"></label><div class="grow"></div>${shelf === "all" ? "" : btn("Tất cả dự án", "shelf='all';home()", "ghost")}${btn("Sắp xếp", "sortMenu(this)", "ghost", "sort") + viewTools()}</div><div id="rows"></div></section>${statusBar()}</div>`;
  rows();
  chooseView(viewMode);
}
function rows() {
  let items = list.filter(
    (p) =>
      !!p.deleted === trash &&
      (shelf !== "fav" || p.star) &&
      p.name.toLowerCase().includes(query.toLowerCase()),
  );
  items.sort((a, b) =>
    order === "alpha"
      ? a.name.localeCompare(b.name, "vi")
      : order === "count"
        ? b.media.length - a.media.length
        : b.time - a.time,
  );
  $("rows").innerHTML =
    items
      .map((p) => {
        let i = list.indexOf(p);
        return `<article class="card" tabindex="0" onkeydown="if(event.target===this&&event.key==='Enter')${trash ? "removeP" : "openP"}(${i})" onclick="${trash ? "removeP" : "openP"}(${i})">${projectCover(p)}<div class="meta"><div class="flex"><b class="cut grow" id="pn${i}">${p.star ? "★  " : ""}${esc(p.name)}</b><button class="ghost more" aria-label="Tùy chọn dự án" onclick="event.stopPropagation();projectMenu(this,${i})">•••</button></div><small>${p.media.length} tài nguyên</small><time>${new Date(p.time).toLocaleDateString("vi-VN")}</time></div></article>`;
      })
      .join("") || '<p class="muted">Không có dự án phù hợp.</p>';
}
function popup(anchor, items) {
  $("popup")?.remove();
  let el = document.createElement("div");
  el.id = "popup";
  document.body.append(el);
  el.innerHTML = items
    .map(([s, f, on]) =>
      btn(s, `$('popup').remove();${f}`, on ? "on" : "ghost"),
    )
    .join("");
  let r = anchor.getBoundingClientRect();
  el.style.left =
    Math.max(
      6,
      (anchor.classList.contains("more") ? r.left - 6 : r.right) -
        el.offsetWidth,
    ) + "px";
  el.style.top =
    (r.bottom + el.offsetHeight > innerHeight
      ? r.top - el.offsetHeight - 4
      : r.bottom + 4) + "px";
}
function sortMenu(el) {
  popup(el, [
    ...["recent", "alpha", "count"].map((v, j) => [
      settingsFields[0][1][2][j],
      `order='${v}';rows()`,
      order === v,
    ]),
    ["Đánh dấu", "shelf='fav';home()"],
    ["Đã xóa", "shelf='trash';home()"],
    ["Mở dự án JSON", "$('openJSON').click()"],
  ]);
}
function projectMenu(el, i) {
  popup(
    el,
    trash
      ? [["Khôi phục", `removeP(${i})`]]
      : [
          ["Đổi tên", `renameInline(${i})`],
          ["Xóa dự án", `removeP(${i})`],
          [
            list[i].star ? "Bỏ đánh dấu" : "Đánh dấu",
            `list[${i}].star=!list[${i}].star;persist();rows()`,
          ],
          ["Thư mục", `folderInfo(${i})`],
        ],
  );
}
function folderInfo(i) {
  dialog(
    "Thư mục dự án",
    "<p>" +
      esc(list[i].path) +
      "</p>" +
      btn("Sửa thông tin", `formProject(${i})`),
    "Lưu JSON",
    `backup(${i});closeM()`,
  );
}
function renameInline(i) {
  let el = document.createElement("input");
  el.className = "grow";
  el.value = list[i].name;
  el.onclick = (e) => e.stopPropagation();
  $("pn" + i).replaceWith(el);
  el.focus();
  el.select();
  el.onkeydown = (e) => {
    e.stopPropagation();
    if (e.key === "Escape") {
      el.onblur = null;
      rows();
    }
    if (e.key === "Enter") el.blur();
  };
  el.onblur = () => {
    let name = el.value.trim();
    if (
      name &&
      !list.some(
        (p, j) =>
          i !== j && !p.deleted && p.name.toLowerCase() === name.toLowerCase(),
      )
    ) {
      list[i].name = name;
      list[i].time = Date.now();
      persist();
    } else note("Tên trống hoặc đã tồn tại.");
    rows();
  };
}
document.addEventListener("pointerdown", (e) => {
  if (!e.target.closest("#popup")) $("popup")?.remove();
});
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && !$("modal").open) {
    $("popup")?.remove();
    if (settingPage) backSettings();
  }
});

function tabsHTML(key, tabs) {
  const entries = Object.entries(tabs);
  let index = activeTabs[key] || 0;
  if (!entries[index]) index = 0;
  return `<div class="tabGrid" role="tablist" style="--n:${entries.length === 4 ? 2 : Math.min(3, entries.length)}">${entries.map(([s], i) => `<button role="tab" aria-selected="${i === index}" onclick="showTab(this,'${key}',${i})">${s}</button>`).join("")}</div>${entries.map(([, body], i) => `<div class="controls" role="tabpanel" ${i !== index ? "hidden" : ""}>${body}</div>`).join("")}`;
}
function showTab(el, key, i) {
  activeTabs[key] = i;
  el.parentNode
    .querySelectorAll("button")
    .forEach((b, j) => b.setAttribute("aria-selected", i === j));
  el.parentNode.parentNode
    .querySelectorAll("[role=tabpanel]")
    .forEach((p, j) => (p.hidden = i !== j));
  $("ins").scrollTop = 0;
}
function studioTools() {
  let d = D();
  return `<div class="docs">${P.docs[studio].map((x, i) => btn(x.name + (x.dirty ? " •" : ""), `switchTo(studio,${i})`, d === x ? "on" : "ghost")).join("")}</div>${icon("plus", "newDoc()", "Tài liệu mới") + icon("close", "closeDoc()", "Đóng tài liệu") + (studio < 3 ? icon("sub", "addCue()", "Thêm câu") + btn("SRT", "downloadSrt()", "ghost", "export", "Tải SRT") + btn("Lưu SRT", "saveDoc()", "soft", "check") : studio === 3 ? btn("Thêm chữ", "addCue()", "soft", "plus") : btn("Chạy thử", "demo('F5')", "soft", "play"))}`;
}
function customPanels() {
  if (studio === 1) return subInspector();
  const d = D(),
    c = C(),
    ins = $("ins"),
    k = studio;
  const tab = (n, o) =>
    `<div class="flex"><b>${n}</b><small class="end accent">${esc(c ? lanes[k][c.l] : "")}</small></div>` +
    tabsHTML("studio" + k, o);
  const prop = (name, label, def, opts) =>
    `<label>${label}${opts ? `<select onchange="D().${name}=this.value;persist();paint()">${opts.map((x) => `<option ${(d[name] ?? def) === x ? "selected" : ""}>${esc(x)}</option>`).join("")}</select>` : `<input type="number" min="0" value="${Number(d[name] ?? def)}" onchange="D().${name}=+this.value;persist();paint()">`}</label>`;
  const time = c
    ? ["s", "e"]
        .map(
          (v, i) =>
            `<label>${i ? "Kết thúc" : "Bắt đầu"} (s)<input type="number" min="0" step="0.01" value="${+c[v].toFixed(3)}" onchange="edit('${v}',+this.value)"></label>`,
        )
        .join("")
    : "";
  const text = c
    ? `<textarea aria-label="Nội dung" rows="3" oninput="edit('text',this.value)" ${d.locks[c.l] ? "disabled" : ""}>${esc(c.text)}</textarea>`
    : "<p>Chọn một đoạn trên timeline.</p>";
  const sim = (s, x) => btn(s, `demo('${x}')`, "soft");
  const add = btn(
    k === 3 ? "Thêm chữ" : "Thêm câu",
    "addCue()",
    "soft",
    "plus",
  );
  if (k === 2)
    ins.innerHTML = tab("Lời đọc", {
      "Nội dung": text + time + add + btn("Mở SRT", "picker()"),
      "Giọng đọc":
        prop("speaker", "Giọng", prefs.speaker, settingsFields[4][0][2]) +
        prop("gap", "Nghỉ (ms)", prefs.gap) +
        sim("Nghe thử", "E4") +
        sim("Tạo giọng TTS", "E3"),
      "Thời gian": time + sim("Lời dài", "E5"),
      "Hàng đợi": sim("Tiến độ", "E6") + sim("Tác vụ", "G1"),
      Xuất: btn("Lưu SRT", "saveDoc()", "soft") + sim("Âm thanh", "E7"),
    });
  if (k === 3)
    ins.innerHTML = tab("Remotion · Phác thảo", {
      "Lớp chữ": text + add + prop("titleSize", "Cỡ chữ", prefs.titleSize),
      "Chuyển động":
        prop("motion", "Hiệu ứng", prefs.motion, settingsFields[5][0][2]) +
        prop("inTime", "Vào (ms)", 500),
      "Thời gian": time,
    });
  if (k === 4)
    ins.innerHTML = tab("Quy trình", {
      "Các bước":
        d.steps
          .map((s, j) =>
            btn(
              j + 1 + " · " + s,
              `selectStep(${j})`,
              c?.l === j ? "soft" : "",
            ),
          )
          .join("") + sim("Thêm bước", "F1"),
      "Đầu vào":
        prop(
          "inputName",
          "Nguồn",
          P.media[0]?.name,
          P.media.map((a) => a.name),
        ) + sim("Liên kết", "F2"),
      "AI Agent":
        `<textarea rows="5" onchange="D().prompt=this.value;persist()">${esc(d.prompt ?? prefs.ruleFlow)}</textarea>` +
        btn("Kết nối", "settings(7)"),
      Duyệt:
        `<label>Chờ duyệt<input type="checkbox" ${(d.approve ?? prefs.approve) ? "checked" : ""} onchange="D().approve=this.checked;persist()"></label>` +
        sim("Duyệt", "F3"),
      "Nhật ký": sim("Chi tiết", "F6") + sim("Tiến độ", "F5"),
    });
}
function selectStep(j) {
  let c = D().clips.find((q) => q.l === j);
  if (c) {
    sel = c.id;
    seek(c.s);
    timeline();
    inspector();
  }
}
function sourceLayers(live) {
  if (!studio) return live;
  let d = D(),
    a = P.media.find((x) => x.id === d.source),
    out = [];
  if (a?.clips)
    out = a.clips.filter((x) => x.s <= pos && pos < x.e && x.l !== 4);
  else if (a || d.sample)
    out = [
      { ...clip(1, 0, duration(), "Mẫu", 0, a?.id || ""), id: "background" },
    ];
  let l =
    studio === 1
      ? phase() < 2
        ? live.some((x) => x.l === 0)
          ? 0
          : live.some((x) => x.l === 1)
            ? 1
            : 2
        : 2
      : 0;
  for (let q of live) {
    if ((q.l === l || (studio === 3 && q.l === 1)) && studio < 4)
      out.push({
        ...q,
        l: 4,
        ...(studio === 3
          ? {
              size: q.l === 1 ? 36 : (d.titleSize ?? prefs.titleSize),
              base: q.l === 1 ? 69 : 45,
              appear:
                (d.motion ?? prefs.motion) === "Không"
                  ? 0
                  : (d.inTime ?? 500) / 1000,
              y:
                (d.motion ?? prefs.motion) === "Trượt lên"
                  ? 100 *
                    Math.max(
                      0,
                      1 - ((pos - q.s) * 1000) / Math.max(1, d.inTime ?? 500),
                    )
                  : 0,
            }
          : {}),
      });
    if (q.ref && studio < 3 && q.l === lanes[studio].length - 1)
      out.push({ ...q, l: 2 });
  }
  return out;
}
function workflowView() {
  $("screen").innerHTML =
    `<div class="workflowView"><h3>${esc(D().name)}</h3><div>${D()
      .steps.map(
        (s, j) =>
          `<button onclick="selectStep(${j})" class="${C()?.l === j ? "on" : ""}">${I(["video", "sub", "sound"][j])}${esc(s)}<small>${["Bản dựng", "Phụ đề", "Lời đọc"][j]}</small></button>`,
      )
      .join(
        '<i class="connector"></i>',
      )}</div><small>Quy trình mẫu　·　${esc(D().inputName || "Chọn nguồn trong tab Đầu vào")}</small></div>`;
}
function blank() {
  if (studio === 1)
    $("phaseBar").innerHTML = phases
      .map(
        (s, i) => "<button disabled><b>" + (i + 1) + "</b>" + s + "</button>",
      )
      .join("");
  $("screen").innerHTML =
    `<div class="empty"><h3>${studios[studio]}</h3>${btn(["Tạo bản dựng", "Tạo phụ đề", "Viết lời mới", "Tạo tài liệu", "Tạo quy trình"][studio], "newDoc()", "primary", "plus") + btn("Mở từ kho", "picker()", "", "folder")}</div>`;
  $("ins").innerHTML =
    '<h3>Thuộc tính</h3><p class="muted">Mở tài liệu để chỉnh sửa.</p>';
  $("tl").innerHTML = '<div class="empty muted">Chưa có tài liệu</div>';
  document.querySelector(".rail").hidden = true;
}
function addToStudio(i) {
  let a = P.media[i];
  if (!D()) return useAsset(i);
  if (!studio) return insertMedia(i);
  if (studio === 4) {
    D().inputName = a.name;
    persist();
    workflowView();
    customPanels();
    return;
  }
  if (a.type === "SRT") return useAsset(i);
  if (a.type === "Audio") return useAsset(i, true, 0);
  D().source = a.id;
  persist();
  render();
}
initPrefs();
home();
