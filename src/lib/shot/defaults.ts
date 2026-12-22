import type { Annotation, AnnotationType, Doc, FontId, FrameKind, LayoutSettings, Look, ShadowPresetId, Style } from "./types";

export type CanvasPreset = { id: string; label: string; width: number; height: number; group: "ratio" | "social" };

export const canvasPresets: CanvasPreset[] = [
  { id: "16:9", label: "16:9", width: 1920, height: 1080, group: "ratio" },
  { id: "4:3", label: "4:3", width: 1600, height: 1200, group: "ratio" },
  { id: "3:2", label: "3:2", width: 1800, height: 1200, group: "ratio" },
  { id: "1:1", label: "1:1", width: 1080, height: 1080, group: "ratio" },
  { id: "4:5", label: "4:5", width: 1080, height: 1350, group: "ratio" },
  { id: "9:16", label: "9:16", width: 1080, height: 1920, group: "ratio" },
  { id: "og", label: "Link preview (Open Graph)", width: 1200, height: 630, group: "social" },
  { id: "post-wide", label: "Wide post", width: 1600, height: 900, group: "social" },
  { id: "post-square", label: "Square post", width: 1080, height: 1080, group: "social" },
  { id: "post-portrait", label: "Portrait post", width: 1080, height: 1350, group: "social" },
  { id: "story", label: "Story or short video", width: 1080, height: 1920, group: "social" },
  { id: "thumbnail", label: "Video thumbnail", width: 1280, height: 720, group: "social" },
  { id: "banner", label: "Profile banner (3:1)", width: 1500, height: 500, group: "social" },
  { id: "cover-wide", label: "Wide cover (4:1)", width: 1584, height: 396, group: "social" },
  { id: "cover-blog", label: "Blog cover", width: 1600, height: 840, group: "social" },
  { id: "gallery", label: "Product gallery", width: 1270, height: 760, group: "social" },
];

export const CANVAS_MIN = 200;
export const CANVAS_MAX = 4096;
/** Exports with more pixels than this, or with a longer side, are refused, to stay inside browser canvas limits. */
export const MAX_EXPORT_PIXELS = 64_000_000;
export const MAX_EXPORT_SIDE = 16_000;

export type ShadowLayer = { blur: number; x: number; y: number; opacity: number };

export const shadowPresets: { id: ShadowPresetId; label: string; layers: ShadowLayer[] }[] = [
  { id: "none", label: "None", layers: [] },
  { id: "subtle", label: "Subtle", layers: [{ blur: 14, x: 0, y: 5, opacity: 16 }] },
  { id: "soft", label: "Soft", layers: [{ blur: 44, x: 0, y: 18, opacity: 24 }] },
  {
    id: "medium",
    label: "Medium",
    layers: [
      { blur: 64, x: 0, y: 30, opacity: 32 },
      { blur: 9, x: 0, y: 3, opacity: 14 },
    ],
  },
  {
    id: "strong",
    label: "Strong",
    layers: [
      { blur: 96, x: 0, y: 46, opacity: 50 },
      { blur: 14, x: 0, y: 6, opacity: 22 },
    ],
  },
  { id: "floating", label: "Floating", layers: [{ blur: 110, x: 0, y: 96, opacity: 42 }] },
  { id: "hard", label: "Hard", layers: [{ blur: 0, x: 16, y: 16, opacity: 88 }] },
];

/** `face` is the weight and width that go in front of the size of a title. */
export const fonts: { id: FontId; label: string; stack: string; face?: string }[] = [
  { id: "wide", label: "Wide", stack: '"Mona Sans", "Arial Black", ui-sans-serif, system-ui, sans-serif', face: "800 expanded" },
  { id: "sans", label: "Sans", stack: 'ui-sans-serif, system-ui, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif' },
  { id: "rounded", label: "Rounded", stack: 'ui-rounded, "SF Pro Rounded", "Nunito", "Varela Round", "Segoe UI", system-ui, sans-serif' },
  { id: "serif", label: "Serif", stack: 'ui-serif, Georgia, Cambria, "Times New Roman", Times, serif' },
  { id: "mono", label: "Mono", stack: 'ui-monospace, "Cascadia Code", "SF Mono", Menlo, Consolas, "Liberation Mono", monospace' },
];

const fontOf = (id: FontId) => fonts.find((f) => f.id === id) ?? fonts[1];

export function fontStack(id: FontId): string {
  return '"Loadout Script", ' + fontOf(id).stack;
}

export function titleFace(id: FontId): string {
  return fontOf(id).face ?? "700";
}

export const annotationColors = ["#e8344a", "#ff7a3d", "#ffc93c", "#1f9d63", "#1c86f2", "#5b61e8", "#c63fd0", "#14153a", "#ffffff"];

/** The gallery wall: flat periwinkle, a white moulding and a mat. */
export const defaultStyle: Style = {
  canvas: { mode: "preset", presetId: "16:9", width: 1920, height: 1080 },
  background: {
    kind: "solid",
    color: "#8e9bff",
    gradient: { stops: ["#f0abfc", "#a78bfa", "#60a5fa"], angle: 135 },
    meshId: "aurora",
    pattern: { id: "dots", bg: "#e6e7fb", fg: "#8e9bff", scale: 100 },
    imageBlur: 12,
    imageDim: 0,
  },
  frame: { kind: "moulding", theme: "light", paint: "#ffffff", url: "example.com", title: "Untitled" },
  layout: {
    padding: 8,
    inset: 34,
    insetColor: "#f4f4ff",
    radius: 0,
    scale: 100,
    x: 0,
    y: 0,
    rotate: 0,
    tiltX: 0,
    tiltY: 0,
    perspective: 45,
  },
  shadow: { preset: "medium", color: "#14153a", opacity: 35, blur: 50, x: 0, y: 24 },
  border: { width: 0, color: "#ffffff", opacity: 60 },
  caption: { position: "top", size: 52, color: "#14153a", autoColor: true, align: "center", font: "wide" },
  watermark: { enabled: false, text: "Made with ShotFrame", position: "br", size: 16, opacity: 70, color: "#14153a", autoColor: true },
};

export function defaultLook(): Look {
  const s = structuredClone(defaultStyle);
  return {
    ...s,
    frame: { ...s.frame, autoTitle: true },
    watermark: { ...s.watermark, autoText: true },
    caption: { ...s.caption, enabled: false, title: "Your headline goes here", autoTitle: true, subtitle: "" },
  };
}

export function defaultDoc(): Doc {
  return { ...defaultLook(), annotations: [] };
}

/** Corner radius and mat a frame starts with. */
export const frameStart: Record<FrameKind, Pick<LayoutSettings, "radius" | "inset">> = {
  none: { radius: 16, inset: 0 },
  moulding: { radius: 0, inset: 34 },
  browser: { radius: 14, inset: 0 },
  window: { radius: 12, inset: 0 },
  phone: { radius: 44, inset: 0 },
  tablet: { radius: 22, inset: 0 },
  laptop: { radius: 8, inset: 0 },
};

/** Puts another frame on. The mat belongs to the picture frame: it comes and goes with it. */
export function withFrame<T extends Look>(look: T, kind: FrameKind): T {
  if (look.frame.kind === kind) return look;
  const start = frameStart[kind];
  const inset = kind === "moulding" ? look.layout.inset || start.inset : look.frame.kind === "moulding" ? 0 : look.layout.inset;
  return { ...look, frame: { ...look.frame, kind }, layout: { ...look.layout, radius: start.radius, inset } };
}

export function styleOf(doc: Look): Style {
  // A user preset is a snapshot. Store the visible strings, never editor-only flags.
  const { position, size, color, autoColor, align, font } = doc.caption;
  const frame = { ...doc.frame };
  const watermark = { ...doc.watermark };
  delete frame.autoTitle;
  delete watermark.autoText;
  return structuredClone({
    canvas: doc.canvas,
    background: doc.background,
    frame,
    layout: doc.layout,
    shadow: doc.shadow,
    border: doc.border,
    watermark,
    caption: { position, size, color, autoColor, align, font },
  });
}

/** Applies a style to a document, keeping its annotations, caption text and frame text. */
export function applyStyle<T extends Look>(doc: T, style: Style, builtIn = style === defaultStyle): T {
  const s = structuredClone(style);
  const usePresetTitle = doc.frame.autoTitle && !builtIn;
  const usePresetWatermark = !doc.watermark.enabled && s.watermark.enabled;
  return {
    ...doc,
    canvas: s.canvas,
    background: s.background,
    // The document's own address and title win; while they are still the defaults, the style's are used.
    frame: {
      ...s.frame,
      url: doc.frame.url !== defaultStyle.frame.url ? doc.frame.url : s.frame.url,
      title: usePresetTitle ? s.frame.title : doc.frame.title,
      autoTitle: usePresetTitle ? false : doc.frame.autoTitle,
    },
    layout: s.layout,
    shadow: s.shadow,
    border: s.border,
    // When the style is what turns the watermark on, it brings its own text: a saved "acme.dev" used to
    // come back as the default "Made with ShotFrame".
    watermark: {
      ...s.watermark,
      text: usePresetWatermark ? s.watermark.text : doc.watermark.text,
      autoText: usePresetWatermark ? false : doc.watermark.autoText,
      enabled: doc.watermark.enabled || s.watermark.enabled,
    },
    caption: { ...doc.caption, ...s.caption },
  };
}

let idCounter = 0;
export function newId(): string {
  idCounter += 1;
  return `a${Date.now().toString(36)}${idCounter.toString(36)}`;
}

export const toolLabels: Record<AnnotationType, string> = {
  arrow: "Arrow",
  rect: "Rectangle",
  ellipse: "Ellipse",
  text: "Text",
  step: "Step marker",
  highlight: "Highlighter",
  blur: "Blur",
  pixelate: "Pixelate",
  cover: "Cover",
  spotlight: "Spotlight",
  magnifier: "Magnifier",
};

/** A new annotation of the given type, anchored at a point (fractions of the screenshot). */
export function createAnnotation(type: AnnotationType, x: number, y: number, color: string, existing: Annotation[]): Annotation {
  const id = newId();
  switch (type) {
    case "arrow":
      return { id, type, color, x1: x, y1: y, x2: x, y2: y, width: 6 };
    case "rect":
    case "ellipse":
      return { id, type, color, x, y, w: 0, h: 0, width: 5, fill: false };
    case "highlight":
      return { id, type, color: "#ffd84d", x, y, w: 0, h: 0 };
    case "blur":
      return { id, type, color, x, y, w: 0, h: 0, strength: 14 };
    case "pixelate":
      return { id, type, color, x, y, w: 0, h: 0, strength: 14 };
    case "cover":
      return { id, type, color: "#14153a", x, y, w: 0, h: 0, strength: 14 };
    case "spotlight":
      return { id, type, color, x, y, w: 0, h: 0, strength: 60, round: false };
    case "magnifier":
      return { id, type, color, x, y, sx: x, sy: y, size: 220, zoom: 2.5 };
    case "text":
      return { id, type, color, x, y, text: "Label", autoText: true, size: 30, bg: true };
    case "step": {
      const n = existing.reduce((max, a) => (a.type === "step" ? Math.max(max, a.n) : max), 0) + 1;
      return { id, type, color, x, y, n, size: 46 };
    }
  }
}
