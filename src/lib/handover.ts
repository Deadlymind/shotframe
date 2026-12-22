import { readKey, removeKey, writeKey } from "@/kit";
import type { Project } from "./shot/types";

/** What the home page hands to the editor. It waits in the browser's storage until the editor has taken it. */
export const HANDOVER = "handover";

export async function giveToEditor(project: Project): Promise<void> {
  await writeKey(HANDOVER, project);
}

export async function takeHandover(): Promise<Project | null> {
  const project = await readKey<Project>(HANDOVER).catch(() => undefined);
  if (project) await removeKey(HANDOVER).catch(() => undefined);
  return project ?? null;
}
