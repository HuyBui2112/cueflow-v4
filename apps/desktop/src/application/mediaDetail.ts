import { invoke } from "@tauri-apps/api/core";

type Listener = (data: ArrayBuffer | null) => void;
type Task = {
  key: string;
  version: string;
  at: number | null;
  listeners: Set<Listener>;
};

// A workspace owns its queue. Scrolling discards waiting jobs with no viewers.
export class MediaDetails {
  private queue: Task[] = [];
  private pending = new Map<string, Task>();
  private cache = new Map<string, ArrayBuffer | null>();
  private running = 0;
  private limit = 0;
  private disposed = false;
  constructor(private session: string) {}
  watch(version: string, at: number | null, receive: Listener) {
    const key = version + ":" + at;
    if (this.cache.has(key)) {
      const data = this.cache.get(key) ?? null;
      this.cache.delete(key);
      this.cache.set(key, data);
      receive(data);
      return () => {};
    }
    let task = this.pending.get(key);
    if (!task) {
      task = { key, version, at, listeners: new Set() };
      this.pending.set(key, task);
      this.queue.push(task);
    }
    task.listeners.add(receive);
    this.next();
    return () => {
      task.listeners.delete(receive);
    };
  }
  private next() {
    while (!this.disposed && this.running < 2 && this.queue.length) {
      const task = this.queue.shift()!;
      if (!task.listeners.size) {
        this.pending.delete(task.key);
        continue;
      }
      this.running++;
      void invoke<ArrayBuffer>("media_detail", {
        session: this.session,
        version: task.version,
        at: task.at,
      })
        .catch(() => null)
        .then((data) => {
          if (this.disposed) return;
          this.pending.delete(task.key);
          this.cache.set(task.key, data);
          this.limit += data?.byteLength ?? 0;
          while (this.cache.size > 512 || this.limit > 12 * 1024 * 1024) {
            const oldest = this.cache.keys().next().value!;
            this.limit -= this.cache.get(oldest)?.byteLength ?? 0;
            this.cache.delete(oldest);
          }
          task.listeners.forEach((listener) => listener(data));
        })
        .finally(() => {
          this.running--;
          this.next();
        });
    }
  }
  dispose() {
    this.disposed = true;
    this.queue = [];
    this.pending.clear();
    this.cache.clear();
  }
}
