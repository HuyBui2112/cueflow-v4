import {
  Film,
  ChevronLeft,
  ChevronRight,
  AudioLines,
  Type,
  Shapes,
  Sparkles,
  Blend,
  Trash2,
  Star,
} from "lucide-react";
import { Inspector, defaults } from "./Inspector";
import { transform } from "../application/preview";
import type { Appearance } from "../application/timeline";
const groups = [
  ["Tệp phương tiện", Film],
  ["Âm thanh", AudioLines],
  ["Văn bản", Type],
  ["Nhãn dán", Shapes],
  ["Hiệu ứng", Sparkles],
  ["Chuyển tiếp", Blend],
] as const;
type Bank = {
  favorites: string[];
  presets: { kind: "text" | "shape"; name: string; appearance: Appearance }[];
};
const emptyBank: Bank = { favorites: [], presets: [] };
import { Group, Panel, Separator, useGroupRef } from "react-resizable-panels";
import { Provider as TooltipProvider } from "@radix-ui/react-tooltip";
import { usePreferences } from "./EditorControls";
import { useMemo, useEffect, type CSSProperties } from "react";
import { IconButton as Tool } from "./IconButton";
import { Glyph } from "./Icon";
import { useLayout } from "./EditorControls";
import { Poster, MediaStrip } from "./MediaStrip";
import type { ImportMedia } from "./AssetLibrary";
import { useLayoutEffect, useRef, useState, type PointerEvent } from "react";
import type { DocumentService } from "../application/documents";
import type {
  Clip,
  Edit,
  Time,
  Timeline,
  Track,
} from "../application/timeline";
import type { Asset } from "../application/assets";

const us = ([n, d]: Time) => n / d;
const point = (n: number): Time => [Math.round(n), 1];
const seconds = (n: number) => Number((n / 1e6).toFixed(6));
function stamp(n: number) {
  const ms = Math.floor(n / 1000);
  return (
    [
      Math.floor(ms / 3600000),
      Math.floor(ms / 60000) % 60,
      Math.floor(ms / 1000) % 60,
    ]
      .map((v) => String(v).padStart(2, "0"))
      .join(":") +
    "." +
    String(ms % 1000).padStart(3, "0")
  );
}
type Drag = {
  id: string;
  mode: "move" | "left" | "right";
  y: number;
  x: number;
  start: number;
  end: number;
  delta: number;
  guide?: number;
};
const empty: Timeline = { tracks: [], markers: [] };
export function TimelineEditor({
  visible,
  name,
  branch,
  dirty,
  onSave,
  onBack,
  onImport,
  error,
  details,
  session,
  preview,
  timeline,
  assets,
  edit,
}: {
  visible: boolean;
  name: string;
  branch: string;
  dirty: boolean;
  onSave: () => void;
  onBack: () => void;
  onImport: ImportMedia;
  error: string;
  details: DocumentService["details"];
  session: string;
  preview: DocumentService["preview"];
  timeline: Timeline | null;
  assets: Asset[];
  edit: (e: Edit) => void;
}) {
  const { tracks, markers } = timeline ?? empty;
  const [playhead, showTime] = useState<Time>([0, 1]);
  const time = useRef<Time>([0, 1]);
  const monitor = useRef<HTMLDivElement>(null);
  const player = useRef<ReturnType<typeof preview> | null>(null);
  const [playing, setPlaying] = useState(false);
  const [notice, message] = useState("");
  const [volume, setVolume] = useState(0.8);
  const display = (t: Time) => {
    time.current = t;
    showTime(t);
  };
  function setPlayhead(t: Time) {
    player.current?.seek(us(t));
    display(t);
  }
  const cursor = us(playhead);
  const seek = (n: number) => {
    if (Number.isSafeInteger(n)) setPlayhead(point(n));
  };
  const [zoom, setZoom] = useState(1);
  const [selection, select] = useState("");
  const [lane, setLane] = useState("");
  const [drag, setDrag] = useState<Drag | null>(null);
  const [range, setRange] = useState<[Time, Time]>([
    [0, 1],
    [0, 1],
  ]);
  const [label, setLabel] = useState("");
  const [ripple, setRipple] = useState(false);
  const panel = useRef<HTMLDivElement>(null);
  const tabs = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    if (visible) panel.current?.focus({ preventScroll: true });
    else player.current?.pause();
  }, [visible]);
  const [query, search] = useState("");
  const [filter, setFilter] = useState("all");
  const { list, snap } = usePreferences();
  const group = useGroupRef();
  const resetWidths = () =>
    group.current?.setLayout({ left: 27, monitor: 46, right: 27 });

  const [focus, setFocus] = useState(false);
  const [importNotice, setImportNotice] = useState("");
  const [help, setHelp] = useState(false);
  const [loading, setLoading] = useState(false);
  const [drop, setDrop] = useState<{ track: string; at: Time } | null>(null);
  const moved = useRef(false);
  const scroll = useRef<HTMLDivElement>(null);
  const { layout, grip, reset, resize } = useLayout();
  const cache = useMemo(() => details(session), [details, session]);
  useEffect(() => () => cache.dispose(), [cache]);
  async function importFiles(ids?: string[]) {
    player.current?.pause();
    setLoading(true);
    setImportNotice("");
    try {
      setImportNotice((await onImport(ids)) ?? "");
    } finally {
      pick([]);
      setLoading(false);
    }
  }
  const [tab, setTab] = useState(0);
  const [saved, setSaved] = useState(false);
  const [picked, pick] = useState<string[]>([]);
  const anchor = useRef("");
  const [bank, setBank] = useState<Bank>(() => {
    try {
      return (
        JSON.parse(localStorage.getItem("cueflow.library.presets") ?? "null") ??
        emptyBank
      );
    } catch {
      return emptyBank;
    }
  });
  const { favorites, presets } = bank;
  function saveBank(presets: Bank["presets"], favorites: string[]) {
    try {
      localStorage.setItem(
        "cueflow.library.presets",
        JSON.stringify({ presets, favorites }),
      );
      setBank({ presets, favorites });
    } catch {
      setImportNotice("Không lưu được tài sản trên máy.");
    }
  }
  function overlay(
    kind: "shape" | "text",
    name: string,
    appearance = defaults,
  ) {
    edit({ op: "overlay", kind, name, at: playhead, appearance });
  }
  const filtered = assets.filter(
    (a) =>
      (!saved || favorites.includes(a.id)) &&
      (tab === 0
        ? (a.kind === "video" || a.kind === "image") &&
          (filter === "all" || a.kind === filter)
        : tab === 1
          ? a.kind === "audio"
          : tab === 2
            ? a.kind === "srt"
            : tab === 3 && a.kind === "image") &&
      a.name.toLowerCase().includes(query.trim().toLowerCase()),
  );

  const duration = tracks.reduce(
    (n, t) => Math.max(n, us(t.clips.at(-1)?.end ?? [0, 1])),
    0,
  );
  const span = Math.max(1e6, duration * 1.08);
  useLayoutEffect(() => {
    if (!monitor.current) return;
    setPlaying(false);
    message("");
    const engine = preview(monitor.current, tracks, assets, session, duration, {
      clock: (value) => display(point(value)),
      playing: setPlaying,
      message,
    });
    player.current = engine;
    if (us(time.current) > duration) display(point(duration));
    engine.seek(us(time.current));
    return () => {
      player.current = null;
      engine.dispose();
    };
  }, [preview, tracks, assets, session, duration]);
  useLayoutEffect(
    () => player.current?.setVolume(volume),
    [volume, tracks, assets, session, duration, preview],
  );
  const target = tracks.find((t) => t.id === lane);
  const row = tracks.find((t) => t.clips.some((c) => c.id === selection));
  const clip = row?.clips.find((c) => c.id === selection);
  const pct = (n: number) => (100 * n) / span + "%";
  const choose = (t: Track, c: Clip) => {
    select(c.id);
    setLane(t.id);
    panel.current?.focus({ preventScroll: true });
  };
  const canEdit = !!clip && !row?.locked;
  const split = () => {
    if (canEdit) edit({ op: "split", clip: clip.id, at: playhead });
  };
  const remove = () => {
    if (canEdit) edit({ op: "delete", clip: clip.id, ripple });
  };
  function magnet(
    value: number,
    width: number,
    ignore?: string,
  ): Time | undefined {
    if (!snap || !width) return;
    const anchors: Time[] = [[0, 1], playhead, ...markers.map(point)];
    for (const track of tracks)
      for (const c of track.clips)
        if (c.id !== ignore) anchors.push(c.start, c.end);
    let best: Time | undefined,
      dist = (7 * span) / width;
    for (const anchor of anchors) {
      const d = Math.abs(us(anchor) - value);
      if (d < dist) {
        best = anchor;
        dist = d;
      }
    }
    return best;
  }
  function laneAt(e: PointerEvent) {
    return document
      .elementFromPoint(e.clientX, e.clientY)
      ?.closest<HTMLElement>(".cut-lane");
  }
  function sourceDrop(e: PointerEvent) {
    const el = laneAt(e);
    if (!el?.dataset.track) return null;
    const box = el.getBoundingClientRect();
    return {
      track: el.dataset.track,
      at:
        magnet(((e.clientX - box.left) * span) / box.width, box.width) ??
        point(Math.max(0, ((e.clientX - box.left) * span) / box.width)),
    };
  }
  useLayoutEffect(() => {
    const el = scroll.current;
    if (!playing || !el) return;
    const viewport = el.clientWidth - 148;
    const x = (cursor / span) * (el.scrollWidth - 148);
    if (x > el.scrollLeft + viewport || x < el.scrollLeft)
      el.scrollLeft = Math.max(0, x - viewport * 0.15);
  }, [cursor, span, playing]);
  function scrub(e: PointerEvent<HTMLDivElement>) {
    seekAt(
      e.currentTarget,
      e.clientX,
      e.type !== "pointerup" && e.currentTarget.classList.contains("cut-ruler"),
    );
  }
  function seekLane(e: PointerEvent<HTMLElement>, dragging: boolean) {
    seekAt(e.currentTarget.parentElement!, e.clientX, dragging);
  }
  function seekAt(el: HTMLElement, x: number, dragging: boolean) {
    const box = el.getBoundingClientRect();
    const n = Math.round(
      Math.max(0, Math.min(1, (x - box.left) / box.width)) * span,
    );
    player.current?.seek(n, dragging);
    display(point(n));
  }
  function placement(d: Drag, e: PointerEvent<HTMLButtonElement>) {
    const width = e.currentTarget.parentElement!.clientWidth;
    const raw =
      (d.mode === "right" ? d.end : d.start) +
      ((e.clientX - d.x) * span) / width;
    const at = magnet(raw, width, d.id);
    if (d.mode === "move" && clip) {
      const length = d.end - d.start;
      const end = magnet(raw + length, width, d.id);
      if (
        end &&
        us(end) >= length &&
        (!at || Math.abs(us(end) - length - raw) < Math.abs(us(at) - raw))
      ) {
        return { at: alignEnd(end, clip), guide: us(end) };
      }
    }
    return {
      at: at ?? point(Math.max(0, raw)),
      guide: at ? us(at) : undefined,
    };
  }
  function begin(e: PointerEvent<HTMLButtonElement>, t: Track, c: Clip) {
    choose(t, c);
    if (t.locked || e.button !== 0) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    const box = e.currentTarget.getBoundingClientRect();
    const mode =
      box.width > 24 && e.clientX - box.left < 7
        ? "left"
        : box.width > 24 && box.right - e.clientX < 7
          ? "right"
          : "move";
    setDrag({
      id: c.id,
      mode,
      y: e.clientY,
      x: e.clientX,
      start: us(c.start),
      end: us(c.end),
      delta: 0,
    });
  }
  function finish(e: PointerEvent<HTMLButtonElement>) {
    setDrag(null);
    if (!drag || Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < 3 || !row)
      return;
    const { at } = placement(drag, e);
    if (drag.mode === "move")
      edit({
        op: "move",
        track: laneAt(e)?.dataset.track ?? row.id,
        clip: drag.id,
        at,
      });
    else edit({ op: "trim", clip: drag.id, [drag.mode]: at });
  }
  const affected =
    clip && row ? row.clips.filter((c) => us(c.start) >= us(clip.end)) : [];
  return (
    <TooltipProvider delayDuration={350}>
      <div
        style={
          {
            "--top": layout.top + "dvh",
            "--height": layout.track + "px",
          } as CSSProperties
        }
        className={"cut" + (focus ? " cut-focus" : "")}
        tabIndex={0}
        aria-label="Video Editor"
        ref={panel}
        onKeyDown={(e) => {
          if (
            e.target instanceof HTMLInputElement ||
            e.target instanceof HTMLTextAreaElement ||
            e.target instanceof HTMLSelectElement ||
            e.repeat ||
            panel.current?.closest("fieldset:disabled")
          )
            return;
          const key = e.key.toLowerCase();
          if (key === "escape") setHelp(false);
          else if (key === "f") setFocus(!focus);
          else if (key === "?") setHelp(!help);
          else if (key === "n") usePreferences.setState({ snap: !snap });
          else if (key === " ") player.current?.toggle();
          else if (key === "arrowleft" || key === "arrowright")
            seek(
              Math.max(
                0,
                Math.min(
                  Math.round(duration),
                  Math.round(cursor) + (key === "arrowleft" ? -1 : 1) * 1e6,
                ),
              ),
            );
          else if (e.ctrlKey && (key === "z" || key === "y"))
            edit({ op: key === "z" ? "undo" : "redo" });
          else if (key === "s" && !e.ctrlKey) split();
          else if (key === "delete") remove();
          else if (key === "m") edit({ op: "marker", at: Math.round(cursor) });
          else return;
          e.preventDefault();
        }}
      >
        <header className="cut-header">
          <button onClick={onBack} title="Bản dựng, ghi chú và lịch sử">
            {name} ▾
          </button>
          <small>{branch}</small>
          <span className="cut-state">{dirty ? "Nháp đã lưu" : "Đã chốt"}</span>
          <Tool
            icon="keys"
            label="Phím tắt (?)"
            aria-pressed={help}
            onClick={() => setHelp(!help)}
          />
          <Tool
            icon="pane"
            label="Đặt lại bố cục"
            onClick={() => {
              reset();
              resetWidths();
              setFocus(false);
            }}
          />
          <Tool
            icon="full"
            label="Thu gọn panel (F)"
            aria-pressed={focus}
            onClick={() => setFocus(!focus)}
          />
          <button className="cut-save" disabled={!dirty} onClick={onSave}>
            Lưu mốc
          </button>
        </header>
        {help && (
          <div className="cut-help">
            <b>Phím tắt</b>
            <p>Space · Phát hoặc dừng · ← → · Tua 1 giây</p>
            <p>S · Tách · Delete · Xóa · M · Dấu mốc</p>
            <p>Ctrl + Z / Y · Hoàn tác / Làm lại</p>
            <p>N · Hút điểm · F · Thu gọn · Esc · Đóng trợ giúp</p>
            <button onClick={() => setHelp(false)}>Đóng</button>
          </div>
        )}
        {error && (
          <div className="cut-error" role="alert">
            {error}
          </div>
        )}
        <Group
          className="cut-panels"
          groupRef={group}
          defaultLayout={{
            left: layout.left,
            monitor: 100 - layout.left - layout.right,
            right: layout.right,
          }}
          onLayoutChanged={(l) => resize(l.left, l.right)}
        >
          <Panel id="left" minSize="18%" maxSize="31%">
            <section className="cut-library">
              <div className="tab-strip">
                <button
                  aria-label="Thẻ trước"
                  onClick={() =>
                    tabs.current?.scrollBy({ left: -175, behavior: "smooth" })
                  }
                >
                  <ChevronLeft size={14} />
                </button>
                <div className="media-tabs" ref={tabs}>
                  {groups.map(([name, Icon], i) => (
                    <button
                      key={name}
                      aria-pressed={tab === i}
                      onClick={() => {
                        setTab(i);
                        setFilter("all");
                        setSaved(false);
                        search("");
                        pick([]);
                      }}
                    >
                      <Icon size={17} />
                      {name}
                    </button>
                  ))}
                </div>
                <button
                  aria-label="Thẻ sau"
                  onClick={() =>
                    tabs.current?.scrollBy({ left: 175, behavior: "smooth" })
                  }
                >
                  <ChevronRight size={14} />
                </button>
              </div>
              <div className="bin-body">
                <aside>
                  <button aria-pressed={!saved} onClick={() => setSaved(false)}>
                    Nhập
                  </button>
                  {tab === 0 &&
                    !saved &&
                    ["all", "video", "image"].map((v, i) => (
                      <button
                        key={v}
                        aria-pressed={filter === v}
                        onClick={() => {
                          setFilter(v);
                          pick([]);
                        }}
                      >
                        {["Tất cả", "Video", "Hình ảnh"][i]}
                      </button>
                    ))}
                  <button
                    aria-pressed={saved}
                    onClick={() => {
                      setSaved(true);
                      pick([]);
                    }}
                  >
                    Tài sản
                  </button>
                </aside>
                <div className="bin-content">
                  <div className="cut-row">
                    <input
                      type="search"
                      aria-label="Tìm trong dự án"
                      placeholder="Tìm kiếm…"
                      value={query}
                      onChange={(e) => {
                        search(e.target.value);
                        pick([]);
                      }}
                    />
                    <Tool
                      icon={list ? "grid" : "list"}
                      label={list ? "Dạng lưới" : "Dạng danh sách"}
                      onClick={() => usePreferences.setState({ list: !list })}
                    />
                  </div>
                  {importNotice && <p role="alert">{importNotice}</p>}
                  {!saved && tab === 2 && (
                    <button onClick={() => overlay("text", "Văn bản")}>
                      + Hộp văn bản
                    </button>
                  )}
                  {!saved && tab === 3 && (
                    <div className="cut-tools">
                      {["●", "■", "▲", "◆", "★"].map((n) => (
                        <button key={n} onClick={() => overlay("shape", n)}>
                          {n}
                        </button>
                      ))}
                    </div>
                  )}
                  {tab === 4 ? (
                    <button
                      disabled={!canEdit || clip?.media.kind === "audio"}
                      onClick={() => {
                        if (clip)
                          edit({
                            op: "style",
                            clip: clip.id,
                            appearance: {
                              ...defaults,
                              ...clip.appearance,
                              blur: 8,
                            },
                          });
                      }}
                    >
                      Làm mờ clip đã chọn
                    </button>
                  ) : tab === 5 ? (
                    <p>Chuyển tiếp chưa khả dụng.</p>
                  ) : (
                    <>
                      {saved &&
                        presets.map(
                          (p, i) =>
                            p.kind ===
                              (tab === 2 ? "text" : tab === 3 ? "shape" : "") &&
                            p.name.includes(query) && (
                              <div key={i} className="cut-row">
                                <button
                                  onClick={() =>
                                    overlay(p.kind, p.name, p.appearance)
                                  }
                                >
                                  {p.name}
                                </button>
                                <Tool
                                  icon="trash"
                                  label="Gỡ mẫu"
                                  onClick={() =>
                                    saveBank(
                                      presets.filter((_, j) => i !== j),
                                      favorites,
                                    )
                                  }
                                />
                              </div>
                            ),
                        )}
                      <div className={"cut-sources" + (list ? " as-list" : "")}>
                        {filtered.map((a) => (
                          <button
                            key={a.version}
                            title={
                              a.path +
                              (a.kind === "srt"
                                ? ""
                                : " · Nhấp đúp hoặc kéo vào timeline")
                            }
                            aria-pressed={picked.includes(a.id)}
                            onPointerDown={(e) => {
                              moved.current = false;
                              if (
                                a.kind === "srt" ||
                                a.status !== "online" ||
                                e.button !== 0
                              )
                                return;
                              e.currentTarget.setPointerCapture(e.pointerId);
                            }}
                            onPointerMove={(e) => {
                              if (
                                e.currentTarget.hasPointerCapture(e.pointerId)
                              ) {
                                const next = sourceDrop(e);
                                if (next) moved.current = true;
                                setDrop(next);
                              }
                            }}
                            onPointerCancel={() => setDrop(null)}
                            onPointerUp={(e) => {
                              if (a.kind === "srt" || a.status !== "online")
                                return;
                              const to = sourceDrop(e);
                              setDrop(null);
                              if (to) {
                                moved.current = true;
                                edit({ op: "place", asset: a.id, ...to });
                              }
                            }}

                            onClick={(e) => {
                              if (moved.current && e.detail) return;
                              const start = filtered.findIndex(
                                  (x) => x.id === anchor.current,
                                ),
                                end = filtered.indexOf(a);
                              if (e.shiftKey && start >= 0)
                                pick(
                                  filtered
                                    .slice(
                                      Math.min(start, end),
                                      Math.max(start, end) + 1,
                                    )
                                    .map((x) => x.id),
                                );
                              else {
                                anchor.current = a.id;
                                pick(
                                  e.ctrlKey || e.metaKey
                                    ? picked.includes(a.id)
                                      ? picked.filter((x) => x !== a.id)
                                      : [...picked, a.id]
                                    : [a.id],
                                );
                              }
                            }}
                            onDoubleClick={() => {
                              if (a.kind === "srt" || a.status !== "online")
                                return;
                              edit({
                                op: "append",
                                asset: a.id,
                                track:
                                  target?.role ===
                                  (a.kind === "audio" ? "audio" : "video")
                                    ? target.id
                                    : null,
                              });
                            }}
                          >
                            <span className="cut-poster">
                              {a.kind !== "srt" && a.status === "online" && (
                                <Poster cache={cache} asset={a} />
                              )}
                              <small>
                                {a.status !== "online"
                                  ? "Mất nguồn"
                                  : a.kind === "srt"
                                    ? "SRT"
                                    : a.kind === "image"
                                      ? "Ảnh"
                                      : stamp(Number(a.durationUs)).slice(
                                          0,
                                          -4,
                                        )}
                              </small>
                            </span>
                            <span>{a.name}</span>
                          </button>
                        ))}
                      </div>
                      <div className="bin-footer">
                        <label>
                          <input
                            type="checkbox"
                            checked={
                              !!filtered.length &&
                              picked.length === filtered.length
                            }
                            onChange={(e) =>
                              pick(
                                e.target.checked
                                  ? filtered.map((a) => a.id)
                                  : [],
                              )
                            }
                          />
                          Chọn tất cả
                        </label>
                        {picked.length > 0 && (
                          <>
                            <button
                              title={
                                saved ? "Gỡ khỏi tài sản" : "Lưu vào tài sản"
                              }
                              onClick={() => {
                                saveBank(
                                  presets,
                                  saved
                                    ? favorites.filter(
                                        (x) => !picked.includes(x),
                                      )
                                    : [...new Set([...favorites, ...picked])],
                                );
                                pick([]);
                              }}
                            >
                              <Star size={14} />
                            </button>
                            <button
                              title="Xóa đã chọn"
                              aria-label="Xóa đã chọn"
                              disabled={loading}
                              onClick={() => {
                                if (
                                  window.confirm(
                                    "Gỡ " +
                                      picked.length +
                                      " tệp khỏi dự án? Tệp gốc được giữ nguyên.",
                                  )
                                )
                                  void importFiles(picked);
                              }}
                            >
                              <Trash2 size={14} />
                            </button>
                          </>
                        )}
                        <button
                          className="cut-import"
                          disabled={loading}
                          onClick={() => void importFiles()}
                        >
                          Nhập
                        </button>
                        <button disabled title="Chưa hỗ trợ ghi hình">
                          Ghi
                        </button>
                      </div>
                    </>
                  )}
                </div>
              </div>
            </section>
          </Panel>
          <Separator
            className="cut-grip"
            aria-label="Độ rộng kho media"
            onDoubleClick={resetWidths}
          />
          <Panel id="monitor" minSize="38%">
            <section className="cut-monitor">
              <div className="cut-stage">
                <div ref={monitor} className="cut-layers" />
                {tracks.map((track, i) => {
                  if (track.role !== "text" || track.hidden) return null;
                  const c = track.clips.find(
                    (c) => us(c.start) <= cursor && cursor < us(c.end),
                  );
                  if (!c) return null;
                  const a = c.appearance ?? defaults;
                  return (
                    <div
                      key={track.id}
                      className="overlay-item"
                      style={{
                        zIndex: tracks.length - i,
                        transform: transform(a),
                        opacity: a.opacity / 100,
                        filter: "blur(" + a.blur + "px)",
                      }}
                    >
                      {c.media.kind === "shape" ? (
                        <Shape value={c.media.name} />
                      ) : (
                        c.media.name
                      )}
                    </div>
                  );
                })}
                {(notice || !duration) && (
                  <div className="cut-info" role="status">
                    {notice || "Chưa có clip"}
                  </div>
                )}
              </div>
              <div className="cut-transport">
                <button
                  className="cut-play"
                  aria-label={playing ? "Tạm dừng" : "Phát"}
                  title="Phát / Tạm dừng (Space)"
                  disabled={!duration}
                  onClick={() => player.current?.toggle()}
                >
                  <Glyph icon={playing ? "pause" : "play"} />
                </button>
                <div className="cut-clock">
                  {stamp(cursor)}
                  <small> / {stamp(duration)}</small>
                </div>
                <input
                  type="range"
                  aria-label="Âm lượng"
                  min="0"
                  max="1"
                  step="0.01"
                  value={volume}
                  onChange={(e) => setVolume(Number(e.target.value))}
                />
              </div>
              <div className="cut-navigation">
                <label>
                  Playhead (s)
                  <input
                    aria-label="Playhead (s)"
                    type="number"
                    min="0"
                    step="0.001"
                    value={seconds(cursor)}
                    onChange={(e) =>
                      seek(
                        Math.max(0, Math.round(Number(e.target.value) * 1e6)),
                      )
                    }
                  />
                </label>
                <div className="cut-tools">
                  <button onClick={() => seek(0)}>Về đầu</button>
                  <button
                    onClick={() =>
                      setPlayhead(
                        tracks.reduce<Time>(
                          (last, t) => {
                            const end = t.clips.at(-1)?.end;
                            return end && us(end) > us(last) ? end : last;
                          },
                          [0, 1],
                        ),
                      )
                    }
                  >
                    Cuối
                  </button>
                  <button
                    aria-pressed={markers.includes(Math.round(cursor))}
                    onClick={() =>
                      edit({ op: "marker", at: Math.round(cursor) })
                    }
                  >
                    Dấu mốc
                  </button>
                </div>
              </div>
            </section>
          </Panel>
          <Separator
            className="cut-grip"
            aria-label="Độ rộng thuộc tính"
            onDoubleClick={resetWidths}
          />
          <Panel id="right" minSize="18%" maxSize="31%">
            <section className="cut-inspector">
              <h4>Thuộc tính clip</h4>
              {clip ? (
                <div key={clip.id}>
                  <strong title={clip.media.name}>{clip.media.name}</strong>
                  <p>
                    Nguồn {stamp(us(clip.keep[0]))} – {stamp(us(clip.keep[1]))}
                  </p>
                  <div className="cut-tools">
                    <button onClick={() => setPlayhead(clip.start)}>
                      Đầu clip
                    </button>
                    <button onClick={() => setPlayhead(clip.end)}>
                      Cuối clip
                    </button>
                    <button
                      disabled={!canEdit}
                      onClick={() =>
                        edit({
                          op: "move",
                          clip: clip.id,
                          track: target?.id ?? row!.id,
                          at: playhead,
                        })
                      }
                    >
                      Đặt tại playhead
                    </button>
                  </div>
                  <Inspector
                    clip={clip}
                    locked={!canEdit}
                    edit={edit}
                    ripple={ripple}
                    save={() => {
                      saveBank(
                        [
                          ...presets,
                          {
                            kind:
                              clip.media.kind === "shape" ? "shape" : "text",
                            name: clip.media.name,
                            appearance: clip.appearance ?? defaults,
                          },
                        ],
                        favorites,
                      );
                      setSaved(true);
                      setTab(clip.media.kind === "shape" ? 3 : 2);
                      pick([]);
                    }}
                  />
                </div>
              ) : (
                <p>
                  Chọn clip để sửa. Kéo thân để di chuyển hoặc kéo mép để trim.
                </p>
              )}
            </section>
          </Panel>
        </Group>
        {grip("top", "Chiều cao preview")}
        <div className="cut-tools cut-bar">
          <Tool
            icon="undo"
            label="Hoàn tác"
            onClick={() => edit({ op: "undo" })}
          />
          <Tool
            icon="redo"
            label="Làm lại"
            onClick={() => edit({ op: "redo" })}
          />
          <Tool icon="cut" label="Tách" disabled={!canEdit} onClick={split} />
          <Tool
            icon="trimLeft"
            label="Trim đầu"
            disabled={!canEdit}
            onClick={() =>
              edit({ op: "trim", clip: selection, left: playhead })
            }
          />
          <Tool
            icon="trimRight"
            label="Trim cuối"
            disabled={!canEdit}
            onClick={() =>
              edit({ op: "trim", clip: selection, right: playhead })
            }
          />
          <Tool
            icon="join"
            label="Khép khoảng"
            disabled={!canEdit}
            onClick={() => edit({ op: "join", clip: selection })}
          />
          <Tool
            icon="copy"
            label="Nhân đôi"
            disabled={!canEdit}
            onClick={() => edit({ op: "copy", clip: selection })}
          />
          <Tool icon="trash" label="Xóa" disabled={!canEdit} onClick={remove} />
          <Tool
            icon="snap"
            label="Hút điểm (N)"
            aria-pressed={snap}
            onClick={() => usePreferences.setState({ snap: !snap })}
          />
          <label>
            <input
              type="checkbox"
              checked={ripple}
              onChange={(e) => setRipple(e.target.checked)}
            />
            Dồn đoạn
          </label>
          <input
            aria-label="Thu phóng timeline"
            type="range"
            min="1"
            max="32"
            value={zoom}
            onChange={(e) => setZoom(Number(e.target.value))}
          />
        </div>
        {ripple && (
          <p>
            Dồn khi xóa hoặc đổi tốc độ trên {row?.name ?? "track đang chọn"} ·{" "}
            {affected.length} clip sau{" "}
            {affected.map((c) => c.media.name).join(", ")}
          </p>
        )}
        <div ref={scroll} className="cut-scroll">
          <div className="cut-grid" style={{ width: zoom * 100 + "%" }}>
            <div className="cut-head">TRACK</div>
            <div
              className="cut-ruler"
              onPointerDown={(e) => {
                panel.current?.focus({ preventScroll: true });
                e.currentTarget.setPointerCapture(e.pointerId);
                scrub(e);
              }}
              onPointerCancel={() => seek(Math.round(cursor))}
              onPointerUp={(e) => {
                if (e.currentTarget.hasPointerCapture(e.pointerId)) scrub(e);
              }}
              onPointerMove={(e) => {
                if (e.currentTarget.hasPointerCapture(e.pointerId)) scrub(e);
              }}
            >
              <Ruler span={span} zoom={zoom} />
              {markers.map((m) => (
                <button
                  aria-label={"Dấu " + stamp(m)}
                  key={m}
                  style={{ left: pct(m) }}
                  onPointerDown={(e) => e.stopPropagation()}
                  onClick={() => seek(m)}
                >
                  <Glyph icon="marker" size="sm" />
                </button>
              ))}
              <i style={{ left: pct(cursor) }} />
            </div>
            {tracks.map((t, i) => (
              <div className="contents" key={t.id}>
                <div className="cut-head">
                  <button
                    aria-pressed={lane === t.id}
                    onClick={() => setLane(t.id)}
                  >
                    <span title={t.name}>
                      {t.role === "text" ? "T" : t.role === "video" ? "V" : "A"}
                      {i + 1}
                    </span>
                  </button>
                  <Tool
                    icon="up"
                    label="Đưa track lên"
                    disabled={!i}
                    onClick={() => edit({ op: "raise", track: t.id })}
                  />
                  <div className="cut-tools">
                    {(["locked", "hidden", "muted"] as const).map((flag) => (
                      <Tool
                        key={flag}
                        icon={
                          (
                            {
                              locked: t.locked ? "lock" : "unlock",
                              hidden: t.hidden ? "off" : "eye",
                              muted: t.muted ? "muted" : "volume",
                            } as const
                          )[flag]
                        }
                        label={
                          { locked: "Khóa", hidden: "Ẩn", muted: "Tắt tiếng" }[
                            flag
                          ]
                        }
                        aria-pressed={t[flag]}
                        onClick={() =>
                          edit({ op: "toggle", track: t.id, flag })
                        }
                      />
                    ))}
                  </div>
                  {grip("track", "Chiều cao track")}
                </div>
                <div
                  className={"cut-lane " + t.role}
                  data-track={t.id}
                  onPointerDown={(e) => {
                    if (e.currentTarget === e.target) {
                      select("");
                      setLane(t.id);
                      scrub(e);
                    }
                  }}
                >
                  {drop?.track === t.id && (
                    <i
                      className="cut-drop"
                      style={{ left: pct(us(drop.at)) }}
                    />
                  )}
                  {t.clips.map((c) => {
                    const d = drag?.id === c.id ? drag : null;
                    const start =
                      us(c.start) + (d && d.mode !== "right" ? d.delta : 0);
                    const end =
                      us(c.end) + (d && d.mode !== "left" ? d.delta : 0);
                    const missing =
                      t.role !== "text" &&
                      assets.find((a) => a.version === c.media.version)
                        ?.status !== "online";
                    return (
                      <button
                        key={c.id}
                        className={
                          "cut-clip " + t.role + (missing ? " missing" : "")
                        }
                        aria-pressed={c.id === selection}
                        style={{
                          left: pct(Math.max(0, start)),
                          width: pct(Math.max(0, end - start)),
                        }}
                        title={
                          c.media.name +
                          " · " +
                          stamp(us(c.start)) +
                          " – " +
                          stamp(us(c.end))
                        }
                        onClick={() => choose(t, c)}
                        onPointerDown={(e) => begin(e, t, c)}
                        onPointerMove={(e) => {
                          if (
                            d &&
                            e.currentTarget.hasPointerCapture(e.pointerId)
                          ) {
                            const { at, guide } = placement(d, e);
                            setDrag({
                              ...d,
                              guide,
                              delta:
                                us(at) - (d.mode === "right" ? d.end : d.start),
                            });
                          }
                        }}
                        onPointerUp={finish}
                        onPointerCancel={() => setDrag(null)}
                      >
                        <span>
                          {missing ? "Mất nguồn · " : ""}
                          {c.media.name}
                        </span>
                        <small>
                          {stamp(us(c.end) - us(c.start))} · {c.speed / 1e6}×
                        </small>
                        {t.role !== "text" && !missing && (
                          <MediaStrip cache={cache} clip={c} />
                        )}
                      </button>
                    );
                  })}
                  <i
                    className="lane-playhead"
                    style={{ left: pct(cursor) }}
                    onPointerDown={(e) => {
                      e.currentTarget.setPointerCapture(e.pointerId);
                      panel.current?.focus();
                    }}
                    onPointerMove={(e) => {
                      if (e.currentTarget.hasPointerCapture(e.pointerId))
                        seekLane(e, true);
                    }}
                    onPointerUp={(e) => seekLane(e, false)}
                    onPointerCancel={() => seek(Math.round(cursor))}
                  />
                  {drag?.guide !== undefined && snap && (
                    <i
                      className="cut-drop"
                      style={{
                        left: pct(drag.guide),
                      }}
                    />
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
        <div className="cut-tools cut-range">
          <button onClick={() => edit({ op: "addTrack", role: "video" })}>
            + Video
          </button>
          <button onClick={() => edit({ op: "addTrack", role: "audio" })}>
            + Audio
          </button>
          <button
            onClick={() => {
              select("");
              setLane("");
            }}
          >
            Bỏ chọn
          </button>
          <button onClick={() => setRange([playhead, range[1]])}>
            Đầu vùng · {stamp(us(range[0]))}
          </button>
          <button onClick={() => setRange([range[0], playhead])}>
            Cuối vùng · {stamp(us(range[1]))}
          </button>
          <input
            placeholder="Tên bản dựng riêng"
            aria-label="Tên bản dựng riêng"
            value={label}
            onChange={(e) => setLabel(e.target.value)}
          />
          <button
            disabled={!label.trim() || us(range[0]) >= us(range[1])}
            onClick={() =>
              edit({
                op: "extract",
                start: range[0],
                end: range[1],
                title: label,
              })
            }
          >
            Tách thành bản dựng
          </button>
        </div>
      </div>
    </TooltipProvider>
  );
}

function Shape({ value }: { value: string }) {
  return (
    <svg
      width="80"
      height="80"
      viewBox="0 0 100 100"
      fill="currentColor"
      aria-hidden
    >
      {value === "●" ? (
        <circle cx="50" cy="50" r="49" />
      ) : value === "■" ? (
        <rect width="100" height="100" />
      ) : (
        <polygon
          points={
            value === "▲"
              ? "50,0 100,100 0,100"
              : value === "◆"
                ? "50,0 100,50 50,100 0,50"
                : "50,0 62,35 100,35 69,58 81,96 50,73 19,96 31,58 0,35 38,35"
          }
        />
      )}
    </svg>
  );
}
// Preserve rational boundaries when a retimed clip snaps by its trailing edge.
function alignEnd(anchor: Time, clip: Clip): Time {
  const [a, b] = anchor.map(BigInt),
    [s, d] = clip.start.map(BigInt),
    [e, f] = clip.end.map(BigInt);
  const n = a * d * f + b * (s * f - e * d),
    den = b * d * f;
  let x = n,
    y = den;
  while (y) [x, y] = [y, x % y];
  const result: Time = [Number(n / x), Number(den / x)];
  return result.every(Number.isSafeInteger) && result[0] >= 0
    ? result
    : point(Math.max(0, us(anchor) + us(clip.start) - us(clip.end)));
}
function Ruler({ span, zoom }: { span: number; zoom: number }) {
  const ref = useRef<HTMLDivElement>(null);
  const [width, set] = useState(0);
  useLayoutEffect(() => {
    const el = ref.current!;
    const obs = new ResizeObserver(() => set(el.clientWidth));
    obs.observe(el);
    return () => obs.disconnect();
  }, [zoom]);
  const step =
    [
      0.01, 0.025, 0.05, 0.1, 0.25, 0.5, 1, 2, 5, 10, 15, 30, 60, 120, 300, 600,
      900, 1800, 3600, 7200, 14400,
    ].find((n) => (n * 1e6 * width) / span >= 91) ?? 36000;
  return (
    <div
      ref={ref}
      className="ruler-ticks"
      style={{ backgroundSize: ((step * 1e6) / span) * 20 + "% 6px" }}
    >
      {Array.from(
        { length: Math.min(2000, Math.ceil(span / (step * 1e6))) },
        (_, i) => (
          <small
            key={i}
            style={{ left: ((i * step * 1e6) / span) * 100 + "%" }}
          >
            {step < 1
              ? stamp(i * step * 1e6)
              : stamp(i * step * 1e6).split(".")[0]}
          </small>
        ),
      )}
    </div>
  );
}
