import { MAX_EXPORT_PIXELS } from "./defaults";
import { computeLayout } from "./geometry";
import { renderScene } from "./render";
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
  canvas.width = 1;
  canvas.height = 1;
  return result;
}

export function exportFileName(base: string, result: { width: number; height: number; format: ExportFormat }): string {
  const safe = base.replace(/[^a-z0-9-_]+/gi, "-").replace(/^-+|-+$/g, "").toLowerCase() || "screenshot";
  return `${safe}-shotframe-${result.width}x${result.height}.${formatInfo[result.format].ext}`;
}

export function downloadBlob(blob: Blob, name: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

export function canCopyImages(): boolean {
  return typeof navigator !== "undefined" && !!navigator.clipboard && typeof ClipboardItem !== "undefined" && typeof navigator.clipboard.write === "function";
}

/** Copies a PNG to the clipboard. The clipboard only accepts PNG, so that is what is written. */
export async function copyImage(doc: Doc, assets: Assets, scale: number): Promise<ExportResult> {
  if (!canCopyImages()) throw new Error("This browser cannot copy images to the clipboard. Use Download instead.");
  const pending = exportImage(doc, assets, { format: "png", scale, quality: 1 });
  // Passing a promise keeps the write inside the click's user activation in every browser.
  try {
    await navigator.clipboard.write([new ClipboardItem({ "image/png": pending.then((r) => r.blob) })]);
  } catch (error) {
    // Surface an export problem as it is; anything else is the browser refusing the clipboard.
    await pending;
    if (error instanceof DOMException && error.name === "NotAllowedError") {
      throw new Error("The browser blocked clipboard access. Allow it for this site, or use Download instead.");
    }
    throw new Error("The image could not be copied to the clipboard. Use Download instead.");
  }
  return pending;
}
