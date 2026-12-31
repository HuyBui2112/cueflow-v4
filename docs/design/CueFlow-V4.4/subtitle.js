// A Visual cue owns its editorial record. Source and Voice timestamps remain independent.
const phases = ["OCR / ASR", "Kiểm định", "Dịch", "Duyệt", "Biên tập"];
const cn = [
  "涨水的季节到了。",
  "从高处望去，",
  "河流环绕着山脚。",
  "在田野之间，",
  "宁平。",
  "山上的雾散了。",
];
let subSearch = "",
  subFilter = "",
  showBin = false,
  stopAt = Infinity;
const phase = () => D().phase || 0;
const lane = (n) =>
  D()
    .clips.filter((c) => c.l === n)
    .sort((a, b) => a.s - b.s);
function matchCue(c, rows) {
  if (!c) return;
  return (
    rows.find((x) => x.id === c.id) ||
    rows.find((x) => x.link && x.link === c.link) ||
    rows.reduce((best, x) => {
      let score = (q) => (q ? Math.min(q.e, c.e) - Math.max(q.s, c.s) : 0);
      return score(x) > score(best) ? x : best;
    }, null)
  );
}
function initSub() {
  let d = D();
  if (!d.sub43) {
    d.sub43 = true;
    if (d.sample)
      for (let n of [0, 1])
        lane(n).forEach((x, i) => {
          if (x.text === words[i])
            x.text = i === 2 && n ? "河流环绕着山角。" : cn[i] || x.text;
        });
    let voice = lane(3),
      noInputs = !lane(0).length && !lane(1).length;
    lane(2).forEach((x, i) => {
      let v = voice[i];
      x.link = uid();
      if (v) v.link = x.link;
      if (!d.sample && noInputs) {
        x.sourceText = x.sourceText ?? x.text;
      }
      if (d.sample && i < 2) {
        x.sourceText = cn[i];
        x.checked = true;
        x.sent = !!i;
        x.approved = !i;
      }
    });
    d.phase = 0;
    persist();
  }
}
function overlapFinder(rows) {
  let end = 0,
    ends = rows.map((q) => (end = Math.max(q.e, end)));
  return (c) => {
    let lo = 0,
      hi = ends.length;
    while (lo < hi) {
      let m = (lo + hi) >> 1;
      if (ends[m] <= c.s) lo = m + 1;
      else hi = m;
    }
    let best = null,
      score = 0;
    for (let j = lo; j < rows.length && rows[j].s < c.e; j++) {
      let q = rows[j],
        value = Math.min(q.e, c.e) - Math.max(q.s, c.s);
      if (value > score) {
        score = value;
        best = q;
      }
    }
    return best;
  };
}
function workRows() {
  let list = lane(2),
    ocr = lane(0),
    asr = lane(1),
    voices = lane(3);
  const oMatch = overlapFinder(ocr),
    aMatch = overlapFinder(asr),
    byLink = new Map(voices.map((v) => [v.link, v])),
    byStart = new Map(voices.map((v) => [v.s, v]));
  return list.map((x, i) => {
    let o = oMatch(x),
      a = aMatch(x),
      v = x.link ? byLink.get(x.link) : byStart.get(x.s);
    const source = x.sourceText ?? o?.text ?? a?.text ?? x.text;
    const issues = [];
    if (!x.text.trim()) issues.push("Trống");
    if (i && list[i - 1].e > x.s + 0.001) issues.push("Chồng thời gian");
    if (x.e - x.s < 0.6) issues.push("Dưới 0,6 giây");
    if (x.text.length / (x.e - x.s) > 20) issues.push("Đọc nhanh");
    if (x.text.split("\n").some((s) => s.length > 42)) issues.push("Dòng dài");
    let status = x.approved
      ? "Đã duyệt"
      : x.sent
        ? "Chờ duyệt"
        : x.returned
          ? "Cần sửa"
          : x.checked
            ? "Đã kiểm định"
            : "Chưa kiểm định";
    return {
      x,
      i,
      o,
      a,
      v,
      source,
      status,
      issues,
      diff: !!o && !!a && o.text.trim() !== a.text.trim(),
    };
  });
}
function currentRow(rows = workRows()) {
  let x = C();
  return (
    rows.find((r) => r.x.id === sel || r.v?.id === sel) ||
    rows.find((r) => r.x.s <= pos && r.x.e > pos) ||
    rows.find(
      (r) =>
        r.x ===
        matchCue(
          x,
          rows.map((r) => r.x),
        ),
    ) ||
    rows[0]
  );
}
function stepDone(r, n) {
  return [
    r.o || r.a || r.x.sourceText,
    r.x.checked,
    r.x.sent || r.x.approved,
    r.x.approved,
    r.x.approved && !r.issues.length,
  ][n];
}
function subNav() {
  let rows = workRows();
  $("phaseBar").innerHTML = phases
    .map((s, i) => {
      let count = rows.filter((r) => stepDone(r, i)).length;
      return `<button class="${phase() === i ? "active" : ""}" aria-current="${phase() === i ? "step" : "false"}" onclick="goPhase(${i})"><b>${count && count === rows.length ? "✓" : i + 1}</b>${s}<small>${count}/${rows.length}</small></button>`;
    })
    .join("");
}
function goPhase(n) {
  let rows = workRows(),
    r = currentRow(rows);
  let eligible = (q) =>
    n === 2
      ? q.x.checked && !q.x.sent && !q.x.approved
      : n === 3
        ? q.x.sent
        : n === 4
          ? q.x.approved
          : false;
  if (r && !eligible(r)) {
    let next = rows.find(eligible);
    if (next) {
      pos = next.x.s;
      sel = next.x.id;
    }
  }
  D().lastCue = sel;
  D().phase = n;
  subFilter = "";
  subSearch = "";
  showBin = false;
  persist();
  render();
}
function focusRow(i, focus = false) {
  let r = workRows()[i];
  if (!r) return;
  pause();
  sel = r.x.id;
  D().lastCue = sel;
  persist();
  seek(r.x.s);
  timeline();
  subInspector();
  $("tl").scrollLeft = Math.max(0, pos * pps() - 120);
  if (focus) $("draft")?.focus();
}
function cueList() {
  let el = $("cueList");
  if (!el) return;
  let rows = workRows(),
    selectedRow = currentRow(rows),
    was = el.scrollTop;
  let shown = rows.filter((r) => {
    if (subFilter === "open" && stepDone(r, phase())) return false;
    if (subFilter === "diff" && !r.diff) return false;
    if (subFilter === "error" && !r.issues.length) return false;
    if (subFilter === "sent" && !r.x.sent) return false;
    if (subFilter === "returned" && !r.x.returned) return false;
    return [r.source, r.x.text, r.a?.text, r.o?.text, r.x.comment, r.i + 1]
      .join(" ")
      .toLowerCase()
      .includes(subSearch.toLowerCase());
  });
  el.innerHTML =
    shown
      .map(
        (r) =>
          `<button aria-current="${selectedRow === r}" class="cueItem ${selectedRow === r ? "picked" : ""}" onclick="focusRow(${r.i})"><span><b>${pad(r.i + 1)}</b> ${tc(r.x.s).slice(0, 8)} <em class="${r.x.approved ? "ok" : r.x.returned ? "bad" : ""}">${r.status}</em></span><strong>${esc((phase() < 2 ? r.source : r.x.text) || r.source || "Chưa có nội dung")}</strong><small class="cut">${esc(r.issues.length && phase() === 4 ? r.issues.join(" · ") : r.diff && !r.x.checked ? "OCR khác ASR" : phase() < 2 ? r.a?.text || "—" : r.source)}</small></button>`,
      )
      .join("") || '<p class="muted">Không có câu phù hợp.</p>';
  el.scrollTop = was;
  let b = el.querySelector(".picked");
  if (
    b &&
    (b.offsetTop < was || b.offsetTop + b.offsetHeight > el.clientHeight + was)
  )
    el.scrollTop = b.offsetTop - 30;
  $("cueCount").textContent = shown.length + "/" + rows.length;
}
function subSide() {
  const m = document.querySelector(".media");
  if (!m.dataset.bin) m.dataset.bin = m.innerHTML;
  m.innerHTML = `<div class="sideSwitch">${btn("Danh sách", "showBin=false;subSide()", showBin ? "ghost" : "on", "sub") + btn("Kho media", "showBin=true;subSide()", showBin ? "on" : "ghost", "folder")}</div>`;
  if (showBin) {
    m.innerHTML += m.dataset.bin;
    gridAssets();
    return;
  }
  m.innerHTML += `<label class="find">${I("search")}<input placeholder="Tìm câu hoặc nội dung" value="${esc(subSearch)}" oninput="subSearch=this.value;cueList()"></label><div class="flex filterRow"><select aria-label="Lọc câu" onchange="subFilter=this.value;cueList()">${Object.entries(
    {
      "": "Tất cả câu",
      open: "Chưa xong bước này",
      diff: "OCR khác ASR",
      sent: "Chờ duyệt",
      returned: "Cần sửa",
      error: "Lỗi biên tập",
    },
  )
    .map(
      ([k, s]) =>
        `<option value="${k}" ${k === subFilter ? "selected" : ""}>${s}</option>`,
    )
    .join(
      "",
    )}</select><small id="cueCount"></small></div><div id="cueList"></div>`;
  cueList();
}
function replayCue() {
  let r = currentRow();
  if (!r) return;
  pause();
  seek(r.x.s);
  play();
  stopAt = r.x.e;
}
function subInspector() {
  let rows = workRows(),
    r = currentRow(rows),
    n = phase(),
    ins = $("ins");
  subNav();
  cueList();
  let head = `<div class="flex subHead"><b class="grow">${r ? "Câu " + pad(r.i + 1) : "Phụ đề"}</b>${r ? `<time>${tc(r.x.s).slice(3, 8)} – ${tc(r.x.e).slice(3, 8)}</time>` : ""}${r ? icon("prev", `focusRow(${r.i - 1})`, "Câu trước") + icon("play", "replayCue()", "Phát riêng câu") + icon("next", `focusRow(${r.i + 1})`, "Câu sau") : ""}</div>`;
  let start = btn("Thêm câu", "addCue()", "soft", "plus");
  if (!n) {
    ins.innerHTML = `<h3>Nguồn nhận dạng</h3><p class="muted">Nhập kết quả SRT hoặc xem thử cấu hình.</p>${["OCR", "ASR"].map((s, l) => `<div class="inputRow"><div><b>${s}</b><small>${lane(l).length} câu · ${l ? "Giọng nói" : "Chữ trên hình"}</small></div>${btn("Nhập SRT", `loadLane(${l})`, "soft") + icon("sliders", `demo('D${l ? 3 : 1}')`, "Cấu hình " + s + " mô phỏng")}</div>`).join("")}<label>Mốc thời gian<select onchange="D().clock=+this.value;persist()"><option value="0">Theo OCR</option><option value="1" ${D().clock ? "selected" : ""}>Theo ASR</option></select></label><div class="flex">${btn("Ghép lại câu", "rebuildAsk()") + btn("Kiểm định →", "goPhase(1)", "primary")}</div><small>Ghép theo khoảng thời gian giao nhau. Có thể dùng một nguồn.</small>`;
    return;
  }
  if (!r) {
    ins.innerHTML = head + btn("Nhập nguồn", "goPhase(0)", "soft") + start;
    return;
  }
  let { x, v, source, o, a, i } = r;
  const src = `<div class="sourceBox"><small>Nguồn đã kiểm định</small><p>${esc(source)}</p></div>`;
  const area = (s, key, value, lines = 2) =>
    `<label class="write">${s}<textarea id="${key === "text" ? "draft" : key}" rows="${lines}" oninput="typeCue('${key}',this.value)">${esc(value)}</textarea></label>`;
  let body = "";
  if (n === 1)
    body = `<div class="compare">${[o, a].map((q, j) => `<button onclick="copySource(${j})" ${q ? "" : "disabled"}><small>${j ? "ASR" : "OCR"}　${q ? tc(q.s).slice(3) : "—"}</small><span>${compareText(q?.text, (j ? o : a)?.text)}</span></button>`).join("")}</div>${r.diff ? '<small class="warn">Chọn một nguồn hoặc sửa phần khác nhau.</small>' : ""}${area("Câu gốc", "sourceText", source)}<div class="flex">${btn("Xác nhận và tiếp", 'actCue("verify")', "primary", "check") + btn("Dịch →", "goPhase(2)")}</div>`;
  if (n === 2)
    body =
      src +
      (x.returned
        ? `<p class="warn">${esc(x.comment || "Cần sửa bản dịch")}</p>`
        : "") +
      area("Bản dịch tiếng Việt", "text", x.text, 3) +
      `<div class="flex">${x.checked ? btn("Gửi duyệt", 'actCue("send")', "primary") + btn("Duyệt →", "goPhase(3)") : btn("Kiểm định trước", "goPhase(1)", "soft")}</div><small>Ctrl + Enter để gửi và chuyển câu</small>`;
  if (n === 3)
    body =
      src +
      `<div class="sourceBox"><small>Bản dịch · ${r.status}</small><p>${esc(x.text || "Chưa dịch")}</p></div>` +
      area("Ghi chú duyệt", "comment", x.comment || "", 1) +
      `<div class="flex">${x.sent ? btn("Trả sửa", 'actCue("return")') + btn("Duyệt và tiếp", 'actCue("approve")', "primary", "check") : x.approved ? btn("Trả sửa", 'actCue("return")') + btn("Biên tập →", "goPhase(4)", "soft") : btn("Về bước dịch", "goPhase(2)", "soft")}</div>`;
  if (n === 4)
    body = `<div class="quality">${esc([r.status, ...r.issues].join(" · "))}</div>${area("Visual", "text", x.text)}${v ? area("Voice", "voice", v.text) : btn("Tạo lời đọc", "makeVoice()")}<div class="pairTime">${["s", "e"].map((key, j) => `<label>${j ? "Kết thúc" : "Bắt đầu"} (s)<input type="number" step=".01" value="${+x[key].toFixed(3)}" onchange="sel=currentRow().x.id;edit('${key}',+this.value)"></label>`).join("")}</div><div class="flex">${btn("Kiểm tra & xuất", "exportSub()", "primary", "export") + btn("Lưu SRT", "saveDoc()")}</div>`;
  ins.innerHTML = head + body;
  ins.scrollTop = 0;
}

function typeCue(key, value) {
  let r = currentRow();
  if (!r) return;
  let x = r.x;
  if (D().locks[key === "voice" ? 3 : 2]) {
    subInspector();
    return note("Track đã khóa");
  }
  if (!document.activeElement.dataset.undo) {
    save();
    document.activeElement.dataset.undo = 1;
  }
  if (key === "sourceText") {
    x.checked = false;
    x.sent = x.approved = false;
  }
  if (key === "text") {
    x.sent = x.approved = false;
    if (r.v && !D().locks[3] && r.v.text === x.text) r.v.text = value;
  }
  if (key === "voice") {
    r.v.text = value;
    x.sent = x.approved = false;
  } else x[key] = value;
  D().dirty = true;
  persist();
  timeline();
  paint();
  cueList();
  subNav();
  let b = document.querySelector(".quality");
  if (b) {
    let q = currentRow();
    b.textContent = [q.status, ...q.issues].join(" · ");
  }
}
function copySource(j) {
  let r = currentRow(),
    s = (j ? r.a : r.o)?.text;
  if (s) {
    $("sourceText").value = s;
    typeCue("sourceText", s);
  }
}
function makeVoice() {
  const r = currentRow();
  if (!r || r.v || D().locks[3]) return;
  save();
  r.x.link = uid();
  D().clips.push({ ...r.x, id: uid(), l: 3 });
  change();
}
function actCue(action) {
  let r = currentRow();
  if (!r) return;
  const { x, i, source } = r;
  if (D().locks[2]) return note("Track đã khóa");
  if (action === "verify" && !source.trim()) return note("Cần có câu gốc.");
  if (action === "send" && (!x.checked || !x.text.trim()))
    return note("Kiểm định và nhập bản dịch trước khi gửi.");
  if (action === "approve" && !x.sent) return note("Câu chưa được gửi duyệt.");
  if (action === "return" && !x.comment?.trim()) {
    note("Nhập lý do cần sửa.");
    return $("comment").focus();
  }
  save();
  if (action === "verify") {
    x.sourceText = source;
    x.checked = true;
  }
  if (action === "send") {
    x.sent = true;
    x.returned = false;
    x.approved = false;
  }
  if (action === "return") {
    x.returned = true;
    x.approved = x.sent = false;
  }
  if (action === "approve") {
    x.approved = true;
    x.sent = x.returned = false;
  }
  D().dirty = true;
  persist();
  if (action === "return") return goPhase(2);
  let rows = workRows(),
    next = rows
      .slice(i + 1)
      .concat(rows.slice(0, i))
      .find((q) =>
        action === "verify"
          ? !q.x.checked
          : action === "send"
            ? q.x.checked && !q.x.sent && !q.x.approved
            : q.x.sent,
      );
  if (next) focusRow(next.i, true);
  else {
    subInspector();
    note(
      action === "verify"
        ? "Đã xác nhận câu gốc."
        : action === "send"
          ? "Đã gửi duyệt."
          : "Đã duyệt.",
    );
  }
}
function loadLane(n) {
  let inp = document.createElement("input");
  inp.type = "file";
  inp.accept = ".srt";
  inp.onchange = async () => {
    let f = inp.files[0],
      d = D();
    if (!f) return;
    let parsed = parseSrt(await f.text()).filter(
      (q) => Number.isFinite(q.s) && Number.isFinite(q.e) && q.e < 86400,
    );
    if (!parsed.length || D() !== d) return note("Không có câu SRT hợp lệ.");
    pendingLane = { n, parsed };
    dialog(
      "Nhập " + (n ? "ASR" : "OCR"),
      `<p>${esc(f.name)} · ${parsed.length} câu. Thay track nguồn này và tạo lại Visual, Voice trong tài liệu hiện tại. Kho media vẫn giữ các bản đã lưu.</p>`,
      "Nhập và ghép",
      "rebuild(true)",
    );
  };
  inp.click();
}
let pendingLane;
function rebuildAsk() {
  dialog(
    "Ghép lại theo thời gian",
    "<p>Tạo lại Visual và Voice từ OCR/ASR. Bản dịch và trạng thái duyệt hiện tại sẽ được thay thế. Có thể hoàn tác bằng Ctrl+Z.</p>",
    "Ghép lại",
    "rebuild(false)",
  );
}
function rebuild(importing) {
  closeM();
  let d = D();
  if ([2, 3, ...(importing ? [pendingLane.n] : [])].some((l) => d.locks[l]))
    return note("Mở khóa track cần thay trước.");
  if (!importing && !lane(0).length && !lane(1).length)
    return note("Nhập ít nhất một nguồn SRT.");
  save();
  if (importing) {
    let { n, parsed } = pendingLane;
    d.clips = d.clips
      .filter((c) => c.l !== n)
      .concat(parsed.map((c) => ({ ...c, l: n })));
    pendingLane = null;
  }
  let anchor = d.clock || 0;
  if (!lane(anchor).length) anchor = 1 - anchor;
  let base = lane(anchor),
    other = lane(1 - anchor);
  let matched = overlapFinder(base);
  let union = base
    .concat(other.filter((c) => !matched(c)))
    .sort((a, b) => a.s - b.s);
  d.clips = d.clips.filter((x) => ![2, 3].includes(x.l));
  for (let c of union) {
    let link = uid();
    for (let l of [2, 3]) d.clips.push({ ...clip(l, c.s, c.e, ""), link });
  }
  sel = lane(2)[0]?.id;
  pos = lane(2)[0]?.s || 0;
  change();
  note("Đã ghép " + union.length + " câu.");
}
function exportSub() {
  const rows = workRows(),
    pending = rows.filter((r) => !r.x.approved).length,
    bad = rows.filter((r) => r.issues.length);
  dialog(
    "Kiểm tra trước khi xuất",
    `<p>${rows.length} câu · ${pending} chưa duyệt · ${bad.length} có cảnh báo</p><p>Ngưỡng gợi ý cho Visual · 20 ký tự/giây, 42 ký tự/dòng, tối thiểu 0,6 giây.</p>${bad
      .slice(0, 6)
      .map((r) =>
        menu(
          "Câu " + (r.i + 1) + " · " + r.issues.join(", "),
          `closeM();focusRow(${r.i})`,
        ),
      )
      .join(
        "",
      )}<div class="flex">${[2, 3].map((l) => btn("Tải " + lanes[1][l] + (pending ? " (nháp)" : ""), `downloadSrt(${l})`, "soft", "export")).join("")}</div>`,
  );
}
document.addEventListener("keydown", (e) => {
  if (studio !== 1 || !D() || settingPage || $("modal").open) return;
  if (e.altKey && ["ArrowUp", "ArrowDown"].includes(e.key)) {
    e.preventDefault();
    focusRow((currentRow()?.i || 0) + (e.key === "ArrowDown" ? 1 : -1));
  }
  if (e.ctrlKey && e.key === "Enter" && [1, 2, 3].includes(phase())) {
    e.preventDefault();
    actCue(["", "verify", "send", "approve"][phase()]);
  }
});

function reconcile() {
  let voices = lane(3);
  for (let x of lane(2)) {
    if (!x.link) {
      x.link = uid();
      let v = voices.find((q) => !q.link && Math.abs(q.s - x.s) < 0.002);
      if (v) v.link = x.link;
    }
  }
}
