import { readKey, removeKey, writeKey } from "@/kit";
import type { Project } from "./shot/types";

/** What the home page hands to the editor. It waits in the browser's storage until the editor has taken it. */
const KEY = "handover";

export async function giveToEditor(project: Project): Promise<void> {
  await writeKey(KEY, project);
}

export async function takeHandover(): Promise<Project | null> {
  const project = await readKey<Project>(KEY).catch(() => undefined);
  if (project) await removeKey(KEY).catch(() => undefined);
  return project ?? null;
}
