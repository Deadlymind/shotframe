import { canvasPresets, type CanvasPreset } from "./shot/defaults";
import { exportSize, exportTooLarge, formatInfo, type ExportFormat, type ExportOptions } from "./shot/export";
import { graphemes } from "./shot/text";
import type { Assets, CanvasSettings, Doc } from "./shot/types";

const STORAGE_KEY = "shotframe:export:v1";

export const firstOptions: ExportOptions = { format: "png", scale: 2, quality: 0.92 };
export const scales = [1, 2, 3] as const;
export const formats = Object.keys(formatInfo) as ExportFormat[];

const isFormat = (value: unknown): value is ExportFormat => formats.some((format) => format === value);

/** Reads what a browser has kept, and falls back to the defaults for everything that makes no sense. */
export function readOptions(kept: string | null): ExportOptions {
  let raw: unknown = null;
  try {
    raw = kept === null ? null : JSON.parse(kept);
  } catch {
    // Something else has written there.
  }
  const { format, scale, quality } = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  return {
    format: isFormat(format) ? format : firstOptions.format,
    scale: scales.some((one) => one === scale) ? (scale as number) : firstOptions.scale,
    quality: typeof quality === "number" && quality >= 0.4 && quality <= 1 ? quality : firstOptions.quality,
  };
}

export function loadOptions(): ExportOptions {
  try {
    return readOptions(localStorage.getItem(STORAGE_KEY));
  } catch {
    return firstOptions;
  }
}

export function keepOptions(options: ExportOptions): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(options));
  } catch {
    // Without storage they last until the page is closed.
  }
}

/** Stands for the canvas the picture has on the wall. */
export const AS_SET = "as-set";
export const sizesToPick: CanvasPreset[] = canvasPresets.filter(({ group }) => group === "social");

/** Ticks or unticks a size. One of them always stays. */
export function toggled(sizes: readonly string[], id: string): string[] {
  if (!sizes.includes(id)) return [...sizes, id];
  const left = sizes.filter((one) => one !== id);
  return left.length ? left : [AS_SET];
}

const settingsOf = ({ id, width, height }: CanvasPreset): CanvasSettings => ({ mode: "preset", presetId: id, width, height });

/** The same picture on one of the canvases in the list. Null is the one it has on the wall. */
export const onCanvas = (doc: Doc, canvas: CanvasPreset | null): Doc => (canvas ? { ...doc, canvas: settingsOf(canvas) } : doc);

/** One line of the list: a canvas, the pixels of its file at the chosen scale, and whether a browser can write that many. */
export type Choice = { id: string; label: string; canvas: CanvasPreset | null; width: number; height: number; tooLarge: boolean };

export function choicesFor(doc: Doc, assets: Assets, scale: number): Choice[] {
  return [null, ...sizesToPick].map((canvas) => {
    const picture = onCanvas(doc, canvas);
    return { id: canvas?.id ?? AS_SET, label: canvas?.label ?? "Current canvas", canvas, ...exportSize(picture, assets, scale), tooLarge: exportTooLarge(picture, assets, scale) };
  });
}

/** No file name gets longer than this, without its ending. */
const NAME_LENGTH = 80;

/** A name with something behind it that must not get lost. If both are too long together, the name gives way. */
export function nameWith(name: string, end: string): string {
  let short = "";
  for (const letter of graphemes(name)) {
    if (short.length + letter.length + end.length > NAME_LENGTH) break;
    short += letter;
  }
  return short.trimEnd() + end;
}
