// Generates the Open Graph image (public/og.png).
// Run with: node scripts/make-assets.mjs
// Uses sharp, which is installed alongside Next.js. All artwork is drawn here.
import { mkdir } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
await mkdir(path.join(root, "public"), { recursive: true });

const font = "Segoe UI, Helvetica Neue, Arial, sans-serif";
const bars = [46, 70, 54, 84, 64, 98, 78, 110, 92]
  .map((h, i) => `<rect x="${252 + i * 27}" y="${286 - h}" width="17" height="${h}" rx="4" fill="url(#bar)"/>`)
  .join("");
const pixels = ["#a1a1aa", "#d4d4d8", "#71717a", "#e4e4e7", "#a1a1aa", "#52525b", "#d4d4d8", "#a1a1aa", "#e4e4e7", "#71717a", "#d4d4d8", "#a1a1aa", "#52525b", "#e4e4e7"]
  .map((c, i) => `<rect x="${330 + (i % 7) * 14}" y="${308 + Math.floor(i / 7) * 14}" width="14" height="14" fill="${c}"/>`)
  .join("");

const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fdf4ff"/><stop offset="1" stop-color="#f5f3ff"/></linearGradient>
    <linearGradient id="panel" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#f0abfc"/><stop offset=".55" stop-color="#a78bfa"/><stop offset="1" stop-color="#60a5fa"/></linearGradient>
    <linearGradient id="bar" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#a78bfa"/><stop offset="1" stop-color="#7c3aed"/></linearGradient>
    <pattern id="dots" width="22" height="22" patternUnits="userSpaceOnUse"><circle cx="2" cy="2" r="1.3" fill="#86198f" opacity=".14"/></pattern>
    <filter id="shadow" x="-20%" y="-20%" width="140%" height="160%"><feGaussianBlur in="SourceAlpha" stdDeviation="22"/><feOffset dy="26"/><feComponentTransfer><feFuncA type="linear" slope=".42"/></feComponentTransfer><feMerge><feMergeNode/><feMergeNode in="SourceGraphic"/></feMerge></filter>
    <clipPath id="panelClip"><rect x="640" y="70" width="496" height="490" rx="34"/></clipPath>
  </defs>
  <rect width="1200" height="630" fill="url(#bg)"/>
  <rect width="1200" height="630" fill="url(#dots)"/>

  <g transform="translate(72 70) scale(2.1)">
    <rect width="32" height="32" rx="8" fill="#c026d3"/><rect x="11.5" y="7.5" width="14" height="11" rx="2.5" fill="none" stroke="#fff" stroke-width="2" opacity=".55"/><rect x="6.5" y="13" width="15" height="11.5" rx="2.5" fill="#fff"/><circle cx="9.6" cy="16" r="1" fill="#c026d3"/><circle cx="12.6" cy="16" r="1" fill="#c026d3" opacity=".55"/>
  </g>
  <text x="156" y="118" font-family="${font}" font-size="38" font-weight="700" fill="#18181b">Shot<tspan fill="#c026d3">Frame</tspan></text>
  <text font-family="${font}" font-size="60" font-weight="800" fill="#18181b" letter-spacing="-1.5">
    <tspan x="72" y="262">Plain screenshot in.</tspan>
    <tspan x="72" y="336" fill="#c026d3">Polished image out.</tspan>
  </text>
  <text x="72" y="408" font-family="${font}" font-size="24" fill="#52525b">Backgrounds, frames, 3D tilt, annotations and blur.</text>
  <text x="72" y="444" font-family="${font}" font-size="24" fill="#52525b">Free, in your browser. Nothing is uploaded.</text>
  <g font-family="${font}" font-size="20" font-weight="600" fill="#86198f">
    <rect x="72" y="492" width="84" height="42" rx="21" fill="#fae8ff"/><text x="114" y="519" text-anchor="middle">PNG</text>
    <rect x="168" y="492" width="94" height="42" rx="21" fill="#fae8ff"/><text x="215" y="519" text-anchor="middle">JPEG</text>
    <rect x="274" y="492" width="98" height="42" rx="21" fill="#fae8ff"/><text x="323" y="519" text-anchor="middle">WebP</text>
    <rect x="384" y="492" width="118" height="42" rx="21" fill="#fae8ff"/><text x="443" y="519" text-anchor="middle">1x 2x 3x</text>
  </g>

  <rect x="640" y="70" width="496" height="490" rx="34" fill="url(#panel)"/>
  <g clip-path="url(#panelClip)">
    <g transform="translate(560 96) rotate(-5 320 220) skewY(-4)" filter="url(#shadow)">
      <rect x="130" y="60" width="420" height="330" rx="14" fill="#ffffff"/>
      <path d="M130 74a14 14 0 0 1 14-14h392a14 14 0 0 1 14 14v26H130z" fill="#f1f3f5"/>
      <circle cx="152" cy="80" r="5.5" fill="#c5cad3"/><circle cx="170" cy="80" r="5.5" fill="#c5cad3"/><circle cx="188" cy="80" r="5.5" fill="#c5cad3"/>
      <rect x="246" y="68" width="200" height="24" rx="8" fill="#ffffff"/>
      <text x="346" y="85" text-anchor="middle" font-family="${font}" font-size="12" fill="#5b6472">app.example</text>
      <rect x="130" y="100" width="96" height="290" fill="#fafafa"/>
      <rect x="144" y="120" width="60" height="12" rx="4" fill="#c026d3"/>
      <rect x="144" y="150" width="66" height="8" rx="4" fill="#f5d0fe"/><rect x="144" y="172" width="54" height="8" rx="4" fill="#e4e4e7"/><rect x="144" y="194" width="62" height="8" rx="4" fill="#e4e4e7"/><rect x="144" y="216" width="46" height="8" rx="4" fill="#e4e4e7"/>
      <rect x="246" y="118" width="120" height="14" rx="5" fill="#27272a"/>
      <rect x="246" y="150" width="284" height="150" rx="10" fill="#ffffff" stroke="#e4e4e7"/>
      ${bars}
      <rect x="246" y="310" width="70" height="10" rx="5" fill="#e4e4e7"/>
      ${pixels}
      <rect x="440" y="306" width="90" height="32" rx="8" fill="none" stroke="#f43f5e" stroke-width="4"/>
      <circle cx="530" cy="150" r="17" fill="#f43f5e" stroke="#ffffff" stroke-width="3"/>
      <text x="530" y="157" text-anchor="middle" font-family="${font}" font-size="19" font-weight="700" fill="#ffffff">1</text>
    </g>
  </g>
</svg>`;

const out = path.join(root, "public", "og.png");
await sharp(Buffer.from(svg)).png({ compressionLevel: 9 }).toFile(out);
console.log("wrote", path.relative(root, out));
