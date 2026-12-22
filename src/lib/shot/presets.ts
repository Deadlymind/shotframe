import { isHexColor } from "./color";
import { applyStyle, CANVAS_MAX, CANVAS_MIN, defaultStyle, fonts, newId, shadowPresets } from "./defaults";
import { wornLook } from "./describe";
import { t } from "../../i18n";
import { fromClassic } from "../../kit/classic";
import { frameOptions } from "./frames";
import { patternPresets } from "./backgrounds";
import type { CanvasSettings, Look, Style, StylePreset } from "./types";

type DeepPartial<T> = { [K in keyof T]?: T[K] extends unknown[] ? T[K] : T[K] extends object ? DeepPartial<T[K]> : T[K] };

function merge<T>(base: T, over: DeepPartial<T> | undefined): T {
  if (over === undefined) return structuredClone(base);
  const out = structuredClone(base) as Record<string, unknown>;
  for (const [key, value] of Object.entries(over as Record<string, unknown>)) {
    const current = out[key];
    out[key] = current && typeof current === "object" && !Array.isArray(current) ? merge(current, value as DeepPartial<typeof current>) : value;
  }
  return out as T;
}

function builtIn(id: string, name: string, over: DeepPartial<Style>): StylePreset {
  return { id, name, builtIn: true, style: merge(defaultStyle, over) };
}

/** No mat: the screenshot fills its frame. */
const bare = { inset: 0, insetColor: "auto" };

export const builtInPresets: StylePreset[] = [
  builtIn("gallery", "Gallery wall", {}),
  builtIn("poster", "Poster", {
    background: { kind: "solid", color: "#ffc93c" },
    frame: { kind: "browser", theme: "light" },
    layout: { ...bare, radius: 0, padding: 9 },
    shadow: { preset: "hard", color: "#14153a" },
    border: { width: 3, color: "#14153a", opacity: 100 },
  }),
  builtIn("bottle-green", "Bottle green", {
    background: { kind: "solid", color: "#1f4d3a" },
    frame: { kind: "moulding", paint: "#c99a5f" },
    layout: { inset: 46, insetColor: "#f6f1e4", padding: 7 },
    shadow: { preset: "strong", color: "#03130c" },
    caption: { color: "#f6f1e4" },
    watermark: { color: "#f6f1e4" },
  }),
  builtIn("midnight-browser", "Midnight browser", {
    background: { kind: "mesh", meshId: "nebula" },
    frame: { kind: "browser", theme: "dark" },
    layout: { ...bare, radius: 14, padding: 8 },
    shadow: { preset: "strong", color: "#000000" },
    caption: { color: "#ffffff" },
    watermark: { color: "#ffffff" },
  }),
  builtIn("paper-desk", "Paper desk", {
    background: { kind: "pattern", pattern: { id: "dots", bg: "#efeade", fg: "#cbc1aa", scale: 90 } },
    frame: { kind: "window", theme: "light" },
    layout: { ...bare, radius: 12, padding: 10 },
    shadow: { preset: "soft", color: "#44403c" },
    border: { width: 1, color: "#a8a29e", opacity: 60 },
    caption: { color: "#292524", font: "serif" },
    watermark: { color: "#57534e" },
  }),
  builtIn("sunset-tilt", "Sunset tilt", {
    background: { kind: "gradient", gradient: { stops: ["#fde68a", "#fb923c", "#f43f5e"], angle: 135 } },
    frame: { kind: "none" },
    layout: { ...bare, radius: 18, padding: 10, scale: 92, rotate: -2, tiltX: 10, tiltY: -22, perspective: 55 },
    shadow: { preset: "floating", color: "#7c2d12" },
  }),
  builtIn("laptop-launch", "Laptop launch", {
    background: { kind: "gradient", gradient: { stops: ["#dff7ef", "#9fe3d6", "#62bfe0"], angle: 135 } },
    frame: { kind: "laptop", theme: "dark" },
    layout: { ...bare, radius: 8, padding: 8 },
    shadow: { preset: "soft", color: "#0b3a4a" },
    caption: { color: "#0f2f3a", font: "sans" },
    watermark: { color: "#0f3a48" },
  }),
  builtIn("blueprint", "Blueprint", {
    background: { kind: "pattern", pattern: { id: "grid", bg: "#173f8f", fg: "#3b66b8", scale: 110 } },
    frame: { kind: "browser", theme: "dark" },
    layout: { ...bare, radius: 12, padding: 9 },
    shadow: { preset: "strong", color: "#04122f" },
    border: { width: 1, color: "#a9c6ff", opacity: 55 },
    caption: { color: "#eaf1ff", font: "mono" },
    watermark: { color: "#eaf1ff" },
  }),
  builtIn("orchid", "Orchid", {
    background: { kind: "gradient", gradient: { stops: ["#f0abfc", "#a78bfa", "#60a5fa"], angle: 135 } },
    frame: { kind: "none" },
    layout: { ...bare, radius: 16, padding: 9 },
    shadow: { preset: "medium", color: "#2e1065" },
    caption: { font: "sans" },
  }),
  builtIn("black-lacquer", "Black lacquer", {
    background: { kind: "solid", color: "#d9dbea" },
    frame: { kind: "moulding", paint: "#1b1c2e" },
    layout: { inset: 64, insetColor: "#ffffff", padding: 7 },
    shadow: { preset: "medium", color: "#1b1c2e" },
  }),
  builtIn("pocket", "Pocket", {
    canvas: { mode: "preset", presetId: "4:5", width: 1080, height: 1350 },
    background: { kind: "mesh", meshId: "bloom" },
    frame: { kind: "phone", theme: "dark" },
    layout: { ...bare, radius: 44, padding: 9 },
    shadow: { preset: "medium", color: "#581c87" },
    caption: { color: "#3b0764", font: "rounded" },
    watermark: { color: "#581c87" },
  }),
  builtIn("cut-out", "Cut-out", {
    canvas: { mode: "fit" },
    background: { kind: "transparent" },
    frame: { kind: "none" },
    layout: { ...bare, radius: 14, padding: 7 },
    shadow: { preset: "soft", color: "#14153a" },
    caption: { font: "sans" },
  }),
];

/** The eight that hang along the skirting board of the home page. */
export const wallPresets: StylePreset[] = builtInPresets.slice(0, 8);

export const sameCanvas = (a: CanvasSettings, b: CanvasSettings): boolean => a.mode === b.mode && (a.mode === "fit" || (a.width === b.width && a.height === b.height));

/**
 * Puts on a look. A built-in one leaves the canvas alone once somebody has chosen a size by hand: trying on
 * frames must not undo that choice.
 */
export function wearing(look: Look, preset: StylePreset, own: readonly StylePreset[]): Look {
  const next = applyStyle(look, preset.style, preset.builtIn ?? false);
  const worn = wornLook(look, [...own, ...builtInPresets]);
  const byHand = !sameCanvas(look.canvas, (worn?.style ?? defaultStyle).canvas) && !sameCanvas(look.canvas, defaultStyle.canvas);
  return preset.builtIn && byHand ? { ...next, canvas: look.canvas } : next;
}

/** How many looks of their own a visitor can keep. */
export const MOST_LOOKS = 60;
const STORAGE_KEY = "shotframe:looks:v2";
/** Here the classic design keeps its presets. It does not know every frame and wall of this one, so this one only reads there. */
const CLASSIC_KEY = "shotframe:presets:v1";

function shaped<T>(base: T, raw: unknown): T {
  if (Array.isArray(base)) {
    const ok = Array.isArray(raw) && raw.length > 0 && raw.length <= 6 && raw.every((v) => typeof v === typeof base[0]);
    return (ok ? [...(raw as unknown[])] : [...base]) as T;
  }
  if (base && typeof base === "object") {
    const r = raw && typeof raw === "object" ? (raw as Record<string, unknown>) : {};
    const out: Record<string, unknown> = {};
    for (const key of Object.keys(base)) out[key] = shaped((base as Record<string, unknown>)[key], r[key]);
    return out as T;
  }
  if (typeof base === "number") return (typeof raw === "number" && Number.isFinite(raw) ? raw : base) as T;
  return (typeof raw === typeof base ? raw : base) as T;
}

export function oneOf<T extends string>(value: unknown, allowed: readonly T[], fallback: T): T {
  return (allowed as readonly unknown[]).includes(value) ? (value as T) : fallback;
}

const bounded = (value: number, low: number, high: number) => Math.min(high, Math.max(low, value));
const colorOr = (value: string, fallback: string) => (isHexColor(value) ? value : fallback);

/** Rebuilds a style from untrusted data (old saves, hand-edited storage) on top of the defaults. */
export function sanitizeStyle(raw: unknown): Style {
  const s = shaped(defaultStyle, raw);
  const base = defaultStyle;
  s.canvas.mode = oneOf(s.canvas.mode, ["preset", "custom", "fit"] as const, "preset");
  s.background.kind = oneOf(s.background.kind, ["solid", "gradient", "mesh", "pattern", "image", "transparent"] as const, "solid");
  s.background.pattern.id = oneOf(s.background.pattern.id, patternPresets.map((p) => p.id), "dots");
  s.frame.kind = oneOf(s.frame.kind, frameOptions.map((f) => f.id), "none");
  s.frame.theme = oneOf(s.frame.theme, ["light", "dark"] as const, "light");
  s.shadow.preset = oneOf(s.shadow.preset, [...shadowPresets.map((p) => p.id), "custom"] as const, "medium");
  s.caption.position = oneOf(s.caption.position, ["top", "bottom"] as const, "top");
  s.caption.align = oneOf(s.caption.align, ["left", "center", "right"] as const, "center");
  s.caption.font = oneOf(s.caption.font, fonts.map((f) => f.id), "sans");
  s.watermark.position = oneOf(s.watermark.position, ["tl", "tc", "tr", "bl", "bc", "br"] as const, "br");

  // Numbers far outside of what the controls allow would freeze the page or draw nothing at all.
  s.canvas.width = Math.round(bounded(s.canvas.width, CANVAS_MIN, CANVAS_MAX));
  s.canvas.height = Math.round(bounded(s.canvas.height, CANVAS_MIN, CANVAS_MAX));
  s.background.gradient.angle = bounded(s.background.gradient.angle, 0, 360);
  s.background.pattern.scale = bounded(s.background.pattern.scale, 40, 300);
  s.background.imageBlur = bounded(s.background.imageBlur, 0, 60);
  s.background.imageDim = bounded(s.background.imageDim, 0, 80);
  s.layout.padding = bounded(s.layout.padding, 0, 30);
  s.layout.inset = bounded(s.layout.inset, 0, 160);
  s.layout.radius = bounded(s.layout.radius, 0, 200);
  s.layout.scale = bounded(s.layout.scale, 5, 400);
  s.layout.x = bounded(s.layout.x, -100, 100);
  s.layout.y = bounded(s.layout.y, -100, 100);
  s.layout.rotate = bounded(s.layout.rotate, -180, 180);
  s.layout.tiltX = bounded(s.layout.tiltX, -60, 60);
  s.layout.tiltY = bounded(s.layout.tiltY, -60, 60);
  s.layout.perspective = bounded(s.layout.perspective, 0, 100);
  s.shadow.opacity = bounded(s.shadow.opacity, 0, 100);
  s.shadow.blur = bounded(s.shadow.blur, 0, 300);
  s.shadow.x = bounded(s.shadow.x, -300, 300);
  s.shadow.y = bounded(s.shadow.y, -300, 300);
  s.border.width = bounded(s.border.width, 0, 40);
  s.border.opacity = bounded(s.border.opacity, 0, 100);
  s.caption.size = bounded(s.caption.size, 8, 240);
  s.watermark.size = bounded(s.watermark.size, 6, 120);
  s.watermark.opacity = bounded(s.watermark.opacity, 0, 100);

  s.background.color = colorOr(s.background.color, base.background.color);
  s.background.gradient.stops = s.background.gradient.stops.map((stop) => colorOr(stop, "#ffffff"));
  s.background.pattern.bg = colorOr(s.background.pattern.bg, base.background.pattern.bg);
  s.background.pattern.fg = colorOr(s.background.pattern.fg, base.background.pattern.fg);
  s.frame.paint = colorOr(s.frame.paint, base.frame.paint);
  s.frame.url = s.frame.url.slice(0, 120);
  s.frame.title = s.frame.title.slice(0, 80);
  if (s.layout.insetColor !== "auto") s.layout.insetColor = colorOr(s.layout.insetColor, "auto");
  s.shadow.color = colorOr(s.shadow.color, base.shadow.color);
  s.border.color = colorOr(s.border.color, base.border.color);
  s.caption.color = colorOr(s.caption.color, base.caption.color);
  s.watermark.color = colorOr(s.watermark.color, base.watermark.color);
  // A look from before there was a choice keeps the colours of the texts that were on screen when it was saved.
  const { caption, watermark } = (raw ?? {}) as Partial<Record<"caption" | "watermark", { enabled?: unknown; autoColor?: unknown }>>;
  const follows = (part: typeof caption) => (typeof part?.autoColor === "boolean" ? part.autoColor : part?.enabled !== true);
  s.caption.autoColor = follows(caption);
  s.watermark.autoColor = follows(watermark);
  s.watermark.text = s.watermark.text.slice(0, 80);
  return s;
}

type Stored = { id: unknown; name: unknown; style: unknown };
function storedLooks(key: string): Stored[] {
  try {
    const parsed: unknown = JSON.parse(window.localStorage.getItem(key) ?? "[]");
    return Array.isArray(parsed) ? parsed.filter((one): one is Stored => !!one && typeof one === "object") : [];
  } catch {
    return [];
  }
}
const readLook = ({ id, name, style }: Stored, index: number): StylePreset => ({
  id: typeof id === "string" ? id : `user-${index}`,
  name: typeof name === "string" && name.trim() ? name.slice(0, 40) : `${t("Preset")} ${index + 1}`,
  style: sanitizeStyle(style),
});

/** The visitor's own looks, together with what they have saved in the classic design since the last time. */
export function loadUserPresets(): StylePreset[] {
  const own = storedLooks(STORAGE_KEY).slice(0, MOST_LOOKS).map(readLook);
  // Read into this design's shape first: the classic one writes its whole list anew with every save, in another order.
  const { news, taken } = fromClassic("looks", storedLooks(CLASSIC_KEY).map(readLook));
  if (!news.length) return own;
  const known = new Set(own.map(({ id }) => id));
  const arrived = news.slice(0, MOST_LOOKS - own.length).map((look) => (known.has(look.id) ? { ...look, id: newId() } : look));
  const all = [...own, ...arrived];
  if (saveUserPresets(all)) taken();
  return all;
}

export function saveUserPresets(presets: StylePreset[]): boolean {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(presets.map(({ id, name, style }) => ({ id, name, style }))));
    return true;
  } catch {
    return false;
  }
}

/** Forgets every look the visitor has saved on this device, in both designs. */
export function clearUserPresets(): void {
  try {
    window.localStorage.removeItem(STORAGE_KEY);
    window.localStorage.removeItem(CLASSIC_KEY);
  } catch {
    // Without storage there is nothing to forget.
  }
}
