import { imageFromCanvas } from "./image";
import type { ShotImage } from "./types";

/**
 * Sample "screenshots" are drawn in code. They are made-up interfaces with made-up data, so
 * there is nothing borrowed from a real product and nothing to download.
 */

export type SampleId = "dashboard" | "mobile" | "code";

export const samples: { id: SampleId; label: string; hint: string }[] = [
  { id: "dashboard", label: "Dashboard", hint: "A desktop web app, 1440 × 900" },
  { id: "mobile", label: "Mobile app", hint: "A phone screen, 780 × 1688" },
  { id: "code", label: "Code editor", hint: "A dark editor, 1600 × 1000" },
];

const SANS = 'ui-sans-serif, system-ui, -apple-system, "Segoe UI", Roboto, Arial, sans-serif';
const MONO = 'ui-monospace, "Cascadia Code", Menlo, Consolas, monospace';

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

function label(ctx: Ctx, text: string, x: number, y: number, font: string, color: string, align: CanvasTextAlign = "left"): void {
  ctx.font = font;
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.textBaseline = "alphabetic";
  ctx.fillText(text, x, y);
}

function drawDashboard(ctx: Ctx): void {
  const W = 1440;
  const H = 900;
  const rand = rng(11);
  ctx.fillStyle = "#f6f7fb";
  ctx.fillRect(0, 0, W, H);

  // Sidebar
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, 248, H);
  ctx.fillStyle = "#e8eaf1";
  ctx.fillRect(248, 0, 1, H);
  box(ctx, 28, 28, 34, 34, 10, "#7c3aed");
  label(ctx, "Northwind", 74, 52, `700 19px ${SANS}`, "#171a26");
  const nav = ["Overview", "Orders", "Customers", "Products", "Reports", "Settings"];
  nav.forEach((item, i) => {
    const y = 104 + i * 48;
    if (i === 0) box(ctx, 16, y - 6, 216, 40, 10, "#f1ebff");
    box(ctx, 32, y + 4, 20, 20, 6, i === 0 ? "#7c3aed" : "#d6d9e4");
    label(ctx, item, 66, y + 20, `${i === 0 ? 600 : 500} 15px ${SANS}`, i === 0 ? "#5b21b6" : "#596075");
  });
  box(ctx, 20, H - 92, 208, 64, 14, "#f6f7fb");
  ctx.beginPath();
  ctx.arc(52, H - 60, 18, 0, Math.PI * 2);
  ctx.fillStyle = "#fbbf24";
  ctx.fill();
  label(ctx, "Ada Moreno", 80, H - 64, `600 14px ${SANS}`, "#171a26");
  label(ctx, "ada@northwind.example", 80, H - 45, `400 12px ${SANS}`, "#7a8197");

  // Header
  label(ctx, "Overview", 288, 62, `700 28px ${SANS}`, "#171a26");
  label(ctx, "Monday, a quiet start to the week", 288, 88, `400 14px ${SANS}`, "#7a8197");
  box(ctx, 1010, 36, 250, 42, 12, "#ffffff", "#e3e6ef");
  label(ctx, "Search orders…", 1048, 62, `400 14px ${SANS}`, "#9aa1b4");
  ctx.beginPath();
  ctx.arc(1030, 57, 6, 0, Math.PI * 2);
  ctx.strokeStyle = "#9aa1b4";
  ctx.lineWidth = 2;
  ctx.stroke();
  box(ctx, 1276, 36, 132, 42, 12, "#7c3aed");
  label(ctx, "New order", 1342, 62, `600 14px ${SANS}`, "#ffffff", "center");

  // Stat cards
  const stats = [
    { name: "Revenue", value: "$48,290", delta: "+12.4%", up: true },
    { name: "Orders", value: "1,284", delta: "+4.1%", up: true },
    { name: "Refunds", value: "23", delta: "-8.0%", up: false },
    { name: "Conversion", value: "3.6%", delta: "+0.3%", up: true },
  ];
  stats.forEach((st, i) => {
    const x = 288 + i * 284;
    box(ctx, x, 120, 268, 124, 16, "#ffffff", "#e8eaf1");
    label(ctx, st.name, x + 22, 154, `500 14px ${SANS}`, "#7a8197");
    label(ctx, st.value, x + 22, 200, `700 32px ${SANS}`, "#171a26");
    box(ctx, x + 180, 136, 68, 26, 13, st.up ? "#dcfce7" : "#fee2e2");
    label(ctx, st.delta, x + 214, 154, `600 12px ${SANS}`, st.up ? "#15803d" : "#b91c1c", "center");
  });

  // Chart
  box(ctx, 288, 268, 724, 340, 16, "#ffffff", "#e8eaf1");
  label(ctx, "Revenue by week", 312, 306, `600 17px ${SANS}`, "#171a26");
  label(ctx, "Last 12 weeks", 312, 328, `400 13px ${SANS}`, "#7a8197");
  for (let i = 0; i < 4; i++) {
    ctx.fillStyle = "#eef0f6";
    ctx.fillRect(312, 372 + i * 56, 676, 1);
  }
  const heights: number[] = [];
  for (let i = 0; i < 12; i++) heights.push(60 + rand() * 150 + i * 4);
  heights.forEach((h, i) => {
    const x = 326 + i * 56;
    const g = ctx.createLinearGradient(0, 580 - h, 0, 580);
    g.addColorStop(0, "#a78bfa");
    g.addColorStop(1, "#7c3aed");
    box(ctx, x, 580 - h, 32, h, 8, g);
  });
  ctx.beginPath();
  heights.forEach((h, i) => {
    const x = 342 + i * 56;
    const y = 560 - h * 0.8 - Math.sin(i / 1.6) * 22;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  });
  ctx.strokeStyle = "#f59e0b";
  ctx.lineWidth = 3;
  ctx.lineJoin = "round";
  ctx.stroke();

  // Top products
  box(ctx, 1028, 268, 380, 340, 16, "#ffffff", "#e8eaf1");
  label(ctx, "Top products", 1052, 306, `600 17px ${SANS}`, "#171a26");
  const products = ["Trail backpack", "Enamel mug", "Field notebook", "Wool socks", "Brass lantern"];
  products.forEach((name, i) => {
    const y = 346 + i * 50;
    box(ctx, 1052, y, 34, 34, 9, ["#ede9fe", "#fef3c7", "#dcfce7", "#fee2e2", "#e0f2fe"][i]);
    label(ctx, name, 1100, y + 16, `500 14px ${SANS}`, "#171a26");
    const wBar = 120 + rand() * 150;
    box(ctx, 1100, y + 24, 280, 6, 3, "#eef0f6");
    box(ctx, 1100, y + 24, wBar, 6, 3, "#7c3aed");
  });

  // Orders table
  box(ctx, 288, 632, 1120, 240, 16, "#ffffff", "#e8eaf1");
  label(ctx, "Recent orders", 312, 670, `600 17px ${SANS}`, "#171a26");
  const cols = [312, 470, 760, 1010, 1180, 1300];
  ["Order", "Customer", "Email", "Date", "Total", "Status"].forEach((c, i) => label(ctx, c, cols[i], 704, `600 12px ${SANS}`, "#9aa1b4"));
  const rows = [
    ["#10482", "Lena Whitfield", "lena.whitfield@mail.example", "12 Mar", "$214.00", "Paid"],
    ["#10481", "Tomás Okafor", "t.okafor@mail.example", "12 Mar", "$58.40", "Paid"],
    ["#10480", "Priya Lindqvist", "priya.l@mail.example", "11 Mar", "$1,049.99", "Pending"],
    ["#10479", "Jun Castellano", "jun.castellano@mail.example", "11 Mar", "$32.00", "Refunded"],
  ];
  rows.forEach((row, r) => {
    const y = 742 + r * 34;
    ctx.fillStyle = "#f0f2f7";
    ctx.fillRect(312, y - 22, 1072, 1);
    row.forEach((cell, i) => {
      if (i === 5) {
        const tone = cell === "Paid" ? ["#dcfce7", "#15803d"] : cell === "Pending" ? ["#fef3c7", "#b45309"] : ["#fee2e2", "#b91c1c"];
        box(ctx, cols[i], y - 16, 84, 24, 12, tone[0]);
        label(ctx, cell, cols[i] + 42, y, `600 12px ${SANS}`, tone[1], "center");
      } else {
        label(ctx, cell, cols[i], y, `${i === 0 ? 600 : 400} 14px ${i === 0 ? MONO : SANS}`, i === 2 ? "#596075" : "#171a26");
      }
    });
  });
}

function drawMobile(ctx: Ctx): void {
  const W = 780;
  const H = 1688;
  ctx.fillStyle = "#fbfaf7";
  ctx.fillRect(0, 0, W, H);
  // Status bar
  label(ctx, "9:41", 64, 76, `600 30px ${SANS}`, "#1c1917");
  box(ctx, 640, 50, 56, 28, 8, "#1c1917");
  box(ctx, 590, 56, 34, 22, 5, "#1c1917");
  // Header
  label(ctx, "Good morning,", 56, 190, `400 34px ${SANS}`, "#78716c");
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
  label(ctx, "Trip budget", 88, 386, `500 30px ${SANS}`, "#99f6e4");
  label(ctx, "$2,480.50", 88, 478, `700 84px ${SANS}`, "#ffffff");
  label(ctx, "Card ending 4417", 88, 536, `400 28px ${MONO}`, "#ccfbf1");
  box(ctx, 88, 574, 300, 14, 7, "#115e59");
  box(ctx, 88, 574, 196, 14, 7, "#5eead4");
  label(ctx, "65% spent", 692, 590, `500 26px ${SANS}`, "#ccfbf1", "right");

  // Quick actions
  const actions = ["Add", "Split", "Scan", "Export"];
  actions.forEach((name, i) => {
    const x = 40 + i * 180;
    box(ctx, x, 690, 160, 150, 36, "#ffffff", "#e7e5e4");
    box(ctx, x + 52, 716, 56, 56, 18, ["#fed7aa", "#bfdbfe", "#ddd6fe", "#bbf7d0"][i]);
    label(ctx, name, x + 80, 816, `600 26px ${SANS}`, "#1c1917", "center");
  });

  label(ctx, "Recent", 56, 924, `700 40px ${SANS}`, "#1c1917");
  label(ctx, "See all", 724, 922, `500 28px ${SANS}`, "#0f766e", "right");
  const items = [
    ["Harbour ferry", "Transport · Today", "-$18.00", "#bfdbfe"],
    ["Noodle bar", "Food · Today", "-$27.40", "#fed7aa"],
    ["Museum tickets", "Culture · Yesterday", "-$44.00", "#ddd6fe"],
    ["Refund: hostel", "Lodging · Yesterday", "+$120.00", "#bbf7d0"],
    ["Bike rental", "Transport · Tue", "-$32.50", "#bfdbfe"],
  ];
  items.forEach((it, i) => {
    const y = 960 + i * 124;
    box(ctx, 40, y, 700, 108, 30, "#ffffff", "#e7e5e4");
    box(ctx, 64, y + 22, 64, 64, 20, it[3]);
    label(ctx, it[0], 152, y + 50, `600 30px ${SANS}`, "#1c1917");
    label(ctx, it[1], 152, y + 86, `400 24px ${SANS}`, "#78716c");
    label(ctx, it[2], 712, y + 66, `600 30px ${MONO}`, it[2].startsWith("+") ? "#15803d" : "#1c1917", "right");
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

function drawCode(ctx: Ctx): void {
  const W = 1600;
  const H = 1000;
  ctx.fillStyle = "#12141c";
  ctx.fillRect(0, 0, W, H);
  // Activity rail and file tree
  ctx.fillStyle = "#0c0e14";
  ctx.fillRect(0, 0, 64, H);
  for (let i = 0; i < 5; i++) box(ctx, 18, 24 + i * 58, 28, 28, 8, i === 0 ? "#e879f9" : "#2a2e3d");
  ctx.fillStyle = "#161924";
  ctx.fillRect(64, 0, 280, H);
  label(ctx, "EXPLORER", 88, 44, `600 13px ${SANS}`, "#7b8198");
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
  ctx.fillStyle = "#e879f9";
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
    [["// Sends batched readings to the collector every minute.", C]],
    [["import", K], [" { ", T], ["readSensors", F], [" } ", T], ["from", K], [' "./sensors"', S], [";", T]],
    [["import", K], [" { ", T], ["config", F], [" } ", T], ["from", K], [' "./config"', S], [";", T]],
    [],
    [["const", K], [" ENDPOINT ", T], ["=", K], [' "https://collector.example/v2/readings"', S], [";", T]],
    [["const", K], [" API_KEY ", T], ["=", K], [' "demo_key_7f3a91c2e84b40d6a5"', S], [";", T]],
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
    let x = 424;
    for (const [text, color] of parts) {
      label(ctx, text, x, y, `400 17px ${MONO}`, color);
      x += ctx.measureText(text).width;
    }
  });
  // Terminal
  ctx.fillStyle = "#0c0e14";
  ctx.fillRect(344, 790, W - 344, 178);
  ctx.fillStyle = "#23283a";
  ctx.fillRect(344, 790, W - 344, 1);
  label(ctx, "TERMINAL", 372, 822, `600 13px ${SANS}`, "#7b8198");
  label(ctx, "$ npm test", 372, 858, `400 16px ${MONO}`, "#d5d9e8");
  label(ctx, "✓ uplink › flushes a full batch (12 ms)", 372, 888, `400 16px ${MONO}`, "#a5e075");
  label(ctx, "✓ uplink › keeps a partial batch queued (3 ms)", 372, 916, `400 16px ${MONO}`, "#a5e075");
  label(ctx, "Tests: 2 passed, 2 total", 372, 946, `400 16px ${MONO}`, "#7b8198");
  // Status bar
  ctx.fillStyle = "#a21caf";
  ctx.fillRect(0, 968, W, 32);
  label(ctx, "main", 20, 990, `500 14px ${SANS}`, "#ffffff");
  label(ctx, "TypeScript   UTF-8   Ln 6, Col 12", W - 20, 990, `400 14px ${SANS}`, "#fdf4ff", "right");
}

const sizes: Record<SampleId, [number, number]> = { dashboard: [1440, 900], mobile: [780, 1688], code: [1600, 1000] };

export function makeSample(id: SampleId): ShotImage {
  const [w, h] = sizes[id];
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (ctx) {
    if (id === "dashboard") drawDashboard(ctx);
    else if (id === "mobile") drawMobile(ctx);
    else drawCode(ctx);
  }
  return imageFromCanvas(canvas, `sample-${id}`);
}

export function isSampleId(value: string | null): value is SampleId {
  return value === "dashboard" || value === "mobile" || value === "code";
}
