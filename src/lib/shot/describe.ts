import { gradientPresets, meshPresets, patternPresets } from "./backgrounds";
import { canvasPresets, shadowPresets } from "./defaults";
import { frameOptions } from "./frames";
import type { Background, CanvasSettings, FrameKind, Shadow } from "./types";

/** Short names for what a look consists of. All of them are keys of the dictionary. */

export const frameName = (kind: FrameKind): string => frameOptions.find((one) => one.id === kind)?.label ?? "None";

export const shadowName = (shadow: Shadow): string => (shadow.preset === "custom" ? "Custom" : (shadowPresets.find((one) => one.id === shadow.preset)?.label ?? "None"));

/** What the backdrop is called, and the colours that stand for it. */
export function backdropFacts(bg: Background): { name: string; colors: string[] } {
  switch (bg.kind) {
    case "transparent":
      return { name: "None", colors: [] };
    case "solid":
      return { name: "Solid", colors: [bg.color] };
    case "gradient":
      return { name: gradientPresets.find((one) => String(one.stops) === String(bg.gradient.stops))?.name ?? "Gradient", colors: bg.gradient.stops };
    case "mesh": {
      const mesh = meshPresets.find((one) => one.id === bg.meshId) ?? meshPresets[0];
      return { name: mesh.name, colors: [mesh.base, ...mesh.blobs.map((blob) => blob.color)].slice(0, 4) };
    }
    case "pattern":
      return { name: patternPresets.find((one) => one.id === bg.pattern.id)?.name ?? "Pattern", colors: [bg.pattern.bg, bg.pattern.fg] };
    case "image":
      return { name: "Image", colors: [] };
  }
}

export function canvasName(canvas: CanvasSettings): string {
  if (canvas.mode === "fit") return "Fit to image";
  if (canvas.mode === "custom") return "Custom";
  return canvasPresets.find((one) => one.id === canvas.presetId)?.label ?? "Custom";
}
