import { luminance, mix, rgba } from "./color";
import { fontStack } from "./defaults";
import { graphemes, textDirection } from "./text";
import type { Doc, FrameKind, Rect } from "./types";

/**
 * Frames are drawn here from plain shapes: a picture frame with mitred corners, and a few deliberately
 * generic windows and devices. No vendor artwork, logos or exact window chrome, only the idea of "a
 * browser", "a window" or "a phone".
 */

export type FrameInsets = { l: number; t: number; r: number; b: number };

export const frameOptions: { id: FrameKind; label: string; themed: boolean }[] = [
  { id: "moulding", label: "Picture frame", themed: false },
  { id: "browser", label: "Browser", themed: true },
  { id: "window", label: "Window", themed: true },
  { id: "phone", label: "Phone", themed: true },
  { id: "tablet", label: "Tablet", themed: true },
  { id: "laptop", label: "Laptop", themed: true },
  { id: "none", label: "None", themed: false },
];

/** What a picture frame can be painted with, besides any other colour. */
export const framePaints: { name: string; color: string }[] = [
  { name: "White", color: "#ffffff" },
  { name: "Black", color: "#1b1c2e" },
  { name: "Oak", color: "#c99a5f" },
  { name: "Walnut", color: "#5e3b28" },
  { name: "Brass", color: "#c8a24a" },
  { name: "Periwinkle", color: "#8e9bff" },
  { name: "Tangerine", color: "#ff7a3d" },
  { name: "Bottle green", color: "#24513f" },
];

const MOULDING = 38;
const BROWSER_BAR = 46;
const WINDOW_BAR = 38;
const PHONE_BEZEL = 13;
const TABLET_BEZEL = 24;
const LAPTOP_BEZEL = 14;
const LAPTOP_BASE = 22;

function laptopOverhang(contentW: number, u: number): number {
  return 0.075 * (contentW + LAPTOP_BEZEL * 2 * u);
}

/** Space the frame takes up around its content, in canvas units. */
export function frameInsets(kind: FrameKind, contentW: number, u: number): FrameInsets {
  switch (kind) {
    case "none":
      return { l: 0, t: 0, r: 0, b: 0 };
    case "moulding":
      return { l: MOULDING * u, t: MOULDING * u, r: MOULDING * u, b: MOULDING * u };
    case "browser":
      return { l: 0, t: BROWSER_BAR * u, r: 0, b: 0 };
    case "window":
      return { l: 0, t: WINDOW_BAR * u, r: 0, b: 0 };
    case "phone":
      return { l: PHONE_BEZEL * u, t: PHONE_BEZEL * u, r: PHONE_BEZEL * u, b: PHONE_BEZEL * u };
    case "tablet":
      return { l: TABLET_BEZEL * u, t: TABLET_BEZEL * u, r: TABLET_BEZEL * u, b: TABLET_BEZEL * u };
    case "laptop": {
      const over = laptopOverhang(contentW, u);
      return { l: LAPTOP_BEZEL * u + over, t: LAPTOP_BEZEL * u, r: LAPTOP_BEZEL * u + over, b: (LAPTOP_BEZEL + 2 + LAPTOP_BASE) * u };
    }
  }
}

type Radii = number | [number, number, number, number];

/** Rounded rectangle path with per-corner radii (top-left, top-right, bottom-right, bottom-left). */
export function roundRectPath(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, radii: Radii): void {
  const max = Math.max(0, Math.min(w, h) / 2);
  const [tl, tr, br, bl] = (typeof radii === "number" ? [radii, radii, radii, radii] : radii).map((r) => Math.max(0, Math.min(r, max)));
  ctx.moveTo(x + tl, y);
  ctx.lineTo(x + w - tr, y);
  ctx.arcTo(x + w, y, x + w, y + tr, tr);
  ctx.lineTo(x + w, y + h - br);
  ctx.arcTo(x + w, y + h, x + w - br, y + h, br);
  ctx.lineTo(x + bl, y + h);
  ctx.arcTo(x, y + h, x, y + h - bl, bl);
  ctx.lineTo(x, y + tl);
  ctx.arcTo(x, y, x + tl, y, tl);
  ctx.closePath();
}

function fitText(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string {
  if (maxWidth <= 0) return "";
  if (ctx.measureText(text).width <= maxWidth) return text;
  const parts = graphemes(text);
  while (parts.length && ctx.measureText(parts.join("") + "…").width > maxWidth) parts.pop();
  return parts.length ? parts.join("") + "…" : "";
}

type CardGeometry = { cardW: number; cardH: number; content: Rect; image: Rect; u: number };

const radiusOf = (doc: Doc, u: number) => Math.max(0, doc.layout.radius) * u;

/** Keeps what follows inside the screenshot, with the corners that the frame leaves it. The context is in card coordinates. */
export function clipToPicture(ctx: CanvasRenderingContext2D, doc: Doc, { content, image, u }: CardGeometry): void {
  const { kind } = doc.frame;
  const R = radiusOf(doc, u);
  const r = kind === "moulding" ? R : Math.max(0, (kind === "laptop" ? Math.min(R, 12 * u) : R) - (image.x - content.x));
  ctx.beginPath();
  roundRectPath(ctx, image.x, image.y, image.w, image.h, kind === "browser" || kind === "window" ? [0, 0, r, r] : r);
  ctx.clip();
}

type Palette = { bar: string; line: string; field: string; text: string; dot: string; body: string; device: string; deviceEdge: string; baseTop: string; baseBottom: string };

const palettes: Record<"light" | "dark", Palette> = {
  light: {
    bar: "#f1f3f5",
    line: "#dde1e6",
    field: "#ffffff",
    text: "#5b6472",
    dot: "#c5cad3",
    body: "#ffffff",
    device: "#eceef1",
    deviceEdge: "#c9cdd4",
    baseTop: "#e6e8ec",
    baseBottom: "#b4b9c2",
  },
  dark: {
    bar: "#23262d",
    line: "#15171b",
    field: "#16181d",
    text: "#a2a9b4",
    dot: "#4c515c",
    body: "#111317",
    device: "#0e1013",
    deviceEdge: "#30343c",
    baseTop: "#2c3037",
    baseBottom: "#121417",
  },
};

/** The outer silhouette of the part of the card that carries the border. */
function outlinePath(ctx: CanvasRenderingContext2D, kind: FrameKind, g: CardGeometry, R: number, shrink: number): void {
  const { cardW, cardH, u } = g;
  if (kind === "moulding") {
    ctx.rect(shrink, shrink, cardW - 2 * shrink, cardH - 2 * shrink);
    return;
  }
  if (kind === "laptop") {
    const over = g.content.x - LAPTOP_BEZEL * u;
    const lidH = cardH - LAPTOP_BASE * u;
    const rl = Math.min(R, 12 * u) + 10 * u;
    roundRectPath(ctx, over + shrink, shrink, cardW - 2 * over - 2 * shrink, lidH - shrink, [rl - shrink, rl - shrink, 3 * u, 3 * u]);
    return;
  }
  const outer = kind === "phone" ? R + PHONE_BEZEL * u : kind === "tablet" ? R + TABLET_BEZEL * u * 0.8 : R;
  roundRectPath(ctx, shrink, shrink, cardW - 2 * shrink, cardH - 2 * shrink, Math.max(0, outer - shrink));
}

type Sides = [top: string, right: string, bottom: string, left: string];

/** Four strips that meet in mitred corners, like the sides of a wooden frame. */
function mitredRing(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, thick: number, sides: Sides): void {
  const corners: [number, number, number, number][] = [
    [x, y, x + thick, y + thick],
    [x + w, y, x + w - thick, y + thick],
    [x + w, y + h, x + w - thick, y + h - thick],
    [x, y + h, x + thick, y + h - thick],
  ];
  sides.forEach((fill, i) => {
    const [ax, ay, aix, aiy] = corners[i];
    const [bx, by, bix, biy] = corners[(i + 1) % 4];
    ctx.beginPath();
    ctx.moveTo(ax, ay);
    ctx.lineTo(bx, by);
    ctx.lineTo(bix, biy);
    ctx.lineTo(aix, aiy);
    ctx.closePath();
    ctx.fillStyle = fill;
    ctx.fill();
    // A hairline of the same colour closes the seam that smoothing leaves between two strips.
    ctx.strokeStyle = fill;
    ctx.lineWidth = Math.max(0.5, thick * 0.02);
    ctx.stroke();
  });
}

/**
 * The profile of the moulding from outside to inside: how far across it a strip runs, and how much
 * light its four sides catch (above 0 lighter, below 0 darker). The light comes from the top left.
 */
const profile: { to: number; light: [number, number, number, number] }[] = [
  { to: 0.14, light: [0.22, -0.16, -0.24, 0.1] },
  { to: 0.7, light: [0, -0.07, -0.12, -0.03] },
  { to: 0.86, light: [-0.16, -0.02, 0.12, -0.12] },
  { to: 1, light: [-0.05, -0.11, -0.03, -0.07] },
];

function drawMoulding(ctx: CanvasRenderingContext2D, cardW: number, cardH: number, u: number, paint: string): void {
  const dark = luminance(paint) < 0.08;
  // Shadows on white lacquer are blue rather than grey, and black lacquer needs stronger highlights to show its shape.
  const lit = (light: number) => (light >= 0 ? mix(paint, "#ffffff", light * (dark ? 1.5 : 1)) : mix(paint, dark ? "#000000" : "#171a4a", -light * (dark ? 2.4 : 1)));
  const width = MOULDING * u;
  let from = 0;
  for (const { to, light } of profile) {
    const at = from * width;
    mitredRing(ctx, at, at, cardW - 2 * at, cardH - 2 * at, (to - from) * width, light.map(lit) as Sides);
    from = to;
  }
  // The joints themselves: one fine line across each corner.
  ctx.strokeStyle = dark ? "rgba(255, 255, 255, 0.14)" : "rgba(20, 21, 58, 0.2)";
  ctx.lineWidth = 0.9 * u;
  ctx.beginPath();
  for (const [x, y, dx, dy] of [
    [0, 0, 1, 1],
    [cardW, 0, -1, 1],
    [cardW, cardH, -1, -1],
    [0, cardH, 1, -1],
  ]) {
    ctx.moveTo(x, y);
    ctx.lineTo(x + dx * width, y + dy * width);
  }
  ctx.stroke();
}

/** What the moulding throws on the mat, and the white edge of the mat where it was cut around the picture. */
function drawMat(ctx: CanvasRenderingContext2D, content: Rect, image: Rect, inset: number, u: number): void {
  if (inset > 5 * u) {
    const cut = 2.4 * u;
    mitredRing(ctx, image.x - cut, image.y - cut, image.w + 2 * cut, image.h + 2 * cut, cut, ["#b9bcdc", "#ececfb", "#ffffff", "#c9cbe6"]);
  }
  const reach = 13 * u;
  const top = ctx.createLinearGradient(0, content.y, 0, content.y + reach);
  top.addColorStop(0, "rgba(20, 21, 58, 0.34)");
  top.addColorStop(1, "rgba(20, 21, 58, 0)");
  ctx.fillStyle = top;
  ctx.fillRect(content.x, content.y, content.w, reach);
  const left = ctx.createLinearGradient(content.x, 0, content.x + reach, 0);
  left.addColorStop(0, "rgba(20, 21, 58, 0.24)");
  left.addColorStop(1, "rgba(20, 21, 58, 0)");
  ctx.fillStyle = left;
  ctx.fillRect(content.x, content.y, reach, content.h);
}

/**
 * Draws the frame and, clipped inside it, the content. The context is in card coordinates.
 * `drawContent` paints the screenshot.
 */
export function drawFrame(
  ctx: CanvasRenderingContext2D,
  doc: Doc,
  g: CardGeometry,
  insetColor: string,
  drawContent: () => void,
): void {
  const { cardW, cardH, content, image, u } = g;
  const kind = doc.frame.kind;
  const pal = palettes[doc.frame.theme];
  const R = radiusOf(doc, u);
  const inset = image.x - content.x;
  const sans = fontStack("sans");

  const paintContent = (radii: Radii, backdrop: string | null) => {
    ctx.save();
    ctx.beginPath();
    roundRectPath(ctx, content.x, content.y, content.w, content.h, radii);
    ctx.clip();
    if (backdrop) {
      ctx.fillStyle = backdrop;
      ctx.fillRect(content.x, content.y, content.w, content.h);
    }
    if (inset > 0) clipToPicture(ctx, doc, g);
    drawContent();
    ctx.restore();
  };

  switch (kind) {
    case "none": {
      paintContent(R, inset > 0 ? insetColor : null);
      break;
    }
    case "moulding": {
      ctx.save();
      ctx.beginPath();
      ctx.rect(content.x, content.y, content.w, content.h);
      ctx.clip();
      ctx.fillStyle = insetColor;
      ctx.fillRect(content.x, content.y, content.w, content.h);
      ctx.save();
      clipToPicture(ctx, doc, g);
      drawContent();
      ctx.restore();
      if (R === 0) drawMat(ctx, content, image, inset, u);
      else drawMat(ctx, content, image, 0, u);
      ctx.restore();
      drawMoulding(ctx, cardW, cardH, u, doc.frame.paint);
      break;
    }
    case "browser":
    case "window": {
      const bar = content.y;
      ctx.save();
      ctx.beginPath();
      roundRectPath(ctx, 0, 0, cardW, cardH, R);
      ctx.clip();
      ctx.fillStyle = pal.body;
      ctx.fillRect(0, 0, cardW, cardH);
      ctx.fillStyle = pal.bar;
      ctx.fillRect(0, 0, cardW, bar);
      ctx.fillStyle = pal.line;
      ctx.fillRect(0, bar - u, cardW, u);
      const mid = bar / 2;
      ctx.textBaseline = "middle";
      if (kind === "browser") {
        ctx.fillStyle = pal.dot;
        for (let i = 0; i < 3; i++) {
          ctx.beginPath();
          ctx.arc((24 + i * 20) * u, mid, 6 * u, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.strokeStyle = rgba(pal.text, 0.75);
        ctx.lineWidth = 1.8 * u;
        ctx.lineCap = "round";
        ctx.lineJoin = "round";
        const navX = 98 * u;
        if (cardW > 420 * u) {
          ctx.beginPath();
          ctx.moveTo(navX + 4 * u, mid - 5 * u);
          ctx.lineTo(navX - u, mid);
          ctx.lineTo(navX + 4 * u, mid + 5 * u);
          ctx.moveTo(navX + 22 * u, mid - 5 * u);
          ctx.lineTo(navX + 27 * u, mid);
          ctx.lineTo(navX + 22 * u, mid + 5 * u);
          ctx.stroke();
        }
        const left = (cardW > 420 * u ? 146 : 84) * u;
        const right = cardW - 52 * u;
        const fieldW = Math.min(right - left, Math.max(180 * u, cardW * 0.46));
        if (fieldW > 60 * u) {
          const fieldX = Math.max(left, Math.min((cardW - fieldW) / 2, right - fieldW));
          const fieldH = 28 * u;
          ctx.fillStyle = pal.field;
          ctx.beginPath();
          roundRectPath(ctx, fieldX, mid - fieldH / 2, fieldW, fieldH, 9 * u);
          ctx.fill();
          ctx.font = `500 ${(13 * u).toFixed(2)}px ${sans}`;
          ctx.fillStyle = pal.text;
          ctx.textAlign = "center";
          ctx.direction = "ltr";
          const label = fitText(ctx, doc.frame.url, fieldW - 44 * u);
          const labelW = ctx.measureText(label).width;
          ctx.fillText(label, fieldX + fieldW / 2 + 7 * u, mid + 0.5 * u);
          // A small ring stands in for the "site information" icon.
          ctx.beginPath();
          ctx.arc(fieldX + fieldW / 2 - labelW / 2 - 6 * u, mid, 3.6 * u, 0, Math.PI * 2);
          ctx.lineWidth = 1.5 * u;
          ctx.strokeStyle = rgba(pal.text, 0.7);
          ctx.stroke();
        }
        // A plus sign on the right, for "new tab".
        ctx.strokeStyle = rgba(pal.text, 0.75);
        ctx.lineWidth = 1.8 * u;
        ctx.beginPath();
        ctx.moveTo(cardW - 30 * u, mid);
        ctx.lineTo(cardW - 18 * u, mid);
        ctx.moveTo(cardW - 24 * u, mid - 6 * u);
        ctx.lineTo(cardW - 24 * u, mid + 6 * u);
        ctx.stroke();
      } else {
        // App glyph on the left, title in the middle, three plain controls on the right.
        ctx.fillStyle = pal.dot;
        ctx.beginPath();
        roundRectPath(ctx, 14 * u, mid - 7 * u, 14 * u, 14 * u, 4 * u);
        ctx.fill();
        ctx.font = `600 ${(13 * u).toFixed(2)}px ${sans}`;
        ctx.fillStyle = pal.text;
        ctx.textAlign = "center";
        ctx.direction = textDirection(doc.frame.title);
        // On narrow phone shots use the space between the app icon and the controls.
        const title = fitText(ctx, doc.frame.title, cardW - 148 * u);
        const center = Math.min(cardW / 2, cardW - 106 * u - ctx.measureText(title).width / 2);
        ctx.fillText(title, center, mid + 0.5 * u);
        ctx.strokeStyle = pal.text;
        ctx.lineWidth = 1.5 * u;
        ctx.lineCap = "round";
        const cxs = [cardW - 88 * u, cardW - 56 * u, cardW - 24 * u];
        ctx.beginPath();
        ctx.moveTo(cxs[0] - 5 * u, mid);
        ctx.lineTo(cxs[0] + 5 * u, mid);
        ctx.rect(cxs[1] - 5 * u, mid - 5 * u, 10 * u, 10 * u);
        ctx.moveTo(cxs[2] - 5 * u, mid - 5 * u);
        ctx.lineTo(cxs[2] + 5 * u, mid + 5 * u);
        ctx.moveTo(cxs[2] + 5 * u, mid - 5 * u);
        ctx.lineTo(cxs[2] - 5 * u, mid + 5 * u);
        ctx.stroke();
      }
      // Still inside the card's own clip, so a short screenshot cannot stick out past the rounded corners.
      paintContent([0, 0, R, R], inset > 0 ? insetColor : pal.body);
      ctx.restore();
      break;
    }
    case "phone":
    case "tablet": {
      const bezel = content.x;
      const outer = kind === "phone" ? R + bezel : R + bezel * 0.8;
      ctx.fillStyle = pal.device;
      ctx.beginPath();
      roundRectPath(ctx, 0, 0, cardW, cardH, outer);
      ctx.fill();
      ctx.strokeStyle = pal.deviceEdge;
      ctx.lineWidth = 1.5 * u;
      ctx.beginPath();
      roundRectPath(ctx, 1.5 * u, 1.5 * u, cardW - 3 * u, cardH - 3 * u, Math.max(0, outer - 1.5 * u));
      ctx.stroke();
      paintContent(R, inset > 0 ? insetColor : "#000000");
      // Camera: a punch-hole on the phone's screen, a dot in the tablet's bezel.
      ctx.fillStyle = kind === "phone" ? "#08090b" : rgba(doc.frame.theme === "dark" ? "#3a3f48" : "#9aa0aa", 1);
      ctx.beginPath();
      if (kind === "phone") ctx.arc(cardW / 2, content.y + 15 * u, 5.5 * u, 0, Math.PI * 2);
      else ctx.arc(cardW / 2, bezel / 2, 3.2 * u, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case "laptop": {
      const over = content.x - LAPTOP_BEZEL * u;
      const baseH = LAPTOP_BASE * u;
      const lidH = cardH - baseH;
      const rs = Math.min(R, 12 * u);
      const rl = rs + 10 * u;
      ctx.fillStyle = pal.device;
      ctx.beginPath();
      roundRectPath(ctx, over, 0, cardW - 2 * over, lidH, [rl, rl, 3 * u, 3 * u]);
      ctx.fill();
      ctx.strokeStyle = pal.deviceEdge;
      ctx.lineWidth = 1.5 * u;
      ctx.beginPath();
      roundRectPath(ctx, over + 1.5 * u, 1.5 * u, cardW - 2 * over - 3 * u, lidH - 1.5 * u, [rl - 1.5 * u, rl - 1.5 * u, 2 * u, 2 * u]);
      ctx.stroke();
      ctx.fillStyle = doc.frame.theme === "dark" ? "#3a3f48" : "#9aa0aa";
      ctx.beginPath();
      ctx.arc(cardW / 2, (LAPTOP_BEZEL * u) / 2, 2.4 * u, 0, Math.PI * 2);
      ctx.fill();
      paintContent(rs, inset > 0 ? insetColor : "#000000");
      // The base: a wider slab under the lid with a small thumb notch.
      const grad = ctx.createLinearGradient(0, lidH, 0, cardH);
      grad.addColorStop(0, pal.baseTop);
      grad.addColorStop(1, pal.baseBottom);
      ctx.fillStyle = grad;
      ctx.beginPath();
      roundRectPath(ctx, 0, lidH, cardW, baseH, [2 * u, 2 * u, baseH * 0.75, baseH * 0.75]);
      ctx.fill();
      ctx.fillStyle = rgba(doc.frame.theme === "dark" ? "#000000" : "#6b7280", 0.45);
      ctx.beginPath();
      const notch = Math.min(cardW * 0.16, 170 * u);
      roundRectPath(ctx, cardW / 2 - notch / 2, lidH, notch, baseH * 0.36, [0, 0, 6 * u, 6 * u]);
      ctx.fill();
      break;
    }
  }

  if (doc.border.width > 0 && doc.border.opacity > 0) {
    const bw = doc.border.width * u;
    ctx.save();
    ctx.strokeStyle = rgba(doc.border.color, doc.border.opacity / 100);
    ctx.lineWidth = bw;
    ctx.beginPath();
    outlinePath(ctx, kind, g, R, bw / 2);
    ctx.stroke();
    ctx.restore();
  }
}

/**
 * One corner of a frame, like the samples on the wall of a framing shop. The context is in canvas units
 * with the origin at that corner of the frame.
 */
export function drawCorner(ctx: CanvasRenderingContext2D, doc: Doc, insetColor: string, picture: { source: HTMLCanvasElement; width: number; height: number } | null): void {
  const { inset } = doc.layout;
  const contentW = 300;
  const contentH = 220;
  const insets = frameInsets(doc.frame.kind, contentW, 1);
  const content = { x: insets.l, y: insets.t, w: contentW, h: contentH };
  const image = { x: content.x + inset, y: content.y + inset, w: contentW - 2 * inset, h: contentH - 2 * inset };
  const cardH = contentH + insets.t + insets.b;
  // A laptop is recognised by its base, everything else by its top.
  if (doc.frame.kind === "laptop") ctx.translate(0, -cardH);
  drawFrame(ctx, doc, { cardW: contentW + insets.l + insets.r, cardH, content, image, u: 1 }, insetColor, () => {
    if (!picture) return;
    const scale = Math.max(image.w / picture.width, image.h / picture.height);
    ctx.drawImage(picture.source, image.x, image.y, picture.width * scale, picture.height * scale);
  });
}
