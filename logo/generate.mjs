// Regenerates every file in logo/exports, web/nit-shape.js and assets/logo.svg,
// icon.svg and nitpick.ico from logo/source.
// Run: node logo/generate.mjs
// --manifest-only rewrites logo/manifest.json and leaves everything else alone.
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import zlib from "node:zlib";
import { fileURLToPath } from "node:url";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.join(HERE, "..");
const EXPORTS = path.join(HERE, "exports");
const SHAPE_SRC = fs.readFileSync(path.join(HERE, "source", "eye.js"), "utf8");
const cfg = JSON.parse(fs.readFileSync(path.join(HERE, "source", "shape.json"), "utf8"));

const rig = vm.createContext({});
vm.runInContext(SHAPE_SRC, rig, { filename: "eye.js" });
for (const fn of ["reye", "rmirror", "rEyeSvg"])
  if (typeof rig[fn] !== "function") throw new Error("logo/source/eye.js has no " + fn + "()");

// ---- geometry, all from logo/source ----
const { eyeWidth: W, eyeHeight: H, gap, boxWidth: BW, boxHeight: BH } = cfg;
const r = cfg.cornerRadius / (Math.min(W, H) / 2);
const left = { r0: r, r1: r, r2: r, r3: r, c1y: cfg.scowlDrop };
const eyeOf = p => Object.assign(rig.reye(), p);
const cy = BH / 2;
const dL = rig.rEyeSvg(eyeOf(left), W, H, BW / 2 - gap / 2 - W / 2, cy);
const dR = rig.rEyeSvg(eyeOf(rig.rmirror(left)), W, H, BW / 2 + gap / 2 + W / 2, cy);

// SVG path (M/L/Q/Z) -> closed polygons
function polys(d) {
  const t = d.match(/[MLQZ]|-?[\d.]+/g), out = [];
  let cur = null, i = 0, x = 0, y = 0;
  while (i < t.length) {
    const c = t[i++];
    if (c === "M") { cur = [[x = +t[i++], y = +t[i++]]]; out.push(cur); }
    else if (c === "L") cur.push([x = +t[i++], y = +t[i++]]);
    else if (c === "Q") {
      const ax = +t[i++], ay = +t[i++], bx = +t[i++], by = +t[i++];
      for (let s = 1; s <= 16; s++) {
        const u = s / 16, v = 1 - u;
        cur.push([v * v * x + 2 * v * u * ax + u * u * bx, v * v * y + 2 * v * u * ay + u * u * by]);
      }
      x = bx; y = by;
    }
  }
  return out;
}
const PL = polys(dL), PAIR = [...PL, ...polys(dR)];
function bounds(ps) {
  const p = ps.flat();
  const xs = p.map(q => q[0]), ys = p.map(q => q[1]);
  const x0 = Math.min(...xs), y0 = Math.min(...ys);
  return [x0, y0, Math.max(...xs) - x0, Math.max(...ys) - y0];
}
const VB_PAIR = [0, 0, BW, BH];
const VB_SQUARE = [0, cy - BW / 2, BW, BW];
const VB_EYE = bounds(PL);

// ---- colours ----
const hexRGB = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
function darkestBackground() {
  const md = fs.readFileSync(path.join(ROOT, "DESIGN.md"), "utf8");
  const gray = md.split(/^### Gray/m)[1].split(/^#/m)[0];
  const hexes = [...gray.matchAll(/`(#[0-9a-fA-F]{6})`/g)].map(m => m[1]);
  if (!hexes.length) throw new Error("no Gray colours found in DESIGN.md");
  const lum = h => hexRGB(h).reduce((s, c, i) => s + c * [0.2126, 0.7152, 0.0722][i], 0);
  return hexes.reduce((a, b) => (lum(b) < lum(a) ? b : a));
}
const BG = darkestBackground();

// ---- SVG ----
const n = v => Math.round(v * 100) / 100;
const vbStr = vb => vb.map(n).join(" ");
const svg = (vb, body, style = "") =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${vbStr(vb)}" role="img" aria-label="Nitpick">\n` +
  (style ? `<style>${style}</style>\n` : "") + body + `\n</svg>\n`;
const pathEl = (d, fill) => `<path${fill ? ` fill="${fill}"` : ""} d="${d}"/>`;

// ---- raster: anti-aliased nonzero fill, 16 sub-scanlines per row ----
function render(ps, vb, w, h, fill, bg) {
  const [vx, vy, vw, vh] = vb, kx = w / vw, ky = h / vh, S = 16;
  const edges = [];
  for (const p of ps)
    for (let i = 0; i < p.length; i++) {
      const a = p[i], b = p[(i + 1) % p.length];
      edges.push([(a[0] - vx) * kx, (a[1] - vy) * ky, (b[0] - vx) * kx, (b[1] - vy) * ky]);
    }
  const cov = new Float32Array(w * h);
  for (let row = 0; row < h; row++)
    for (let s = 0; s < S; s++) {
      const sy = row + (s + 0.5) / S, xs = [];
      for (const [x0, y0, x1, y1] of edges)
        if ((y0 <= sy) !== (y1 <= sy)) xs.push([x0 + (sy - y0) / (y1 - y0) * (x1 - x0), y1 > y0 ? 1 : -1]);
      xs.sort((a, b) => a[0] - b[0]);
      let wind = 0;
      for (let i = 0; i < xs.length - 1; i++) {
        wind += xs[i][1];
        if (!wind) continue;
        const a = Math.max(0, xs[i][0]), b = Math.min(w, xs[i + 1][0]);
        for (let px = Math.floor(a); px < b; px++)
          cov[row * w + px] += (Math.min(b, px + 1) - Math.max(a, px)) / S;
      }
    }
  const fg = hexRGB(fill), back = bg && hexRGB(bg), out = Buffer.alloc(w * h * 4);
  for (let i = 0; i < w * h; i++) {
    const a = Math.min(1, cov[i]);
    for (let c = 0; c < 3; c++) out[i * 4 + c] = back ? Math.round(back[c] + (fg[c] - back[c]) * a) : fg[c];
    out[i * 4 + 3] = back ? 255 : Math.round(a * 255);
  }
  return out;
}

const CRC = Array.from({ length: 256 }, (_, k) => {
  for (let j = 0; j < 8; j++) k = k & 1 ? 0xedb88320 ^ (k >>> 1) : k >>> 1;
  return k >>> 0;
});
const crc32 = buf => { let c = ~0; for (const b of buf) c = CRC[(c ^ b) & 255] ^ (c >>> 8); return ~c >>> 0; };
function chunk(type, data) {
  const len = Buffer.alloc(4), crc = Buffer.alloc(4), td = Buffer.concat([Buffer.from(type), data]);
  len.writeUInt32BE(data.length); crc.writeUInt32BE(crc32(td));
  return Buffer.concat([len, td, crc]);
}
function png(rgba, w, h) {
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4); ihdr.set([8, 6, 0, 0, 0], 8);
  const raw = Buffer.alloc((w * 4 + 1) * h);
  for (let y = 0; y < h; y++) rgba.copy(raw, y * (w * 4 + 1) + 1, y * w * 4, (y + 1) * w * 4);
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk("IHDR", ihdr), chunk("IDAT", zlib.deflateSync(raw, { level: 9 })), chunk("IEND", Buffer.alloc(0))]);
}
const pngOf = (ps, vb, w, h, fill, bg) => png(render(ps, vb, w, h, fill, bg), w, h);

// ---- the icon: Nit's body, the pair on it where it sits on him ----
// The body is a square whose corners run bodyRoundness of each edge, drawn by
// the eye code; the pair spans bodyEyeSpan of it, centred bodyEyeY down. A
// clear margin of iconMargin on every side, in whole pixels at each size.
function iconLayers(size) {
  const m = Math.max(1, Math.round(size * cfg.iconMargin)), B = size - 2 * m;
  const edge = Math.max(1, Math.round(size / 64)), round = cfg.bodyRoundness * 2;
  const sq = (side, o) => polys(rig.rEyeSvg(eyeOf({ r0: round, r1: round, r2: round, r3: round }), side, side, o + side / 2, o + side / 2));
  const k = B * cfg.bodyEyeSpan / BW, ey = m + B * cfg.bodyEyeY, off = (gap / 2 + W / 2) * k;
  const eye = (p, x) => polys(rig.rEyeSvg(eyeOf(p), W * k, H * k, x, ey));
  return [[sq(B, m), cfg.bodyEdgeColor], [sq(B - 2 * edge, m + edge), cfg.bodyColor],
          [[...eye(left, size / 2 - off), ...eye(rig.rmirror(left), size / 2 + off)], cfg.darkColor]];
}
// the layers over a clear square: each edge blended, nothing filled behind
function iconPng(size) {
  const acc = new Float32Array(size * size * 4), out = Buffer.alloc(size * size * 4);
  for (const [ps, col] of iconLayers(size)) {
    const cov = render(ps, [0, 0, size, size], size, size, "#000000", null), rgb = hexRGB(col);
    for (let i = 0; i < size * size; i++) {
      const a = cov[i * 4 + 3] / 255;
      if (!a) continue;
      for (let c = 0; c < 3; c++) acc[i * 4 + c] = rgb[c] * a + acc[i * 4 + c] * (1 - a);
      acc[i * 4 + 3] = a + acc[i * 4 + 3] * (1 - a);
    }
  }
  for (let i = 0; i < size * size; i++) {
    const a = acc[i * 4 + 3];
    for (let c = 0; c < 3; c++) out[i * 4 + c] = a ? Math.round(acc[i * 4 + c] / a) : 0;
    out[i * 4 + 3] = Math.round(a * 255);
  }
  return png(out, size, size);
}
function iconSvg(size) {
  const d = ps => ps.map(p => "M" + p.map(q => n(q[0]) + " " + n(q[1])).join("L") + "Z").join("");
  return svg([0, 0, size, size], iconLayers(size).map(([ps, col]) => pathEl(d(ps), col)).join("\n"));
}

// PNG-compressed ICO (Windows Vista and later)
function ico(images) {
  const head = Buffer.alloc(6 + 16 * images.length);
  head.writeUInt16LE(1, 2); head.writeUInt16LE(images.length, 4);
  let off = head.length;
  images.forEach(([size, data], i) => {
    const e = 6 + 16 * i;
    head[e] = size % 256; head[e + 1] = size % 256;
    head.writeUInt16LE(1, e + 4); head.writeUInt16LE(32, e + 6);
    head.writeUInt32LE(data.length, e + 8); head.writeUInt32LE(off, e + 12);
    off += data.length;
  });
  return Buffer.concat([head, ...images.map(x => x[1])]);
}

// ---- write ----
const ONLY_MANIFEST = process.argv.includes("--manifest-only");
const written = [], manifest = [];
// use: which background the file is made for; background: it brings its own
const put = (rel, [width, height], use, make, extra = {}) => {
  manifest.push({ file: rel, width: Math.round(width), height: Math.round(height), use, background: false, ...extra });
  if (ONLY_MANIFEST) return;
  const f = path.join(EXPORTS, rel);
  fs.mkdirSync(path.dirname(f), { recursive: true });
  fs.writeFileSync(f, make());
  written.push(rel);
};
const heightFor = (vb, w) => Math.round(w * vb[3] / vb[2]);
const versions = { light: cfg.lightColor, dark: cfg.darkColor };

for (const [v, fill] of Object.entries(versions)) {
  put(`nit-eyes-on-${v}.svg`, VB_PAIR.slice(2), v, () => svg(VB_PAIR, pathEl(dL, fill) + "\n" + pathEl(dR, fill)));
  put(`nit-eye-on-${v}.svg`, VB_EYE.slice(2), v, () => svg(VB_EYE, pathEl(dL, fill)));
  for (const w of [400, 800, 1600])
    put(`png/nit-eyes-on-${v}-${w}.png`, [w, heightFor(VB_PAIR, w)], v,
      () => pngOf(PAIR, VB_PAIR, w, heightFor(VB_PAIR, w), fill));
  for (const w of [128, 256, 512])
    put(`png/nit-eye-on-${v}-${w}.png`, [w, heightFor(VB_EYE, w)], v,
      () => pngOf(PL, VB_EYE, w, heightFor(VB_EYE, w), fill));
}

// every icon is Nit's body on a clear background, so his rounded corners show
put("favicon.svg", [256, 256], "both", () => iconSvg(256));
for (const s of [16, 32]) put(`favicon-${s}.png`, [s, s], "both", () => iconPng(s));
put("apple-touch-icon-180.png", [180, 180], "both", () => iconPng(180));
const ICO = [16, 20, 24, 32, 40, 48, 64, 256];
put("nitpick.ico", [256, 256], "both", () => ico(ICO.map(s => [s, iconPng(s)])), { sizes: ICO });

// social preview: the eye pair spans half the width, centred
const SW = 1280, SH = 640, k = SW / 2 / BW;
const VB_SOCIAL = [BW / 2 - SW / k / 2, cy - SH / k / 2, SW / k, SH / k];
put("social-preview-1280x640.png", [SW, SH], "dark", () => pngOf(PAIR, VB_SOCIAL, SW, SH, cfg.darkColor, BG), { background: true });

// the app's copy of the shape, with the sizes from shape.json (not the colours)
const SIZES = Object.fromEntries(Object.entries(cfg).filter(([k]) => !/Color$/.test(k)));
if (!ONLY_MANIFEST)
  fs.writeFileSync(path.join(ROOT, "web", "nit-shape.js"),
    "/* GENERATED by logo/generate.mjs from logo/source/eye.js and shape.json. Never edit\n" +
    "   by hand: change the source and run node logo/generate.mjs */\n" + SHAPE_SRC +
    "var NITSHAPE = " + JSON.stringify(SIZES) + ";\n");

// the app's own copies, byte for byte
const ASSETS = { "nit-eyes-on-light.svg": "logo.svg", "favicon.svg": "icon.svg", "nitpick.ico": "nitpick.ico" };
for (const m of manifest) if (ASSETS[m.file]) {
  m.also = "assets/" + ASSETS[m.file];
  if (!ONLY_MANIFEST) fs.copyFileSync(path.join(EXPORTS, m.file), path.join(ROOT, m.also));
}

// file paths are relative to logo/exports
fs.writeFileSync(path.join(HERE, "manifest.json"), JSON.stringify({ files: manifest }, null, 2) + "\n");
console.log(ONLY_MANIFEST ? "wrote logo/manifest.json"
  : `wrote ${written.length} files to logo/exports, web/nit-shape.js, 3 files to assets/ and logo/manifest.json`);
