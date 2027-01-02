import { MediaDetails } from "./mediaDetail";
import { Preview } from "./preview";
import type { Timeline, Edit } from "./timeline";
import { invoke } from "@tauri-apps/api/core";
import { getCurrentWindow } from "@tauri-apps/api/window";
export type WorkingCopy = {
  timeline: Timeline | null;
  document: string;
  kind: "timeline" | "subtitle" | "story" | "workflow";
  title: string;
  branch: string;
  name: string;
  head: string;
  generation: string;
  notes: string;
  dirty: boolean;
  updatedMs: number;
};
export type Revision = {
  id: string;
  reason: string;
  createdMs: number;
  notes: string;
};
export type Change =
  | { type: "timeline"; value: Edit }
  | { type: "draft" | "restore" | "fork"; value: string }
  | { type: "checkpoint" };
export const documents = {
  details: (session: string) => new MediaDetails(session),
  preview: (...args: ConstructorParameters<typeof Preview>) =>
    new Preview(...args),
  list: (session: string) =>
    invoke<WorkingCopy[]>("list_documents", { session }),
  create: (session: string, kind: string, title: string) =>
    invoke<WorkingCopy>("create_document", { session, kind, title }),
  history: (session: string, branch: string) =>
    invoke<Revision[]>("document_history", { session, branch }),
  edit: (
    session: string,
    { branch, head, generation }: WorkingCopy,
    change: Change,
  ) =>
    invoke<WorkingCopy>("edit_document", {
      session,
      branch,
      head,
      generation,
      change,
    }),
  beforeClose: (flush: () => Promise<boolean>) =>
    getCurrentWindow().onCloseRequested(async (event) => {
      if (!(await flush())) event.preventDefault();
    }),
};
export type DocumentService = typeof documents;
