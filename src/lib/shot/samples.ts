import { imageFromCanvas } from "./image";
import { locale, t } from "../../i18n";
import { textDirection } from "./text";
import type { Rect, SampleId, ShotImage } from "./types";

/**
 * Sample "screenshots" are drawn in code. They are made-up interfaces with made-up data, so
 * there is nothing borrowed from a real product and nothing to download.
 */

export const samples: { id: SampleId; label: string; hint: string }[] = [
  { id: "dashboard", label: "Dashboard", hint: "A desktop web app, 1440 × 900" },
  { id: "mobile", label: "Mobile app", hint: "A phone screen, 780 × 1688" },
  { id: "code", label: "Code editor", hint: "A dark editor, 1600 × 1000" },
];

const SANS = '"Loadout Script", ui-sans-serif, system-ui, -apple-system, "Segoe UI", Roboto, Arial, sans-serif';
const MONO = '"Loadout Script", ui-monospace, "Cascadia Code", Menlo, Consolas, monospace';

function rng(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

type Ctx = CanvasRenderingContext2D;

function box(ctx: Ctx, x: number, y: number, w: number, h: number, r: number, fill: string | CanvasGradient, stroke?: string): void {
  const rr = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.arcTo(x + w, y, x + w, y + h, rr);
  ctx.arcTo(x + w, y + h, x, y + h, rr);
  ctx.arcTo(x, y + h, x, y, rr);
  ctx.arcTo(x, y, x + w, y, rr);
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = 1;
    ctx.stroke();
  }
}

// Keep the same field locations across languages so existing annotations stay anchored.
function label(ctx: Ctx, text: string, x: number, y: number, font: string, color: string, align: CanvasTextAlign = "left", maxWidth?: number): void {
  ctx.font = font;
  ctx.direction = textDirection(text);
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.textBaseline = "alphabetic";
  if (maxWidth) ctx.fillText(text, x, y, maxWidth);
  else ctx.fillText(text, x, y);
}

function usd(lang: string, digits = 2, signed = false) {
  return new Intl.NumberFormat(lang, {
    style: "currency", currency: "USD", currencyDisplay: "narrowSymbol",
    minimumFractionDigits: digits, maximumFractionDigits: digits, signDisplay: signed ? "always" : "auto",
  });
}

/** The back office of Kettle & Pine, a made-up shop for people who take tea up mountains. */
function drawDashboard(ctx: Ctx, lang: string): void {
  const W = 1440;
  const H = 900;
  const rand = rng(11);
  const ink = "#14241d";
  const quiet = "#66756d";
  const pale = "#93a199";
  const green = "#12694d";
  const line = "#dfe6e1";
  ctx.fillStyle = "#f3f6f3";
  ctx.fillRect(0, 0, W, H);

  // Sidebar
  ctx.fillStyle = "#123b2e";
  ctx.fillRect(0, 0, 248, H);
  // The mark: a kettle with its lid, handle and spout.
  box(ctx, 28, 28, 36, 36, 6, "#f5a83c");
  ctx.fillStyle = "#123b2e";
  ctx.beginPath();
  ctx.moveTo(36, 56);
  ctx.lineTo(38.5, 43);
  ctx.lineTo(51.5, 43);
  ctx.lineTo(54, 56);
  ctx.closePath();
  ctx.fill();
  ctx.fillRect(43, 38.5, 4, 3);
  ctx.beginPath();
  ctx.moveTo(52, 48);
  ctx.lineTo(58, 43.5);
  ctx.strokeStyle = "#123b2e";
  ctx.lineWidth = 2.6;
  ctx.stroke();
  label(ctx, "Kettle & Pine", 76, 53, `700 20px ${SANS}`, "#ffffff");
  const nav = ["Overview", "Orders", "Customers", "Products", "Reports", "Settings"];
  nav.forEach((item, i) => {
    const y = 104 + i * 48;
    if (i === 0) box(ctx, 16, y - 6, 216, 40, 6, "#1f5644");
    box(ctx, 32, y + 4, 20, 20, 4, i === 0 ? "#f5a83c" : "#41705f");
    label(ctx, t(item), 66, y + 20, `${i === 0 ? 600 : 500} 15px ${SANS}`, i === 0 ? "#ffffff" : "#b6d0c4", "left", 156);
  });
  box(ctx, 20, H - 92, 208, 64, 6, "#1a4a3a");
  ctx.beginPath();
  ctx.arc(52, H - 60, 18, 0, Math.PI * 2);
  ctx.fillStyle = "#f7cf8d";
  ctx.fill();
  label(ctx, "AM", 52, H - 55, `700 13px ${SANS}`, "#123b2e", "center");
  label(ctx, "Ada Moreno", 80, H - 64, `600 14px ${SANS}`, "#ffffff");
  label(ctx, "ada@kettlepine.example", 80, H - 45, `400 12px ${SANS}`, "#b6d0c4", "left", 140);

  // Header
  label(ctx, t("Overview"), 288, 62, `700 28px ${SANS}`, ink);
  label(ctx, t("Monday, a quiet start to the week"), 288, 88, `400 14px ${SANS}`, quiet, "left", 698);
  box(ctx, 1010, 36, 250, 42, 6, "#ffffff", line);
  label(ctx, t("Search orders…"), 1048, 62, `400 14px ${SANS}`, pale, "left", 202);
  ctx.beginPath();
  ctx.arc(1030, 57, 6, 0, Math.PI * 2);
  ctx.strokeStyle = pale;
  ctx.lineWidth = 2;
  ctx.stroke();
  box(ctx, 1276, 36, 132, 42, 6, green);
  label(ctx, t("New order"), 1342, 62, `600 14px ${SANS}`, "#ffffff", "center", 116);

  // Stat cards
  const percent = { style: "percent", minimumFractionDigits: 1, maximumFractionDigits: 1 } as const;
  const change = new Intl.NumberFormat(lang, { ...percent, signDisplay: "always" });
  const stats = [
    { name: "Revenue", value: usd(lang, 0).format(48290), delta: 0.124, up: true },
    { name: "Orders", value: (1284).toLocaleString(lang), delta: 0.041, up: true },
    { name: "Refunds", value: (23).toLocaleString(lang), delta: -0.08, up: false },
    { name: "Conversion", value: (0.036).toLocaleString(lang, percent), delta: 0.003, up: true },
  ];
  stats.forEach((st, i) => {
    const x = 288 + i * 284;
    box(ctx, x, 120, 268, 124, 8, "#ffffff", line);
    label(ctx, t(st.name), x + 22, 154, `500 14px ${SANS}`, quiet, "left", 152);
    label(ctx, st.value, x + 22, 200, `700 34px ${SANS}`, ink, "left", 224);
    label(ctx, change.format(st.delta), x + 246, 154, `600 13px ${SANS}`, st.up ? green : "#b4321f", "right", 72);
    box(ctx, x + 22, 218, 224, 4, 2, "#e8eeea");
    box(ctx, x + 22, 218, [168, 122, 40, 92][i], 4, 2, st.up ? green : "#e2674f");
  });

  // Chart
  box(ctx, 288, 268, 724, 340, 8, "#ffffff", line);
  label(ctx, t("Revenue by week"), 312, 306, `600 17px ${SANS}`, ink);
  label(ctx, t("Last 12 weeks"), 312, 328, `400 13px ${SANS}`, quiet);
  for (let i = 0; i < 4; i++) {
    ctx.fillStyle = "#e8eeea";
    ctx.fillRect(312, 372 + i * 56, 676, 1);
  }
  const heights: number[] = [];
  for (let i = 0; i < 12; i++) heights.push(60 + rand() * 150 + i * 4);
  heights.forEach((h, i) => {
    const x = 326 + i * 56;
    box(ctx, x, 580 - h, 32, h, 3, i === heights.length - 1 ? green : "#a9cdbd");
  });
  ctx.beginPath();
  heights.forEach((h, i) => {
    const x = 342 + i * 56;
    const y = 560 - h * 0.8 - Math.sin(i / 1.6) * 22;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  });
  ctx.strokeStyle = "#f08a24";
  ctx.lineWidth = 3;
  ctx.lineJoin = "round";
  ctx.stroke();

  // Top products
  box(ctx, 1028, 268, 380, 340, 8, "#ffffff", line);
  label(ctx, t("Top products"), 1052, 306, `600 17px ${SANS}`, ink, "left", 332);
  const products = ["Trail backpack", "Enamel mug", "Field notebook", "Wool socks", "Brass lantern"];
  products.forEach((name, i) => {
    const y = 346 + i * 50;
    box(ctx, 1052, y, 34, 34, 4, ["#d6e7de", "#fbe3bf", "#cfe3ec", "#f6d3ca", "#ece6cf"][i]);
    label(ctx, t(name), 1100, y + 16, `500 14px ${SANS}`, ink, "left", 278);
    const wBar = 250 - i * 34 - rand() * 24;
    box(ctx, 1100, y + 24, 280, 6, 3, "#e8eeea");
    box(ctx, 1100, y + 24, wBar, 6, 3, green);
  });

  // Orders table
  box(ctx, 288, 632, 1120, 240, 8, "#ffffff", line);
  label(ctx, t("Recent orders"), 312, 670, `600 17px ${SANS}`, ink);
  const cols = [312, 470, 760, 1010, 1180, 1300];
  ["Order", "Customer", "Email", "Date", "Total", "Status"].forEach((c, i) => label(ctx, t(c), cols[i], 704, `600 12px ${SANS}`, pale, "left", (cols[i + 1] ?? 1396) - cols[i] - 10));
  const day = new Intl.DateTimeFormat(lang === "en" ? "en-GB" : lang, { timeZone: "UTC", month: "short", day: "numeric" });
  const date = (d: number) => day.format(Date.UTC(2024, 2, d));
  const money = usd(lang);
  const rows = [
    ["#10482", "Lena Whitfield", "lena.whitfield@mail.example", date(12), money.format(214), "Paid"],
    ["#10481", "Tomás Okafor", "t.okafor@mail.example", date(12), money.format(58.4), "Paid"],
    ["#10480", "Priya Lindqvist", "priya.l@mail.example", date(11), money.format(1049.99), "Pending"],
    ["#10479", "Jun Castellano", "jun.castellano@mail.example", date(11), money.format(32), "Refunded"],
  ];
  rows.forEach((row, r) => {
    const y = 742 + r * 34;
    ctx.fillStyle = "#e8eeea";
    ctx.fillRect(312, y - 22, 1072, 1);
    row.forEach((cell, i) => {
      if (i === 5) {
        const tone = cell === "Paid" ? green : cell === "Pending" ? "#c26a08" : "#b4321f";
        box(ctx, cols[i], y - 9, 9, 9, 2, tone);
        label(ctx, t(cell), cols[i] + 17, y, `600 13px ${SANS}`, tone, "left", 76);
      } else {
        label(ctx, cell, cols[i], y, `${i === 0 ? 600 : 400} 14px ${i === 0 ? MONO : SANS}`, i === 2 ? quiet : ink, "left", cols[i + 1] - cols[i] - 10);
      }
    });
  });
}

function drawMobile(ctx: Ctx, lang: string): void {
  const W = 780;
  const H = 1688;
  ctx.fillStyle = "#fbfaf7";
  ctx.fillRect(0, 0, W, H);
  // Status bar
  const clock = new Intl.DateTimeFormat(lang, { timeZone: "UTC", hour: "numeric", minute: "2-digit", hourCycle: "h23" });
  label(ctx, lang === "en" ? "9:41" : clock.format(Date.UTC(2024, 2, 12, 9, 41)), 64, 76, `600 30px ${SANS}`, "#1c1917");
  box(ctx, 640, 50, 56, 28, 8, "#1c1917");
  box(ctx, 590, 56, 34, 22, 5, "#1c1917");
  // Header
  label(ctx, t("Good morning,"), 56, 190, `400 34px ${SANS}`, "#78716c", "left", 560);
  label(ctx, "Riley", 56, 250, `700 60px ${SANS}`, "#1c1917");
  ctx.beginPath();
  ctx.arc(680, 208, 46, 0, Math.PI * 2);
  ctx.fillStyle = "#fb923c";
  ctx.fill();
  label(ctx, "R", 680, 224, `700 44px ${SANS}`, "#ffffff", "center");

  // Balance card
  const g = ctx.createLinearGradient(40, 310, 740, 650);
  g.addColorStop(0, "#0f766e");
  g.addColorStop(1, "#134e4a");
  box(ctx, 40, 310, 700, 340, 44, g);
  label(ctx, t("Trip budget"), 88, 386, `500 30px ${SANS}`, "#99f6e4", "left", 604);
  label(ctx, usd(lang).format(2480.5), 88, 478, `700 84px ${SANS}`, "#ffffff", "left", 604);
  label(ctx, t("Card ending 4417"), 88, 536, `400 28px ${MONO}`, "#ccfbf1", "left", 604);
  box(ctx, 88, 574, 300, 14, 7, "#115e59");
  box(ctx, 88, 574, 196, 14, 7, "#5eead4");
  label(ctx, t("{percent} spent", { percent: (0.65).toLocaleString(lang, { style: "percent" }) }), 692, 590, `500 26px ${SANS}`, "#ccfbf1", "right", 288);

  // Quick actions
  const actions = ["Add", "Split", "Scan", "Export"];
  actions.forEach((name, i) => {
    const x = 40 + i * 180;
    box(ctx, x, 690, 160, 150, 36, "#ffffff", "#e7e5e4");
    box(ctx, x + 52, 716, 56, 56, 18, ["#fed7aa", "#bfdbfe", "#ddd6fe", "#bbf7d0"][i]);
    label(ctx, t(name), x + 80, 816, `600 26px ${SANS}`, "#1c1917", "center", 142);
  });

  label(ctx, t("Recent"), 56, 924, `700 40px ${SANS}`, "#1c1917", "left", 376);
  label(ctx, t("See all"), 724, 922, `500 28px ${SANS}`, "#0f766e", "right", 276);
  const tue = new Intl.DateTimeFormat(lang, { timeZone: "UTC", weekday: "short" }).format(Date.UTC(2024, 2, 12));
  const money = usd(lang, 2, true);
  const items: [string, string, string, number, string][] = [
    ["Harbour ferry", "Transport", t("Today"), -18, "#bfdbfe"],
    ["Noodle bar", "Food", t("Today"), -27.4, "#fed7aa"],
    ["Museum tickets", "Culture", t("Yesterday"), -44, "#ddd6fe"],
    ["Refund: hostel", "Lodging", t("Yesterday"), 120, "#bbf7d0"],
    ["Bike rental", "Transport", tue, -32.5, "#bfdbfe"],
  ];
  items.forEach(([title, category, date, amount, color], i) => {
    const y = 960 + i * 124;
    box(ctx, 40, y, 700, 108, 30, "#ffffff", "#e7e5e4");
    box(ctx, 64, y + 22, 64, 64, 20, color);
    label(ctx, t(title), 152, y + 50, `600 30px ${SANS}`, "#1c1917", "left", 346);
    label(ctx, `${t(category)}, ${date}`, 152, y + 86, `400 24px ${SANS}`, "#78716c", "left", 346);
    label(ctx, money.format(amount), 712, y + 66, `600 30px ${MONO}`, amount > 0 ? "#15803d" : "#1c1917", "right", 196);
  });
  // Tab bar
  box(ctx, 40, H - 150, 700, 110, 55, "#1c1917");
  for (let i = 0; i < 4; i++) {
    ctx.beginPath();
    ctx.arc(128 + i * 175, H - 95, i === 0 ? 26 : 16, 0, Math.PI * 2);
    ctx.fillStyle = i === 0 ? "#5eead4" : "#57534e";
    ctx.fill();
  }
}

/** Looks like a key, opens nothing. */
export const SAMPLE_KEY = "demo_key_7f3a91c2e84b40d6a5";
/** Where the lines of code begin. */
export const CODE_LEFT = 424;
const CODE_FONT = `400 17px ${MONO}`;

/** Where the key stands in the sample "Code editor", in its pixels. */
export function sampleKeyArea(): Rect {
  const ctx = document.createElement("canvas").getContext("2d");
  if (!ctx) return { x: 580, y: 236, w: 270, h: 22 };
  ctx.font = CODE_FONT;
  const width = (parts: string[]) => parts.reduce((sum, part) => sum + ctx.measureText(part).width, 0);
  return { x: CODE_LEFT + width(["const", " API_KEY ", "=", ' "']), y: 236, w: ctx.measureText(SAMPLE_KEY).width, h: 21 };
}

function drawCode(ctx: Ctx): void {
  const W = 1600;
  const H = 1000;
  ctx.fillStyle = "#12141c";
  ctx.fillRect(0, 0, W, H);
  // Activity rail and file tree
  ctx.fillStyle = "#0c0e14";
  ctx.fillRect(0, 0, 64, H);
  for (let i = 0; i < 5; i++) box(ctx, 18, 24 + i * 58, 28, 28, 8, i === 0 ? "#8e9bff" : "#2a2e3d");
  ctx.fillStyle = "#161924";
  ctx.fillRect(64, 0, 280, H);
  label(ctx, t("EXPLORER"), 88, 44, `600 13px ${SANS}`, "#7b8198", "left", 230);
  const tree: [string, number, boolean][] = [
    ["weather-station", 0, false],
    ["src", 1, false],
    ["sensors.ts", 2, false],
    ["uplink.ts", 2, true],
    ["config.ts", 2, false],
    ["tests", 1, false],
    ["uplink.test.ts", 2, false],
    ["package.json", 1, false],
    ["README.md", 1, false],
  ];
  tree.forEach(([name, depth, active], i) => {
    const y = 84 + i * 34;
    if (active) {
      ctx.fillStyle = "#23283a";
      ctx.fillRect(64, y - 22, 280, 34);
    }
    label(ctx, name, 92 + depth * 20, y, `${depth === 0 ? 600 : 400} 15px ${SANS}`, active ? "#f5f6fa" : "#a6adc4");
  });
  // Tabs
  ctx.fillStyle = "#0f1118";
  ctx.fillRect(344, 0, W - 344, 48);
  ctx.fillStyle = "#12141c";
  ctx.fillRect(344, 0, 180, 48);
  ctx.fillStyle = "#ff7a3d";
  ctx.fillRect(344, 0, 180, 2);
  label(ctx, "uplink.ts", 372, 30, `500 15px ${SANS}`, "#f5f6fa");
  label(ctx, "config.ts", 552, 30, `400 15px ${SANS}`, "#7b8198");

  // Code
  const K = "#c792ea";
  const S = "#a5e075";
  const F = "#82aaff";
  const N = "#f78c6c";
  const C = "#5c6380";
  const T = "#d5d9e8";
  const lines: [string, string][][] = [
    [["// ", C], [t("Sends batched readings to the collector every minute."), C]],
    [["import", K], [" { ", T], ["readSensors", F], [" } ", T], ["from", K], [' "./sensors"', S], [";", T]],
    [["import", K], [" { ", T], ["config", F], [" } ", T], ["from", K], [' "./config"', S], [";", T]],
    [],
    [["const", K], [" ENDPOINT ", T], ["=", K], [' "https://collector.example/v2/readings"', S], [";", T]],
    [["const", K], [" API_KEY ", T], ["=", K], [` "${SAMPLE_KEY}"`, S], [";", T]],
    [["const", K], [" BATCH_SIZE ", T], ["=", K], [" 24", N], [";", T]],
    [],
    [["export async function", K], [" flush", F], ["(", T], ["queue", N], [": Reading[]) {", T]],
    [["  if", K], [" (queue.length ", T], ["<", K], [" BATCH_SIZE) ", T], ["return", K], [" queue;", T]],
    [["  const", K], [" batch ", T], ["=", K], [" queue.", T], ["splice", F], ["(", T], ["0", N], [", BATCH_SIZE);", T]],
    [["  const", K], [" response ", T], ["=", K], [" await", K], [" fetch", F], ["(ENDPOINT, {", T]],
    [["    method: ", T], ['"POST"', S], [",", T]],
    [["    headers: { authorization: ", T], ["`Bearer ${API_KEY}`", S], [" },", T]],
    [["    body: JSON.", T], ["stringify", F], ["({ station: config.id, batch }),", T]],
    [["  });", T]],
    [["  if", K], [" (", T], ["!", K], ["response.ok) ", T], ["throw new", K], [" UplinkError", F], ["(response.status);", T]],
    [["  return", K], [" queue;", T]],
    [["}", T]],
    [],
    [["setInterval", F], ["(() ", T], ["=>", K], [" flush", F], ["(", T], ["readSensors", F], ["()), ", T], ["60_000", N], [");", T]],
  ];
  lines.forEach((parts, i) => {
    const y = 92 + i * 32;
    if (i === 5) {
      ctx.fillStyle = "#1b1f2d";
      ctx.fillRect(344, y - 22, W - 344, 32);
    }
    label(ctx, String(i + 1), 398, y, `400 16px ${MONO}`, "#454b63", "right");
    let x = CODE_LEFT;
    for (const [text, color] of parts) {
      label(ctx, text, x, y, CODE_FONT, color, "left", W - x - 16);
      x += ctx.measureText(text).width;
    }
  });
  // Terminal
  ctx.fillStyle = "#0c0e14";
  ctx.fillRect(344, 790, W - 344, 178);
  ctx.fillStyle = "#23283a";
  ctx.fillRect(344, 790, W - 344, 1);
  label(ctx, t("TERMINAL"), 372, 822, `600 13px ${SANS}`, "#7b8198");
  label(ctx, "$ npm test", 372, 858, `400 16px ${MONO}`, "#d5d9e8");
  label(ctx, `✓ uplink › ${t("flushes a full batch")} (12 ms)`, 372, 888, `400 16px ${MONO}`, "#a5e075");
  label(ctx, `✓ uplink › ${t("keeps a partial batch queued")} (3 ms)`, 372, 916, `400 16px ${MONO}`, "#a5e075");
  label(ctx, t("Tests: 2 passed, 2 total"), 372, 946, `400 16px ${MONO}`, "#7b8198");
  // Status bar
  ctx.fillStyle = "#3b45b0";
  ctx.fillRect(0, 968, W, 32);
  label(ctx, "main", 20, 990, `500 14px ${SANS}`, "#ffffff");
  label(ctx, `TypeScript   UTF-8   ${t("Ln 6, Col 12")}`, W - 20, 990, `400 14px ${SANS}`, "#ffffff", "right");
}

const sizes: Record<SampleId, [number, number]> = { dashboard: [1440, 900], mobile: [780, 1688], code: [1600, 1000] };

/** `density` draws the same picture with more pixels, for places that show it enlarged. */
export function makeSample(id: SampleId, lang = locale(), density = 1): ShotImage {
  const [w, h] = sizes[id];
  const canvas = document.createElement("canvas");
  canvas.width = w * density;
  canvas.height = h * density;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (ctx) {
    ctx.scale(density, density);
    if (id === "dashboard") drawDashboard(ctx, lang);
    else if (id === "mobile") drawMobile(ctx, lang);
    else drawCode(ctx);
  }
  return imageFromCanvas(canvas, id);
}

export function isSampleId(value: string | null): value is SampleId {
  return value === "dashboard" || value === "mobile" || value === "code";
}
