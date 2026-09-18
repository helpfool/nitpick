# Nitpick — Design

This file is the single source of truth for the visual design of both the
download page (`worker/public/index.html`) and the Windows app (`web/`, served
by `nitpick.py`). Fonts, colour, spacing, shape and motion are decided here
first, then carried into the code. If a value is in the code but not in this
file, it is drift, not design — see [Drift](#drift).

Nothing in this document has been applied to the codebase yet. It describes the
target, and records what the code currently does so the gap is visible.

---

## Platform

The Windows app is **not** Electron, Tauri or WinUI.

`nitpick.py` is a single-file Python program using only the standard library.
It runs a `ThreadingHTTPServer` on `127.0.0.1:8787`, serves the contents of
`web/` as an ordinary web page, and then launches an installed Chromium-based
browser — Edge first, then Chrome — in app mode:

```
msedge.exe --app=http://127.0.0.1:8787/ --user-data-dir=<appdata>\Nitpick\window
           --window-size=1500,940 --no-first-run --no-default-browser-check
```

(`nitpick.py:2127` `find_browser`, `nitpick.py:2159` `open_dashboard`.) If no
Chromium browser is found it falls back to the default browser. The whole thing
is packed into a single `.exe` with PyInstaller (`packaging/`).

**Consequence for this system:** the app runs in a current Edge/Chrome engine,
so it consumes CSS custom properties natively and fully — including
`color-mix()`, `:has()`, `clamp()` and `@supports`, all of which the code
already uses. The download page runs in whatever browser the visitor has.
Both surfaces can therefore share one token layer written as CSS custom
properties on `:root`. There is no native Windows control anywhere in the
product, so nothing here has to survive a translation into XAML or Win32.

---

## Colour

**Radix Colors.** Slate is the neutral scale. Jade, Amber and Red are status
scales and nothing else. Two themes: **dark is the default, light is a
supported alternate.** Light is the same design in a different set of values —
not a second design, and not a place to make different decisions.

Values below are Radix Colors **v3.0.0**, read out of the installed
`@radix-ui/colors` package: `slate.css` / `slate-dark.css`, `jade.css` /
`jade-dark.css`, `amber.css` / `amber-dark.css`, `red.css` / `red-dark.css`.

### Rules are written by step, never by hex

**Every colour rule in this file names a scale and a step, never a hex value.**
"Primary actions use Slate 12" is one rule that holds in both themes — in dark
it resolves to `#edeef0`, in light to `#1c2024`, and the rule itself does not
change or need restating per theme.

This is why the step jobs are identical across the two themes. Step 1 is the
app background in dark and in light. Step 3 is the component background in
both. Step 6 is the subtle border in both. Step 12 is high-contrast text in
both. The hex tables below exist to be read, not to be quoted in a rule.

One consequence is worth being explicit about: Radix light scales run the
opposite way to dark ones. In dark, step 1 is the darkest value and surfaces
get lighter as they rise. In light, step 1 is the lightest value and surfaces
get darker as they rise. The job of each step is unchanged; only the direction
of the ladder flips.

### Themes

The switch works like this today, and this system keeps the mechanism:

- `THEMES` (`web/app.js:20`) holds one flat object per theme — `dark` and
  `light` — mapping token name to value.
- `setTheme(id)` (`web/app.js:131`) writes every token as an inline custom
  property on the root element with
  `document.documentElement.style.setProperty("--" + k, v)`, sets
  `document.documentElement.dataset.theme = id`, and persists the choice to
  `localStorage["nit.theme"]`.
- It then calls `rTheme()` (`web/nit-core.js:21`), which re-reads Nit's own
  colours — `--robot`, `--robotEdge`, `--robotEye`, `--robotGlowIn`,
  `--robotGlowOut`, `--robotGlow`, `--shadow` — through `getComputedStyle`, so
  the canvas follows the DOM.
- On boot, `themeId = localStorage.getItem("nit.theme") || "dark"`
  (`web/app.js:88`) and `setTheme(themeId)` runs (`web/app.js:2123`). Dark is
  the fallback when nothing is stored.
- `:root` in `web/style.css:3` repeats the dark values literally, so the page
  is never unstyled in the moment before the script runs.
- The toggle is the `#bTheme` header button (`web/index.html:51`), wired to
  `toggleTheme()` (`web/app.js:148`, `:2021`).
- `data-theme` on the root element is available to CSS and is used for the two
  cases a token cannot express: swapping the sun/moon icon
  (`web/style.css:102`) and a light-only offline filter (`web/style.css:264`).

Two notes on that mechanism. The OS setting is ignored — there is no
`prefers-color-scheme` query anywhere in the product, so the theme is the
user's explicit choice and nothing else. And the download page has no theme at
all: it is dark, fixed, with no switch.

Nit himself is exempt. He stays a charcoal device with lit eyes in both themes;
only the glow strength changes (`--robotGlow` is `1` in dark, `0.6` in light)
so he still reads against a pale background. That is character design, not
interface colour.

### Slate — neutral

| Step | Job | Dark | Light |
| --- | --- | --- | --- |
| 1 | App background. The window behind everything. | `#111113` | `#fcfcfd` |
| 2 | Subtle background. Striped rows, inset wells, the rail. | `#18191b` | `#f9f9fb` |
| 3 | Component background. Buttons, inputs, cards, tiles at rest. | `#212225` | `#f0f0f3` |
| 6 | Subtle border. Every 1px separator, card edge and divider. | `#363a3f` | `#d9d9e0` |
| 9 | Solid fill. Disabled text, placeholder text, inactive icons. | `#696e77` | `#8b8d98` |
| 11 | Low-contrast text. Secondary copy, labels, captions, units. | `#b0b4ba` | `#60646c` |
| 12 | High-contrast text. Primary copy, headings, and the fill of primary buttons. | `#edeef0` | `#1c2024` |

### Jade — all clear

| Step | Job | Dark | Light |
| --- | --- | --- | --- |
| 1 | Background tint behind a full-width all-clear region. | `#0d1512` | `#fbfefd` |
| 2 | Subtle all-clear background. | `#121c18` | `#f4fbf7` |
| 3 | All-clear badge and pill background. | `#0f2e22` | `#e6f7ed` |
| 6 | All-clear border. | `#1b5745` | `#acdec8` |
| 9 | All-clear solid fill: status dots, bars, the stripe on a healthy card. | `#29a383` | `#29a383` |
| 11 | All-clear text on the app background. | `#1fd8a4` | `#208368` |
| 12 | All-clear text on a Jade 3 badge. | `#adf0d4` | `#1d3b31` |

### Amber — degraded

| Step | Job | Dark | Light |
| --- | --- | --- | --- |
| 1 | Background tint behind a full-width degraded region. | `#16120c` | `#fefdfb` |
| 2 | Subtle degraded background. | `#1d180f` | `#fefbe9` |
| 3 | Degraded badge and pill background. | `#302008` | `#fff7c2` |
| 6 | Degraded border. | `#5c3d05` | `#f3d673` |
| 9 | Degraded solid fill: dots, bars, card stripe. | `#ffc53d` | `#ffc53d` |
| 11 | Degraded text on the app background. | `#ffca16` | `#ab6400` |
| 12 | Degraded text on an Amber 3 badge. | `#ffe7b3` | `#4f3422` |

### Red — critical

| Step | Job | Dark | Light |
| --- | --- | --- | --- |
| 1 | Background tint behind a full-width critical region. | `#191111` | `#fffcfc` |
| 2 | Subtle critical background. | `#201314` | `#fff7f7` |
| 3 | Critical badge and pill background. | `#3b1219` | `#feebec` |
| 6 | Critical border. | `#72232d` | `#fdbdbe` |
| 9 | Critical solid fill: dots, bars, card stripe, down badge. | `#e5484d` | `#e5484d` |
| 11 | Critical text on the app background. | `#ff9592` | `#ce2c31` |
| 12 | Critical text on a Red 3 badge. | `#ffd1d9` | `#641723` |

Step 9 is the one step that is deliberately the same value in both themes —
`#29a383`, `#ffc53d` and `#e5484d` are Radix's pure hues and are tuned to hold
their meaning on either background. Everything else moves.

### The ramp has three tiers

**Jade for good, Amber for warn, Red for bad.** There is no fourth tier and no
blue scale in this product, in either theme. The old middle tier folds into
warn: `--mid` is Amber 9, `--midInk` is Amber 11, and `--info` / `--infoInk`
follow them.

### Two text steps

**Only steps 11 and 12 carry text.** Step 11 is low-contrast text, step 12 is
high-contrast text. Step 9 is a solid fill, not a text colour, so no text token
resolves to it.

### The logo has its own token

`--logoInk` is Slate 12 in both themes. The logo gets its own name so it can
never resolve to a status colour, which is what put Jade in the brand chrome in
the first place.

### Jade is reserved

**Jade means one thing: all clear.** It is a status colour and only a status
colour.

- Jade is **never** used for buttons — not fill, not label, not border.
- Jade is **never** used for links.
- Jade is **never** used for brand chrome: not the wordmark, not the logo mark,
  not the active state in the rail, not a focus ring, not a selected tab.

**This holds in light theme exactly as it does in dark.** The rule is written
by step and job, so it needs no light-theme restatement: Jade 9 / 11 / 12 in
light are still all-clear and nothing else. A light theme is not an opportunity
to let the green back into the chrome, and the fact that Jade 11 reads as a
deep green on white rather than a bright one on black changes nothing about
what it is allowed to mean.

**Primary actions use Slate 12** as the fill with Slate 1 as the label.
Secondary actions use a Slate 3 fill with Slate 12 text and a Slate 6 border.
Links are Slate 12 with an underline. All four hold in both themes without
being restated.

The reason is legibility of meaning, not taste: if Jade also paints the
download button and the logo, a green dot next to a target stops reading as
"this one is fine" and starts reading as "this one is ours".

There is no separate accent or brand colour, in either theme. The brand is the
wordmark, Nit's eyes and the shape language — not a hue.

---

## Typography

**Instrument Sans is the only typeface in the product.** One family, everywhere
— the wordmark, the tagline, verdicts, buttons, labels, prose and every
measured number. There is no second face and no monospace companion.

**All measured numbers use `font-variant-numeric: tabular-nums`.** Instrument
Sans' default figures are proportional, so a number that changes will jump
sideways as it changes. Tabular figures lock every digit to the same advance
width, which is what makes a column of readings sit still.

This applies to any number that refreshes or is compared against another
number: live readings, timers and elapsed times, percentages, byte counts,
frame times, latencies, and any column of figures in a table. Numbers inside
running prose do not need it — a latency quoted mid-sentence should keep the
proportional figures that read better in text.

The product ships a single typeface, and that is a deliberate constraint rather
than an omission. **Adding a second face is a change to this file first** — it
is not a decision that belongs in a stylesheet.

One exception, and only one: raw console output reproduced verbatim — the
traceroute pane — keeps the platform monospace stack, because it is a
transcript of another program's output rather than product typography.

**Weights: 400, 500 and 600 only.** No light weights (100–300), and nothing
above 600. Instrument Sans is a variable font with a `wght` axis of 400–700, so
400/500/600 are all real instances, but the axis is not a licence to use 650 or
700.

### Tabular figures

**Instrument Sans does include tabular figures.** Its default figures are
proportional — the ten digit advance widths in the shipping variable font are
666, 391, 545, 574, 600, 574, 599, 532, 582 and 610 units, so `1` is barely
half the width of `0`. The font carries a real `tnum` feature (alongside
`pnum`) that substitutes a `.tf` set in which every digit advances 600 units.

So a number column set in Instrument Sans **must** carry
`font-variant-numeric: tabular-nums` or it will visibly jitter on every tick.

Set it on the metric roles in the scale below, not on `body`. A blanket
`body { font-variant-numeric: tabular-nums }` is one line cheaper but puts
tabular figures on prose as well, which the rule above says they do not want.

### Type scale

Tracking rule: **positive tracking only on small capitalised labels, zero
tracking through the middle of the scale, and negative tracking only at display
size** — the large measured numbers and the wordmark. Nothing below 32px ever
carries negative tracking.

| Role | Family | Size | Weight | Line height | Tracking |
| --- | --- | --- | --- | --- | --- |
| Wordmark | Instrument Sans | `clamp(40px, 13.4vw, 150px)` | 600 | 0.88 | `-0.03em` |
| Display number | Instrument Sans | 48px | 500 | 1.0 | `-0.02em` |
| Large metric | Instrument Sans | 30px | 500 | 1.0 | `-0.01em` |
| Verdict | Instrument Sans | 24px | 600 | 1.25 | `0` |
| Heading | Instrument Sans | 18px | 600 | 1.3 | `0` |
| Subheading | Instrument Sans | 16px | 500 | 1.4 | `0` |
| Body / tagline | Instrument Sans | 15px | 400 | 1.55 | `0` |
| Button | Instrument Sans | 15px | 600 | 1.0 | `0` |
| Secondary body | Instrument Sans | 13px | 400 | 1.5 | `0` |
| Inline metric | Instrument Sans | 13px | 400 | 1.4 | `0` |
| Label (uppercase) | Instrument Sans | 11px | 500 | 1.2 | `+0.09em` |
| Micro label (uppercase) | Instrument Sans | 10px | 600 | 1.2 | `+0.16em` |

Only the two label roles are capitalised. Nothing else uses
`text-transform: uppercase`. The three metric roles carry
`font-variant-numeric: tabular-nums`; every other role uses the default
proportional figures.

### Hierarchy is typographic, not chromatic

**Text hierarchy is carried by size, weight, case and tracking — never by a
third colour.** The product has exactly two text colours: **Slate 12 for
primary text, Slate 11 for everything secondary.** There is no third text
step. Anything that currently leans on a third text colour must be separated
typographically instead, by taking a role from the scale above.

| Element | Type scale role |
| --- | --- |
| Section heading | Label (uppercase) |
| Table column header | Micro label (uppercase) |
| Unit and trend | Inline metric |
| Caption and sublabel | Secondary body |
| Form label | Label (uppercase) |
| Help text | Secondary body |
| Timestamp | Inline metric |
| Empty and waiting state | Secondary body |
| Note and footnote | Secondary body |
| Icon at rest | Secondary body |

---

## Spacing

An **8 pixel grid**. Every gap, pad, margin and inset is one of:

```
4  8  16  24  32  48  64
```

`4` is the half-step and exists for tight inline pairs — an icon beside its
label, a unit beside its number. Nothing smaller. Nothing between these values.
Nothing above 64; a gap larger than 64 is a layout problem, not a spacing
value.

The ladder is not a scale to interpolate within: `12`, `20` and `40` are not
in it, and neither is `10`. Border widths (1px, 2px) and icon sizes are not
spacing and are not bound by this grid.

---

## Shape

### The superellipse

Canvas and SVG geometry — Nit's eyes, the logo mark, the download button
outline, the cards in the corridor — is cut with the superellipse in
`web/nit-core.js`. That file is the source of truth for curvature; this section
records it rather than redefining it.

```js
/* web/nit-core.js:75 */
/* Superellipse corner, to match the CSS. 2 is a circle, 4 a squircle. */
var SEN = 4, SESTEP = 12;
function seCorner(c, s, v, e){
  var cx = s[0] + e[0] - v[0], cy = s[1] + e[1] - v[1];
  var ax = s[0] - cx, ay = s[1] - cy, bx = e[0] - cx, by = e[1] - cy;
  var k = 2 / SEN, i, t, u, w;
  for (i = 1; i <= SESTEP; i++){
    t = (i / SESTEP) * (Math.PI / 2);
    u = Math.pow(Math.cos(t), k); w = Math.pow(Math.sin(t), k);
    c.lineTo(cx + ax*u + bx*w, cy + ay*u + by*w);
  }
}
```

Read out of the code, the exact values are:

| Quantity | Value | Where |
| --- | --- | --- |
| Exponent `n` | **4** (`SEN = 4`) | `web/nit-core.js:76` |
| Curve | `\|x\|⁴ + \|y\|⁴ = R⁴` | derived: `k = 2/n = 0.5`, so `u = cos(t)^0.5`, `w = sin(t)^0.5`, and `u⁴ + w⁴ = cos²t + sin²t = 1` |
| Samples per corner | **12** (`SESTEP = 12`) | `web/nit-core.js:76` |
| Corner centre | `c = s + e − v` (tangent points minus the vertex) | `web/nit-core.js:78` |
| Default corner radii | `r0 = r1 = r2 = r3 = 0.07` | `reye()`, `web/nit-core.js:35` |
| Radius unit | a fraction of `min(w, h) / 2` — so `0.07` is 3.5% of the shorter side | `rEyePath`, `web/nit-core.js:90` |
| Radius clamp | `min(r · m, len · 0.46)` — a corner never eats more than 46% of the edge it sits on | `web/nit-core.js:94` |
| Edge bow | `amt = b · min(w, h) · 2`, applied as a single `quadraticCurveTo` per edge | `web/nit-core.js:103` |

The same path is emitted as SVG by `rEyeSvg()` (`web/nit-core.js:111`, rounded
to 2 decimal places) so markup hosts and canvas hosts cannot drift apart.

Current consumers of this geometry:

- Nit's eyes, download page: `EYE = { w:150, h:186, r:48, gap:76 }`, radii fed
  in as a fraction `rr = r / (min(EYE.w, h) / 2)` and then scaled per corner —
  `rr*0.56`, `rr*0.04`, `rr*0.52`, `rr*0.52`
  (`worker/public/index.html:480`, `:566`).
- Download button outline: `r = min(h * 0.46, w * 0.28)`, corners re-fitted as
  real cubics so the browser can re-cut the edge at any size
  (`ctaSquircle`, `worker/public/index.html:688`).
- Corridor cards: `CARD_R = 46` design units, with the silhouette inset
  computed as `CARD_R * (1 − (1 − t^SEN)^(1/SEN))`
  (`worker/public/index.html:1023`, `:1052`).

### Plain border radius

Ordinary DOM elements cannot have a real superellipse corner. CSS
`border-radius` draws a circular (or elliptical) arc, and `corner-shape` is not
broadly available. So normal elements use a plain radius chosen to sit as close
to the n=4 curve as a circle can.

The conversion, derived from the geometry above:

- An n=4 superellipse corner of radius `R` passes `0.225 · R` from the corner
  vertex along the diagonal.
- A circular corner of radius `r` passes `0.414 · r` from the vertex.
- Equal bite gives `r ≈ 0.54 · R`. Matching the area removed from the corner
  gives `r ≈ 0.58 · R`.

Take **`r ≈ 0.55 · R`**, or inversely **`R ≈ 1.8 · r`**.

| Size | Use | Plain `border-radius` | Squircle `R` it approximates |
| --- | --- | --- | --- |
| Small | Chips, tags, inputs, icon buttons — elements up to 32px tall | `6px` | 11 |
| Medium | Buttons, tiles, cards — 32px to 64px | `10px` | 18 |
| Large | Panels, sheets, dialogs — above 64px | `16px` | 29 |
| Pill | Fully round ends: status pills, progress tracks | `999px` | — |
| Circle | Dots, avatars, the cursor ring | `50%` | — |

These are radii, not spacing, and are deliberately not on the 8px grid.

No circular arc reproduces the superellipse — the plain ladder gives up the
long tangent run that makes the squircle read the way it does. That is the
accepted cost of using `border-radius`. Anything where the silhouette actually
matters is drawn through `nit-core.js` instead.

---

## Motion

**One easing curve. Two durations. Nothing else.**

```css
--ease: cubic-bezier(0.2, 0, 0, 1);
--dur-state: 120ms;   /* a thing changing while it stays put */
--dur-move:  240ms;   /* a thing arriving or leaving */
```

- **120ms** — state changes on an element that is already on screen and staying
  there: hover, active, focus, selected, colour, border, fill, a value ticking
  over.
- **240ms** — anything entering or leaving: a panel opening, a toast appearing,
  a sheet sliding in, a row being added or removed, a card dropping out.

Every transition and every animation uses `--ease`. There are no spring curves,
no overshoot, no `ease-in-out`, no bespoke cubic-beziers.

`prefers-reduced-motion: reduce` collapses both durations to `0ms` and disables
transform-based entrances; opacity changes may remain.

Nit's own expression timing is not covered by this section. Those durations
live in `nit-core.js` (`RTIME`, per-property tweens of 0.09s / 0.24s / 0.28s,
with `easeOutBack` overshoot) because they are character animation, not
interface motion.

---

## States

**Focus.** Every interactive element shows a focus ring on `:focus-visible`:
`2px solid` Slate 12 (`#edeef0`) at `outline-offset: 2px`, with the outline
radius following the element's own radius. Focus rings are never removed, only
replaced — `outline: none` without a replacement ring is a bug. The ring is
Slate 12, never Jade.

**Disabled.** A disabled element takes a Slate 2 (`#18191b`) fill, Slate 9
(`#696e77`) text and icons, a Slate 6 (`#363a3f`) border, and
`cursor: default`. It does not respond to hover and carries no transition.
Disabled state is expressed with real colours, never with `opacity` — opacity
compounds when elements nest and drags the background through.

**Shadows.** None. There are no drop shadows, no inset highlights and no glows
anywhere in the interface. Elevation is carried entirely by the Slate surface
ladder — 1 behind 2 behind 3 — plus a 1px Slate 6 border. The only light in the
product is Nit's eye glow, which is drawn in canvas by `nit-core.js` and is
part of the character, not the interface.

**Icons.** Every icon is a 2px stroke on a 24×24 grid with round caps and round
joins, no fills, no two-tone; at other sizes use `vector-effect:
non-scaling-stroke` so the stroke stays visually 2px rather than thinning out.

---

## Rejected

**Fluent 2** — Microsoft's design system, the obvious default for a Windows
app. Rejected because the app is not a Windows app in any native sense: it is a
local web page in a Chromium window that also has to match a download page
running in an arbitrary browser. Adopting Fluent would mean imitating a native
shell the product never touches, and it brings Segoe UI, acrylic and a
shadow-based elevation model that all pull against the flat, dark, Radix-based
surface ladder above.

**Apple Human Interface Guidelines as a whole system** — rejected as a system,
not as a reference. Its layout metrics, control shapes and type ramp assume
Apple platforms and SF, which we cannot ship. Individual pieces already
borrowed — the superellipse corner and a taste for restrained motion — are kept
on their own merits and are defined here from our own geometry, not imported
wholesale.

**Instrument Serif** — the companion face to Instrument Sans, and tempting for
the wordmark. Rejected because the product is a diagnostic tool whose entire
surface is measurements, status and short labels. A display serif on the
download page would promise an editorial tone the app immediately contradicts,
and it buys one moment of character at the cost of a second family to load and
maintain.

---

## Drift

Everything below is currently in the codebase and does **not** match this
system. Nothing here has been changed — this is the migration list.

### Fonts

| Where | Current | Should be |
| --- | --- | --- |
| `web/style.css:30` | `"Segoe UI Variable Display","Segoe UI",system-ui,-apple-system,"Inter",Roboto,sans-serif` | Instrument Sans |
| `web/style.css:306` | `pre.trace` — `font:12px/1.5 ui-monospace,Consolas,monospace` | **not drift** — raw traceroute output, the one named exception |
| `worker/public/index.html:1024` | `UI = '"Instrument Sans",-apple-system,BlinkMacSystemFont,"Segoe UI",Helvetica,Arial,sans-serif'` | correct family, but duplicated as a JS string rather than read from the token |
| `worker/public/index.html:931` | `RAINFONT = '"MS Gothic","Hiragino Kaku Gothic ProN","Noto Sans JP",ui-monospace,monospace'` | decorative effect — exempt, but should be named as an exception |
| `worker/public/index.html:11` | Instrument Sans loaded as `wght@400..700` | narrow to `wght@400..600` |
| everywhere | The app never loads Instrument Sans at all — no `@font-face`, no Google Fonts link in `web/`. | load it |

### Tabular figures

- `web/style.css:31` sets `font-feature-settings:"tnum"` on `body`, and
  `font-variant-numeric:tabular-nums` is then repeated on 9 individual rules
  (`.sval`, `.tile b`, `.verrow .vnums b`, `.ah`, `.achip em`, `.locrow em`,
  `.ftnow b`, `.ftstat b`, `.ftbar b`). With the body rule in place the repeats
  are redundant, and the low-level `font-feature-settings` should be
  `font-variant-numeric` throughout.
- Applying tabular figures to the whole `body` also puts them on prose numbers,
  which this system says do not need them.
- The download page sets no tabular figures anywhere. Every number it shows —
  version string, file size, the measured counts — currently uses Instrument
  Sans' proportional defaults.

### Font weights

Allowed: **400, 500, 600**.

- `web/` uses `400, 420, 500, 600, 620, 650, 700, 750, 800` —
  drift: `420` (×1), `620` (×1), `650` (×9), `700` (×34), `750` (×1), `800` (×22).
- `worker/public/index.html` uses `500, 600, 650` — drift: `650` (×2, the
  wordmark and the fallen letters).

### Colour

No colour currently in the product is a Radix value. Every hex below is drift,
in both themes.

App dark theme (`web/style.css:1-26`, duplicated in `THEMES` at `web/app.js:20`):
`#0B0D11` `#0E1117` `#14181F` `#1B2029` `#232936` `#E4E9F1` `#A5B0C0` `#6B7686`
`#21CABE` `#3EAEEA` `#E9B320` `#DA6C82` `#9A7BF0` `#14161B` `#FFFFFF`
`rgba(150,178,212,.10)` `rgba(150,178,212,.19)`

App light theme (`web/app.js:34`): `#EAEEF4` `#E0E6EE` `#F2F5FA` `#F7F9FC`
`#DEE4EE` `#16202E` `#4C5868` `#768294` `#008D84` `#0083C9` `#D69D00` `#DA2449`
`#07625D` `#0E5D88` `#7E5F0C` `#A42740` `#0079BA` `#6B46C1`

The light theme is **inside** this system — it is the supported alternate, and
the mechanism that drives it (`THEMES` + `setTheme`) is the mechanism this
system keeps. What does not match is the values in it, and one structural
decision:

- **The surface ladder runs the wrong way.** In the current light theme the app
  background `#EAEEF4` is the *darkest* surface and `--elev` `#F7F9FC` is the
  lightest, mirroring how the dark theme stacks. Radix light inverts that: step
  1 (`#fcfcfd`) is the lightest value and step 3 (`#f0f0f3`) is darker, so
  components sit *darker* than the page behind them. This is the one change
  that is not a straight hex swap.
- **Every neutral is a blue-grey, not Slate.** `#EAEEF4`, `#E0E6EE`, `#F2F5FA`,
  `#F7F9FC`, `#DEE4EE` for surfaces; `#16202E`, `#4C5868`, `#768294` for text.
  Slate light is `#fcfcfd` / `#f9f9fb` / `#f0f0f3` / `#d9d9e0` / `#8b8d98` /
  `#60646c` / `#1c2024`.
- **Borders are alpha black, not a step.** `rgba(16,32,56,.10)` and
  `rgba(16,32,56,.19)` instead of Slate 6 `#d9d9e0`.
- **A second, hand-mixed status set exists only for light.** `--fastInk`
  `#07625D`, `--midInk` `#0E5D88`, `--slowInk` `#7E5F0C`, `--badInk` `#A42740`
  are darker variants authored so status text reads on a pale background. That
  is exactly the job of step 11, so all four disappear under this system: fill
  is step 9, text is step 11, and no per-theme mixing is needed.
- **Status hues are not Radix.** `#008D84` for all clear (against Jade 9
  `#29a383`), `#D69D00` for degraded (against Amber 9 `#ffc53d`), `#DA2449` for
  critical (against Red 9 `#e5484d`).
- **The Jade rule is broken in light too.** `web/style.css:55`, `:56`, `:45`
  and `:46` reference `var(--fastInk)` with no theme condition, so the logo
  mark and the active rail item are green in light exactly as they are in dark.
- **Primary action is blue in light as well.** `--btnFill:#0079BA` /
  `--btnTxt:#FFFFFF`, where this system says Slate 12 `#1c2024` on Slate 1.
- **The two extra hues carry over.** `--mid` `#0083C9` as an informational
  status and `--new` `#6B46C1` for new items, neither of which the system has.
- **Shadows are defined per theme.** `--shadow` `rgba(20,35,60,.26)`,
  `--shadowSoft` `rgba(20,35,60,.14)`, plus three-layer `--lift` and `--liftHi`
  stacks in `rgba(23,42,77,…)`. This system uses no shadows in either theme, so
  all four tokens go.
- **`--ovBg` is not a shadow and is kept.** `rgba(22,32,46,.42)`
  (`web/app.js:41`) is the modal scrim: a colour, and the only overlay backdrop
  in the product. Under this system it is mixed from Slate per theme rather
  than hand-authored. What changes is the value, not whether the token exists.
- **One theme-specific CSS hack.**
  `:root[data-theme="light"] body.offline .app{filter:grayscale(.55)
  brightness(.96) opacity(.8)}` (`web/style.css:264`) — a filter that only
  exists because the light palette is not doing the work.
- **Not drift:** Nit's own tokens. `--robot` `#14161B`, `--robotEye` `#FFFFFF`
  and `--robotGlow` `0.6` keep him a charcoal device with a softer glow on a
  pale background. Character, not interface.

Counting it up: the light theme hand-authors 18 hex values plus 5 alpha colours
where this system defines 28 step values, all of which come from the package.

Download page (`worker/public/index.html:13-27`): `#05060a` `#f4f6f9` `#8e96a3`
`#545c68` `#0083C9` `#008D84` `#ffffff` `#35C9AE` `#E9B765` `#F08A80`
`#f6f7f9` `#14161a` `#6e7076` `rgba(255,255,255,.09)`

Apple system palette, hard-coded (`worker/public/index.html:1027`):
`#f4f5f7` `#9a9da5` `#71747c` `#0A84FF` `#30D158` `#FF9F0A` `#FF453A` `#8E8E93`
— a direct copy of Apple's dark system colours, which the Rejected section
rules out.

Specific rule violations:

- **Jade used as brand chrome.** The teal `--fastInk` paints the logo mark
  (`web/style.css:55`, `:56`) and the active rail item (`:45`, `:46`). Under
  this system both are Slate 12.
- **Jade used for a focus ring.** `web/style.css:458` —
  `outline:2px solid var(--fastInk)`.
- **Primary action is blue, not Slate 12.** `--btnFill:#3EAEEA` /
  `--btnTxt:#0B0D11` (`web/style.css:12`).
- **A fifth and sixth hue exist.** `--mid` blue `#3EAEEA` is used as an
  informational status alongside the three status scales, and `--new` purple
  `#9A7BF0` marks new items. Neither has a home in this system.
- **Derived colours.** `--hot` and `--hotInk` were produced with `color-mix()`
  between Amber and Red, which is a fourth ramp tier in all but name. Under
  this system they are the bad tier: `--hot` is Red 9 and `--hotInk` is Red 11.
  The status *backgrounds* built with `color-mix(in srgb, <status> 14–18%,
  transparent)` are a separate case: those are step 3 of the relevant scale.
- **The blue/green pair on the download page** (`#0083C9`, `#008D84`,
  `:19`–`:20`) is brand chrome in a status hue.

### Corner radius

Allowed: `6px`, `10px`, `16px`, `999px`, `50%`.

- `web/style.css` uses `calc(Npx * var(--rk))` for N =
  `5, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18` — thirteen distinct values
  where the ladder has three. Plus raw `1.5px`, `2px`, `3px`, `99px`, `100px`,
  `50%`, and the asymmetric `3px 3px 1px 1px`, `2px 2px 0 0`, `1px 1px 0 0`,
  `0 3px 3px 0`, `calc(13px*var(--rk)) 0 0 calc(13px*var(--rk))`.
- `--rk` (`web/style.css:25`) is a global radius multiplier documented as
  "1 for circular corners, more for squircles". It is a knob this system does
  not have; the plain/squircle relationship is fixed by the table above.
- `worker/public/index.html` uses `18px`, `100px`, `50%`.
- The `nit-core.js` comment says the superellipse exists "to match the CSS" —
  but no CSS in either surface applies corner smoothing, so the canvas
  geometry and the DOM geometry already disagree.

### Spacing

Allowed: `4, 8, 16, 24, 32, 48, 64`.

- `web/style.css` gaps: `1, 1.5, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14,
  16, 18, 26` px.
- `web/style.css` paddings, distinct values across shorthands: `0, 1, 2, 3, 4,
  5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 17, 46` px.
- On-grid today: only `4`, `8`, `16` and `24`. Everything else is drift —
  notably the very common `11px 13px` card padding, `9px` control padding,
  `7px` and `9px` gaps.
- Fluid spacing via `clamp()` — `clamp(8px,1.2vh,15px)`,
  `clamp(10px,.95vw,16px)`, `clamp(9px,1.4vh,18px)`, `clamp(7px,1vh,13px)`,
  `clamp(5px,.75vw,15px)`, and on the download page
  `clamp(13px,2.0vh,19px) clamp(30px,3.8vw,50px)`, `clamp(96px,13vh,144px)`,
  `clamp(8px,2vh,24px)`, `clamp(12px,1.6vw,20px)` — resolves to off-grid values
  at almost every viewport size.
- `--railw:54px`, `--railOpen:212px`, `--rsize:48px`, `--rfree:84px`,
  `--rpad:64px` (`web/style.css:22-24`): `48` and `64` are on grid, `54`, `212`
  and `84` are not.

### Motion

Allowed: one curve `cubic-bezier(0.2, 0, 0, 1)`, two durations `120ms` and
`240ms`.

Durations in `web/`: `.15s .16s .18s .2s .22s .25s .26s .28s .3s .34s .35s
.4s .42s .55s .9s` — fifteen values.

Durations on the download page: `.2s .28s .5s .55s` — four values.

Easing curves in use, none of which is the system curve:

| Curve | Where |
| --- | --- |
| `cubic-bezier(.4,0,.2,1)` | `web/style.css:39`, `:69` |
| `cubic-bezier(.35,0,.15,1)` | `web/style.css:148`, `:200` |
| `cubic-bezier(.16,1.1,.3,1)` | `web/style.css` ×3 — a spring with overshoot |
| `cubic-bezier(.3,.9,.3,1)` | `web/style.css` |
| `cubic-bezier(.2,.9,.25,1)` | `web/style.css` ×3 |
| `cubic-bezier(.3,0,.2,1)` | `web/style.css` |
| `ease` / default | `web/style.css` ×several |
| `cubic-bezier(.2,.8,.2,1)` | `worker/public/index.html:26` — `--ease`, close to the system curve but not it |

`transition: all` appears 8 times in `web/style.css` (`all .15s` ×4,
`all .18s` ×3, `all .25s` ×1); transitions should name their properties.

### Shadows

This system uses none. Currently:

- `--lift` and `--liftHi` (`web/style.css:14-15`) are two- and three-layer drop
  shadows, applied to cards, panels and overlays.
- Around 20 further `box-shadow` declarations in `web/style.css`, including
  coloured glows: `0 14px 40px -12px var(--bad)`,
  `0 10px 30px -16px color-mix(in srgb,var(--slow) 70%,transparent)`,
  `0 14px 34px -12px var(--new)`, `0 0 20px -6px var(--mid)`.
- `--shadow` and `--shadowSoft` back all of the above. `--ovBg` does not — it
  is the modal scrim, a colour, and it stays.
- Download page: two inset highlights on the CTA —
  `0 1px 0 rgba(255,255,255,.55) inset` and `…,.7) inset`
  (`worker/public/index.html:94`, `:100`).

### Focus and states

- Only two `:focus-visible` rules exist in the whole product:
  `web/style.css:458` (Jade ring, 3px offset) and
  `worker/public/index.html:103` (blue ring, 8px offset, 18px radius).
  Everything else that takes focus sets `outline:none` with no replacement —
  `web/style.css:310`, `:524`.
- Focus offsets `3px` and `8px` are both off the system's `2px`.
- Disabled states are expressed with `opacity` (`.75`, `.5`) rather than
  colour.

### Icons

`stroke-width` values in `web/`: `2` (×17), `2.4` (×3), `2.6`, `2.3`, `2.1`,
`1.7`. The system allows `2` only.

### Type detail

- Letter spacing in `web/` is in `px`, not `em`, across 23 distinct values from
  `-3px` to `1.7px` — so tracking does not scale with size.
- Font sizes in `web/style.css`: 30 distinct fixed sizes from `7.5px` to `56px`,
  plus 14 `clamp()` ramps, plus 7 `em`-relative sizes. The scale above has 12
  roles.
- Line heights in `web/style.css`: `1, 1.15, 1.42, 1.45, 1.5, 1.55, 1.6, 1.65,
  1.66, 1.7, 1.76` — eleven values.
