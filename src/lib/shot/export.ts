import { picture } from "../../kit/picture";
import { draws } from "./canvas";
import { MAX_EXPORT_PIXELS, MAX_EXPORT_SIDE } from "./defaults";
import { computeLayout } from "./geometry";
import { release, renderScene } from "./render";
import type { Assets, Doc } from "./types";

export const TOO_LARGE = "That export is too large for the browser. Choose a smaller scale or canvas size.";

export type ExportFormat = "png" | "jpeg" | "webp";
export type ExportOptions = { format: ExportFormat; scale: number; quality: number };

export const formatInfo: Record<ExportFormat, { label: string; mime: string; ext: string }> = {
  png: { label: "PNG", mime: "image/png", ext: "png" },
  jpeg: { label: "JPEG", mime: "image/jpeg", ext: "jpg" },
  webp: { label: "WebP", mime: "image/webp", ext: "webp" },
};

export function exportSize(doc: Doc, assets: Assets, scale: number): { width: number; height: number } {
  const layout = computeLayout(doc, assets.image);
  return { width: Math.round(layout.W * scale), height: Math.round(layout.H * scale) };
}

export function exportTooLarge(doc: Doc, assets: Assets, scale: number): boolean {
  const { width, height } = exportSize(doc, assets, scale);
  return width * height > MAX_EXPORT_PIXELS || Math.max(width, height) > MAX_EXPORT_SIDE;
}

/** After a moment the kit packs a picture a second time, at once. With more pixels than this that takes too much memory. */
const HANDY = 12_000_000;

/** The canvas as a file, or null when the browser cannot pack it. */
export function encode(canvas: HTMLCanvasElement, mime: string, quality?: number): Promise<Blob | null> {
  if (canvas.width * canvas.height > HANDY) return new Promise((resolve) => canvas.toBlob(resolve, mime, quality));
  return picture(canvas, mime, quality).catch(() => null);
}

export type ExportResult = { blob: Blob; width: number; height: number; format: ExportFormat };

/** Renders the document with the same code as the preview and encodes it. */
export async function exportImage(doc: Doc, assets: Assets, options: ExportOptions): Promise<ExportResult> {
  if (exportTooLarge(doc, assets, options.scale)) throw new Error(TOO_LARGE);
  const canvas = document.createElement("canvas");
  Object.assign(canvas, exportSize(doc, assets, options.scale));
  const ctx = canvas.getContext("2d");
  // An empty file would be worse than none.
  if (!ctx || !draws(ctx)) throw new Error(TOO_LARGE);
  renderScene(canvas, doc, assets, options.scale, { matte: options.format === "jpeg" ? "#ffffff" : undefined });
  let format = options.format;
  let blob = await encode(canvas, formatInfo[format].mime, options.quality);
  if (blob && blob.type !== formatInfo[format].mime) {
    // The browser cannot encode this format and quietly fell back to PNG.
    format = "png";
  }
  if (!blob) {
    format = "png";
    blob = await encode(canvas, "image/png");
  }
  if (!blob) throw new Error(TOO_LARGE);
  const result = { blob, width: canvas.width, height: canvas.height, format };
  release(canvas);
  return result;
}
