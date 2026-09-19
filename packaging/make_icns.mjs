/* Renders assets/icon.svg into assets/nitpick.icns, the macOS app icon.
 *
 *   node packaging/make_icns.mjs      (needs a Chromium browser and macOS)
 *
 * Run by hand after the logo changes. The .icns is committed, so nothing that
 * launches Nitpick Dev.app needs a rasteriser.
 *
 * The art is inset to 824/1024 of the canvas, the proportion macOS uses, so the
 * Dock icon sits at the same size as every other app's. */
import { execFileSync } from "node:child_process";
import { mkdtempSync, mkdirSync, readFileSync, writeFileSync, rmSync, cpSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const INSET = 824 / 1024;

// name in the .iconset -> pixel size
const SLOTS = [
  ["icon_16x16.png", 16], ["icon_16x16@2x.png", 32],
  ["icon_32x32.png", 32], ["icon_32x32@2x.png", 64],
  ["icon_128x128.png", 128], ["icon_128x128@2x.png", 256],
  ["icon_256x256.png", 256], ["icon_256x256@2x.png", 512],
  ["icon_512x512.png", 512], ["icon_512x512@2x.png", 1024],
];

const CANDIDATES = [
  process.env.CHROME,
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  "/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge",
  "/Applications/Brave Browser.app/Contents/MacOS/Brave Browser",
  "/Applications/Chromium.app/Contents/MacOS/Chromium",
].filter(Boolean);

let chrome = null;
for (const c of CANDIDATES) {
  try { readFileSync(c); chrome = c; break; } catch {}
}
if (!chrome) {
  console.error("No Chromium browser found. Install Google Chrome, or set CHROME=/path/to/it.");
  process.exit(1);
}

const svg = readFileSync(join(ROOT, "assets", "icon.svg"), "utf8");
const tmp = mkdtempSync(join(tmpdir(), "nitpick-icns-"));
const iconset = join(tmp, "nitpick.iconset");
mkdirSync(iconset);

const done = new Map();                       // pixel size -> png path, so 32 and 64 render once
for (const [name, size] of SLOTS) {
  if (!done.has(size)) {
    const art = Math.round(size * INSET);
    const page = join(tmp, `${size}.html`);
    const png = join(tmp, `${size}.png`);
    writeFileSync(page,
      `<style>html,body{margin:0;background:transparent}` +
      `body{width:${size}px;height:${size}px;display:flex;align-items:center;justify-content:center}` +
      `svg{display:block;width:${art}px;height:${art}px}</style>${svg}`);
    execFileSync(chrome, [
      "--headless", "--disable-gpu", "--hide-scrollbars",
      "--default-background-color=00000000",
      `--window-size=${size},${size}`, `--screenshot=${png}`, `file://${page}`,
    ], { stdio: "ignore" });
    done.set(size, png);
  }
  cpSync(done.get(size), join(iconset, name));
}

const out = join(ROOT, "assets", "nitpick.icns");
execFileSync("/usr/bin/iconutil", ["-c", "icns", iconset, "-o", out], { stdio: "inherit" });
rmSync(tmp, { recursive: true, force: true });
console.log("assets/nitpick.icns written, %d sizes", SLOTS.length);
