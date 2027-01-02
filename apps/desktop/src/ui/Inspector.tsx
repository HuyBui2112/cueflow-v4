import { useState } from "react";
import type { Clip, Appearance, Edit } from "../application/timeline";
export const defaults: Appearance = {
  x: 0,
  y: 0,
  scale: 100,
  opacity: 100,
  rotation: 0,
  volume: 100,
  blur: 0,
};
export function Inspector({
  clip,
  edit,
  locked,
  ripple,
  save,
}: {
  clip: Clip;
  edit: (e: Edit) => void;
  locked: boolean;
  ripple: boolean;
  save: () => void;
}) {
  const { kind, audio } = clip.media;
  const overlay = kind === "text" || kind === "shape";
  const visual = kind !== "audio";
  const tabs = [
    ...(visual
      ? [
          (
            {
              image: "Hình ảnh",
              video: "Video",
              text: "Văn bản",
              shape: "Hình dạng",
            } as Record<string, string>
          )[kind],
        ]
      : []),
    ...(audio !== null ? ["Âm thanh"] : []),
    ...(["audio", "video"].includes(kind) ? ["Tốc độ"] : []),
    ...(visual ? ["Hiệu ứng"] : []),
  ];
  const [tab, choose] = useState(tabs[0]);
  const a = clip.appearance ?? defaults;
  const update = (patch: Partial<Appearance>, name?: string) =>
    edit({ op: "style", clip: clip.id, appearance: { ...a, ...patch }, name });
  const field = (
    key: keyof Appearance,
    label: string,
    min: number,
    max: number,
  ) => (
    <label>
      {label}
      <input
        type="number"
        min={min}
        max={max}
        key={key + a[key]}
        defaultValue={a[key]}
        onKeyDown={(e) => {
          if (e.key === "Enter") e.currentTarget.blur();
        }}
        onBlur={(e) => {
          const value = e.target.valueAsNumber;
          if (
            e.target.validity.valid &&
            Number.isInteger(value) &&
            value !== a[key]
          )
            update({ [key]: value });
          else e.target.value = String(a[key]);
        }}
      />
    </label>
  );
  return (
    <>
      <div className="cut-tools">
        {tabs.map((t) => (
          <button key={t} aria-pressed={tab === t} onClick={() => choose(t)}>
            {t}
          </button>
        ))}
      </div>
      <fieldset disabled={locked} className="properties">
        {tab === "Âm thanh" ? (
          field("volume", "Âm lượng (%)", 0, 100)
        ) : tab === "Tốc độ" ? (
          <label>
            Tốc độ
            <select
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
              {[0.25, 0.5, 0.75, 1, 1.25, 1.5, 2, 3, 4].map((n) => (
                <option key={n} value={n * 1e6}>
                  {n}×
                </option>
              ))}
            </select>
          </label>
        ) : tab === "Hiệu ứng" ? (
          field("blur", "Làm mờ (px)", 0, 50)
        ) : (
          <>
            {clip.media.kind === "shape" && (
              <label>
                Hình dạng
                <select
                  value={clip.media.name}
                  onChange={(e) => update({}, e.target.value)}
                >
                  {["●", "■", "▲", "◆", "★"].map((shape) => (
                    <option key={shape}>{shape}</option>
                  ))}
                </select>
              </label>
            )}
            {clip.media.kind === "text" && (
              <textarea
                className="w-full bg-canvas p-2"
                aria-label="Nội dung"
                key={clip.media.name}
                defaultValue={clip.media.name}
                onBlur={(e) => {
                  if (
                    e.target.value.trim() &&
                    e.target.value !== clip.media.name
                  )
                    update({}, e.target.value);
                  else e.target.value = clip.media.name;
                }}
              />
            )}
            {field("scale", "Tỷ lệ (%)", 1, 500)}
            {field("x", "Vị trí X (%)", -100, 100)}
            {field("y", "Vị trí Y (%)", -100, 100)}
            {field("rotation", "Xoay (°)", -360, 360)}
            {field("opacity", "Độ hiển thị (%)", 0, 100)}
          </>
        )}
        <button onClick={() => update(defaults)}>Đặt lại thuộc tính</button>
        {overlay && <button onClick={save}>Lưu vào tài sản</button>}
      </fieldset>
    </>
  );
}
