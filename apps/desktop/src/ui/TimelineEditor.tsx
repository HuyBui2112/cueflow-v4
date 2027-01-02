import { Group, Panel, Separator, useGroupRef } from "react-resizable-panels";
import { Provider as TooltipProvider } from "@radix-ui/react-tooltip";
import { usePreferences } from "./EditorControls";
import { useMemo, useEffect, type CSSProperties } from "react";
import { Tool, Glyph, useLayout } from "./EditorControls";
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
import "./timeline.css";

const us = ([n, d]: Time) => n / d;
const point = (n: number): Time => [Math.round(n), 1];
const seconds = (n: number) => Number((n / 1e6).toFixed(6));
function stamp(n: number) {
  const ms = Math.floor(n / 1000);
  return (
    [Math.floor(ms / 60000), Math.floor(ms / 1000) % 60]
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
};
const empty: Timeline = { tracks: [], markers: [] };
export function TimelineEditor({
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
  const panel = useRef<HTMLDialogElement>(null);
  const [query, search] = useState("");
  const [filter, setFilter] = useState("all");
  const { list, snap } = usePreferences();
  const group = useGroupRef();
  const resetWidths = () =>
    group.current?.setLayout({ left: 23, monitor: 54, right: 23 });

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
  useLayoutEffect(() => {
    const el = panel.current!;
    el.showModal();
    el.focus();
    return () => el.close();
  }, []);
  async function importFiles() {
    player.current?.pause();
    setLoading(true);
    setImportNotice("");
    try {
      setImportNotice((await onImport()) ?? "");
    } finally {
      setLoading(false);
    }
  }
  const sources = assets.filter((a) => a.kind !== "srt");
  const filtered = sources.filter(
    (a) =>
      (filter === "all" || a.kind === filter) &&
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
  function magnet(value: number, width: number, ignore?: string): Time {
    const raw = point(Math.max(0, value));
    if (!snap || !width) return raw;
    const anchors: Time[] = [[0, 1], playhead, ...markers.map(point)];
    for (const track of tracks)
      for (const c of track.clips)
        if (c.id !== ignore) anchors.push(c.start, c.end);
    let best = raw,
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
      at: magnet(((e.clientX - box.left) * span) / box.width, box.width),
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
    const box = e.currentTarget.getBoundingClientRect();
    seek(
      Math.round(
        Math.max(0, Math.min(1, (e.clientX - box.left) / box.width)) * span,
      ),
    );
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
    const width = e.currentTarget.parentElement!.clientWidth;
    const at = magnet(
      (drag.mode === "right" ? drag.end : drag.start) +
        ((e.clientX - drag.x) * span) / width,
      width,
      drag.id,
    );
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
      <dialog
        onCancel={(e) => {
          e.preventDefault();
          if (help) setHelp(false);
          else onBack();
        }}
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
            e.target instanceof HTMLSelectElement ||
            e.repeat ||
            panel.current?.closest("fieldset:disabled")
          )
            return;
          const key = e.key.toLowerCase();
          if (key === "f") setFocus(!focus);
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
          <Tool icon="back" label="Về Project" onClick={onBack} />
          <b>
            <Glyph icon="logo" />
            CueFlow
          </b>
          <span className="cut-title">{name}</span>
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
            <p>N · Hút điểm · F · Thu gọn · Esc · Trở về</p>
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
              <div className="cut-row">
                <h4>Kho media</h4>
                <button
                  className="cut-import"
                  onClick={() => void importFiles()}
                  disabled={loading}
                >
                  {loading ? "Đang nhập…" : "Nhập"}
                </button>
              </div>
              <input
                type="search"
                aria-label="Tìm trong dự án"
                placeholder="Tìm trong dự án"
                value={query}
                onChange={(e) => search(e.target.value)}
              />
              <div className="cut-row">
                <select
                  aria-label="Lọc loại media"
                  value={filter}
                  onChange={(e) => setFilter(e.target.value)}
                >
                  <option value="all">Tất cả ({sources.length})</option>
                  <option value="video">Video</option>
                  <option value="audio">Âm thanh</option>
                  <option value="image">Ảnh</option>
                </select>
                <Tool
                  icon={list ? "grid" : "list"}
                  label={list ? "Dạng lưới" : "Dạng danh sách"}
                  onClick={() => usePreferences.setState({ list: !list })}
                />
              </div>
              {importNotice && <p role="alert">{importNotice}</p>}
              <div className={"cut-sources" + (list ? " as-list" : "")}>
                {!filtered.length && (
                  <p>
                    {sources.length
                      ? "Không tìm thấy nguồn."
                      : "Nhập video, ảnh hoặc âm thanh để bắt đầu dựng."}
                  </p>
                )}
                {filtered.map((a) => (
                  <button
                    key={a.version}
                    title={a.path}
                    disabled={a.status !== "online"}
                    onPointerDown={(e) => {
                      moved.current = false;
                      e.currentTarget.setPointerCapture(e.pointerId);
                    }}
                    onPointerMove={(e) => {
                      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
                        const next = sourceDrop(e);
                        if (next) moved.current = true;
                        setDrop(next);
                      }
                    }}
                    onPointerCancel={() => setDrop(null)}
                    onPointerUp={(e) => {
                      const to = sourceDrop(e);
                      setDrop(null);
                      if (to) {
                        moved.current = true;
                        edit({ op: "place", asset: a.id, ...to });
                      }
                    }}
                    onClick={(e) => {
                      if (e.detail && moved.current) return;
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
                      {a.status === "online" && (
                        <Poster cache={cache} asset={a} />
                      )}
                      <small>
                        {a.status !== "online"
                          ? "Mất nguồn"
                          : a.kind === "image"
                            ? "Ảnh"
                            : stamp(Number(a.durationUs)).slice(0, -4)}
                      </small>
                    </span>
                    <span>{a.name}</span>
                  </button>
                ))}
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
                  <svg
                    width="16"
                    height="16"
                    viewBox="0 0 16 16"
                    fill="currentColor"
                    aria-hidden
                  >
                    <path
                      d={playing ? "M3 2h4v12H3zM9 2h4v12H9z" : "M4 2v12l10-6z"}
                    />
                  </svg>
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
                  <label>
                    Tốc độ
                    <select
                      disabled={!canEdit}
                      value={clip.speed}
                      onChange={(e) =>
                        edit({
                          op: "speed",
                          clip: clip.id,
                          ppm: Number(e.target.value),
                          ripple,
                        })
                      }
                    >
                      {[0.25, 0.5, 0.75, 1, 1.25, 1.5, 2, 3, 4].map((speed) => (
                        <option key={speed} value={speed * 1e6}>
                          {speed}×
                        </option>
                      ))}
                    </select>
                  </label>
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
              onPointerUp={(e) => {
                if (e.currentTarget.hasPointerCapture(e.pointerId)) scrub(e);
              }}
              onPointerMove={(e) => {
                if (e.currentTarget.hasPointerCapture(e.pointerId)) scrub(e);
              }}
            >
              {Array.from({ length: 8 * zoom }, (_, i) => (
                <small key={i} style={{ left: pct((span * i) / (8 * zoom)) }}>
                  {stamp((span * i) / (8 * zoom)).slice(0, 8)}
                </small>
              ))}
              {markers.map((m) => (
                <button
                  aria-label={"Dấu " + stamp(m)}
                  key={m}
                  style={{ left: pct(m) }}
                  onPointerDown={(e) => e.stopPropagation()}
                  onClick={() => seek(m)}
                >
                  ◆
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
                    {t.name}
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
                  className="cut-lane"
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
                          )
                            setDrag({
                              ...d,
                              delta: Math.round(
                                ((e.clientX - d.x) * span) /
                                  e.currentTarget.parentElement!.clientWidth,
                              ),
                            });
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
                        {!missing && <MediaStrip cache={cache} clip={c} />}
                      </button>
                    );
                  })}
                  <i style={{ left: pct(cursor) }} />
                </div>
              </div>
            ))}
          </div>
        </div>
        <div className="cut-tools cut-bar">
          <button onClick={() => edit({ op: "addTrack", role: "video" })}>
            Thêm video track
          </button>
          <button onClick={() => edit({ op: "addTrack", role: "audio" })}>
            Thêm audio track
          </button>
          <button
            onClick={() => {
              select("");
              setLane("");
            }}
          >
            Bỏ chọn
          </button>
        </div>
        <div className="cut-tools cut-range">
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
      </dialog>
    </TooltipProvider>
  );
}
