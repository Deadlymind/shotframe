import type { Bench } from "./bench";
import { newId } from "./shot/defaults";
import { sanitizeProject } from "./shot/project";
import type { Project, Shot } from "./shot/types";

/**
 * The draft is stored in two parts. The first holds the look and the marks and is written after every
 * change; the second holds the pictures, which can be many megabytes and hardly ever change.
 */
export const DRAFT = "editor";
export const DRAFT_PICTURES = "editor-pictures";
/** Set while there is a draft. The page looks at it before it shows the sample. */
export const KEPT = "shotframe:kept";

export function noteDraft(kept: boolean): void {
  try {
    if (kept) localStorage.setItem(KEPT, "1");
    else localStorage.removeItem(KEPT);
  } catch {
    // Then the sample is seen for a moment before the draft.
  }
}

type StoredShot = Omit<Shot, "source"> & { source: Extract<Shot["source"], { kind: "sample" }> | { kind: "file"; key: string } };
export type StoredBench = { look: Bench["look"]; backdrop: { key: string; name: string } | null; shots: StoredShot[]; current: string };
export type StoredPictures = Record<string, Blob>;

const keys = new WeakMap<Blob, string>();

/** The name of a picture in the store. The same picture always has the same one. */
export function keyOf(blob: Blob): string {
  const known = keys.get(blob);
  if (known) return known;
  const key = newId();
  keys.set(blob, key);
  return key;
}

/** All pictures that these need, each of them once. */
export function picturesOf(...benches: (Bench | null)[]): StoredPictures {
  const pictures: StoredPictures = {};
  for (const bench of benches) {
    for (const { source } of bench?.shots ?? []) if (source.kind === "file") pictures[keyOf(source.blob)] = source.blob;
    if (bench?.backdrop) pictures[keyOf(bench.backdrop.blob)] = bench.backdrop.blob;
  }
  return pictures;
}

/** Tells whether two collections hold the same pictures. */
export const listOf = (pictures: StoredPictures): string => Object.keys(pictures).sort().join(" ");

export function packBench({ look, backdrop, shots }: Bench, current: string): StoredBench {
  return {
    look,
    backdrop: backdrop && { key: keyOf(backdrop.blob), name: backdrop.name },
    shots: shots.map((shot) => ({ ...shot, source: shot.source.kind === "sample" ? shot.source : { kind: "file", key: keyOf(shot.source.blob) } })),
    current,
  };
}

/** Puts both parts together again. Everything is checked: an older version may have written it. */
export function unpackBench(stored: unknown, pictures: StoredPictures): Project | null {
  return sanitizeProject(stored, ({ key }) => {
    const blob = typeof key === "string" && Object.hasOwn(pictures, key) ? pictures[key] : null;
    if (!(blob instanceof Blob)) return null;
    keys.set(blob, key as string);
    return blob;
  });
}
