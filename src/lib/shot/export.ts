import { MAX_EXPORT_PIXELS } from "./defaults";
import { computeLayout } from "./geometry";
import { release, renderScene } from "./render";
import type { Assets, Doc } from "./types";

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
  return width * height > MAX_EXPORT_PIXELS || width > 16000 || height > 16000;
}

function toBlob(canvas: HTMLCanvasElement, mime: string, quality: number): Promise<Blob | null> {
  return new Promise((resolve) => canvas.toBlob(resolve, mime, quality));
}

export type ExportResult = { blob: Blob; width: number; height: number; format: ExportFormat };

/** Renders the document with the same code as the preview and encodes it. */
export async function exportImage(doc: Doc, assets: Assets, options: ExportOptions): Promise<ExportResult> {
  if (exportTooLarge(doc, assets, options.scale)) {
    throw new Error("That export is too large for the browser. Choose a smaller scale or canvas size.");
  }
  const canvas = document.createElement("canvas");
  renderScene(canvas, doc, assets, options.scale, { matte: options.format === "jpeg" ? "#ffffff" : undefined });
  let format = options.format;
  let blob = await toBlob(canvas, formatInfo[format].mime, options.quality);
  if (blob && blob.type !== formatInfo[format].mime) {
    // The browser cannot encode this format and quietly fell back to PNG.
    format = "png";
  }
  if (!blob) {
    format = "png";
    blob = await toBlob(canvas, "image/png", 1);
  }
  if (!blob) throw new Error("The browser could not encode the image.");
  const result = { blob, width: canvas.width, height: canvas.height, format };
  release(canvas);
  return result;
}
