/* Renders assets/icon.svg into assets/nitpick.ico, the Windows executable icon.
 *
 *   node packaging/make_icon.mjs        (needs playwright installed locally)
 *
 * Run by hand after the logo changes. The .ico is committed, so the release
 * build never needs a rasteriser. */
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const SIZES = [16, 24, 32, 48, 64, 128, 256];

const svg = readFileSync(join(ROOT, "assets", "icon.svg"), "utf8");
const browser = await chromium.launch(
  process.env.CHROME ? { executablePath: process.env.CHROME } : {});
const pngs = [];
for (const s of SIZES){
  const page = await browser.newPage({ viewport: { width: s, height: s }, deviceScaleFactor: 1 });
  await page.setContent(
    `<style>html,body{margin:0;background:transparent}svg{display:block;width:${s}px;height:${s}px}</style>${svg}`);
  pngs.push(await page.screenshot({ omitBackground: true }));
  await page.close();
}
await browser.close();

// ICONDIR, then one 16-byte entry per size, then the PNGs
const head = Buffer.alloc(6 + SIZES.length * 16);
head.writeUInt16LE(0, 0); head.writeUInt16LE(1, 2); head.writeUInt16LE(SIZES.length, 4);
let offset = head.length;
SIZES.forEach((s, i) => {
  const e = 6 + i * 16;
  head.writeUInt8(s >= 256 ? 0 : s, e);
  head.writeUInt8(s >= 256 ? 0 : s, e + 1);
  head.writeUInt8(0, e + 2); head.writeUInt8(0, e + 3);
  head.writeUInt16LE(1, e + 4); head.writeUInt16LE(32, e + 6);
  head.writeUInt32LE(pngs[i].length, e + 8);
  head.writeUInt32LE(offset, e + 12);
  offset += pngs[i].length;
});
writeFileSync(join(ROOT, "assets", "nitpick.ico"), Buffer.concat([head, ...pngs]));
console.log("assets/nitpick.ico written, %d sizes, %d bytes", SIZES.length, offset);
