import { buttonVariants } from "./Button";
import { Input, fieldClass } from "./Field";
import type { ImportMedia } from "./AssetLibrary";
import { lazy, Suspense } from "react";
import type { Asset } from "../application/assets";
import {
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
  type Ref,
} from "react";
import type {
  Change,
  DocumentService,
  Revision,
  WorkingCopy,
} from "../application/documents";
const TimelineEditor = lazy(async () => ({
  default: (await import("./TimelineEditor")).TimelineEditor,
}));
export type DocumentHandle = { flush: () => Promise<boolean> };
const kinds = {
  timeline: "Bản dựng",
  subtitle: "Phụ đề",
  story: "Câu chuyện",
  workflow: "Quy trình",
};
const reasons: Record<string, string> = {
  extract: "Tạo từ vùng chọn",
  create: "Khởi tạo",
  checkpoint: "Lưu mốc",
  before_restore: "Nháp trước phục hồi",
};
const errors: Record<string, string> = {
  Overlap:
    "Hai clip sẽ chồng nhau. Hãy đổi vị trí, chọn track khác hoặc dồn đoạn.",
  InvalidRange:
    "Mốc vượt vùng nguồn hoặc không nằm trong clip. Kiểm tra lại biên và tốc độ.",
  WrongTrack: "Loại nguồn không phù hợp với track.",
  TrackLocked: "Track đang khóa. Mở khóa trước khi chỉnh sửa.",
  Offline: "Nguồn không khả dụng. Hãy kiểm tra lại trong thư viện.",
  NoHistory: "Không còn thao tác phù hợp trên nhánh này.",
  DraftConflict:
    "Nhánh đã thay đổi. Hãy sao chép phần đang sửa trước khi mở lại. Bản trên đĩa chưa bị ghi đè.",
  AlreadyExists: "Tên nhánh đã được dùng trong tài liệu này.",
  DiskFull: "Hết dung lượng. Giữ tài liệu mở và thử lưu lại.",
  InvalidInput: "Kiểm tra tên tài liệu, tên nhánh hoặc mốc đã chọn.",
  StaleSession: "Phiên Project đã thay đổi. Hãy sao chép nội dung chưa lưu.",
};
const button = buttonVariants({ variant: "outline", size: "compact" });
const date = (ms: number) => new Date(ms).toLocaleString("vi-VN");

export function Documents({
  visible,
  managing,
  manage,
  enter,
  importMedia,
  assets,
  session,
  service,
  ref,
}: {
  visible: boolean;
  managing: boolean;
  manage: () => void;
  enter: () => void;
  importMedia: ImportMedia;
  assets: Asset[];
  session: string;
  service: DocumentService;
  ref: Ref<DocumentHandle>;
}) {
  const [copies, setCopies] = useState<WorkingCopy[]>([]);
  const [selected, setSelected] = useState("");
  const [loaded, ready] = useState(false);
  const [history, setHistory] = useState<Revision[]>([]);
  const [title, setTitle] = useState("");
  const [kind, setKind] = useState("timeline");
  const [fork, setFork] = useState("");
  const [busy, setBusy] = useState(true);
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);
  const [restore, setRestore] = useState("");
  const [tabs, setTabs] = useState<string[]>([]);
  const [reset, setReset] = useState<Record<string, number>>({});
  const active = copies.find((w) => w.branch === selected);
  const current = useRef<WorkingCopy | null>(null);
  const text = useRef("");
  const writing = useRef<Promise<void> | null>(null);
  const timer = useRef<number | undefined>(undefined);
  const locked = useRef(false);

  function report(e: unknown) {
    setError(
      errors[String(e)] ??
        "Không thể hoàn tất thao tác. Kiểm tra quyền ghi và thử lại.",
    );
  }
  function update(next: WorkingCopy) {
    current.current = next;
    setCopies((old) =>
      old.some((w) => w.branch === next.branch)
        ? old.map((w) => (w.branch === next.branch ? next : w))
        : [next, ...old],
    );
  }
  // Serialize edits. New typing while an IPC call is pending must use its returned generation.
  async function drain() {
    while (current.current && current.current.notes !== text.current) {
      const next = await service.edit(session, current.current, {
        type: "draft",
        value: text.current,
      });
      update(next);
    }
    setPending(false);
  }
  function save() {
    window.clearTimeout(timer.current);
    if (!writing.current)
      writing.current = drain().finally(() => {
        writing.current = null;
      });
    return writing.current;
  }
  async function exclusive(action: () => Promise<void>) {
    if (locked.current) return false;
    locked.current = true;
    setBusy(true);
    setError("");
    try {
      await save();
      await action();
      return true;
    } catch (e) {
      report(e);
      return false;
    } finally {
      locked.current = false;
      setBusy(false);
    }
  }
  useImperativeHandle(ref, () => ({ flush: () => exclusive(async () => {}) }));
  useEffect(() => {
    let mounted = true;
    service
      .list(session)
      .then((rows) => {
        if (mounted) {
          setCopies(rows);
          const first =
            rows.find(
              (w) =>
                w.kind === "timeline" &&
                w.title === "Master" &&
                w.name === "main",
            ) ?? rows.find((w) => w.kind === "timeline");
          ready(true);
          if (first) return select(first, false);
        }
      })
      .catch(report)
      .finally(() => {
        if (mounted) setBusy(false);
      });
    const stop = service.beforeClose(async () => {
      if (locked.current) return false;
      locked.current = true;
      setBusy(true);
      try {
        await save();
        return true;
      } catch (e) {
        report(e);
        locked.current = false;
        setBusy(false);
        return false;
      }
    });
    stop.catch(() =>
      setError(
        "Không thể theo dõi thao tác đóng cửa sổ. Hãy đóng Project trước khi thoát.",
      ),
    );
    return () => {
      mounted = false;
      window.clearTimeout(timer.current);
      void stop.then((unlisten) => unlisten()).catch(() => {});
    };
  }, [session, service]);
  async function select(w: WorkingCopy, navigate = true) {
    if (navigate && w.kind === "timeline") enter();
    update(w);
    text.current = w.notes;
    setSelected(w.branch);
    setFork("");
    setRestore("");
    setHistory([]);
    setTabs((old) => (old.includes(w.branch) ? old : [...old, w.branch]));
    setHistory(await service.history(session, w.branch));
  }
  function change(action: Change) {
    void exclusive(async () => {
      if (
        (action.type === "timeline" ||
          (action.type === "checkpoint" && visible)) &&
        current.current?.kind !== "timeline"
      ) {
        const master =
          copies.find((w) => w.kind === "timeline") ??
          (await service.create(session, "timeline", "Master"));
        await select(master, false);
      }
      if (!current.current) return;
      const next = await service.edit(session, current.current, action);
      if (
        action.type === "timeline" &&
        next.branch === current.current.branch
      ) {
        update(next);
        return;
      }
      if (action.type === "restore")
        setReset((old) => ({
          ...old,
          [next.branch]: (old[next.branch] ?? 0) + 1,
        }));
      await select(next);
    });
  }
  const cut =
    active?.kind === "timeline"
      ? active
      : copies.find((w) => w.kind === "timeline");
  return (
    <>
      <div hidden={!visible}>
        {!loaded ? (
          <p role="status">{error || "Đang mở dự án…"}</p>
        ) : (
          <fieldset className="min-w-0" disabled={busy}>
            <Suspense fallback="Đang mở bản dựng…">
              <TimelineEditor
                visible={visible}
                key={cut?.branch ?? "empty"}
                name={cut?.title ?? "Bản dựng mới"}
                branch={cut?.name ?? ""}
                dirty={!!cut && !!(pending || cut.dirty)}
                error={error}
                onBack={manage}
                onSave={() => change({ type: "checkpoint" })}
                onImport={importMedia}
                details={service.details}
                session={session}
                preview={service.preview}
                timeline={cut?.timeline ?? null}
                assets={assets}
                edit={(value) => change({ type: "timeline", value })}
              />
            </Suspense>
          </fieldset>
        )}
      </div>
      <div className="studio-page" hidden={!managing}>
        <fieldset
          disabled={busy}
          className="mt-7 min-w-0 border-t border-line pt-5"
        >
          <h3 className="mb-3 text-lg font-semibold">Tài liệu</h3>
          <form
            className="flex flex-wrap gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              void exclusive(async () => {
                const w = await service.create(session, kind, title);
                setTitle("");
                await select(w);
              });
            }}
          >
            <select
              className={fieldClass}
              aria-label="Loại tài liệu"
              value={kind}
              onChange={(e) => setKind(e.target.value)}
            >
              {Object.entries(kinds).map(([key, label]) => (
                <option key={key} value={key}>
                  {label}
                </option>
              ))}
            </select>
            <Input
              className="flex-1"
              aria-label="Tên tài liệu"
              placeholder="Tên tài liệu"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
            />
            <button disabled={!title.trim()} className={button}>
              Tạo tài liệu
            </button>
          </form>
          {error && (
            <p role="alert" className="mt-3 text-sm text-danger">
              {error}
              {pending && (
                <button
                  className={button + " ml-2"}
                  onClick={() => {
                    if (
                      writing.current ||
                      !current.current ||
                      !window.confirm(
                        "Bỏ phần chưa lưu và quay về nháp đã ghi gần nhất?",
                      )
                    )
                      return;
                    window.clearTimeout(timer.current);
                    text.current = current.current.notes;
                    setReset((old) => ({
                      ...old,
                      [selected]: (old[selected] ?? 0) + 1,
                    }));
                    setPending(false);
                    setError("");
                  }}
                >
                  Bỏ phần chưa lưu
                </button>
              )}
            </p>
          )}
          {copies.length > 0 && (
            <div className="mt-4 flex flex-wrap gap-2">
              {copies.map((w) => (
                <button
                  type="button"
                  key={w.branch}
                  aria-pressed={selected === w.branch}
                  className={
                    button +
                    " max-w-full truncate aria-pressed:border-brand aria-pressed:text-brand-hover"
                  }
                  onClick={() =>
                    void exclusive(() =>
                      select(
                        current.current?.branch === w.branch
                          ? current.current
                          : w,
                      ),
                    )
                  }
                >
                  {w.title} · {kinds[w.kind]} · {w.name}
                  {w.dirty ? " · Nháp" : ""}
                </button>
              ))}
            </div>
          )}
          {active && (
            <div className="mt-4">
              <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                <label
                  htmlFor={"notes-" + selected}
                  className="text-sm font-semibold"
                >
                  Ghi chú tài liệu
                </label>
                <span role="status" className="text-xs text-muted">
                  {pending
                    ? "Chưa lưu xong"
                    : (active.dirty ? "Nháp đã lưu · " : "Đã chốt · ") +
                      date(active.updatedMs)}
                </span>
              </div>
              {tabs.map((id) => (
                <textarea
                  hidden={selected !== id}
                  key={id + "-" + (reset[id] ?? 0)}
                  id={"notes-" + id}
                  className={fieldClass + " w-full resize-y"}
                  rows={4}
                  defaultValue={copies.find((w) => w.branch === id)?.notes}
                  onChange={(e) => {
                    text.current = e.target.value;
                    setPending(true);
                    setError("");
                    window.clearTimeout(timer.current);
                    timer.current = window.setTimeout(
                      () => void save().catch(report),
                      450,
                    );
                  }}
                />
              ))}
              <div className="mt-2 flex flex-wrap items-center gap-2">
                {pending && (
                  <button
                    className={button}
                    onClick={() => void exclusive(async () => {})}
                  >
                    Lưu nháp
                  </button>
                )}
                <button
                  className={button + " text-brand-hover"}
                  disabled={!pending && !active.dirty}
                  onClick={() => change({ type: "checkpoint" })}
                >
                  Lưu mốc
                </button>
                <Input
                  className="ml-auto w-36"
                  placeholder="Tên nhánh"
                  aria-label="Tên nhánh"
                  value={fork}
                  onChange={(e) => setFork(e.target.value)}
                />
                <button
                  className={button}
                  disabled={!fork.trim()}
                  onClick={() => change({ type: "fork", value: fork })}
                >
                  Tạo nhánh
                </button>
              </div>
              <details className="mt-4 text-sm" key={selected}>
                <summary className="cursor-pointer text-secondary">
                  Lịch sử phiên bản ({history.length})
                </summary>
                {history.map((r) => (
                  <div className="mt-3 border-l border-edge pl-3" key={r.id}>
                    <div className="flex flex-wrap items-center gap-3">
                      <span className="mr-auto">
                        {reasons[r.reason] ?? "Phục hồi"} · {date(r.createdMs)}
                      </span>
                      {r.id === active.head && (
                        <span className="text-brand-hover">Hiện tại</span>
                      )}
                      {(r.id !== active.head || pending || active.dirty) && (
                        <button
                          className={button}
                          onClick={() => setRestore(r.id)}
                        >
                          Khôi phục
                        </button>
                      )}
                    </div>
                    <p className="max-h-36 overflow-auto text-xs break-words whitespace-pre-wrap text-muted">
                      {r.notes || "Chưa có ghi chú"}
                    </p>
                    {restore === r.id && (
                      <div className="my-3 flex flex-wrap items-center gap-3">
                        <span>
                          Giữ nháp hiện tại và tạo mốc mới từ bản này?
                        </span>
                        <button onClick={() => setRestore("")}>Hủy</button>
                        <button
                          className="text-brand-hover"
                          onClick={() =>
                            change({ type: "restore", value: r.id })
                          }
                        >
                          Xác nhận phục hồi
                        </button>
                      </div>
                    )}
                  </div>
                ))}
              </details>
            </div>
          )}
        </fieldset>
      </div>
    </>
  );
}
