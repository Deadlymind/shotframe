/**
 * The document model. Everything in a `Doc` is plain JSON, so history snapshots and saved
 * presets are just copies. Images live outside the document (see `Assets`).
 */

export type BackgroundKind = "solid" | "gradient" | "mesh" | "pattern" | "image" | "transparent";
export type PatternId = "dots" | "grid" | "lines" | "cross" | "waves" | "checks";

export type Background = {
  kind: BackgroundKind;
  /** Solid colour. Also the fallback behind an image background that has not been added. */
  color: string;
  gradient: { stops: string[]; angle: number };
  meshId: string;
  pattern: { id: PatternId; bg: string; fg: string; scale: number };
  /** Blur (in canvas units) and dimming (0 to 100) for an uploaded background image. */
  imageBlur: number;
  imageDim: number;
};

export type FrameKind = "none" | "moulding" | "browser" | "window" | "phone" | "tablet" | "laptop";

export type Frame = {
  kind: FrameKind;
  theme: "light" | "dark";
  /** What the picture frame is painted with. */
  paint: string;
  /** Text in the browser frame's address bar. */
  url: string;
  /** Text in the desktop window's title bar. */
  title: string;
  autoTitle?: boolean;
};

export type LayoutSettings = {
  /** Space around the screenshot, as a percentage of the canvas's shorter side. */
  padding: number;
  /** Space between the screenshot and its frame, in canvas units. In a picture frame this is the mat. */
  inset: number;
  /** "auto" samples the edge colour of the screenshot. */
  insetColor: string;
  radius: number;
  /** Percentage of the size that fits the canvas. */
  scale: number;
  /** Offset from the centre, as a percentage of the canvas size. */
  x: number;
  y: number;
  rotate: number;
  tiltX: number;
  tiltY: number;
  /** 0 (flat, far camera) to 100 (strong, close camera). */
  perspective: number;
};

export type ShadowPresetId = "none" | "subtle" | "soft" | "medium" | "strong" | "floating" | "hard";

export type Shadow = {
  preset: ShadowPresetId | "custom";
  /** Used by the custom shadow, in canvas units. */
  color: string;
  opacity: number;
  blur: number;
  x: number;
  y: number;
};

export type Border = { width: number; color: string; opacity: number };

export type CanvasSettings = {
  /** "fit" sizes the canvas around the screenshot at its natural resolution. */
  mode: "preset" | "custom" | "fit";
  presetId: string;
  width: number;
  height: number;
};

export type FontId = "wide" | "sans" | "serif" | "mono" | "rounded";

export type Caption = {
  enabled: boolean;
  position: "top" | "bottom";
  title: string;
  autoTitle?: boolean;
  subtitle: string;
  size: number;
  color: string;
  /** Until somebody picks a colour, one that cannot be read on the backdrop gives way to one that can. */
  autoColor: boolean;
  align: "left" | "center" | "right";
  font: FontId;
};

export type WatermarkPosition = "tl" | "tc" | "tr" | "bl" | "bc" | "br";

export type Watermark = {
  enabled: boolean;
  text: string;
  autoText?: boolean;
  position: WatermarkPosition;
  size: number;
  opacity: number;
  color: string;
  autoColor: boolean;
};

/**
 * Annotations are stored relative to the screenshot: positions are fractions of its width and
 * height (0 to 1), and sizes are in "annotation units" that scale with the screenshot, so they
 * survive swapping the image.
 */
type AnnBase = { id: string; color: string };
export type ArrowAnn = AnnBase & { type: "arrow"; x1: number; y1: number; x2: number; y2: number; width: number };
export type ShapeAnn = AnnBase & { type: "rect" | "ellipse"; x: number; y: number; w: number; h: number; width: number; fill: boolean };
export type HighlightAnn = AnnBase & { type: "highlight"; x: number; y: number; w: number; h: number };
/** "cover" paints the area in one solid colour; the other two are computed from the pixels they hide. */
export type RedactAnn = AnnBase & { type: "blur" | "pixelate" | "cover"; x: number; y: number; w: number; h: number; strength: number };
/** Dims everything outside the area. `strength` is how much, in percent. */
export type SpotlightAnn = AnnBase & { type: "spotlight"; x: number; y: number; w: number; h: number; strength: number; round: boolean };
/** A lens at x, y that shows what is at sx, sy, enlarged. `size` is its diameter. */
export type MagnifierAnn = AnnBase & { type: "magnifier"; x: number; y: number; sx: number; sy: number; size: number; zoom: number };
export type TextAnn = AnnBase & { type: "text"; x: number; y: number; text: string; autoText?: boolean; size: number; bg: boolean };
export type StepAnn = AnnBase & { type: "step"; x: number; y: number; n: number; size: number };

export type Annotation = ArrowAnn | ShapeAnn | HighlightAnn | RedactAnn | SpotlightAnn | MagnifierAnn | TextAnn | StepAnn;
export type AnnotationType = Annotation["type"];
export type BoxAnn = ShapeAnn | HighlightAnn | RedactAnn | SpotlightAnn;
export type Tool = "select" | AnnotationType;

export type Doc = {
  canvas: CanvasSettings;
  background: Background;
  frame: Frame;
  layout: LayoutSettings;
  shadow: Shadow;
  border: Border;
  caption: Caption;
  watermark: Watermark;
  annotations: Annotation[];
};

/** Everything but the marks: what several screenshots on the bench have in common. */
export type Look = Omit<Doc, "annotations">;

/** The part of a document that a style preset stores. */
export type Style = Pick<Doc, "canvas" | "background" | "frame" | "layout" | "shadow" | "border" | "watermark"> & {
  caption: Omit<Caption, "title" | "subtitle" | "enabled" | "autoTitle">;
};

export type StylePreset = { id: string; name: string; builtIn?: boolean; style: Style };

export type SampleId = "dashboard" | "mobile" | "code";
export type ShotLabel = "Pasted screenshot" | "Screenshot";

/** One screenshot on the bench. The picture stays as it came in; the crop and the marks are kept next to it. */
export type Shot = {
  id: string;
  name: string;
  /** Only names given by the app have a translation. */
  label?: ShotLabel;
  source: { kind: "sample"; id: SampleId } | { kind: "file"; blob: Blob };
  /** The part that is used, as fractions of the whole picture. */
  crop: Rect | null;
  annotations: Annotation[];
};

/** What the editor works on, what the draft keeps and what a project file holds. */
export type Project = {
  look: Look;
  backdrop: { blob: Blob; name: string } | null;
  shots: Shot[];
  /** The id of the screenshot on the wall. */
  current: string;
};

/** A decoded picture, held as a canvas so it can be drawn and sampled synchronously. */
export type ShotImage = {
  source: HTMLCanvasElement;
  width: number;
  height: number;
  name: string;
  /** Average colour of the outer edge, used for the automatic inset colour. */
  edgeColor: string;
  /** Changes whenever the pixels change; used as a cache key. */
  version: number;
};

export type Assets = { image: ShotImage | null; bgImage: ShotImage | null };

export type Rect = { x: number; y: number; w: number; h: number };
export type Point = { x: number; y: number };
