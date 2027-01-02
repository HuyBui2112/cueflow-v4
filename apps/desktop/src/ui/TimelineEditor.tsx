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
  x: number;
  start: number;
  end: number;
  delta: number;
};
const empty: Timeline = { tracks: [], markers: [] };
export function TimelineEditor({
  session,
  preview,
  timeline,
  assets,
  edit,
}: {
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
  const panel = useRef<HTMLElement>(null);
  const sources = assets.filter((a) => a.kind !== "srt");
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
      x: e.clientX,
      start: us(c.start),
      end: us(c.end),
      delta: 0,
    });
  }
  function finish(e: PointerEvent<HTMLButtonElement>) {
    setDrag(null);
    if (!drag || Math.abs(e.clientX - drag.x) < 3 || !row) return;
    const at = point(
      Math.max(0, (drag.mode === "right" ? drag.end : drag.start) + drag.delta),
    );
    if (drag.mode === "move")
      edit({ op: "move", track: row.id, clip: drag.id, at });
    else edit({ op: "trim", clip: drag.id, [drag.mode]: at });
  }
  const affected =
    clip && row ? row.clips.filter((c) => us(c.start) >= us(clip.end)) : [];
  return (
    <section
      className="cut"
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
        if (key === " ") player.current?.toggle();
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
      <div className="cut-panels">
        <section>
          <h4>Nguồn · {sources.length}</h4>
          <div className="cut-sources">
            {!sources.length && (
              <p>Nhập video, ảnh hoặc âm thanh ở Thư viện bên dưới.</p>
            )}
            {sources.map((a) => (
              <button
                key={a.id}
                title={a.path}
                disabled={a.status !== "online"}
                onClick={() =>
                  edit({
                    op: "append",
                    asset: a.id,
                    track:
                      target?.role === (a.kind === "audio" ? "audio" : "video")
                        ? target.id
                        : null,
                  })
                }
              >
                <span>{a.name}</span>
                <small>
                  {a.status !== "online"
                    ? "Kiểm tra nguồn"
                    : a.kind === "image"
                      ? "Ảnh · 5 s"
                      : stamp(Number(a.durationUs))}
                </small>
              </button>
            ))}
          </div>
          <p>Chọn nguồn để nối vào cuối track.</p>
        </section>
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
                  seek(Math.max(0, Math.round(Number(e.target.value) * 1e6)))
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
                onClick={() => edit({ op: "marker", at: Math.round(cursor) })}
              >
                Dấu mốc
              </button>
            </div>
          </div>
        </section>
        <section>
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
                <button onClick={() => setPlayhead(clip.end)}>Cuối clip</button>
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
            <p>Chọn clip để sửa. Kéo thân để di chuyển hoặc kéo mép để trim.</p>
          )}
        </section>
      </div>
      <div className="cut-tools cut-bar">
        <button
          title="Hoàn tác (Ctrl+Z)"
          aria-label="Hoàn tác"
          onClick={() => edit({ op: "undo" })}
        >
          ↶
        </button>
        <button
          title="Làm lại (Ctrl+Y)"
          aria-label="Làm lại"
          onClick={() => edit({ op: "redo" })}
        >
          ↷
        </button>
        <button disabled={!canEdit} onClick={split}>
          Tách
        </button>
        <button
          disabled={!canEdit}
          onClick={() => edit({ op: "trim", clip: selection, left: playhead })}
        >
          Trim đầu
        </button>
        <button
          disabled={!canEdit}
          onClick={() => edit({ op: "trim", clip: selection, right: playhead })}
        >
          Trim cuối
        </button>
        <button
          disabled={!canEdit}
          onClick={() => edit({ op: "join", clip: selection })}
        >
          Khép khoảng
        </button>
        <button
          disabled={!canEdit}
          onClick={() => edit({ op: "copy", clip: selection })}
        >
          Nhân đôi
        </button>
        <button disabled={!canEdit} onClick={remove}>
          Xóa
        </button>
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
      <div className="cut-scroll">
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
                <button
                  disabled={!i}
                  title="Đưa track lên"
                  aria-label="Đưa track lên"
                  onClick={() => edit({ op: "raise", track: t.id })}
                >
                  ↑
                </button>
                <div className="cut-tools">
                  {(["locked", "hidden", "muted"] as const).map((flag) => (
                    <button
                      key={flag}
                      aria-pressed={t[flag]}
                      onClick={() => edit({ op: "toggle", track: t.id, flag })}
                    >
                      {
                        { locked: "Khóa", hidden: "Ẩn", muted: "Tắt tiếng" }[
                          flag
                        ]
                      }
                    </button>
                  ))}
                </div>
              </div>
              <div
                className="cut-lane"
                onPointerDown={(e) => {
                  if (e.currentTarget === e.target) {
                    select("");
                    setLane(t.id);
                    scrub(e);
                  }
                }}
              >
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
                        if (d && e.currentTarget.hasPointerCapture(e.pointerId))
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
    </section>
  );
}
