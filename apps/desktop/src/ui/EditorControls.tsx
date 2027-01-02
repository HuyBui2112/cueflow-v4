import { useState, type PointerEvent } from "react";
import { create } from "zustand";
import { persist } from "zustand/middleware";
export const usePreferences = create(
  persist(() => ({ list: false, snap: true }), {
    name: "cueflow.editor.preferences.1",
  }),
);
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
  function grip(side: "top" | "track", label: string) {
    const update = (n: number) => apply({ ...layout, [side]: bound(side, n) });
    return (
      <div
        className={"cut-grip grip-" + side}
        role="separator"
        tabIndex={0}
        aria-label={label}
        title={label + " · Nhấp đúp để đặt lại"}
        aria-orientation={"horizontal"}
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
            const delta =
              (p.clientY - e.clientY) *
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
  return {
    layout,
    grip,
    resize: (left: number, right: number) => {
      if (
        Number.isFinite(left) &&
        Number.isFinite(right) &&
        (left !== layout.left || right !== layout.right)
      )
        apply({
          ...layout,
          left: bound("left", left),
          right: bound("right", right),
        });
    },
    reset: () => apply(defaults),
  };
}
