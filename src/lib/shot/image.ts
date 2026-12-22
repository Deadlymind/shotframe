import { rgbToHex } from "./color";
import type { ShotImage } from "./types";

/** Pictures larger than this on their longer side are scaled down when they are added. */
export const MAX_IMAGE_SIDE = 6000;
export const MAX_FILE_BYTES = 60 * 1024 * 1024;

let versionCounter = 0;

function edgeColor(canvas: HTMLCanvasElement): string {
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) return "#ffffff";
  const { width: w, height: h } = canvas;
  let r = 0;
  let g = 0;
  let b = 0;
  let total = 0;
  const add = (data: Uint8ClampedArray) => {
    const step = Math.max(1, Math.floor(data.length / 4 / 200)) * 4;
    for (let i = 0; i < data.length; i += step) {
      const a = data[i + 3] / 255;
      r += data[i] * a;
      g += data[i + 1] * a;
      b += data[i + 2] * a;
      total += a;
    }
  };
  try {
    add(ctx.getImageData(0, 0, w, 1).data);
    add(ctx.getImageData(0, h - 1, w, 1).data);
    add(ctx.getImageData(0, 0, 1, h).data);
    add(ctx.getImageData(w - 1, 0, 1, h).data);
  } catch {
    return "#ffffff";
  }
  return total < 1 ? "#ffffff" : rgbToHex(r / total, g / total, b / total);
}

export function imageFromCanvas(canvas: HTMLCanvasElement, name: string): ShotImage {
  versionCounter += 1;
  return { source: canvas, width: canvas.width, height: canvas.height, name, edgeColor: edgeColor(canvas), version: versionCounter };
}

function toCanvas(source: CanvasImageSource, width: number, height: number): { canvas: HTMLCanvasElement; reduced: boolean } {
  const ratio = Math.min(1, MAX_IMAGE_SIDE / Math.max(width, height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(width * ratio));
  canvas.height = Math.max(1, Math.round(height * ratio));
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) throw new Error("This browser could not create a canvas.");
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(source, 0, 0, canvas.width, canvas.height);
  return { canvas, reduced: ratio < 1 };
}

function decodeWithElement(blob: Blob): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(blob);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("That file could not be read as an image."));
    };
    img.src = url;
  });
}

export function isImageFile(file: File): boolean {
  return file.type.startsWith("image/") || /\.(png|jpe?g|webp|gif|bmp|avif|svg)$/i.test(file.name);
}

/** Decodes a picture entirely in the browser. Nothing is uploaded. */
export async function loadImage(blob: Blob, name: string): Promise<{ image: ShotImage; reduced: boolean }> {
  if (blob.size > MAX_FILE_BYTES) throw new Error("That image is larger than 60 MB.");
  let result: { canvas: HTMLCanvasElement; reduced: boolean } | null = null;
  if (typeof createImageBitmap === "function" && blob.type !== "image/svg+xml") {
    try {
      const bitmap = await createImageBitmap(blob);
      result = toCanvas(bitmap, bitmap.width, bitmap.height);
      bitmap.close();
    } catch {
      result = null;
    }
  }
  if (!result) {
    const img = await decodeWithElement(blob);
    const w = img.naturalWidth || 1200;
    const h = img.naturalHeight || 800;
    result = toCanvas(img, w, h);
  }
  const clean = name.replace(/\.[a-z0-9]+$/i, "");
  const image = imageFromCanvas(result.canvas, clean || "screenshot");
  if (!clean) image.generatedLabel = "Screenshot";
  return { image, reduced: result.reduced };
}
