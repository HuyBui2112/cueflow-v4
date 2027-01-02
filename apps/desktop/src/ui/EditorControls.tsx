import { useState, type ButtonHTMLAttributes, type PointerEvent } from "react";
// Path geometry from the CueFlow V4.5 prototype.
const icons = {
  back: "M21 12H3m7-7-7 7 7 7",
  up: "M12 20V4m-6 6 6-6 6 6",
  copy: "M9 9h12v12H9zM15 6V3H3v12h3",
  trimLeft: "M5 3v18M20 12H9m4-4-4 4 4 4",
  trimRight: "M19 3v18M4 12h11m-4-4 4 4-4 4",
  join: "M2 12h7m-3-3 3 3-3 3m16-3h-7m3-3-3 3 3 3M12 4v16",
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
  undo: "M9 4 3 10l6 6M4 10h12a5 5 0 0 1 0 10h-4",
  redo: "M15 4l6 6-6 6M20 10H8a5 5 0 0 0 0 10h4",
  cut: "M8 7a3 3 0 1 1-6 0 3 3 0 1 1 6 0m0 10a3 3 0 1 1-6 0 3 3 0 1 1 6 0M7 9l14 11M7 15 21 4",
  trash: "M3 6h18M9 6V3h6v3M5 6l1 15h12l1-15m-9 4v7m4-7v7",
  lock: "M5 10h14v11H5zM8 10V6a4 4 0 0 1 8 0v4",
  unlock: "M5 10h14v11H5zM8 10V6a4 4 0 0 1 8 0",
  eye: "M2 12Q12-2 22 12Q12 26 2 12ZM15 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0",
  off: "M3 3l18 18M3 9l-1 3q5 8 13 7m-6-14q8-2 13 7l-2 3",
  plus: "M5 12h14M12 5v14",
  minus: "M5 12h14",
  close: "M5 5l14 14M19 5 5 19",
  sub: "M2 5h20v14H2zM5 12h5m3 0h6M5 15h14",
  snap: "M5 4v10a7 7 0 0 0 14 0V4h-4v10a3 3 0 0 1-6 0V4zM5 8h4m6 0h4",
  pointer: "M4 3l16 10-8 1-4 7z",
  reset: "M3 4v6h6M3.5 10a8.5 8.5 0 1 1 1 7",
  fit: "M2 4v16M22 4v16M6 12h12m-9-3-3 3 3 3m6-6 3 3-3 3",
  check: "m4 12 5 5L20 6",
  keys: "M2 5h20v14H2zM6 9h.1m4 0h.1m4 0h.1m4 0h.1M6 12h.1m4 0h.1m4 0h.1m4 0h.1M8 15h8",
  side: "M3 4h18v16H3zM9 4v16",
  pane: "M3 4h18v16H3zM8 4v11m8-11v11M3 15h18",
  volume: "M3 9h4l5-4v14l-5-4H3zM16 8q4 4 0 8m3-11q7 7 0 14",
  muted: "M3 9h4l5-4v14l-5-4H3zM16 9l6 6m0-6-6 6",
  safe: "M2 4h20v16H2zM6 8h12v8H6z",
  list: "M3 5h18M3 12h18M3 19h18",
  marker: "M6 3h12v13l-6 5-6-5z",
  key: "M3 12l9-9 9 9-9 9z",
  scale: "M4 4h16M4 20h16M12 6v12m-3-9 3-3 3 3m-6 6 3 3 3-3",
};

type Icon = keyof typeof icons;
export function Glyph({ icon }: { icon: Icon }) {
  return (
    <svg
      aria-hidden="true"
      width="17"
      height="17"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d={icons[icon]} />
    </svg>
  );
}
export function Tool({
  icon,
  label,
  ...props
}: { icon: Icon; label: string } & ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      type="button"
      className="edit-tool"
      title={label}
      aria-label={label}
      {...props}
    >
      <Glyph icon={icon} />
    </button>
  );
}
const defaults = { left: 23, right: 23, top: 49, track: 88 };
const limits = {
  left: [18, 31],
  right: [18, 31],
  top: [32, 64],
  track: [58, 172],
};
type Side = keyof typeof defaults;
const bound = (side: Side, n: number) =>
  Math.max(limits[side][0], Math.min(limits[side][1], n));
const key = "cueflow.editor.layout.1";
export function useLayout() {
  const [layout, set] = useState(() => {
    const state = { ...defaults };
    try {
      const saved = JSON.parse(localStorage.getItem(key) ?? "{}");
      for (const side of Object.keys(defaults) as Side[])
        if (Number.isFinite(saved[side]))
          state[side] = bound(side, saved[side]);
    } catch {
      /* Storage may be unavailable. */
    }
    return state;
  });
  function apply(next: typeof defaults) {
    set(next);
    try {
      localStorage.setItem(key, JSON.stringify(next));
    } catch {
      /* Keep the current session layout. */
    }
  }
  function grip(side: Side, label: string) {
    const vertical = side === "left" || side === "right";
    const update = (n: number) => apply({ ...layout, [side]: bound(side, n) });
    return (
      <div
        className={"cut-grip grip-" + side}
        role="separator"
        tabIndex={0}
        aria-label={label}
        title={label + " · Nhấp đúp để đặt lại"}
        aria-orientation={vertical ? "vertical" : "horizontal"}
        aria-valuenow={layout[side]}
        aria-valuemin={limits[side][0]}
        aria-valuemax={limits[side][1]}
        onDoubleClick={() => update(defaults[side])}
        onKeyDown={(e) => {
          if (e.key.startsWith("Arrow")) {
            e.preventDefault();
            e.stopPropagation();
            update(
              layout[side] +
                (["ArrowUp", "ArrowLeft"].includes(e.key) ? -1 : 1),
            );
          }
        }}
        onPointerDown={(e: PointerEvent<HTMLDivElement>) => {
          const el = e.currentTarget;
          const rect = el.closest("dialog")!.getBoundingClientRect();
          const move = (p: globalThis.PointerEvent) => {
            const delta = vertical
              ? ((p.clientX - e.clientX) * (side === "right" ? -1 : 1) * 100) /
                rect.width
              : (p.clientY - e.clientY) *
                (side === "top" ? 100 / rect.height : 1);
            update(Math.round(layout[side] + delta));
          };
          el.setPointerCapture(e.pointerId);
          el.addEventListener("pointermove", move);
          el.addEventListener(
            "lostpointercapture",
            () => el.removeEventListener("pointermove", move),
            { once: true },
          );
        }}
      />
    );
  }
  return { layout, grip, reset: () => apply(defaults) };
}
