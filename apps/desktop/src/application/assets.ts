import { invoke } from "@tauri-apps/api/core";

export type Asset = {
  version: string;
  id: string;
  name: string;
  kind: "video" | "audio" | "image" | "srt";
  path: string;
  size: string;
  durationUs: string | null;
  streams: string[];
  status: "online" | "offline" | "changed" | "unknown";
};
export type Library = { items: Asset[]; catalogPending: boolean };
export const assets = {
  list: (session: string, verify = false) =>
    invoke<Library>("list_assets", { session, verify }),
  importFiles: (session: string) =>
    invoke<[string, string][]>("import_assets", { session }),
  relink: (session: string, id: string) =>
    invoke<void>("relink_asset", { session, id }),
  remove: (session: string, id: string) =>
    invoke<void>("remove_asset", { session, id }),
};
export type AssetService = typeof assets;
