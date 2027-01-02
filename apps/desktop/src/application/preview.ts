import { convertFileSrc } from "@tauri-apps/api/core";
import type { Asset } from "./assets";
import type { Clip, Track, Time } from "./timeline";

export function transform(a: NonNullable<Clip["appearance"]>) {
  return (
    "translate(" +
    a.x +
    "%," +
    a.y +
    "%) rotate(" +
    a.rotation +
    "deg) scale(" +
    a.scale / 100 +
    ")"
  );
}
const us = ([n, d]: Time) => n / d;
const rate = (c: Clip) => c.speed / 1e6;
const sourceSeconds = (c: Clip, time: number) =>
  (us(c.keep[0]) + (time - us(c.start)) * rate(c)) / 1e6;
type Slot = {
  clip: Clip;
  node: HTMLMediaElement | HTMLImageElement;
  active: boolean;
  audible: boolean;
  target: number | null;
  failed: boolean;
};
type Callbacks = {
  clock: (time: number) => void;
  playing: (playing: boolean) => void;
  message: (text: string) => void;
};

// Times in the editor are microseconds. Only the decoder boundary uses seconds.
export class Preview {
  private slots = new Map<string, Slot>();
  private online: Set<string>;
  private running = false;
  private master: Slot | null = null;
  private held = false;
  private last = 0;
  private frame = 0;
  private closed = false;
  private volume = 1;
  private time = 0;
  private message = "";
  private drawAt = 0;
  private pointerSeek = false;
  private scrubbing = false;
  constructor(
    private root: HTMLElement,
    private tracks: Track[],
    assets: Asset[],
    private session: string,
    private duration: number,
    private ui: Callbacks,
  ) {
    this.online = new Set(
      assets.filter((a) => a.status === "online").map((a) => a.version),
    );
    document.addEventListener("visibilitychange", this.visibility);
  }
  private visibility = () => {
    if (document.hidden) this.pause();
  };
  private request = () => {
    if (!this.frame && !this.closed)
      this.frame = requestAnimationFrame(this.tick);
  };
  private fail(slot: Slot) {
    if (this.slots.get(slot.clip.id) !== slot || this.closed) return;
    slot.failed = true;
    this.request();
  }
  private create(clip: Clip): Slot {
    const node =
      clip.media.kind === "image"
        ? new Image()
        : document.createElement(
            clip.media.kind === "audio" ? "audio" : "video",
          );
    const slot: Slot = {
      clip,
      node,
      active: false,
      audible: false,
      target: us(clip.keep[0]) / 1e6,
      failed: false,
    };
    const a = clip.appearance;
    if (a) {
      node.style.transform = transform(a);
      node.style.opacity = String(a.opacity / 100);
      node.style.filter = a.blur ? "blur(" + a.blur + "px)" : "";
    }
    node.hidden = true;
    node.onerror = () => this.fail(slot);
    if (node instanceof HTMLMediaElement) {
      node.preload = "auto";
      node.muted = true;
      node.onloadedmetadata = this.request;
      node.onseeked = this.request;
      node.oncanplay = this.request;
      node.onended = this.request;
      if (node instanceof HTMLVideoElement) node.playsInline = true;
    } else {
      node.alt = "";
      node.onload = this.request;
    }
    node.src = convertFileSrc(
      this.session + "_" + clip.media.version,
      "cuepreview",
    );
    this.root.appendChild(node);
    this.slots.set(clip.id, slot);
    return slot;
  }
  private drop(slot: Slot) {
    const el = slot.node;
    this.slots.delete(slot.clip.id);
    el.onerror = null;
    if (el instanceof HTMLMediaElement) {
      el.onloadedmetadata = el.onseeked = el.oncanplay = el.onended = null;
      el.pause();
      el.removeAttribute("src");
      el.load();
    } else {
      el.onload = null;
      el.removeAttribute("src");
    }
    el.remove();
  }
  private position(slot: Slot): boolean {
    const el = slot.node;
    if (el instanceof HTMLImageElement)
      return el.complete && el.naturalWidth > 0;
    if (!el.readyState || el.seeking) return false;
    if (slot.target !== null) {
      const target = slot.target;
      slot.target = null;
      if (Math.abs(el.currentTime - target) > 0.000001) {
        if (
          this.scrubbing &&
          typeof el.fastSeek === "function" &&
          Math.abs(el.currentTime - target) > 0.5
        )
          el.fastSeek(target);
        else el.currentTime = target;
        return false;
      }
    }
    return el.readyState >= 2 || el.ended;
  }
  private start(slot: Slot) {
    const el = slot.node;
    if (!(el instanceof HTMLMediaElement) || !el.paused || el.ended) return;
    void el.play().catch((error: unknown) => {
      if (error instanceof DOMException && error.name === "AbortError") return;
      this.fail(slot);
    });
  }
  private sync(force: boolean) {
    const keep = new Set<string>();
    const active: Slot[] = [];
    let waiting = false;
    let warning = "";
    for (const [index, track] of this.tracks.entries()) {
      // At a join, the right-hand clip owns the point.
      const first = track.clips.findIndex((c) => us(c.end) > this.time);
      if (first < 0) continue;
      for (let i = first; i <= first + 1; i++) {
        const clip = track.clips[i];
        if (!clip) break;
        const live = us(clip.start) <= this.time;
        if (!live && (this.scrubbing || us(clip.start) - this.time > 2e6))
          break;
        const visual = clip.media.video !== null && !track.hidden;
        const audible =
          !this.scrubbing && clip.media.audio !== null && !track.muted;
        if (!visual && !audible) {
          // Keep already loaded audio paused during a drag, without seeking it on every move.
          if (this.scrubbing && live && this.slots.has(clip.id))
            keep.add(clip.id);
          continue;
        }
        if (!this.online.has(clip.media.version)) {
          if (live)
            warning = "Nguồn không khả dụng. Kiểm tra liên kết trong Thư viện.";
          continue;
        }
        const slot = this.slots.get(clip.id) ?? this.create(clip);
        keep.add(clip.id);
        const el = slot.node;
        if (slot.failed) {
          if (live)
            warning =
              "Không đọc được " +
              clip.media.name +
              ". Kiểm tra nguồn và codec WebView2.";
          el.hidden = true;
          if (el instanceof HTMLMediaElement) el.pause();
          continue;
        }
        const target = sourceSeconds(clip, live ? this.time : us(clip.start));
        // Do not flush an already primed decoder for a sub-frame overshoot at a cut.
        // Explicit seeks always use the requested source time.
        const primed =
          live &&
          !slot.active &&
          this.running &&
          el instanceof HTMLMediaElement &&
          el.readyState >= 2 &&
          !el.seeking &&
          Math.abs(el.currentTime - target) < 0.025;
        if (force || (slot.active !== live && !primed)) slot.target = target;
        if (el instanceof HTMLMediaElement) {
          if (!live) el.pause();
          if (el.playbackRate !== rate(clip)) el.playbackRate = rate(clip);
          const muted = !live || !audible || !this.volume;
          if (el.muted !== muted) el.muted = muted;
          const gain = (this.volume * (clip.appearance?.volume ?? 100)) / 100;
          if (el.volume !== gain) el.volume = gain;
          // Correct secondary decoder drift without seeking the master every frame.
          if (
            live &&
            this.running &&
            this.master !== slot &&
            slot.target === null &&
            !el.seeking &&
            !el.ended &&
            Math.abs(el.currentTime - target) > 0.08
          )
            slot.target = target;
        }
        slot.active = live;
        slot.audible = audible;
        const ready = this.position(slot);
        const hide =
          !live || !visual || (!ready && (el.hidden || this.running));
        if (el.hidden !== hide) el.hidden = hide;
        if (!live) break;
        const layer = String(this.tracks.length - index);
        if (el.style.zIndex !== layer) el.style.zIndex = layer;
        active.push(slot);
        if (!ready) waiting = true;
      }
    }
    for (const slot of this.slots.values())
      if (!keep.has(slot.clip.id)) this.drop(slot);
    const message = warning || (waiting && !this.scrubbing ? "Đang nạp…" : "");
    if (message !== this.message) {
      this.message = message;
      this.ui.message(message);
    }
    this.held = waiting;
    this.master = null;
    for (const slot of active) {
      const el = slot.node;
      if (!(el instanceof HTMLMediaElement)) continue;
      if (!this.running || waiting) {
        if (!el.paused) el.pause();
        continue;
      }
      if (
        !el.ended &&
        (!this.master ||
          (!this.master.audible && slot.audible) ||
          (slot.audible &&
            slot.clip.media.kind === "audio" &&
            this.master.clip.media.kind !== "audio"))
      )
        this.master = slot;
      this.start(slot);
    }
    if (this.running) this.request();
  }
  private tick = (now: number) => {
    this.frame = 0;
    if (this.closed) return;
    if (this.pointerSeek) {
      this.pointerSeek = false;
      this.sync(true);
      this.drawAt = now;
      this.last = now;
      return;
    }
    if (this.running && !this.held) {
      const slot = this.master;
      if (slot && slot.node instanceof HTMLMediaElement && !slot.node.ended) {
        const t =
          us(slot.clip.start) +
          (slot.node.currentTime * 1e6 - us(slot.clip.keep[0])) /
            rate(slot.clip);
        this.time = Math.max(this.time, t);
      } else {
        this.time += Math.max(0, now - this.last) * 1000;
      }
      if (this.time >= this.duration) {
        this.time = this.duration;
        this.pause();
      }
      if (!this.running || now - this.drawAt >= 32) {
        this.ui.clock(this.time);
        this.drawAt = now;
      }
    }
    this.last = now;
    this.sync(false);
  };
  seek(time: number, scrubbing = false) {
    this.scrubbing = scrubbing;
    this.pause();
    this.time = Math.max(0, time);
    this.pointerSeek = true;
    this.request();
  }
  toggle() {
    this.scrubbing = false;
    if (this.running) {
      this.pause();
      return;
    }
    if (!this.duration) return;
    if (this.time >= this.duration) this.time = 0;
    this.running = true;
    this.ui.playing(true);
    this.ui.clock(this.time);
    this.last = performance.now();
    this.pointerSeek = false;
    this.sync(true);
  }
  pause() {
    if (!this.running) return;
    this.running = false;
    this.ui.playing(false);
    this.ui.clock(this.time);
    for (const { node } of this.slots.values())
      if (node instanceof HTMLMediaElement) node.pause();
  }
  setVolume(value: number) {
    this.volume = value;
    for (const slot of this.slots.values()) {
      if (slot.node instanceof HTMLMediaElement) {
        slot.node.volume =
          (value * (slot.clip.appearance?.volume ?? 100)) / 100;
        slot.node.muted = !value || !slot.active || !slot.audible;
      }
    }
  }
  dispose() {
    this.closed = true;
    document.removeEventListener("visibilitychange", this.visibility);
    cancelAnimationFrame(this.frame);
    for (const slot of this.slots.values()) this.drop(slot);
  }
}
