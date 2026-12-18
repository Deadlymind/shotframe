import { blurredRegion, type RegionCache } from "./blur";
import { rgba } from "./color";
import type { Background, PatternId, ShotImage } from "./types";

export type GradientPreset = { id: string; name: string; stops: string[]; angle: number };

export const gradientPresets: GradientPreset[] = [
  { id: "orchid", name: "Orchid", stops: ["#f0abfc", "#a78bfa", "#60a5fa"], angle: 135 },
  { id: "sunrise", name: "Sunrise", stops: ["#fde68a", "#fb923c", "#f43f5e"], angle: 135 },
  { id: "lagoon", name: "Lagoon", stops: ["#67e8f9", "#3b82f6", "#4338ca"], angle: 150 },
  { id: "meadow", name: "Meadow", stops: ["#d9f99d", "#4ade80", "#0d9488"], angle: 135 },
  { id: "peach", name: "Peach", stops: ["#ffe4e6", "#fda4af", "#fdba74"], angle: 120 },
  { id: "dusk", name: "Dusk", stops: ["#1e1b4b", "#7e22ce", "#f472b6"], angle: 160 },
  { id: "ember", name: "Ember", stops: ["#450a0a", "#dc2626", "#fbbf24"], angle: 145 },
  { id: "glacier", name: "Glacier", stops: ["#f0f9ff", "#bae6fd", "#a5b4fc"], angle: 135 },
  { id: "candy", name: "Candy", stops: ["#f9a8d4", "#f0abfc", "#93c5fd"], angle: 100 },
  { id: "mint", name: "Mint", stops: ["#ecfdf5", "#a7f3d0", "#7dd3fc"], angle: 135 },
  { id: "plum", name: "Plum", stops: ["#701a75", "#be185d", "#fb7185"], angle: 135 },
  { id: "ocean", name: "Deep ocean", stops: ["#020617", "#1e3a8a", "#0ea5e9"], angle: 165 },
  { id: "citrus", name: "Citrus", stops: ["#fef08a", "#a3e635", "#22c55e"], angle: 120 },
  { id: "rosewater", name: "Rosewater", stops: ["#fff1f2", "#fecdd3", "#e9d5ff"], angle: 135 },
  { id: "graphite", name: "Graphite", stops: ["#0f172a", "#334155", "#64748b"], angle: 135 },
  { id: "paper", name: "Paper", stops: ["#fafaf9", "#e7e5e4", "#d6d3d1"], angle: 160 },
  { id: "neon", name: "Neon", stops: ["#22d3ee", "#a855f7", "#ec4899"], angle: 90 },
  { id: "forest", name: "Forest", stops: ["#052e16", "#166534", "#84cc16"], angle: 150 },
  { id: "sand", name: "Sand", stops: ["#fef3c7", "#fcd34d", "#d97706"], angle: 140 },
  { id: "lavender", name: "Lavender", stops: ["#ede9fe", "#c4b5fd", "#818cf8"], angle: 135 },
  { id: "flamingo", name: "Flamingo", stops: ["#fb7185", "#e879f9", "#818cf8"], angle: 45 },
  { id: "midnight", name: "Midnight", stops: ["#0b1020", "#1e1b4b", "#3b0764"], angle: 135 },
  { id: "sky", name: "Sky", stops: ["#e0f2fe", "#7dd3fc", "#38bdf8"], angle: 180 },
  { id: "mono", name: "Mono", stops: ["#ffffff", "#e5e7eb"], angle: 180 },
];

export type MeshPreset = {
  id: string;
  name: string;
  base: string;
  /** Position and radius are fractions of the canvas. */
  blobs: { x: number; y: number; r: number; color: string }[];
};

export const meshPresets: MeshPreset[] = [
  {
    id: "aurora",
    name: "Aurora",
    base: "#1e1b4b",
    blobs: [
      { x: 0.12, y: 0.18, r: 0.62, color: "#22d3ee" },
      { x: 0.88, y: 0.12, r: 0.58, color: "#a855f7" },
      { x: 0.72, y: 0.92, r: 0.66, color: "#ec4899" },
      { x: 0.1, y: 0.95, r: 0.5, color: "#3b82f6" },
    ],
  },
  {
    id: "sorbet",
    name: "Sorbet",
    base: "#fff7ed",
    blobs: [
      { x: 0.1, y: 0.1, r: 0.6, color: "#fda4af" },
      { x: 0.92, y: 0.2, r: 0.56, color: "#fcd34d" },
      { x: 0.8, y: 0.95, r: 0.6, color: "#f0abfc" },
      { x: 0.15, y: 0.9, r: 0.52, color: "#fdba74" },
    ],
  },
  {
    id: "tide",
    name: "Tide",
    base: "#ecfeff",
    blobs: [
      { x: 0.05, y: 0.2, r: 0.62, color: "#67e8f9" },
      { x: 0.95, y: 0.1, r: 0.55, color: "#a5b4fc" },
      { x: 0.6, y: 1, r: 0.6, color: "#6ee7b7" },
      { x: 0.35, y: 0.45, r: 0.4, color: "#bae6fd" },
    ],
  },
  {
    id: "bloom",
    name: "Bloom",
    base: "#fdf4ff",
    blobs: [
      { x: 0.2, y: 0.05, r: 0.6, color: "#f0abfc" },
      { x: 0.95, y: 0.4, r: 0.56, color: "#c4b5fd" },
      { x: 0.45, y: 1.02, r: 0.62, color: "#fda4af" },
      { x: 0, y: 0.75, r: 0.42, color: "#93c5fd" },
    ],
  },
  {
    id: "volt",
    name: "Volt",
    base: "#0a0a0a",
    blobs: [
      { x: 0.15, y: 0.85, r: 0.6, color: "#84cc16" },
      { x: 0.9, y: 0.1, r: 0.58, color: "#06b6d4" },
      { x: 0.85, y: 0.95, r: 0.45, color: "#4f46e5" },
    ],
  },
  {
    id: "lava",
    name: "Lava",
    base: "#1c0a0a",
    blobs: [
      { x: 0.1, y: 0.15, r: 0.6, color: "#f97316" },
      { x: 0.9, y: 0.25, r: 0.55, color: "#e11d48" },
      { x: 0.5, y: 1.05, r: 0.65, color: "#facc15" },
      { x: 1, y: 0.9, r: 0.4, color: "#9333ea" },
    ],
  },
  {
    id: "pearl",
    name: "Pearl",
    base: "#f8fafc",
    blobs: [
      { x: 0.1, y: 0.1, r: 0.55, color: "#e0e7ff" },
      { x: 0.9, y: 0.15, r: 0.55, color: "#fce7f3" },
      { x: 0.75, y: 0.95, r: 0.6, color: "#cffafe" },
      { x: 0.15, y: 0.9, r: 0.5, color: "#fef3c7" },
    ],
  },
  {
    id: "nebula",
    name: "Nebula",
    base: "#030712",
    blobs: [
      { x: 0.25, y: 0.2, r: 0.55, color: "#7c3aed" },
      { x: 0.85, y: 0.35, r: 0.5, color: "#db2777" },
      { x: 0.55, y: 0.98, r: 0.6, color: "#2563eb" },
      { x: 0.02, y: 0.9, r: 0.38, color: "#0d9488" },
    ],
  },
  {
    id: "orchard",
    name: "Orchard",
    base: "#f7fee7",
    blobs: [
      { x: 0.08, y: 0.12, r: 0.58, color: "#bef264" },
      { x: 0.95, y: 0.08, r: 0.52, color: "#fde047" },
      { x: 0.85, y: 0.95, r: 0.6, color: "#5eead4" },
      { x: 0.2, y: 1, r: 0.48, color: "#86efac" },
    ],
  },
  {
    id: "twilight",
    name: "Twilight",
    base: "#312e81",
    blobs: [
      { x: 0.1, y: 0.05, r: 0.6, color: "#fb7185" },
      { x: 0.95, y: 0.2, r: 0.5, color: "#fbbf24" },
      { x: 0.7, y: 1, r: 0.68, color: "#4f46e5" },
      { x: 0.05, y: 0.95, r: 0.5, color: "#0ea5e9" },
    ],
  },
  {
    id: "coral",
    name: "Coral reef",
    base: "#fff1f2",
    blobs: [
      { x: 0.05, y: 0.3, r: 0.6, color: "#fb7185" },
      { x: 0.9, y: 0.05, r: 0.55, color: "#2dd4bf" },
      { x: 0.8, y: 1, r: 0.6, color: "#fb923c" },
      { x: 0.3, y: 1, r: 0.4, color: "#f472b6" },
    ],
  },
  {
    id: "steel",
    name: "Steel",
    base: "#111827",
    blobs: [
      { x: 0.15, y: 0.1, r: 0.6, color: "#475569" },
      { x: 0.9, y: 0.3, r: 0.5, color: "#0369a1" },
      { x: 0.5, y: 1.05, r: 0.6, color: "#334155" },
    ],
  },
];

export const patternPresets: { id: PatternId; name: string }[] = [
  { id: "dots", name: "Dots" },
  { id: "grid", name: "Grid" },
  { id: "lines", name: "Diagonal lines" },
  { id: "cross", name: "Crosses" },
  { id: "waves", name: "Waves" },
  { id: "checks", name: "Checks" },
];

export const solidSwatches = [
  "#ffffff", "#f4f4f5", "#e2e8f0", "#fef3c7", "#fee2e2", "#fae8ff", "#e0e7ff", "#dcfce7",
  "#0f172a", "#18181b", "#3f3f46", "#f59e0b", "#ef4444", "#c026d3", "#4f46e5", "#16a34a",
];

function drawPattern(ctx: CanvasRenderingContext2D, id: PatternId, fg: string, W: number, H: number, cell: number, u: number): void {
  ctx.fillStyle = fg;
  ctx.strokeStyle = fg;
  ctx.beginPath();
  switch (id) {
    case "dots": {
      const r = cell * 0.085;
      for (let y = cell / 2; y < H + r; y += cell) {
        for (let x = cell / 2; x < W + r; x += cell) {
          ctx.moveTo(x + r, y);
          ctx.arc(x, y, r, 0, Math.PI * 2);
        }
      }
      ctx.fill();
      break;
    }
    case "grid": {
      for (let x = cell / 2; x < W; x += cell) {
        ctx.moveTo(x, 0);
        ctx.lineTo(x, H);
      }
      for (let y = cell / 2; y < H; y += cell) {
        ctx.moveTo(0, y);
        ctx.lineTo(W, y);
      }
      ctx.lineWidth = Math.max(u, cell * 0.035);
      ctx.stroke();
      break;
    }
    case "lines": {
      const gap = cell * 0.62;
      for (let d = -H; d < W; d += gap) {
        ctx.moveTo(d, 0);
        ctx.lineTo(d + H, H);
      }
      ctx.lineWidth = Math.max(u, cell * 0.05);
      ctx.stroke();
      break;
    }
    case "cross": {
      const arm = cell * 0.13;
      for (let y = cell / 2; y < H + arm; y += cell) {
        for (let x = cell / 2; x < W + arm; x += cell) {
          ctx.moveTo(x - arm, y);
          ctx.lineTo(x + arm, y);
          ctx.moveTo(x, y - arm);
          ctx.lineTo(x, y + arm);
        }
      }
      ctx.lineWidth = Math.max(u, cell * 0.05);
      ctx.lineCap = "round";
      ctx.stroke();
      break;
    }
    case "waves": {
      const gap = cell * 0.7;
      const amp = cell * 0.17;
      const wavelength = cell * 1.7;
      const stepX = wavelength / 14;
      for (let y = gap / 2; y < H + amp; y += gap) {
        ctx.moveTo(0, y);
        for (let x = stepX; x <= W + stepX; x += stepX) ctx.lineTo(x, y + Math.sin((x / wavelength) * Math.PI * 2) * amp);
      }
      ctx.lineWidth = Math.max(u, cell * 0.05);
      ctx.lineJoin = "round";
      ctx.stroke();
      break;
    }
    case "checks": {
      let row = 0;
      for (let y = 0; y < H; y += cell, row++) {
        for (let x = row % 2 === 0 ? 0 : cell; x < W; x += cell * 2) ctx.rect(x, y, cell, cell);
      }
      ctx.fill();
      break;
    }
  }
}

/**
 * Paints the background in canvas units; the caller has already scaled the context.
 * `u` is the canvas unit (1 on a 1920 by 1080 canvas), used to keep patterns proportional.
 */
export function drawBackground(
  ctx: CanvasRenderingContext2D,
  bg: Background,
  W: number,
  H: number,
  u: number,
  bgImage: ShotImage | null,
  cache?: RegionCache,
): void {
  ctx.save();
  switch (bg.kind) {
    case "transparent":
      break;
    case "solid":
      ctx.fillStyle = bg.color;
      ctx.fillRect(0, 0, W, H);
      break;
    case "gradient": {
      const a = (bg.gradient.angle * Math.PI) / 180;
      const dx = Math.sin(a);
      const dy = -Math.cos(a);
      const half = (Math.abs(W * dx) + Math.abs(H * dy)) / 2;
      const g = ctx.createLinearGradient(W / 2 - dx * half, H / 2 - dy * half, W / 2 + dx * half, H / 2 + dy * half);
      const stops = bg.gradient.stops.length > 0 ? bg.gradient.stops : ["#ffffff"];
      stops.forEach((c, i) => g.addColorStop(stops.length === 1 ? 0 : i / (stops.length - 1), c));
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, W, H);
      break;
    }
    case "mesh": {
      const mesh = meshPresets.find((m) => m.id === bg.meshId) ?? meshPresets[0];
      ctx.fillStyle = mesh.base;
      ctx.fillRect(0, 0, W, H);
      const span = Math.max(W, H);
      for (const blob of mesh.blobs) {
        const cx = blob.x * W;
        const cy = blob.y * H;
        const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, blob.r * span);
        g.addColorStop(0, rgba(blob.color, 0.95));
        g.addColorStop(0.45, rgba(blob.color, 0.5));
        g.addColorStop(1, rgba(blob.color, 0));
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, W, H);
      }
      break;
    }
    case "pattern": {
      ctx.fillStyle = bg.pattern.bg;
      ctx.fillRect(0, 0, W, H);
      const cell = Math.max(8 * u, 30 * u * (bg.pattern.scale / 100));
      ctx.beginPath();
      ctx.rect(0, 0, W, H);
      ctx.clip();
      drawPattern(ctx, bg.pattern.id, bg.pattern.fg, W, H, cell, u);
      break;
    }
    case "image": {
      ctx.fillStyle = bg.color;
      ctx.fillRect(0, 0, W, H);
      if (bgImage) {
        const scale = Math.max(W / bgImage.width, H / bgImage.height);
        const dw = bgImage.width * scale;
        const dh = bgImage.height * scale;
        ctx.beginPath();
        ctx.rect(0, 0, W, H);
        ctx.clip();
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = "high";
        if (bg.imageBlur > 0) {
          const radius = (bg.imageBlur * u) / scale;
          const region = { sx: 0, sy: 0, sw: bgImage.width, sh: bgImage.height };
          const make = () => blurredRegion(bgImage.source, region, radius);
          const soft = cache ? cache.get(`bg:${bgImage.version}:${radius.toFixed(2)}`, make) : make();
          ctx.drawImage(soft, (W - dw) / 2, (H - dh) / 2, dw, dh);
        } else {
          ctx.drawImage(bgImage.source, (W - dw) / 2, (H - dh) / 2, dw, dh);
        }
        if (bg.imageDim > 0) {
          ctx.fillStyle = `rgba(0, 0, 0, ${(bg.imageDim / 100).toFixed(3)})`;
          ctx.fillRect(0, 0, W, H);
        }
      }
      break;
    }
  }
  ctx.restore();
}
