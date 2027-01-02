import { memo, useEffect, useRef, useState } from "react";
import type { MediaDetails } from "../application/mediaDetail";
import type { Clip } from "../application/timeline";

type Props = { cache: MediaDetails; version: string; from: number; to: number };
function Tile({
  cache,
  version,
  at,
}: {
  cache: MediaDetails;
  version: string;
  at: number;
}) {
  const host = useRef<HTMLSpanElement>(null);
  const [src, setSrc] = useState<string | null>();
  useEffect(() => {
    const el = host.current!;
    let url: string | undefined;
    let off: (() => void) | undefined;
    const io = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) {
          off?.();
          off = undefined;
          return;
        }
        if (off || url) return;
        off = cache.watch(version, at, (data) => {
          if (!data) {
            setSrc(null);
            return;
          }
          url = URL.createObjectURL(new Blob([data], { type: "image/jpeg" }));
          setSrc(url);
        });
      },
      { rootMargin: "90px" },
    );
    io.observe(el);
    return () => {
      off?.();
      io.disconnect();
      if (url) URL.revokeObjectURL(url);
    };
  }, [cache, version, at]);
  return (
    <span ref={host} className="cut-tile">
      {src ? (
        <img alt="" draggable={false} src={src} />
      ) : src === null ? (
        "—"
      ) : (
        ""
      )}
    </span>
  );
}
function Wave({ cache, version, from, to }: Props) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [failed, fail] = useState(false);
  useEffect(() => {
    const el = canvas.current!;
    let data: ArrayBuffer | null = null;
    const paint = () => {
      if (!data) return;
      const w = Math.min(4096, Math.max(1, Math.ceil(el.clientWidth)));
      const h = (el.height = 80);
      el.width = w;
      const ctx = el.getContext("2d")!;
      const perBin = (new DataView(data).getUint32(0, true) * 1e6) / 8000;
      const bins = new Uint8Array(data, 4);
      const sample = (x: number) =>
        Math.floor((from + ((to - from) * x) / w) / perBin);
      ctx.fillStyle = getComputedStyle(el)
        .getPropertyValue("--color-wave")
        .trim();
      for (let x = 0; x < w; x++) {
        const start = sample(x);
        const stop = Math.min(bins.length, Math.max(start + 1, sample(x + 1)));
        let peak = 0;
        for (let i = start; i < stop; i++) peak = Math.max(peak, bins[i]);
        const height = Math.max(1, (peak * h) / 128);
        ctx.fillRect(x, (h - height) / 2, 1, height);
      }
    };
    const resize = new ResizeObserver(paint);
    resize.observe(el);
    let off: (() => void) | undefined;
    const io = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting && !off)
        off = cache.watch(version, null, (bytes) => {
          data = bytes;
          fail(!bytes);
          paint();
        });
    });
    io.observe(el);
    return () => {
      off?.();
      io.disconnect();
      resize.disconnect();
    };
  }, [cache, version, from, to]);
  return (
    <canvas
      className="cut-wave"
      ref={canvas}
      aria-label={failed ? "Không đọc được sóng âm" : "Sóng âm"}
    />
  );
}
export const Poster = memo(function Poster({
  cache,
  asset,
}: {
  cache: MediaDetails;
  asset: { version: string; kind: string; durationUs: string | null };
}) {
  return asset.kind === "audio" ? (
    <Wave
      cache={cache}
      version={asset.version}
      from={0}
      to={Number(asset.durationUs)}
    />
  ) : (
    <Tile cache={cache} version={asset.version} at={0} />
  );
});
export const MediaStrip = memo(function MediaStrip({
  cache,
  clip,
}: {
  cache: MediaDetails;
  clip: Clip;
}) {
  const line = useRef<HTMLSpanElement>(null);
  const [count, setCount] = useState(1);
  const { version, kind, video, audio } = clip.media;
  const [from, to] = clip.keep.map(([n, d]) => n / d);
  useEffect(() => {
    if (video === null) return;
    let timer: number;
    const obs = new ResizeObserver(([entry]) => {
      window.clearTimeout(timer);
      timer = window.setTimeout(
        () =>
          setCount(
            Math.max(1, Math.min(192, Math.ceil(entry.contentRect.width / 80))),
          ),
        110,
      );
    });
    obs.observe(line.current!);
    return () => {
      window.clearTimeout(timer);
      obs.disconnect();
    };
  }, [video]);
  return (
    <span className="cut-strip" ref={line}>
      {video !== null && (
        <span className="cut-film">
          {Array.from({ length: count }, (_, i) => {
            const at =
              kind === "image"
                ? 0
                : Math.floor(from + ((to - from) * i) / count);
            return (
              <Tile
                key={version + ":" + at + ":" + i}
                cache={cache}
                version={version}
                at={at}
              />
            );
          })}
        </span>
      )}
      {audio !== null && (
        <Wave cache={cache} version={version} from={from} to={to} />
      )}
    </span>
  );
});
