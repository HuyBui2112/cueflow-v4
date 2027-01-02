export type Time = [number, number];
export type Appearance = {
  scale: number;
  x: number;
  y: number;
  rotation: number;
  opacity: number;
  blur: number;
  volume: number;
};
export type Clip = {
  appearance?: Appearance;
  id: string;
  start: Time;
  end: Time;
  speed: number;
  keep: [Time, Time];
  original: [Time, Time];
  media: {
    name: string;
    version: string;
    kind: string;
    duration: Time;
    audio: number | null;
    video: number | null;
  };
};
export type Track = {
  id: string;
  role: "audio" | "video" | "text";
  name: string;
  locked: boolean;
  muted: boolean;
  hidden: boolean;
  clips: Clip[];
};
export type Timeline = { tracks: Track[]; markers: number[] };
export type Edit =
  | {
      op: "overlay";
      kind: "text" | "shape";
      name: string;
      at: Time;
      appearance: Appearance;
    }
  | { op: "style"; clip: string; appearance: Appearance; name?: string }
  | { op: "place"; asset: string; track: string; at: Time }
  | { op: "addTrack"; role: Track["role"] }
  | { op: "toggle"; track: string; flag: "locked" | "hidden" | "muted" }
  | { op: "raise"; track: string }
  | { op: "append"; asset: string; track: string | null }
  | { op: "split"; clip: string; at: Time }
  | { op: "trim"; clip: string; left?: Time; right?: Time }
  | { op: "move"; clip: string; at: Time; track: string }
  | { op: "speed"; clip: string; ppm: number; ripple: boolean }
  | { op: "delete"; clip: string; ripple: boolean }
  | { op: "copy" | "join"; clip: string }
  | { op: "marker"; at: number }
  | { op: "extract"; start: Time; end: Time; title: string }
  | { op: "undo" | "redo" };
