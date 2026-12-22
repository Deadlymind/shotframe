import { defaultStyle, shadowPresets } from "./defaults";
import { t } from "../../i18n";
import { frameOptions } from "./frames";
import { patternPresets } from "./backgrounds";
import type { Style, StylePreset } from "./types";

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

export const builtInPresets: StylePreset[] = [
  builtIn("orchid", "Orchid", {}),
  builtIn("midnight-browser", "Midnight browser", {
    background: { kind: "mesh", meshId: "nebula" },
    frame: { kind: "browser", theme: "dark" },
    layout: { radius: 14, padding: 8 },
    shadow: { preset: "strong", color: "#000000" },
  }),
  builtIn("paper-desk", "Paper desk", {
    background: { kind: "pattern", pattern: { id: "dots", bg: "#f5f0e6", fg: "#d6cbb5", scale: 90 } },
    frame: { kind: "window", theme: "light" },
    layout: { radius: 12, padding: 10 },
    shadow: { preset: "soft", color: "#44403c" },
    border: { width: 1, color: "#a8a29e", opacity: 60 },
    caption: { color: "#292524" },
    watermark: { color: "#57534e" },
  }),
  builtIn("sunset-tilt", "Sunset tilt", {
    background: { kind: "gradient", gradient: { stops: ["#fde68a", "#fb923c", "#f43f5e"], angle: 135 } },
    layout: { radius: 18, padding: 10, scale: 92, rotate: -2, tiltX: 10, tiltY: -22, perspective: 55 },
    shadow: { preset: "floating", color: "#7c2d12" },
  }),
  builtIn("pocket", "Pocket", {
    canvas: { mode: "preset", presetId: "4:5", width: 1080, height: 1350 },
    background: { kind: "mesh", meshId: "bloom" },
    frame: { kind: "phone", theme: "dark" },
    layout: { radius: 44, padding: 9 },
    shadow: { preset: "medium", color: "#581c87" },
    caption: { color: "#3b0764" },
    watermark: { color: "#581c87" },
  }),
  builtIn("laptop-launch", "Laptop launch", {
    background: { kind: "gradient", gradient: { stops: ["#f0f9ff", "#bae6fd", "#a5b4fc"], angle: 135 } },
    frame: { kind: "laptop", theme: "dark" },
    layout: { radius: 8, padding: 8 },
    shadow: { preset: "soft", color: "#1e3a8a" },
    caption: { color: "#1e293b" },
    watermark: { color: "#1e3a8a" },
  }),
  builtIn("blueprint", "Blueprint", {
    background: { kind: "pattern", pattern: { id: "grid", bg: "#0b1220", fg: "#1c2f4f", scale: 110 } },
    frame: { kind: "browser", theme: "dark" },
    layout: { radius: 12, padding: 9 },
    shadow: { preset: "strong", color: "#000000" },
    border: { width: 1, color: "#60a5fa", opacity: 45 },
  }),
  builtIn("cut-out", "Cut-out", {
    canvas: { mode: "fit" },
    background: { kind: "transparent" },
    layout: { radius: 14, padding: 7 },
    shadow: { preset: "soft", color: "#0f172a" },
    caption: { color: "#111827" },
    watermark: { color: "#111827" },
  }),
];

const STORAGE_KEY = "shotframe:presets:v1";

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

function oneOf<T extends string>(value: string, allowed: readonly T[], fallback: T): T {
  return (allowed as readonly string[]).includes(value) ? (value as T) : fallback;
}

/** Rebuilds a style from untrusted data (old saves, hand-edited storage) on top of the defaults. */
export function sanitizeStyle(raw: unknown): Style {
  const s = shaped(defaultStyle, raw);
  s.canvas.mode = oneOf(s.canvas.mode, ["preset", "custom", "fit"] as const, "preset");
  s.background.kind = oneOf(s.background.kind, ["solid", "gradient", "mesh", "pattern", "image", "transparent"] as const, "gradient");
  s.background.pattern.id = oneOf(s.background.pattern.id, patternPresets.map((p) => p.id), "dots");
  s.frame.kind = oneOf(s.frame.kind, frameOptions.map((f) => f.id), "none");
  s.frame.theme = oneOf(s.frame.theme, ["light", "dark"] as const, "light");
  s.shadow.preset = oneOf(s.shadow.preset, [...shadowPresets.map((p) => p.id), "custom"] as const, "medium");
  s.caption.position = oneOf(s.caption.position, ["top", "bottom"] as const, "top");
  s.caption.align = oneOf(s.caption.align, ["left", "center", "right"] as const, "center");
  s.caption.font = oneOf(s.caption.font, ["sans", "serif", "mono", "rounded"] as const, "sans");
  s.watermark.position = oneOf(s.watermark.position, ["tl", "tc", "tr", "bl", "bc", "br"] as const, "br");
  return s;
}

export function loadUserPresets(): StylePreset[] {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((p): p is { id: unknown; name: unknown; style: unknown } => !!p && typeof p === "object")
      .slice(0, 60)
      .map((p, i) => ({
        id: typeof p.id === "string" ? p.id : `user-${i}`,
        name: typeof p.name === "string" && p.name.trim() ? p.name.slice(0, 40) : `${t("Preset")} ${i + 1}`,
        style: sanitizeStyle(p.style),
      }));
  } catch {
    return [];
  }
}

export function saveUserPresets(presets: StylePreset[]): boolean {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(presets.map(({ id, name, style }) => ({ id, name, style }))));
    return true;
  } catch {
    return false;
  }
}
