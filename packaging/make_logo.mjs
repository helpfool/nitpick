/* Regenerates the logo from the shared rig.
 *
 *   node packaging/make_logo.mjs
 *
 * The mark is Nit's angry eye pair, drawn by web/nit-core.js at the resting
 * pose below. Nothing else in the project defines the shape. */
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import vm from "node:vm";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");

// the rig, in a sandbox: it reaches for a browser it will not find here
const sandbox = { localStorage: { getItem: () => null }, Math, Object, console };
vm.createContext(sandbox);
vm.runInContext(readFileSync(join(ROOT, "web", "nit-core.js"), "utf8"), sandbox);

/* The resting angry pose. Tall eye, inner top corner dropped a third of the
   height and sharpened almost to a point, outer top corner high and soft,
   bottom corners soft. */
const EYE = { w: 150, h: 186, r: 48, gap: 76 };
const rr = EYE.r / (Math.min(EYE.w, EYE.h) / 2);
const PRESS = 0.10;
const LEFT = { r0: rr * 0.56, r1: rr * 0.04, r2: rr * 0.52, r3: rr * 0.52,
               c1y: 0.36, c0y: 0, bT: PRESS * 0.10, bB: PRESS * 0.06 };
const RIGHT = { r0: rr * 0.04, r1: rr * 0.56, r2: rr * 0.52, r3: rr * 0.52,
                c0y: 0.36, c1y: 0, bT: PRESS * 0.10, bB: PRESS * 0.06 };

function path(o, x, y){
  const e = sandbox.reye();
  for (const k in o) e[k] = o[k];
  return sandbox.rEyeSvg(e, EYE.w, EYE.h, x + EYE.w / 2, y + EYE.h / 2);
}
const y = 105 - EYE.h / 2;
const dL = path(LEFT, 200 - EYE.gap / 2 - EYE.w, y);
const dR = path(RIGHT, 200 + EYE.gap / 2, y);

// the mark itself: eyes only, taking the colour of whatever it sits in
const logo =
`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 210" fill="currentColor" role="img" aria-label="Nitpick">
<path d="${dL}"/><path d="${dR}"/>
</svg>
`;

// the same eyes as an app icon: the mark's own box, fitted into a square
const BOX = { x: 200 - EYE.gap / 2 - EYE.w, y: y, w: EYE.w * 2 + EYE.gap, h: EYE.h };
const M = 3, SC = (64 - M * 2) / BOX.w;
const tx = M - BOX.x * SC, ty = (64 - BOX.h * SC) / 2 - BOX.y * SC;
const icon =
`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" role="img" aria-label="Nitpick">
<rect width="64" height="64" rx="14" fill="#05060a"/>
<g transform="translate(${tx.toFixed(3)},${ty.toFixed(3)}) scale(${SC.toFixed(6)})" fill="#fff">
<path d="${dL}"/><path d="${dR}"/></g>
</svg>
`;

writeFileSync(join(ROOT, "assets", "logo.svg"), logo);
writeFileSync(join(ROOT, "assets", "icon.svg"), icon);
console.log("assets/logo.svg and assets/icon.svg written from web/nit-core.js");
