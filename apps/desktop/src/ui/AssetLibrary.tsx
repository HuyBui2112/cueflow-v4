import { Input } from "./Field";
import { useRef } from "react";
import { useVirtualizer } from "@tanstack/react-virtual";
import { Button } from "./Button";
import { useEffect, useState, useImperativeHandle, type Ref } from "react";
import type { AssetService, Library, Asset } from "../application/assets";

function duration(us: number) {
  const seconds = Math.floor(us / 1e6);
  return [
    Math.floor(seconds / 3600),
    Math.floor(seconds / 60) % 60,
    seconds % 60,
  ]
    .map((v) => String(v).padStart(2, "0"))
    .join(":");
}
const status = {
  online: "Sẵn sàng",
  offline: "Mất nguồn",
  changed: "Đã thay đổi",
  unknown: "Chưa xác minh",
};
const kind = {
  video: "Video",
  audio: "Âm thanh",
  image: "Hình ảnh",
  srt: "Phụ đề",
};
const errors: Record<string, string> = {
  AssetInUse:
    "Nguồn đang được dùng trong nháp hoặc mốc bản dựng. Không thể gỡ.",
  SourceChanged: "Nội dung đã thay đổi. Hãy chọn đúng tệp gốc.",
  IdentityConflict: "Nguồn này đã liên kết với một mục khác.",
  ProbeUnavailable: "Không chạy được ffprobe. Kiểm tra FFmpeg trong PATH.",
  ProbeFailed:
    "Không đọc được thông tin media. Kiểm tra định dạng và nội dung.",
  UnsupportedMedia: "Định dạng chưa hỗ trợ.",
  Offline: "Không tìm thấy nguồn.",
  PermissionDenied: "Không có quyền truy cập.",
  StaleSession: "Project đã đóng. Hãy mở lại.",
  DiskFull: "Ổ đĩa không đủ dung lượng.",
};
function errorText(code: unknown) {
  return (
    errors[String(code)] ??
    "Thao tác thất bại. Hãy kiểm tra tệp và quyền truy cập Project."
  );
}
function bytes(value: string) {
  const n = Number(value);
  const unit = Math.min(4, Math.max(0, Math.floor(Math.log2(n || 1) / 10)));
  return (
    (n / 1024 ** unit).toLocaleString("vi-VN", { maximumFractionDigits: 2 }) +
    " " +
    ["B", "KB", "MB", "GB", "TB"][unit]
  );
}
export type ImportMedia = (ids?: string[]) => Promise<string | undefined>;
export function AssetLibrary({
  ref,
  onAssets,
  session,
  service,
}: {
  ref: Ref<ImportMedia>;
  onAssets: (items: Asset[]) => void;
  session: string;
  service: AssetService;
}) {
  const [library, setLibrary] = useState<Library>();
  useEffect(() => {
    if (library) onAssets(library.items);
  }, [library, onAssets]);
  const [busy, setBusy] = useState("Đang đọc thư viện…");
  const [messages, setMessages] = useState<string[]>([]);
  const [query, setQuery] = useState("");
  const [confirm, setConfirm] = useState("");
  useEffect(() => {
    let mounted = true;
    service
      .list(session)
      .then((data) => {
        if (mounted) setLibrary(data);
      })
      .catch((e: unknown) => {
        if (mounted) setMessages([errorText(e)]);
      })
      .finally(() => {
        if (mounted) setBusy("");
      });
    return () => {
      mounted = false;
    };
  }, [session, service]);
  async function run(
    label: string,
    action?: () => Promise<void | [string, string][]>,
  ) {
    if (busy) return;
    setBusy(label);
    setMessages([]);
    setConfirm("");
    try {
      const failures = await action?.();
      const problems = failures
        ? failures.map(([file, code]) => file + " · " + errorText(code))
        : [];
      setMessages(problems);
      setLibrary(await service.list(session, !action));
      return problems.length ? problems.join(" · ") : undefined;
    } catch (e) {
      if (e !== "Cancelled") setMessages([errorText(e)]);
      return e === "Cancelled" ? undefined : errorText(e);
    } finally {
      setBusy("");
    }
  }
  useImperativeHandle(
    ref,
    () => (ids) =>
      ids
        ? run("Đang gỡ…", async () => {
            const failed: [string, string][] = [];
            for (const id of ids) {
              try {
                await service.remove(session, id);
              } catch (err) {
                failed.push([
                  library?.items.find((a) => a.id === id)?.name ?? id,
                  String(err),
                ]);
              }
            }
            return failed;
          })
        : run("Đang nhập nguồn…", () => service.importFiles(session)),
  );
  const items =
    library?.items.filter((a) =>
      a.name.toLocaleLowerCase().includes(query.trim().toLocaleLowerCase()),
    ) ?? [];
  const viewport = useRef<HTMLDivElement>(null);
  const large = items.length > 60;
  const rows = useVirtualizer({
    count: items.length,
    enabled: large,
    getScrollElement: () => viewport.current,
    estimateSize: () => 96,
    getItemKey: (i) => items[i].id,
    overscan: 5,
  });
  const visible = large ? rows.getVirtualItems() : [];
  return (
    <fieldset
      disabled={!!busy}
      className="mt-9 min-w-0 border-t border-line pt-5"
    >
      <div className="flex flex-wrap items-center gap-3">
        <h3 className="mr-auto text-lg font-semibold">
          Thư viện{" "}
          <span className="text-sm text-muted">{library?.items.length}</span>
        </h3>
        <button
          className="text-sm text-secondary hover:text-ink"
          onClick={() => void run("Đang kiểm tra nội dung…")}
        >
          Kiểm tra nguồn
        </button>
        <Button
          type="button"
          onClick={() =>
            void run("Đang nhập nguồn…", () => service.importFiles(session))
          }
        >
          Nhập tệp
        </Button>
      </div>
      {busy && (
        <p role="status" className="mt-3 text-sm text-brand-hover">
          {busy}
        </p>
      )}
      {library?.catalogPending && (
        <p className="mt-3 text-sm text-warning">
          Đã lưu Project. Danh mục trên máy chưa đồng bộ.
        </p>
      )}
      {messages.map((message, i) => (
        <p
          key={i}
          role="alert"
          className="mt-2 text-sm break-words text-danger"
        >
          {message}
        </p>
      ))}
      {library && library.items.length > 0 && (
        <Input
          type="search"
          aria-label="Tìm tên tệp"
          placeholder="Tìm tên tệp"
          className="mt-4 w-full"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
      )}
      {!busy && library && !items.length && (
        <p className="py-8 text-center text-sm text-muted">
          {library.items.length
            ? "Không tìm thấy tệp phù hợp."
            : "Nhập video, âm thanh, ảnh hoặc SRT. CueFlow giữ nguyên tệp gốc."}
        </p>
      )}
      <div ref={viewport} className="mt-3 max-h-[55vh] overflow-auto">
        <ul
          className="divide-y divide-white/10"
          style={
            large
              ? {
                  paddingTop: visible[0]?.start ?? 0,
                  paddingBottom: Math.max(
                    0,
                    rows.getTotalSize() - (visible.at(-1)?.end ?? 0),
                  ),
                }
              : undefined
          }
        >
          {(large ? visible.map((row) => items[row.index]) : items).map(
            (a, i) => (
              <li
                ref={large ? rows.measureElement : undefined}
                data-index={visible[i]?.index}
                key={a.id}
                className="flex flex-wrap items-center gap-3 py-4"
              >
                <div className="min-w-0 flex-1 basis-52">
                  <p className="truncate text-sm font-semibold" title={a.name}>
                    {a.name}
                  </p>
                  <p className="my-1 truncate text-xs text-muted">
                    {[
                      kind[a.kind],
                      bytes(a.size),
                      a.durationUs && duration(Number(a.durationUs)),
                      ...a.streams,
                    ]
                      .filter(Boolean)
                      .join(" · ")}
                  </p>
                  <p className="truncate text-xs text-muted" title={a.path}>
                    {a.path}
                  </p>
                </div>
                <span
                  className={
                    a.status === "online"
                      ? "text-xs text-positive"
                      : "text-xs text-warning"
                  }
                >
                  {status[a.status]}
                </span>
                <button
                  className="text-sm hover:text-brand"
                  onClick={() =>
                    void run("Đang đối chiếu nội dung…", () =>
                      service.relink(session, a.id),
                    )
                  }
                >
                  Liên kết lại
                </button>
                <button
                  className="text-sm text-muted hover:text-danger"
                  onClick={() => setConfirm(a.id)}
                >
                  Gỡ
                </button>
                {confirm === a.id && (
                  <div className="flex w-full flex-wrap gap-4 text-sm">
                    <span className="mr-auto">
                      Gỡ khỏi thư viện và giữ nguyên tệp gốc?
                    </span>
                    <button onClick={() => setConfirm("")}>Hủy</button>
                    <button
                      className="text-danger"
                      onClick={() =>
                        void run("Đang gỡ…", () =>
                          service.remove(session, a.id),
                        )
                      }
                    >
                      Gỡ khỏi thư viện
                    </button>
                  </div>
                )}
              </li>
            ),
          )}
        </ul>
      </div>
    </fieldset>
  );
}
