import { assets } from "./assets";
import { documents } from "./documents";
import { invoke } from "@tauri-apps/api/core";
export type Project = {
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
  current: () => invoke<Current | null>("current_project"),
  create: (title: string) => invoke<Current>("create_project", { title }),
  open: (id?: string) => invoke<Current>("open_project", { id: id ?? null }),
  rename: (session: string, title: string) =>
    invoke<Current>("update_project", { session, title }),
  close: (session: string) => invoke<void>("close_project", { session }),
};
export type ProjectService = typeof projects;
