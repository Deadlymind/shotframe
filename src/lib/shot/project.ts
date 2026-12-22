import { isHexColor } from "./color";
import { defaultLook, newId, toolLabels } from "./defaults";
import { oneOf, sanitizeStyle } from "./presets";
import type { Annotation, AnnotationType, Look, Project, Rect, SampleId, Shot } from "./types";
import { readZip, writeZip, type ZipEntry } from "./zip";

/**
 * A project file is a ZIP with one JSON file and the pictures as they came in. Everything in it is
 * checked on opening: it may come from another version, another person or a text editor.
 */

export const PROJECT_ENDING = "shotframe";
export const MAX_SHOTS = 60;
const FORMAT = "shotframe-project";
const VERSION = 1;

type Loose = Record<string, unknown>;
const isRecord = (value: unknown): value is Loose => typeof value === "object" && value !== null && !Array.isArray(value);
const number = (value: unknown, fallback: number, low: number, high: number) => (typeof value === "number" && Number.isFinite(value) ? Math.min(high, Math.max(low, value)) : fallback);
const text = (value: unknown, limit: number, fallback = "") => (typeof value === "string" ? value.slice(0, limit) : fallback);

export function sanitizeLook(raw: unknown): Look {
  const base = defaultLook();
  if (!isRecord(raw)) return base;
  const style = sanitizeStyle(raw);
  const caption = isRecord(raw.caption) ? raw.caption : {};
  const frame = isRecord(raw.frame) ? raw.frame : {};
  const watermark = isRecord(raw.watermark) ? raw.watermark : {};
  return {
    ...style,
    frame: { ...style.frame, autoTitle: frame.autoTitle === true },
    watermark: { ...style.watermark, autoText: watermark.autoText === true },
    caption: {
      ...style.caption,
      enabled: caption.enabled === true,
      title: text(caption.title, 200, base.caption.title),
      autoTitle: caption.autoTitle === true,
      subtitle: text(caption.subtitle, 200),
    },
  };
}

/** Marks may hang over the edge of the picture, but not be lost far outside of it. */
const place = (value: unknown, fallback = 0.5) => number(value, fallback, -2, 3);
const extent = (value: unknown) => number(value, 0.1, 0, 4);

export function sanitizeAnnotation(raw: unknown): Annotation | null {
  if (!isRecord(raw) || typeof raw.type !== "string" || !Object.hasOwn(toolLabels, raw.type)) return null;
  const type = raw.type as AnnotationType;
  const base = { id: text(raw.id, 60) || newId(), color: isHexColor(raw.color) ? raw.color : "#e8344a" };
  const box = { x: place(raw.x), y: place(raw.y), w: extent(raw.w), h: extent(raw.h) };
  switch (type) {
    case "arrow":
      return { ...base, type, x1: place(raw.x1), y1: place(raw.y1), x2: place(raw.x2), y2: place(raw.y2), width: number(raw.width, 6, 0.2, 200) };
    case "rect":
    case "ellipse":
      return { ...base, type, ...box, width: number(raw.width, 5, 0.2, 200), fill: raw.fill === true };
    case "highlight":
      return { ...base, type, ...box };
    case "blur":
    case "pixelate":
    case "cover":
      return { ...base, type, ...box, strength: number(raw.strength, 14, 1, 400) };
    case "spotlight":
      return { ...base, type, ...box, strength: number(raw.strength, 60, 0, 100), round: raw.round === true };
    case "magnifier":
      return { ...base, type, x: box.x, y: box.y, sx: place(raw.sx), sy: place(raw.sy), size: number(raw.size, 220, 10, 4000), zoom: number(raw.zoom, 2.5, 1, 12) };
    case "text":
      return { ...base, type, x: box.x, y: box.y, text: text(raw.text, 300), autoText: raw.autoText === true, size: number(raw.size, 30, 1, 2000), bg: raw.bg !== false };
    case "step":
      return { ...base, type, x: box.x, y: box.y, n: Math.round(number(raw.n, 1, 0, 999)), size: number(raw.size, 46, 1, 2000) };
  }
}

export function sanitizeCrop(raw: unknown): Rect | null {
  if (!isRecord(raw)) return null;
  const x = number(raw.x, 0, 0, 1);
  const y = number(raw.y, 0, 0, 1);
  const w = number(raw.w, 1, 0, 1 - x);
  const h = number(raw.h, 1, 0, 1 - y);
  return w > 0 && h > 0 ? { x, y, w, h } : null;
}

const sampleIds: readonly SampleId[] = ["dashboard", "mobile", "code"];

/** Rebuilds a project from untrusted data. `picture` finds the picture that a stored source names. */
export function sanitizeProject(raw: unknown, picture: (source: Loose) => Blob | null): Project | null {
  if (!isRecord(raw) || !Array.isArray(raw.shots)) return null;
  const taken = new Set<string>();
  const shots: Shot[] = [];
  for (const entry of raw.shots.slice(0, MAX_SHOTS)) {
    if (!isRecord(entry) || !isRecord(entry.source)) continue;
    const sample = entry.source.kind === "sample" ? sampleIds.find((id) => id === (entry.source as Loose).id) : undefined;
    const blob = sample ? null : picture(entry.source);
    if (!sample && !blob) continue;
    let id = text(entry.id, 60) || newId();
    if (taken.has(id)) id = newId();
    taken.add(id);
    const label = oneOf(entry.label, ["Pasted screenshot", "Screenshot", ""] as const, "");
    shots.push({
      id,
      name: text(entry.name, 120, "screenshot"),
      ...(label ? { label } : {}),
      source: sample ? { kind: "sample", id: sample } : { kind: "file", blob: blob as Blob },
      crop: sanitizeCrop(entry.crop),
      annotations: Array.isArray(entry.annotations) ? entry.annotations.slice(0, 400).flatMap((mark) => sanitizeAnnotation(mark) ?? []) : [],
    });
  }
  if (!shots.length) return null;
  const backdrop = isRecord(raw.backdrop) ? picture(raw.backdrop) : null;
  return {
    look: sanitizeLook(raw.look),
    backdrop: backdrop ? { blob: backdrop, name: text((raw.backdrop as Loose).name, 120, "backdrop") } : null,
    shots,
    current: shots.some((shot) => shot.id === raw.current) ? (raw.current as string) : shots[0].id,
  };
}

const endings: Record<string, string> = { "image/png": "png", "image/jpeg": "jpg", "image/webp": "webp", "image/gif": "gif", "image/bmp": "bmp", "image/avif": "avif", "image/svg+xml": "svg" };
const typeOf = (file: string) => Object.entries(endings).find(([, ending]) => file.toLowerCase().endsWith(`.${ending}`))?.[0] ?? "";

export async function packProject(project: Project): Promise<Blob> {
  const pictures: ZipEntry[] = [];
  const store = (blob: Blob, stem: string) => {
    const file = `pictures/${stem}.${endings[blob.type] ?? "png"}`;
    pictures.push({ name: file, data: blob });
    return file;
  };
  const document = {
    format: FORMAT,
    version: VERSION,
    look: project.look,
    backdrop: project.backdrop ? { file: store(project.backdrop.blob, "backdrop"), name: project.backdrop.name } : null,
    current: project.current,
    shots: project.shots.map((shot, i) => ({ ...shot, source: shot.source.kind === "sample" ? shot.source : { kind: "file", file: store(shot.source.blob, String(i + 1).padStart(2, "0")) } })),
  };
  const json = new TextEncoder().encode(`${JSON.stringify(document, null, 1)}\n`);
  return writeZip([{ name: "project.json", data: json }, ...pictures]);
}

export async function unpackProject(file: Blob): Promise<Project> {
  const files = await readZip(file).catch(() => []);
  const json = files.find((entry) => entry.name === "project.json");
  let raw: unknown = null;
  try {
    raw = json ? JSON.parse(new TextDecoder().decode(json.data)) : null;
  } catch {
    raw = null;
  }
  if (!isRecord(raw) || raw.format !== FORMAT) throw new Error("That is not a ShotFrame project, or the file is damaged.");
  if (typeof raw.version === "number" && raw.version > VERSION) throw new Error("This project was saved by a newer version of ShotFrame. Reload the page and try again.");
  const project = sanitizeProject(raw, (source) => {
    const entry = files.find((one) => one.name === source.file);
    return entry ? new Blob([entry.data], { type: typeOf(entry.name) }) : null;
  });
  if (!project) throw new Error("There is no screenshot in that project.");
  return project;
}
