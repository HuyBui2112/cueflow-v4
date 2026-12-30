import { invoke } from "@tauri-apps/api/core";

export function loadApplicationLabel() {
  return invoke<string>("application_label");
}
