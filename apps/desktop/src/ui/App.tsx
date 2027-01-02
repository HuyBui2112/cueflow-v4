import { ProjectLibrary } from "./ProjectLibrary";
import {
  ArrowLeft,
  Video,
  Captions,
  Music,
  Blocks,
  FolderOpen,
  Files,
  Settings2,
} from "lucide-react";
import { usePreferences } from "./EditorControls";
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
  const [studio, switchStudio] = useState("Video Editor");
  const [drawer, open] = useState("");
  const prefs = usePreferences();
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
    if (!item) {
      switchStudio("Video Editor");
      open("");
    }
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
    if (busy) return false;
    setBusy(true);
    setError("");
    try {
      const next = await action();
      show(next);
      if (!next) {
        setRecent([]);
        setRecent(await projects.list());
      }
      return true;
    } catch (e) {
      report(e);
      return false;
    } finally {
      setBusy(false);
    }
  }
  if (!active)
    return (
      <ProjectLibrary
        {...{ label, projects, recent, busy, error, run }}
        clearError={() => setError("")}
      />
    );
  const visible = studio === "Video Editor" && !drawer;
  const close = () =>
    void run(async () => {
      if (documents.current && !(await documents.current.flush()))
        throw "Cancelled";
      await projects.close(active.session);
      return null;
    });
  return (
    <main className="workspace">
      <header className="studio-nav">
        <button
          aria-label="Về thư viện"
          title="Đóng dự án"
          disabled={busy}
          onClick={close}
        >
          <ArrowLeft size={16} />
          CueFlow
        </button>
        <strong title={active.project.folder}>{active.project.title}</strong>
        <nav>
          {(
            [
              ["Video Editor", Video],
              ["Subtitle Studio", Captions],
              ["Voice Studio", Music],
              ["Remotion Studio", Blocks],
            ] as const
          ).map(([name, Icon]) => (
            <button
              key={name}
              aria-pressed={studio === name && !drawer}
              onClick={() => {
                switchStudio(name);
                open("");
              }}
            >
              <Icon size={15} />
              {name}
            </button>
          ))}
        </nav>
        {(
          [
            ["Tài liệu", Files],
            ["Quản lý nguồn", FolderOpen],
            ["Cài đặt", Settings2],
          ] as const
        ).map(([name, Icon]) => (
          <button
            key={name}
            title={name}
            aria-label={name}
            aria-pressed={drawer === name}
            onClick={() => open(drawer === name ? "" : name)}
          >
            <Icon size={17} />
          </button>
        ))}
      </header>
      {(error || active.catalogPending) && (
        <p role="alert" className="studio-alert">
          {error || "Danh sách dự án chưa đồng bộ."}
        </p>
      )}
      {drawer && (
        <button className="studio-return" onClick={() => open("")}>
          Quay lại {studio}
        </button>
      )}
      {drawer === "Cài đặt" && (
        <section className="studio-page">
          <h2>Cài đặt ứng dụng</h2>
          <label>
            <input
              type="checkbox"
              checked={prefs.snap}
              onChange={(e) =>
                usePreferences.setState({ snap: e.target.checked })
              }
            />{" "}
            Hút điểm khi dựng
          </label>
          <label>
            <input
              type="checkbox"
              checked={prefs.list}
              onChange={(e) =>
                usePreferences.setState({ list: e.target.checked })
              }
            />{" "}
            Kho media dạng danh sách
          </label>
        </section>
      )}
      {!drawer && studio !== "Video Editor" && (
        <section className="studio-page">
          <h2>{studio}</h2>
          <p>Studio này đang được phát triển.</p>
          {studio === "Subtitle Studio" && (
            <button onClick={() => open("Tài liệu")}>Mở tài liệu phụ đề</button>
          )}
        </section>
      )}
      <Documents
        visible={visible}
        managing={drawer === "Tài liệu"}
        manage={() => open("Tài liệu")}
        enter={() => {
          open("");
          switchStudio("Video Editor");
        }}
        importMedia={async (ids) => importer.current?.(ids)}
        assets={assets}
        key={active.session}
        ref={documents}
        session={active.session}
        service={projects.documents}
      />
      <div hidden={drawer !== "Quản lý nguồn"} className="studio-page">
        <AssetLibrary
          ref={importer}
          onAssets={setAssets}
          key={"assets-" + active.session}
          session={active.session}
          service={projects.assets}
        />
      </div>
    </main>
  );
}
