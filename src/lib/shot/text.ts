import type { Doc } from "./types";

/**
 * Texts that the visitor has not touched yet are the app's own: they are kept in English and shown in the
 * language of the page, in the preview and in the file alike. `say` translates.
 */
export function localizedDoc(doc: Doc, say: (text: string) => string): Doc {
  return {
    ...doc,
    frame: doc.frame.autoTitle ? { ...doc.frame, title: say(doc.frame.title) } : doc.frame,
    caption: doc.caption.autoTitle ? { ...doc.caption, title: say(doc.caption.title) } : doc.caption,
    watermark: doc.watermark.autoText ? { ...doc.watermark, text: say(doc.watermark.text) } : doc.watermark,
    annotations: doc.annotations.map((a) => (a.type === "text" && a.autoText ? { ...a, text: say(a.text) } : a)),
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
