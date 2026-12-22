import { draws } from "./canvas";
import { rgbToHex } from "./color";
import { cropPixels } from "./crop";
import { keptSize, MAX_IMAGE_PIXELS, sizedSvg } from "./intake";
import { paletteOf, type Swatch } from "./palette";
import { trimmedRect } from "./trim";
import type { Rect, ShotImage } from "./types";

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
  // Where the browser cannot draw that many pixels, on some phones for example, it is asked for fewer.
  for (let most = MAX_IMAGE_PIXELS; most > 2_000_000; most /= 2.5) {
    const size = keptSize({ width, height }, most);
    const canvas = document.createElement("canvas");
    canvas.width = size.width;
    canvas.height = size.height;
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    if (!ctx || !draws(ctx)) continue;
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(source, 0, 0, canvas.width, canvas.height);
    return { canvas, reduced: size.reduced };
  }
  throw new Error("This browser could not create a canvas.");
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

/**
 * A copy of the picture that belongs to the app. A file from the disk can no longer be read once it has
 * been moved or saved again, and undo may ask for it much later.
 */
export async function ownCopy(file: File): Promise<Blob> {
  if (file.size > MAX_FILE_BYTES) throw new Error("That image is larger than 60 MB.");
  const type = file.type || (/\.svg$/i.test(file.name) ? "image/svg+xml" : "");
  return new Blob([await file.arrayBuffer()], { type });
}

/** The file name without its ending. */
export const stemOf = (name: string): string => name.replace(/\.[a-z0-9]+$/i, "").trim();

/** Decodes a picture entirely in the browser. Nothing is uploaded. */
export async function loadImage(source: Blob, name: string): Promise<{ image: ShotImage; reduced: boolean }> {
  if (source.size > MAX_FILE_BYTES) throw new Error("That image is larger than 60 MB.");
  // Some systems hand over SVG files without a type, and an image element only draws them with one.
  const drawing = source.type === "image/svg+xml" || (!source.type && /\.svg$/i.test(name));
  let result: { canvas: HTMLCanvasElement; reduced: boolean } | null = null;
  if (typeof createImageBitmap === "function" && !drawing) {
    try {
      const bitmap = await createImageBitmap(source);
      result = toCanvas(bitmap, bitmap.width, bitmap.height);
      bitmap.close();
    } catch {
      result = null;
    }
  }
  if (!result) {
    const sized = drawing ? sizedSvg(await source.text()) : null;
    const img = await decodeWithElement(drawing ? new Blob([sized?.svg ?? source], { type: "image/svg+xml" }) : source);
    result = toCanvas(img, sized?.width ?? (img.naturalWidth || 1200), sized?.height ?? (img.naturalHeight || 800));
  }
  return { image: imageFromCanvas(result.canvas, stemOf(name) || "screenshot"), reduced: result.reduced };
}

/** The part of a picture that a crop keeps. The original stays untouched. */
export function croppedImage(image: ShotImage, crop: Rect | null): ShotImage {
  if (!crop) return image;
  const { x, y, w, h } = cropPixels(image, crop);
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  canvas.getContext("2d", { willReadFrequently: true })?.drawImage(image.source, x, y, w, h, 0, 0, w, h);
  return imageFromCanvas(canvas, image.name);
}

/** A small copy, no larger than `side` on its longer side. */
export function reducedImage(image: ShotImage, side: number): ShotImage {
  const ratio = side / Math.max(image.width, image.height);
  if (ratio >= 1) return image;
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(image.width * ratio));
  canvas.height = Math.max(1, Math.round(image.height * ratio));
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (ctx) {
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(image.source, 0, 0, canvas.width, canvas.height);
  }
  return imageFromCanvas(canvas, image.name);
}

/** The main colours of a picture, measured on a small copy. */
export function measurePalette(image: ShotImage): Swatch[] {
  const small = document.createElement("canvas");
  const ratio = Math.min(1, 180 / Math.max(image.width, image.height));
  small.width = Math.max(1, Math.round(image.width * ratio));
  small.height = Math.max(1, Math.round(image.height * ratio));
  const ctx = small.getContext("2d", { willReadFrequently: true });
  if (!ctx) return [];
  // Without smoothing every pixel keeps a colour that is really in the picture.
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(image.source, 0, 0, small.width, small.height);
  return paletteOf(ctx.getImageData(0, 0, small.width, small.height).data);
}

/** The crop that takes away borders of one plain colour, or null when there are none. */
export function findTrim(image: ShotImage): Rect | null {
  const ctx = image.source.getContext("2d", { willReadFrequently: true });
  return ctx ? trimmedRect((x, y, w, h) => ctx.getImageData(x, y, w, h).data, image.width, image.height) : null;
}
