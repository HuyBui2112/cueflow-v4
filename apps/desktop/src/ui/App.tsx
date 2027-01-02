import { AssetLibrary, type ImportMedia } from "./AssetLibrary";
import type { Asset } from "../application/assets";
import { useEffect, useState, useRef } from "react";
import { Documents, type DocumentHandle } from "./Documents";
import type { Current, Project, ProjectService } from "../application/projects";

const errors: Record<string, string> = {
  InvalidInput: "Hãy nhập tên Project hợp lệ.",
  Offline: "Không tìm thấy Project. Kiểm tra ổ đĩa hoặc mở lại từ thư mục mới.",
  IdentityConflict:
    "ID hoặc vị trí Project trùng với một bản khác. Hãy kiểm tra thư mục gốc.",
  WrongDatabase: "Thư mục không chứa cơ sở dữ liệu CueFlow tương thích.",
  NewerSchema: "Project được tạo bằng phiên bản CueFlow mới hơn.",
  ProjectBusy: "Project đang được sử dụng. Hãy đóng phiên khác và thử lại.",
  StaleSession: "Phiên đã thay đổi. Hãy mở lại CueFlow.",
  Corrupt: "Dữ liệu không hợp lệ. Hãy kiểm tra bản sao lưu.",
  PermissionDenied: "CueFlow không có quyền ghi vào thư mục này.",
  DiskFull: "Ổ đĩa không còn đủ dung lượng.",
  AlreadyExists: "Thư mục đích đã tồn tại.",
};
export function App({
  loadLabel,
  projects,
}: {
  loadLabel: () => Promise<string>;
  projects: ProjectService;
}) {
  const [label, setLabel] = useState("CueFlow");
  const [assets, setAssets] = useState<Asset[]>([]);
  const documents = useRef<DocumentHandle>(null);
  const importer = useRef<ImportMedia>(null);
  const [recent, setRecent] = useState<Project[]>([]);
  const [active, setActive] = useState<Current | null>(null);
  const [title, setTitle] = useState("");
  const [busy, setBusy] = useState(true);
  const [error, setError] = useState("");
  function report(e: unknown) {
    if (e !== "Cancelled")
      setError(
        errors[String(e)] ??
          "Không thể hoàn tất thao tác. Kiểm tra quyền truy cập và thử lại.",
      );
  }
  function show(item: Current | null) {
    if (!item) setAssets([]);
    setActive(item);
    setTitle(item?.project.title ?? "");
  }
  useEffect(() => {
    loadLabel()
      .then(setLabel)
      .catch(() => setLabel("CueFlow · Không lấy được phiên bản"));
    projects
      .current()
      .then(async (item) => {
        show(item);
        if (!item) setRecent(await projects.list());
      })
      .catch(report)
      .finally(() => setBusy(false));
  }, [loadLabel, projects]);
  async function run(action: () => Promise<Current | null>) {
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      const next = await action();
      show(next);
      if (!next) {
        setRecent([]);
        setRecent(await projects.list());
      }
    } catch (e) {
      report(e);
    } finally {
      setBusy(false);
    }
  }
  const changed = active && title !== active.project.title;
  return (
    <main className="min-h-screen bg-[#101216] text-[#edf0f4]">
      <header className="flex h-14 items-center gap-3 border-b border-white/10 px-6">
        <span
          aria-hidden
          className="size-5 rounded-full border-4 border-teal-300 border-r-transparent"
        />
        <h1 className="text-sm font-semibold">{label}</h1>
      </header>
      <section
        className={
          active
            ? "mx-auto max-w-[1500px] px-5 py-5"
            : "mx-auto max-w-3xl px-6 py-12"
        }
      >
        <p className="mb-3 text-xs font-semibold uppercase tracking-widest text-teal-300">
          {active ? "Project đang mở" : "Quản lý Project"}
        </p>
        <h2 className="mb-2 text-3xl font-semibold break-words">
          {active?.project.title ?? "Mở hoặc tạo Project"}
        </h2>
        <p className="mb-7 text-sm break-all text-slate-400">
          {active?.project.folder ??
            "Khi tạo mới, hãy chọn thư mục cha để CueFlow lưu Project."}
        </p>
        <fieldset disabled={busy} className="disabled:opacity-60">
          <form
            className="flex flex-wrap gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              void run(() =>
                active
                  ? projects.rename(active.session, title)
                  : projects.create(title),
              );
            }}
          >
            <input
              className="min-w-36 flex-1 rounded border border-white/15 bg-[#1a1e25] px-3 py-2 text-sm focus:border-teal-300 focus:outline-none"
              aria-label="Tên Project"
              placeholder="Tên Project"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
            />
            <button
              className="rounded bg-teal-300 px-4 py-2 text-sm font-semibold text-slate-950 hover:bg-teal-200 disabled:opacity-40"
              disabled={!title.trim() || active?.project.title === title.trim()}
            >
              {active ? "Lưu tên" : "Tạo Project"}
            </button>
            <button
              type="button"
              className="rounded border border-white/15 px-4 py-2 text-sm hover:bg-white/10"
              onClick={() => {
                if (active) {
                  if (
                    changed &&
                    !window.confirm("Bỏ tên chưa lưu và đóng Project?")
                  )
                    return;
                  void run(async () => {
                    if (documents.current && !(await documents.current.flush()))
                      throw "Cancelled";
                    await projects.close(active.session);
                    return null;
                  });
                } else void run(() => projects.open());
              }}
            >
              {active ? "Đóng Project" : "Mở thư mục"}
            </button>
          </form>
          {error && (
            <p role="alert" className="mt-4 text-sm text-rose-300">
              {error}
            </p>
          )}
          {active ? (
            <p role="status" className="mt-5 text-sm text-slate-400">
              {active.catalogPending
                ? "Đã lưu trong Project. Danh sách gần đây chưa đồng bộ."
                : changed
                  ? "Tên mới chưa được lưu."
                  : "Đã lưu tên Project."}
            </p>
          ) : (
            <section className="mt-12">
              <h3 className="mb-3 font-semibold">Gần đây</h3>
              {!busy && !error && !recent.length && (
                <p className="border-t border-white/10 py-6 text-sm text-slate-400">
                  Chưa có Project nào được mở trên thiết bị này.
                </p>
              )}
              {recent.map((p) => (
                <button
                  key={p.id}
                  className="flex w-full items-center gap-3 border-t border-white/10 p-3 text-left hover:bg-white/5"
                  onClick={() => void run(() => projects.open(p.id))}
                >
                  <span className="min-w-0 flex-1">
                    <strong className="block truncate text-sm">
                      {p.title}
                    </strong>
                    <span
                      className="block truncate text-xs text-slate-400"
                      title={p.folder}
                    >
                      {p.folder}
                    </span>
                  </span>
                  <span className="text-xs text-slate-400">
                    {p.offline ? "Mất liên kết" : "Mở →"}
                  </span>
                </button>
              ))}
            </section>
          )}
          {active && (
            <Documents
              importMedia={async () => importer.current?.()}
              assets={assets}
              key={active.session}
              ref={documents}
              session={active.session}
              service={projects.documents}
            />
          )}
          {active && (
            <AssetLibrary
              ref={importer}
              onAssets={setAssets}
              key={"assets-" + active.session}
              session={active.session}
              service={projects.assets}
            />
          )}
        </fieldset>
      </section>
    </main>
  );
}
