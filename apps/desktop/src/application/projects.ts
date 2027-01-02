import { assets } from "./assets";
import { documents } from "./documents";
import { invoke } from "@tauri-apps/api/core";
export type Project = {
  opened: number | null;
  timelines: number | null;
  id: string;
  title: string;
  folder: string;
  offline: boolean;
};
export type Current = {
  project: Project;
  session: string;
  catalogPending: boolean;
};
export const projects = {
  documents,
  assets,
  list: () => invoke<Project[]>("list_projects"),
  cover: (id: string, index: number) =>
    invoke<ArrayBuffer>("library_cover", { id, index }),
  change: (
    id: string,
    action: "rename" | "duplicate" | "forget",
    title: string,
  ) => invoke<void>("library_change", { id, action, title }),
  current: () => invoke<Current | null>("current_project"),
  create: (title: string) => invoke<Current>("create_project", { title }),
  open: (id?: string) => invoke<Current>("open_project", { id: id ?? null }),
  rename: (session: string, title: string) =>
    invoke<Current>("update_project", { session, title }),
  close: (session: string) => invoke<void>("close_project", { session }),
};
export type ProjectService = typeof projects;
