import type { Doc } from "./types";

export type CanvasLabels = { lang: string; revision: number; windowTitle: string; headline: string; watermark: string; label: string };

/** Resolve untouched defaults for both the preview and export without mutating undo history. */
export function localizedDoc(doc: Doc, labels: CanvasLabels): Doc {
  return {
    ...doc,
    frame: doc.frame.autoTitle ? { ...doc.frame, title: labels.windowTitle } : doc.frame,
    caption: doc.caption.autoTitle ? { ...doc.caption, title: labels.headline } : doc.caption,
    watermark: doc.watermark.autoText ? { ...doc.watermark, text: labels.watermark } : doc.watermark,
    annotations: doc.annotations.map((a) => a.type === "text" && a.autoText ? { ...a, text: labels.label } : a),
  };
}

/** User-authored text may use a different script from the editor. */
export function textDirection(value: string): "ltr" | "rtl" {
  const first = value.match(/\p{Letter}/u)?.[0] ?? "";
  return /[\u0590-\u08ff\ufb1d-\ufdff\ufe70-\ufeff]/u.test(first) ? "rtl" : "ltr";
}

export function graphemes(text: string): string[] {
  if (typeof Intl.Segmenter === "undefined") return Array.from(text);
  return Array.from(new Intl.Segmenter().segment(text), (part) => part.segment);
}
