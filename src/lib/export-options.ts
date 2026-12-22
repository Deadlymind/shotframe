import { canvasPresets, type CanvasPreset } from "./shot/defaults";
import { formatInfo, type ExportFormat, type ExportOptions } from "./shot/export";
import type { CanvasSettings } from "./shot/types";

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

/** The canvases to draw, in the order of the list. Null is the one on the wall. */
export function canvasesOf(sizes: readonly string[]): (CanvasPreset | null)[] {
  return [...(sizes.includes(AS_SET) ? [null] : []), ...sizesToPick.filter(({ id }) => sizes.includes(id))];
}

export const settingsOf = ({ id, width, height }: CanvasPreset): CanvasSettings => ({ mode: "preset", presetId: id, width, height });
