Object.assign(icons, {
  list: "M4 5h16M4 12h16M4 19h16",
  sort: "M3 6h11M3 11h8M3 16h5M18 4v16m-4-4 4 4 4-4",
  motion: "M12 3l10 6-10 6L2 9zM2 14l10 6 10-6",
  nodes: "M2 9h6v6H2zM16 3h6v6h-6zM16 15h6v6h-6zM8 12h4V6h4M12 12v6h4",
  sound: "M3 10v4m4-8v12m5-16v20m5-15v10m4-7v4",
  pane: "M3 4h18v16H3zM8 4v16m8-16v16",
  monitor: "M3 4h18v13H3zM8 21h8M12 17v4",
  keyboard:
    "M2 5h20v14H2zM6 9h.1m4 0h.1m4 0h.1m4 0h.1M6 12h.1m4 0h.1m4 0h.1m4 0h.1M8 15h8",
});
let viewMode = "grid",
  widePreview = false;
const sceneStyle = (i) =>
  `--sx:${i % 2 ? 100 : 0}%;--sy:${Math.floor(i / 2) % 2 ? 100 : 0}%`;
function projectCover(p) {
  const local = p.media.find(
    (a) => links[a.id] && ["Video", "Ảnh"].includes(a.type),
  );
  let image = local
    ? local.type === "Ảnh"
      ? `<img src="${links[local.id]}" alt="">`
      : `<video muted preload="metadata" src="${links[local.id]}#t=0.2"></video>`
    : p.docs[0].some((d) => d.sample)
      ? ""
      : I("folder");
  let last = p.docs[0][p.active[0]],
    duration = last?.clips.reduce((max, c) => Math.max(max, c.e), 0);
  return `<div class="cover ${image ? "real" : ""}" style="${sceneStyle([1, 0, 3, 2, 0][p.pic] || 0)}">${image}${duration ? `<time>${tc(duration).slice(duration >= 3600 ? 0 : 3, 8)}</time>` : ""}</div>`;
}
function chooseView(view) {
  viewMode = view;
  document
    .querySelector(".workspace")
    .classList.toggle("listMode", view === "list");
  document
    .querySelectorAll(".views button")
    .forEach((b, i) =>
      b.setAttribute("aria-pressed", String(i === (view === "grid" ? 0 : 1))),
    );
}
function viewTools() {
  return `<div class="views">${icon("grid", "chooseView('grid')", "Dạng lưới") + icon("list", "chooseView('list')", "Dạng danh sách")}</div>`;
}
function hotkeys() {
  let keys = [
    ["Phát hoặc tạm dừng", "Space"],
    ["Lùi / tiến một khung", "←  →"],
    ["Tách tại đầu phát", "S"],
    ["Hoàn tác / làm lại", "Ctrl Z / Y"],
    ["Lưu vào kho", "Ctrl S"],
    ["Mở rộng vùng xem", "F"],
    ["Câu trước / sau", "Alt ↑ / ↓"],
    ["Xác nhận bước phụ đề", "Ctrl Enter"],
  ];
  dialog(
    "Phím tắt",
    keys
      .map(([s, k]) => `<div class="keyLine">${s}<kbd>${k}</kbd></div>`)
      .join("") + btn("Xem 56 tình huống mẫu", "catalog()", "ghost", "help"),
  );
}
function toggleFocus() {
  if (!D() || !$("tl") || settingPage) return;
  widePreview = !widePreview;
  document.querySelector(".studio").classList.toggle("focusMode", widePreview);
  timeline();
  paint();
}
function timelineHeight(px) {
  let area = document.querySelector(".editor main");
  if (!area) return;
  let value = Math.max(192, Math.min(area.clientHeight - 235, px));
  area.style.setProperty("--railHeight", value + "px");
}
function attachHandle() {
  let el = $("tl"),
    h = document.createElement("div");
  h.className = "divider";
  h.tabIndex = 0;
  h.role = "separator";
  h.title = "Kéo để thay đổi chiều cao timeline · Nhấp đúp để đặt lại";
  h.setAttribute("aria-label", "Chiều cao timeline");
  el.before(h);
  const root = el.parentNode;
  h.onpointerdown = (e) => {
    h.setPointerCapture(e.pointerId);
    h.onpointermove = (ev) =>
      timelineHeight(root.getBoundingClientRect().bottom - ev.clientY);
  };
  h.onlostpointercapture = () => {
    h.onpointermove = null;
  };
  h.ondblclick = () => root.style.removeProperty("--railHeight");
  h.onkeydown = (e) => {
    if (["ArrowDown", "ArrowUp"].includes(e.key)) {
      e.preventDefault();
      timelineHeight(el.clientHeight + (e.key === "ArrowUp" ? 16 : -16));
    }
  };
}
document.addEventListener(
  "keydown",
  (e) => {
    if (
      $("modal").open ||
      settingPage ||
      /INPUT|TEXTAREA|SELECT/.test(e.target.tagName)
    )
      return;
    if (e.key === "?" && P) {
      hotkeys();
      return;
    }
    if (
      !e.ctrlKey &&
      !e.altKey &&
      !e.metaKey &&
      P &&
      (e.key.toLowerCase() === "f" || (widePreview && e.key === "Escape"))
    )
      toggleFocus();
    if (
      e.target.role === "tab" &&
      ["ArrowLeft", "ArrowRight"].includes(e.key)
    ) {
      let group = [...e.target.parentElement.children],
        next =
          group[
            (group.indexOf(e.target) +
              (e.key === "ArrowLeft" ? -1 : 1) +
              group.length) %
              group.length
          ];
      next.click();
      next.focus();
    }
  },
  true,
);
function compareText(a, b) {
  if (!a || !b || a === b) return esc(a || "Thiếu nguồn");
  let i = 0,
    j = 0;
  while (i < a.length && a[i] === b[i]) i++;
  while (j < a.length - i && j < b.length - i && a.at(-1 - j) === b.at(-1 - j))
    j++;
  return (
    esc(a.slice(0, i)) +
    "<mark>" +
    esc(a.slice(i, a.length - j) || "…") +
    "</mark>" +
    esc(a.slice(a.length - j))
  );
}
function mediaTile(a, i, piece) {
  const duration = a.length || a.clips?.reduce((m, x) => Math.max(m, x.e), 0);
  const meta = duration
    ? tc(duration).slice(duration >= 3600 ? 0 : 3, 8)
    : a.type === "Bản dựng"
      ? "Bản dựng"
      : a.type === "SRT"
        ? (a.cues?.length || "") + " câu"
        : a.type === "Ảnh"
          ? "Ảnh"
          : a.type;
  return `<button class="tile" title="${esc(a.name)} · Thêm vào tài liệu" draggable="true" ondragstart="event.dataTransfer.setData('cf',${i})" onclick="addToStudio(${i})" oncontextmenu="event.preventDefault();info(${i})"><span class="tileImage ${piece || a.local ? "real" : ""}" style="${sceneStyle(a.pic || 0)}">${piece || (a.local ? I("folder") : "")}<time>${esc(meta)}</time></span><span class="cut">${esc(a.name)}</span></button>`;
}
function clipStrip(c) {
  if (c.ref) return "";
  const frame = `<b style="${sceneStyle(c.pic)}"></b>`;
  return `<div class="film" aria-hidden="true">${frame.repeat(Math.min(60, Math.ceil(((c.e - c.s) * pps()) / 48) + 1))}</div>`;
}
