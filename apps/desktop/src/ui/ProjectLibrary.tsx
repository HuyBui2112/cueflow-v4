import { useEffect, useRef, useState } from "react";
import * as Menu from "@radix-ui/react-context-menu";
import * as Dialog from "@radix-ui/react-dialog";
import {
  ArrowDown,
  ArrowLeft,
  Copy,
  Folder,
  FolderOpen,
  Layers2,
  Pencil,
  Plus,
  Search,
  SlidersHorizontal,
  Trash2,
  X,
} from "lucide-react";
import type { Current, Project, ProjectService } from "../application/projects";
import { Button } from "./Button";
import { Input } from "./Field";
import { usePreferences } from "./EditorControls";
import "./library.css";

type Props = {
  label: string;
  projects: ProjectService;
  recent: Project[];
  busy: boolean;
  error: string;
  clearError: () => void;
  run: (action: () => Promise<Current | null>) => Promise<boolean>;
};
type Task =
  | { kind: "create" }
  | { kind: "rename" | "duplicate" | "forget"; project: Project };
const actions = {
  create: "Tạo dự án",
  rename: "Đổi tên",
  duplicate: "Nhân bản",
  forget: "Xóa khỏi thư viện",
};
const options = [
  ["rename", Pencil],
  ["duplicate", Copy],
  ["forget", Trash2],
] as const;
const dates = new Intl.DateTimeFormat("vi-VN", {
  day: "numeric",
  month: "short",
  year: "numeric",
});

// Share two decoding slots across visible project cards.
const slots = [Promise.resolve(), Promise.resolve()];
let nextSlot = 0;
function Cover({
  project,
  load,
}: {
  project: Project;
  load: ProjectService["cover"];
}) {
  const host = useRef<HTMLSpanElement>(null);
  const [frames, setFrames] = useState<string[]>([]);
  useEffect(() => {
    const urls: string[] = [];
    let stopped = false;
    const start = () => {
      const slot = nextSlot++ % slots.length;
      slots[slot] = slots[slot].then(async () => {
        for (let index = 0; index < 4 && !stopped; index++) {
          try {
            const bytes = await load(project.id, index);
            if (stopped) return;
            urls.push(
              URL.createObjectURL(new Blob([bytes], { type: "image/jpeg" })),
            );
            setFrames([...urls]);
          } catch {
            if (index === 0) break;
          }
        }
      });
    };
    const observer = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) return;
      observer.disconnect();
      start();
    });
    if (!project.offline) {
      const el = host.current!;
      const rect = el.getBoundingClientRect();
      if (rect.top < window.innerHeight && rect.bottom > 0) start();
      else observer.observe(el);
    }
    return () => {
      stopped = true;
      observer.disconnect();
      urls.forEach((url) => URL.revokeObjectURL(url));
    };
  }, [project.id, project.offline, load]);
  return (
    <span className="library-cover" ref={host} aria-hidden>
      {frames.length ? (
        Array.from({ length: 4 }, (_, i) => (
          <img
            key={i}
            src={frames[i % frames.length]}
            alt=""
            draggable={false}
          />
        ))
      ) : (
        <FolderOpen size={34} strokeWidth={1.25} />
      )}
    </span>
  );
}

export function ProjectLibrary({
  label,
  projects,
  recent,
  busy,
  error,
  clearError,
  run,
}: Props) {
  const [search, setSearch] = useState("");
  const [alphabetic, sort] = useState(false);
  const [settings, configure] = useState(false);
  const [task, setTask] = useState<Task | null>(null);
  const [title, rename] = useState("");
  const { snap, list } = usePreferences();
  function prompt(next: Task | null) {
    clearError();
    setTask(next);
    rename(
      !next || next.kind === "create"
        ? ""
        : next.project.title + (next.kind === "duplicate" ? " – Bản sao" : ""),
    );
  }
  const results = recent.filter((p) =>
    p.title
      .toLocaleLowerCase("vi")
      .includes(search.trim().toLocaleLowerCase("vi")),
  );
  if (alphabetic)
    results.sort((a, b) =>
      a.title.localeCompare(b.title, "vi", { numeric: true }),
    );
  const deleting = task?.kind === "forget";
  return (
    <main className="library">
      <header>
        <Layers2 className="text-brand" size={19} />
        <strong title={label}>CueFlow</strong>
        <Button
          className="ml-auto"
          variant="ghost"
          size="icon"
          aria-label={settings ? "Về thư viện" : "Cài đặt ứng dụng"}
          title={settings ? "Về thư viện" : "Cài đặt ứng dụng"}
          onClick={() => configure(!settings)}
        >
          {settings ? <ArrowLeft size={17} /> : <SlidersHorizontal size={17} />}
        </Button>
      </header>
      {settings ? (
        <section className="library-settings">
          <h1>Cài đặt ứng dụng</h1>
          <p className="mt-2 text-muted">
            {label} · Tự động lưu trên thiết bị này
          </p>
          <h2 className="mt-8 mb-3 font-semibold">Video Editor</h2>
          <label>
            Hút điểm khi dựng
            <input
              type="checkbox"
              checked={snap}
              onChange={(e) =>
                usePreferences.setState({ snap: e.target.checked })
              }
            />
          </label>
          <label>
            Hiển thị kho media dạng danh sách
            <input
              type="checkbox"
              checked={list}
              onChange={(e) =>
                usePreferences.setState({ list: e.target.checked })
              }
            />
          </label>
          <Button
            variant="outline"
            className="mt-6"
            onClick={() => configure(false)}
          >
            Quay lại thư viện
          </Button>
        </section>
      ) : (
        <section>
          <div className="library-bar">
            <h1>Thư viện</h1>
            <div className="relative min-w-40 flex-1 max-w-80">
              <Search
                size={15}
                className="absolute top-1/2 left-3 -translate-y-1/2 text-muted"
              />
              <Input
                className="w-full bg-transparent pl-9"
                type="search"
                aria-label="Tìm theo tên dự án"
                placeholder="Tìm theo tên dự án..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
            <Button
              variant="ghost"
              className="gap-2 bg-raised"
              aria-label="Sắp xếp dự án"
              onClick={() => sort(!alphabetic)}
            >
              {alphabetic ? "Tên A–Z" : "Gần nhất"}
              <ArrowDown size={14} />
            </Button>
            <Button
              variant="ghost"
              className="ml-auto gap-2 bg-raised"
              disabled={busy}
              onClick={() => void run(() => projects.open())}
            >
              <Folder size={15} />
              Mở thư mục
            </Button>
            <Button
              className="gap-2"
              disabled={busy}
              onClick={() => prompt({ kind: "create" })}
            >
              <Plus size={16} />
              Tạo dự án
            </Button>
          </div>
          {error && !task && (
            <p role="alert" className="mt-5 text-danger">
              {error}
            </p>
          )}
          <div className="library-grid">
            {results.map((p) => (
              <Menu.Root key={p.id}>
                <Menu.Trigger asChild disabled={busy}>
                  <button
                    type="button"
                    className="library-card"
                    title={p.folder}
                    disabled={busy}
                    onClick={() => void run(() => projects.open(p.id))}
                  >
                    <Cover project={p} load={projects.cover} />
                    <span className="flex items-center gap-2 px-4 pt-3">
                      <strong className="min-w-0 flex-1 truncate font-medium">
                        {p.title}
                      </strong>
                      <small>
                        {p.offline
                          ? "Mất liên kết"
                          : p.timelines != null
                            ? p.timelines + " bản dựng"
                            : ""}
                      </small>
                    </span>
                    <small className="block px-4 pt-2 pb-3">
                      {p.opened ? dates.format(p.opened) : "Chưa mở"}
                    </small>
                  </button>
                </Menu.Trigger>
                <Menu.Portal>
                  <Menu.Content className="library-menu" collisionPadding={8}>
                    {options.map(([kind, Icon]) => (
                      <Menu.Item
                        key={kind}
                        disabled={p.offline && kind !== "forget"}
                        onSelect={() => prompt({ kind, project: p })}
                      >
                        <Icon size={15} />
                        {kind === "forget" ? "Xóa" : actions[kind]}
                      </Menu.Item>
                    ))}
                  </Menu.Content>
                </Menu.Portal>
              </Menu.Root>
            ))}
          </div>
          {!results.length && (
            <p className="py-16 text-center text-muted">
              {busy
                ? "Đang tải thư viện…"
                : recent.length
                  ? "Không tìm thấy dự án phù hợp."
                  : "Tạo dự án hoặc mở thư mục chứa project.db để bắt đầu."}
            </p>
          )}
        </section>
      )}
      <Dialog.Root
        open={!!task}
        onOpenChange={(open) => {
          if (!open && !busy) prompt(null);
        }}
      >
        {task && (
          <Dialog.Portal>
            <Dialog.Overlay className="fixed inset-0 bg-overlay" />
            <Dialog.Content className="library-dialog">
              <Dialog.Title className="text-lg font-semibold">
                {actions[task.kind]}
              </Dialog.Title>
              <Dialog.Description className="my-4 text-muted break-words">
                {task.kind === "create"
                  ? "Nhập tên rồi chọn thư mục lưu dự án."
                  : deleting
                    ? "Gỡ “" +
                      task.project.title +
                      "” khỏi danh sách trên máy này? Thư mục dự án và media vẫn được giữ nguyên."
                    : task.kind === "duplicate"
                      ? "Bản sao lưu cạnh dự án gốc và dùng chung các tệp media."
                      : "Đổi tên hiển thị của “" +
                        task.project.title +
                        "”. Đường dẫn giữ nguyên."}
              </Dialog.Description>
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  if (busy) return;
                  const ok = await run(async () => {
                    if (task.kind === "create")
                      return projects.create(title.trim());
                    await projects.change(
                      task.project.id,
                      task.kind,
                      title.trim(),
                    );
                    return null;
                  });
                  if (ok) {
                    setTask(null);
                    setSearch("");
                  }
                }}
              >
                {!deleting && (
                  <Input
                    required
                    className="w-full"
                    aria-label="Tên dự án"
                    value={title}
                    onFocus={(e) => e.target.select()}
                    onChange={(e) => rename(e.target.value)}
                  />
                )}
                {error && (
                  <p className="mt-3 text-danger" role="alert">
                    {error}
                  </p>
                )}
                <div className="mt-6 flex justify-end gap-2">
                  <Dialog.Close asChild>
                    <Button type="button" variant="outline" disabled={busy}>
                      Hủy
                    </Button>
                  </Dialog.Close>
                  <Button
                    type="submit"
                    disabled={busy || (!deleting && !title.trim())}
                    className={deleting ? "bg-danger hover:bg-danger/90" : ""}
                  >
                    {actions[task.kind]}
                  </Button>
                </div>
              </form>
              <Dialog.Close asChild>
                <Button
                  variant="ghost"
                  size="icon"
                  disabled={busy}
                  className="absolute top-4 right-4"
                  aria-label="Đóng"
                >
                  <X size={16} />
                </Button>
              </Dialog.Close>
            </Dialog.Content>
          </Dialog.Portal>
        )}
      </Dialog.Root>
    </main>
  );
}
