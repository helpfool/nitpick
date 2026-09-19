# Nitpick — Design

This file is the single source of truth for the visual design of both the
download page (`worker/public/index.html`) and the Windows app (`web/`, served
by `nitpick.py`). Fonts, colour, spacing, shape and motion are decided here
first, then carried into the code. If a value is in the code but not in this
file, it is drift, not design — see [Drift](#drift).

Presentation values live in tokens and never in a component. See
[Tokens](#tokens) for the sets and for the check that enforces it.

The Windows app implements this document. The download page implements most of
it. [Drift](#drift) records what is left, surface by surface.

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

(`nitpick.py:2144` `find_browser`, `nitpick.py:2176` `open_dashboard`.) If no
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

## Tokens

**Every presentation value lives in `web/tokens.css`. A component names a
token and never a value.** Colour, corner radius, spacing, border width,
type and motion are all decided here and written once, in one file, that
both surfaces read.

A component may still carry a number that is not a presentation value —
a grid template, a fixed pixel height a canvas is drawn at, a percentage in
a gradient stop. What it may not carry is a value this document sets: a hex
colour, a radius, a spacing step, a border width, a duration or an easing
curve.

| Set | Tokens | Where it is spelled out |
| --- | --- | --- |
| Colour | `--slate-*`, `--jade-*`, `--amber-*`, `--red-*`, and the product layer | [Colour](#colour) |
| Type | `--t-<role>-size`, `-weight`, `-line`, `-track`, one row per role | [Typography](#typography) |
| Face correction | `--font`, `--fontSize`, `--fontTrack` | [Typography](#typography) |
| Spacing | `--sp-4` … `--sp-64`, one per rung of the grid | [Spacing](#spacing) |
| Border width | `--bw-1`, `--bw-2` | [Spacing](#spacing) |
| Radius | `--r-xs` … `--r-lg`, `--r-pill`, `--r-circle`, and the `-sq` set | [Shape](#shape) |
| Motion | `--ease`, `--dur-state`, `--dur-move`, `--dur-data` | [Motion](#motion) |

### The check

`tools/check_tokens.py` reads every stylesheet, `<style>` block and inline
`style="…"` in `web/` and `worker/` and fails on a raw hex colour, corner
radius, transition duration, easing curve, spacing value or border width. It
names the file, the line and the value, and prints the token that should have
been used wherever it can work that out.

It also holds the one value in `web/tokens.css` that is written twice: each
theme's `--invTxt` and `--invMute` must still equal the other theme's steps 12
and 11. See [Text on a primary fill](#text-on-a-primary-fill).

It runs in `build.py`, in `worker/build.py`, and in
`.github/workflows/check.yml` on every push and pull request, so a change
carrying a hardcoded value cannot be merged.

Canvas and SVG geometry is not CSS and is not scanned: `nit-core.js`,
`robot.js`, `nit-say.js` and `catalog.js` draw pixel by pixel.
`web/tokens.css` is the definition layer, so it is where the values live.

**Exemptions are marked in the source, never listed in the checker**, so the
two cannot drift apart:

```css
.hopbar{ … gap:1.5px … }   /* raw-ok: graph bar gap */

/* raw-ok:start theme preview is illustration, not chrome */
.tprev{ … }
/* raw-ok:end */
```

Every exemption in the code today is one this document already records: the
graph bar gaps, the theme preview, Nit's own timing and the ambient loop
periods.

### The design system page

`web/design-system.html` draws the whole system from the live tokens — every
scale, every role, every rung, the radius ladder on both paths, the durations
with a replay, and the shared components in each state they support. It links
`web/tokens.css` and reads values with `getComputedStyle`, so it shows what
the product is painting and cannot show anything the product is not. It has
the same theme and typeface switches as the app, on the same `localStorage`
keys. `nitpick.py` serves it at `/design-system.html`; it is a repository tool and
is not in the packed single file.

Every preview carries its exact token name. `tools/check_design_system.py` fails
if `web/tokens.css` declares a token the page never names, and if the Colour
section stops quoting the Job column of the tables below. It runs in
`.github/workflows/check.yml`. The page also checks itself on load and prints
anything it could not place.

**A standalone copy lives at `design-system.html` in the repository root.**
`tools/build_design_system.py` generates it from the same four sources with both
stylesheets, the script, the seven fonts and the icon inlined, so it opens by
double clicking with no server and no network. A page opened from disk cannot
read `document.styleSheets`, so the parse the served page does at runtime is
baked in; every rendered preview still reads the live CSS through
`getComputedStyle`, and both switches still work. It is generated, never
edited: `.github/workflows/reference.yml` rebuilds and commits it whenever a
source changes on `main`, and `tools/build_design_system.py --check` fails in
`check.yml` if the committed file is not what the sources produce. Its first
line says which commit it was generated from.

The same file is published at **`/design-system`** on the worker that serves
the download page. `/reference`, the old address, is a 301 to it, so links
already published still land. `worker/build.py` copies it in from the repository root at
build time and fails if the staged copy is not that file byte for byte; there
is no second copy to maintain, and `worker/public/design-system.html` is not
committed. `page.yml` regenerates it before staging, so the deployed page is
never a commit behind the tokens.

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

- `web/tokens.css` holds both themes: a `:root` block and a
  `:root[data-theme="light"]` block, by scale and step.
- `setTheme(id)` (`web/app.js:108`) sets
  `document.documentElement.dataset.theme = id` and persists the choice to
  `localStorage["nit.theme"]`. It writes no inline custom properties; CSS
  resolves the swap.
- It then calls `rTheme()` (`web/nit-core.js:21`), which re-reads Nit's own
  colours — `--robot`, `--robotEdge`, `--robotEye`, `--robotGlowIn`,
  `--robotGlowOut`, `--robotGlow`, `--shadow` — through `getComputedStyle`, so
  the canvas follows the DOM.
- On boot, `themeId = localStorage.getItem("nit.theme") || "dark"`
  (`web/app.js:65`) and `setTheme(themeId)` runs (`web/app.js:2095`). Dark is
  the fallback when nothing is stored.
- `web/index.html` links `tokens.css` before `style.css`, so the page is never
  unstyled in the moment before the script runs.
- The toggle is the `#bTheme` header button (`web/index.html:52`), wired to
  `toggleTheme()` (`web/app.js:122`, `:1993`).
- `data-theme` on the root element is available to CSS and is used for the two
  cases a token cannot express: swapping the sun/moon icon
  (`web/style.css:87`) and a light-only offline filter (`web/style.css:244`).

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

What to do with the hierarchy that a third colour used to carry is a
typographic question, answered in
[Hierarchy is typographic, not chromatic](#hierarchy-is-typographic-not-chromatic).

### Text on a primary fill

**A Slate 12 fill is an inverted surface: it is the opposite theme locally.** In
dark theme a Slate 12 fill is `#edeef0` — a light background. In light theme it
is `#1c2024` — a dark one. The inversion stops at the edge of the fill; the page
around it is unaffected.

**Text on an inverted surface therefore takes the opposite theme's text steps.**
Primary text is the opposite theme's step 12; secondary text is its step 11.
[Two text steps](#two-text-steps) is untouched — only which theme they are read
from changes.

| Theme | Fill | Primary text | Secondary text |
| --- | --- | --- | --- |
| Dark | Slate 12 dark, `#edeef0` | Slate 12 light, `#1c2024` | Slate 11 light, `#60646c` |
| Light | Slate 12 light, `#1c2024` | Slate 12 dark, `#edeef0` | Slate 11 dark, `#b0b4ba` |

`--invTxt` and `--invMute` carry the pair, defined in both theme blocks of
`web/tokens.css`. This is the one rule in this file that has to name values
rather than steps, because a step token always resolves to the theme in force
and here the point is to read the other one. That makes it the only place a
scale value is written twice, so `tools/check_tokens.py` fails if either copy
stops matching the step it stands for.

**The earlier version of this rule, naming Slate 1 and Slate 3, was wrong.** It
assumed the scale inverts along with the surface, so that Slate 3 would sit
under Slate 1 the way Slate 11 sits under Slate 12. The scale does not invert.
Slate 1 and Slate 3 are two adjacent background steps, not a text pair, and
Slate 3 is not a text step at all. On a Slate 1 label it leaves almost no
separation: 1.19:1 in dark, against 2.76:1 for the pair that replaces it.

### Text on a muted fill

**Slate 11 is a text step, not a surface.** Slate 12's row grants it a second
job, the fill of primary buttons; Slate 11's row grants it none. Where a small
chip takes a Slate 11 fill anyway, it is **not** an inverted surface — Slate 11
sits in the middle of the scale and belongs to neither polarity, so the opposite
theme's text steps are the wrong answer for it.

**Text on a Slate 11 fill is knocked out in Slate 1**, the app background step.
`--muteInk` carries it. It is the strongest contrast the scale offers on that
fill — 9.06:1 in dark, 5.79:1 in light — and it reads as a hole punched in the
chip rather than as a second surface.

A Slate 11 fill carries **one short label and nothing else.** There is no
secondary step for it, so anything needing two levels of text belongs on a
Slate 3 component background or a Slate 12 fill instead.

`--invTxt` and `--invMute` are for a Slate 12 fill and nothing else.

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

### The code rain is exempt

The falling green code in the journey on the download page is **decoration
inside an illustration, not interface.** It is a homage drawn on a canvas, the
same reason its Japanese monospace face is exempt from the one-typeface rule.

It is therefore exempt from [Jade is reserved](#jade-is-reserved): this is the
one green in the product that does not mean all clear.

The exemption is narrow.

- **One named constant.** `RAIN` — head, trail and tail — is the only place the
  rain's green is written, and it resolves to Jade 11 and Jade 9, never a hex.
- **The rain alone.** No other green on either surface is covered. Not a
  button, not a link, not the wordmark, not a focus ring, not a selected tab.

---

## Typography

**Figtree is the default and only official face.** Everything the product
ships as designed — the wordmark, verdicts, buttons, labels, prose and every
measured number — is Figtree. It is the face the type scale below was drawn
against, and the only one the design is guaranteed in.

**Six alternates are user selectable:** Comfortaa, Saira Condensed, Literata,
Orbitron, Exo 2 and Saira. They are a preference, not a design decision. The
system holds for all seven, but only Figtree is official.

**The active face is one token.** `--font` in `web/tokens.css` holds it, and
every text style inherits it. **No font family is declared anywhere else in
the product.** A `data-font` attribute on the root element selects the face,
the same way `data-theme` selects the theme; with no attribute the token
resolves to Figtree. Adding an eighth face is a change to this file and to
`tokens.css`, and to nothing else.

All seven are self-hosted in `web/fonts/` as `woff2`, one variable file per
face, subset to latin and latin-ext, with the weight axis instanced to 400–700.
Nothing requests an external server at runtime.

**Saira Condensed is Saira with its width axis pinned to 75**, not the separate
Google Fonts family of that name. Google ships Saira Condensed only as static
instances, which would have cost four files and 88.6 KB for one alternate.
Saira's variable file carries a `wdth` axis, so pinning it gives the same
design at the same width in a single 40.5 KB file — and, unlike the static
family, it inherits Saira's tabular figures. The two are metrically the same
face: identical x-height, and a rendered measure within 0.3%. Only Saira's
`OFL.txt` ships, because only Saira is distributed.

One exception, and only one: raw console output reproduced verbatim — the
traceroute pane — keeps the platform monospace stack, because it is a
transcript of another program's output rather than product typography. It does
not follow `--font`.

**Weights: 400 for body, 500 for labels, 600 for section titles, 700 for
headings.** No light weights (100–300) and nothing above 700. All four are real
instances in every shipped face.

**700 is the Wordmark and Heading roles only**, on both surfaces, and
**Subheading is 600.** Nothing else in the scale reaches 700 — not a button,
not a verdict, not a metric. A wordmark that has broken apart is still the
Wordmark role, so it stays at 700 too.

### Correcting a face without touching the scale

The seven faces do not share an x-height or a density, so the same pixel size
reads larger in one than another. Two tokens per face absorb that, and the type
scale never changes:

- `--fontSize` — a multiplier on every size in the scale. It is Figtree's
  x-height divided by the face's, so a 13px label looks 13px in all seven.
- `--fontTrack` — a tracking correction in `em`, added to the role's own
  tracking. It is a quarter of the residual width difference after the size
  correction, capped at ±0.02em, because letter-spacing beyond that changes
  the face rather than correcting it.

| Face | `--fontSize` | `--fontTrack` | Why |
| --- | --- | --- | --- |
| Figtree | `1` | `0em` | the reference |
| Comfortaa | `0.914` | `-0.005em` | tallest x-height of the seven, and slightly wide |
| Saira Condensed | `0.980` | `0.010em` | 21.5% narrower than Figtree; opened a little for legibility, not widened to match |
| Literata | `0.986` | `0em` | the closest match to Figtree of the six |
| Orbitron | `0.862` | `-0.020em` | very large x-height and a wide geometric fit |
| Exo 2 | `1.027` | `-0.008em` | the only face with a smaller x-height than Figtree |
| Saira | `0.980` | `-0.007em` | the same face at `wdth` 100 |

Saira Condensed is deliberately left narrow. Forcing it to Figtree's measure
would need about `+0.11em`, which would destroy the reason to pick it.

### Tabular figures

**Every one of the seven has proportional digits by default**, so a number that
refreshes will jump sideways unless it is told not to. `font-variant-numeric:
tabular-nums` goes on the metric roles in the scale below, not on `body` — a
blanket rule is one line cheaper but puts tabular figures on prose as well,
which they do not want.

This applies to any number that refreshes or is compared against another
number: live readings, timers and elapsed times, percentages, byte counts,
frame times, latencies, and any column of figures in a table. Numbers inside
running prose do not need it.

**Only five of the seven can actually honour it.** The other two carry no
`tnum` feature, so the request is silently ignored and their digits keep
jittering:

| Face | `tnum` | Digits hold steady |
| --- | --- | --- |
| Figtree | yes | yes |
| Literata | yes | yes |
| Exo 2 | yes | yes |
| Saira | yes | yes |
| Saira Condensed | yes | yes |
| Comfortaa | **no** | **no** |
| Orbitron | **no** | **no** |

Saira Condensed holds them because it is built from Saira, which has the
feature. The static Google Fonts family of that name does not, and did not.

Comfortaa and Orbitron **cannot hold digit widths steady.** Choosing either is
choosing a dashboard whose numbers shift as they update. That is a real cost of
the preference, and the font picker should say so rather than hide it.

### Type scale

Tracking rule: **positive tracking only on small capitalised labels, zero
tracking through the middle of the scale, and negative tracking only at display
size** — the large measured numbers and the wordmark. Nothing below 32px ever
carries negative tracking.

| Role | Family | Size | Weight | Line height | Tracking |
| --- | --- | --- | --- | --- | --- |
| Wordmark | `--font` | `clamp(40px, 13.4vw, 150px)` | 700 | 0.88 | `-0.03em` |
| Display number | `--font` | 48px | 500 | 1.0 | `-0.02em` |
| Large metric | `--font` | 30px | 500 | 1.0 | `-0.01em` |
| Verdict | `--font` | 24px | 600 | 1.25 | `0` |
| Heading | `--font` | 18px | 700 | 1.3 | `0` |
| Subheading | `--font` | 16px | 600 | 1.4 | `0` |
| Body / tagline | `--font` | 15px | 400 | 1.55 | `0` |
| Button | `--font` | 15px | 600 | 1.0 | `0` |
| Secondary body | `--font` | 13px | 400 | 1.5 | `0` |
| Inline metric | `--font` | 13px | 400 | 1.4 | `0` |
| Label (uppercase) | `--font` | 11px | 500 | 1.2 | `+0.09em` |
| Micro label (uppercase) | `--font` | 10px | 600 | 1.2 | `+0.16em` |

Every role is four tokens — `--t-<role>-size`, `-weight`, `-line` and
`-track`:

```css
--t-body-size:15px; --t-body-weight:400; --t-body-line:1.55; --t-body-track:0em;
```

Roles are `wordmark`, `display`, `metric-lg`, `verdict`, `heading`,
`subheading`, `body`, `button`, `body-sm`, `metric`, `label` and
`label-micro`, in the order of the table above.

Every size in this table is multiplied by `--fontSize` and every tracking value
has `--fontTrack` added to it, so the scale itself never changes when the face
does. **The correction is applied where the role is used, not inside the
token**:

```css
.desc{font-size:calc(var(--t-body-size) * var(--fontSize));
      letter-spacing:calc(var(--t-body-track) + var(--fontTrack))}
```

A custom property resolves its own `var()` references at the element it is
declared on, so a size token that already carried the multiplication would be
stuck with `:root`'s face. Keeping the `calc` at the use site is what lets a
nested `[data-font]` — the font picker, setting each option's name in its own
face — correct itself.

**A metadata row takes Secondary body, never Label.** Label is for text that
names a value coming after it — a form label, a column header, a section title.
A metadata row is itself the value: a version, a platform, a file size, set
down with nothing to name. Capitalising and tracking out a line of facts makes
it read as a heading for whatever sits below it.

Only the two label roles are capitalised. Nothing else uses
`text-transform: uppercase`. The three metric roles carry
`font-variant-numeric: tabular-nums`; every other role uses the default
proportional figures.

### How the scale is spelled in CSS

**A role is applied by naming the elements that carry it, not by adding a class
to the markup.** Each role is one rule whose selector lists every element in
that role:

```css
.desc,.empty p,.note{font-size:calc(15px * var(--fontSize));font-weight:400;line-height:1.55}
```

Each role's values come from tokens, so the rule holds no numbers at all:

```css
.desc,.empty p,.note{
  font-size:calc(var(--t-body-size) * var(--fontSize));
  font-weight:var(--t-body-weight);line-height:var(--t-body-line);
  letter-spacing:calc(var(--t-body-track) + var(--fontTrack))}
```

Utility classes (`.t-body`, `.t-label`) were the alternative. Selector lists
win here for three reasons. The markup stays about the content, so a role can
be changed in one place without touching HTML. There is one list per role, so
reading the foot of the stylesheet tells you everything that is, say, a label.
And nothing can silently drift off the scale by simply not being given a class
— an element either appears in a role's list or it has no role, which is easy
to see.

Both surfaces are spelled this way. The rules live in one block at the foot of
each stylesheet, one rule per role, in the same order as the table above.

### Hierarchy is typographic, not chromatic

**Text hierarchy is carried by size, weight, case and tracking — never by a
third colour.** Colour defines the two text steps; this is what replaces the
third one. Anything that leans on a third text colour is separated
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

One token per rung, and the rung is the name:

```css
--sp-4  --sp-8  --sp-16  --sp-24  --sp-32  --sp-48  --sp-64
```

No padding, margin or gap anywhere is a literal pixel value.

### Border widths

Two, and only two:

```css
--bw-1: 1px;   /* separators, card edges, dividers */
--bw-2: 2px;   /* focus ring, thickened selection */
```

`--bw-2` is also the focus ring's offset, which this document measures at the
same 2px. A ring drawn as a zero-blur `box-shadow` uses these too — the spread
is a border width by another name.

Neither is the gap between the bars of a graph. A sparkline, a hop bar or a
frametime strip divides a fixed width by however many samples it has; the gap
falls out of that arithmetic and cannot be chosen from a ladder without
changing how much data the graph shows. Those gaps are measured, like a border
width. Everything that positions one element against another is spacing and is
bound.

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
  (`worker/public/index.html:674`, `:757`).
- Download button outline: `r = min(h * 0.46, w * 0.28)`, corners re-fitted as
  real cubics so the browser can re-cut the edge at any size
  (`ctaSquircle`, `worker/public/index.html:961`).
- Corridor cards: `CARD_R = 46` design units, with the silhouette inset
  computed as `CARD_R * (1 − (1 − t^SEN)^(1/SEN))`
  (`worker/public/index.html:1298`, `:1345`).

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
| Extra small | Graph bars, stripes, heat cells — anything under 12px | `4px` | 7 |
| Small | Chips, tags, inputs, icon buttons — elements up to 32px tall | `6px` | 11 |
| Medium | Buttons, tiles, cards — 32px to 64px | `10px` | 18 |
| Large | Panels, sheets, dialogs — above 64px | `16px` | 29 |
| Pill | Fully round ends: status pills, progress tracks | `999px` | — |
| Circle | Dots, avatars, the cursor ring | `50%` | — |

These are radii, not spacing, and are deliberately not on the 8px grid.

The extra small rung was fitted, not chosen. Sampling both corner profiles and
searching for the circular `r` that minimises the largest gap from the n=4
curve gives `r = 0.571 · R` at every radius tested — which is where the three
original rungs come from, rounded down to whole pixels (6.28 → 6, 10.28 → 10,
16.56 → 16). Continuing the `R` ladder down by its own ratio of about 1.62
gives `R = 7`, and the best-fit circle for `R = 7` is `4.00px` exactly, so the
rung needs no rounding at all.

### Both paths

`corner-shape: squircle` draws the real curve, and it is not universally
available, so the ladder ships as two sets of tokens:

- `--r-xs` / `--r-sm` / `--r-md` / `--r-lg` are the circular fallback:
  `4px` / `6px` / `10px` / `16px`.
- `--r-xs-sq` / `--r-sm-sq` / `--r-md-sq` / `--r-lg-sq` are the radii the
  curve was drawn for: `7px` / `11px` / `18px` / `29px`.

An `@supports (corner-shape: squircle)` block in `web/tokens.css` points the
first set at the second and turns corner smoothing on. Browsers without
support never enter the block and keep the arc values, unchanged. Two things
opt out inside it: real circles stay `corner-shape: round`, and so do pills,
whose flat sides a squircle would bow.

No circular arc reproduces the superellipse — the fallback gives up the long
tangent run that makes the squircle read the way it does. That is the accepted
cost of `border-radius` on browsers that cannot draw the curve. Anything where
the silhouette actually matters is drawn through `nit-core.js` instead.

### The theme preview is exempt

The theme preview in Settings is a miniature drawing of the interface, not
interface. Its radii scale with the drawing — `10px`, `9px`, `2px`, `1.5px` —
and it stays `corner-shape: round` inside the `@supports` block. Putting it on
the ladder would make a 3px stripe rounder than the panel it depicts. Same
grounds as Nit: illustration, not chrome.

---

## Motion

**One easing curve. Three durations. Nothing else.**

```css
--ease: cubic-bezier(0.2, 0, 0, 1);
--dur-state: 120ms;   /* a thing changing while it stays put */
--dur-move:  240ms;   /* a thing arriving or leaving */
--dur-data:  839ms;   /* a thing tracking the data, or asking to be seen */
```

- **120ms** — state changes on an element that is already on screen and staying
  there: hover, active, focus, selected, colour, border, a value changing
  colour.
- **240ms** — anything entering or leaving: a panel opening, a toast appearing,
  a sheet sliding in, a row being added or removed, a card dropping out.
- **839ms** — see the rule below. Two cases only.

### When 839ms applies

**Two cases, and nothing else.**

1. **Motion that tracks incoming data.** The element's position or extent is
   driven by a reading the engine just sent: a sparkline scrolling one bar, a
   bar growing to a new value, a meter or progress track filling. The motion is
   the data arriving, so it is paced by the data, not by the interface.
2. **Motion whose job is to catch the eye.** A card swelling because its
   value crossed a threshold, a badge popping, an alert wash across a panel.
   These have to outlast a glance away from the screen or they have not done
   their job.

**Everything else stays on 120ms or 240ms.** `--dur-data` is **not a general
slow option.** It must never be used for hover, focus, active, selection, a
disabled state, a colour change, a border change, or any other ordinary state
change — those are 120ms whether or not the element happens to display data. A
value changing colour is 120ms; a bar changing length is 839ms. The difference
is whether the motion *is* the data or merely accompanies it.

It is also not for entrances. A panel that opens is 240ms even if it is full of
readings.

**Why 839ms.** It is measured, not chosen. The engine samples on a 1.0s loop
(`nitpick.py`) and the page polls on a 1000ms interval
(`web/robot.js`), and the tightest sparkline shift observed over 45 consecutive
samples was **976ms**. From that: subtract one frame at 60Hz for the transition
to start after `requestAnimationFrame` (16.7ms), and subtract a settle window
of one `--dur-state` (120ms) so the bar is demonstrably at rest before the next
sample lands. 976 − 16.7 − 120 = **839ms**. That is 86% of the tightest gap, so
the motion reads as a continuous glide rather than a snap followed by
stillness, and it still finishes first.

If the sample rate ever changes, this number is recomputed from it. It is not a
taste value.

Every transition and every animation uses `--ease`. There are no spring curves,
no overshoot, no `ease-in-out`, no bespoke cubic-beziers. The third duration
buys more time, never a different curve.

`prefers-reduced-motion: reduce` collapses all three durations to `0ms` and disables
transform-based entrances; opacity changes may remain.

Nit's own expression timing is not covered by this section. Those durations
live in `nit-core.js` (`RTIME`, per-property tweens of 0.09s / 0.24s / 0.28s,
with `easeOutBack` overshoot) because they are character animation, not
interface motion.

---

## States

**State chrome is always neutral.** Selection, focus and hover are Slate and
nothing else — a selected card, a chosen option, a focused field, an active
toggle, a hovered row, a drag target. Jade, Amber and Red are reserved for
measured readings: a latency, a loss figure, a signal strength, an up or down
verdict. If a colour is not reporting a measurement, it is Slate. The test is
simple: would the colour change if the network changed? If not, it is chrome.

**Focus.** Every interactive element shows a focus ring on `:focus-visible`:
`2px solid` Slate 12 (`#edeef0`) at `outline-offset: 2px`, with the outline
radius following the element's own radius. Focus rings are never removed, only
replaced — `outline: none` without a replacement ring is a bug. The ring is
Slate 12, never Jade.

**Focus on a clipped control.** An `outline` is painted outside the border box
and is cut off by `overflow:hidden`, a `clip-path` or a `corner-shape` that
trims the corner. When the control itself cannot show the ring, put the ring on
a wrapper and let `:has()` drive it:

```css
.ctaWrap:has(.cta:focus-visible){ outline:2px solid var(--txt); outline-offset:2px }
```

Same ring, same offset, a box that can actually show it. This is the approved
pattern, not a workaround — the download page's button needs it and the app
will the first time it clips a control.

**Selection.** Selected text takes a Slate 3 background and Slate 12 text,
declared once in `tokens.css` so both surfaces get it. Left to the browser it
is a colour from outside this system, on a surface the system chose.

**Disabled.** A disabled element takes a Slate 2 (`#18191b`) fill, Slate 9
(`#696e77`) text and icons, a Slate 6 (`#363a3f`) border, and
`cursor: default`. It does not respond to hover and carries no transition.
Disabled state is expressed with real colours, never with `opacity` — opacity
compounds when elements nest and drags the background through.

**Shadows.** None. There are no drop shadows, no inset highlights and no glows
anywhere in the interface. Elevation is carried entirely by the Slate surface
ladder — 1 behind 2 behind 3 — plus a 1px Slate 6 border. A surface that lifts
moves **up a step**, it does not grow a shadow: a card picked up goes Slate 3 →
Slate 4.

A `box-shadow` with **no blur and no offset** is not a shadow. `0 0 0 1px` is a
border drawn outside the box, and `inset 0 0 0 1px` is one drawn inside it;
both are legitimate where a real `border` would change the element's size or
cannot be applied. The test is the blur radius: if it is anything but `0`, it
is a shadow and it does not belong here.

The only light in the product is Nit's eye glow and the shadow he casts, both
drawn in canvas by `nit-core.js` and `robot.js`, and both part of the
character rather than the interface. `--shadow` exists for him alone.

**Icons.** Every icon is a 2px stroke on a 24×24 grid with round caps and round
joins, no fills, no two-tone; at other sizes use `vector-effect:
non-scaling-stroke` so the stroke stays visually 2px rather than thinning out.

---

## Licensing

All seven faces are under the **SIL Open Font License 1.1**. The licence
permits bundling, subsetting and instancing, which is what the build does, on
two conditions this product has to keep meeting.

- **The licence files ship with the build.** `web/fonts/` carries one
  `OFL-<family>.txt` per source family — six, not seven, because Saira
  Condensed is built from Saira and Saira's licence covers it. They go into the
  packaged executable alongside the `woff2` files. Dropping them to save space
  is not an option.
- **A font credits list is required**, naming each family and its authors,
  in two places: the About screen in the app, and the repository. Neither
  exists yet.

Subsetting and instancing do not change the licence or require renaming — the
Reserved Font Name clause is only engaged if a modified font is distributed
under the original name, and these keep their names unchanged. Pinning Saira's
width axis is instancing, not a new font, so it carries Saira's licence and
Saira's credit.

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

**A display serif for the wordmark** — tempting, and rejected. The product is
a diagnostic tool whose entire surface is measurements, status and short
labels. A display serif on the download page would promise an editorial tone
the app immediately contradicts, and it buys one moment of character at the
cost of a family that earns its size on one word. Literata is in the list as a
reading face a user may prefer, not as a second official face.

---

## Drift

What the code still does that this document does not ask for. Entries are
closed and removed as they are fixed; what remains is the open list.

### Fonts

Done. `web/tokens.css:1-42` carries the seven faces, self-hosted from
`web/fonts/`, and the `--font` / `--fontSize` / `--fontTrack` tokens with a
block per face keyed off `data-font`. `web/style.css:10` sets
`font-family:var(--font)` and `letter-spacing:var(--fontTrack)` on `body`, and
declares no family anywhere else. `nitpick.py:1932` serves `/fonts/` by
prefix, so a new font file needs no code change, and `build.py:53` inlines
every `.woff2` in `web/fonts/` as a data URI for the single-file build.
Nothing requests an external server: verified by loading the app and watching
the network through all seven faces.

Instrument Sans is gone from `web/` entirely.

| Where | Current | Should be |
| --- | --- | --- |
| `web/style.css:283` | `pre.trace` — `font:12px/1.5 ui-monospace,Consolas,monospace` | **not drift** — raw traceroute output, the one named exception |
| `worker/public/index.html:1204` | `RAINFONT = '"MS Gothic",…'` | **not drift** — the code rain is a decorative homage; Colour names the exemption |

The download page is done too. `worker/public/index.html:21` sets
`font-family:var(--font)` with the comment "the token, never a family name",
and `:1299` reads the same token into the canvas rather than repeating a family
string. No surface names a typeface any more.

There is a picker now. Settings carries a Typeface block built from
`FONTLIST` in `web/app.js`, the same shape as the theme picker: `setFont`
writes `data-font` on the root element and `nit.font` to `localStorage`, boot
restores it, and Figtree is the default. Each option is set in its own face,
and the two that cannot hold digit widths steady say so in words under the
name rather than in a footnote.

### Tabular figures

The blanket rule is gone. `web/style.css` no longer sets
`font-feature-settings` on `body`; `font-variant-numeric: tabular-nums` is
declared once per metric role in the type scale block at the foot of the file
and nowhere else.

- Three of the seven faces carry no `tnum` feature, so the declaration does
  nothing for them. See the table in Typography.
- The download page carries it on its inline-metric role
  (`worker/public/index.html:34`), which is what its file size is set in.

### Font weights

Allowed: **400 body, 500 labels, 600 section titles, 700 headings.**

- `web/style.css` and `web/app.js` match: Heading is 700 and Subheading 600.
  The app has no Wordmark role of its own — the header wordmark takes Heading,
  so it is 700 too; the download page owns the display wordmark.
- `web/nit-say.js` is clean: 400, 500 and 600.
- `worker/public/index.html` uses `400, 500, 600, 700`, its wordmark included.
  No weight anywhere in the product is off the table.

### Type scale

The app is on the scale, and the scale is on tokens. The block at the foot of
`web/style.css` is one rule per role, with the selectors that carry it;
nothing above it sets size, weight, line height or tracking, and no rule in it
holds a number. Each reads `--t-<role>-size`, `-weight`, `-line` and `-track`
from `web/tokens.css`.

- Every role multiplies its size by `var(--fontSize)` and adds
  `var(--fontTrack)` to its tracking, so a switched face corrects itself and
  the scale is never edited.
- Two things in `web/` are deliberately off the scale: `pre.trace`, named
  above, and the theme preview in Settings (`web/style.css:309-318`), which is
  a miniature drawing of the interface rather than interface text — the same
  exemption Nit has.
- The download page is on it too, and on the same spelling: selector lists,
  one rule per role, at `worker/public/index.html:29-36`. The eight `.t-*`
  utility classes are gone and the markup no longer carries a type class.
  Typography records the decision and the reasons.

### One token file

There is one now. `web/tokens.css` is the source; `worker/public/tokens.css` is
generated from it by `worker/build.py` and is never edited by hand. The page
has no `:root` block of its own any more, so both surfaces read the same
ladder, the same curve, the same durations and the same selection colour.

**What the generator strips, and why.** The page ships one font file, so the
`@font-face` rules and `data-font` blocks for Comfortaa, Literata, Orbitron,
Exo 2, Saira and Saira Condensed are taken out — otherwise the file would
promise six faces that are not in `worker/public/fonts`. Which ones survive is
decided by reading that directory, not by a list kept in step by hand: drop a
`.woff2` in and its face comes back. Nothing else is stripped; all 92 tokens
cross intact.

**The two cannot drift silently.** `python3 worker/build.py --check` fails if
the committed copy is not what the source would generate, and
`.github/workflows/page.yml` runs it before anything else. `web/tokens.css` is
also in that workflow's trigger paths now — it was not, so editing the source
would not have deployed the page.

- The page keeps its own `corner-shape` opt-outs (`#cursor`, `.toast`), as the
  app keeps its own. `tokens.css` carries the token swap; which elements are
  squircled is each surface's business.
- Its type scale is spelled the same way as the app's now — selector lists,
  one rule per role. The system says which it means, in Typography.

### Credits

Done. `CREDITS.md` at the repository root and the About block in Settings both
name every bundled family and point at the `OFL-*.txt` files in `web/fonts/`.
Saira is credited once and the entry says it covers both cuts, because the
condensed face is the same source file with its width axis pinned. Radix
Colors is credited alongside.

### Colour

The app is on the scales. `web/tokens.css` defines Slate, Jade, Amber and Red
by step for both themes, and maps every product token onto a step. `THEMES` is
gone from `web/app.js`: `setTheme` only sets `data-theme` on the root element,
so no colour is written inline at runtime any more. `web/style.css` holds no
colour values, only the non-colour knobs at `:1-6`.

Two things that were open here are closed:

- **Status backgrounds are on the steps.** The seventeen `color-mix` tints
  are gone; each is now step 3 of its scale. Two could not take step 3: the
  degraded and critical card washes, where step 3 is the badge and pill fill
  and floods the whole card. They take step 2, which the Amber and Red tables
  already call the subtle degraded and critical background — the right job,
  one step down.
- **The light-only filter hack is gone.** Offline is now a token remap on
  `body.offline .app`: every status token drops to Slate 9, its ink to Slate
  11, and the step 2 and 3 washes to the matching Slate steps. One rule, both
  themes, no `filter` — verified by cutting the engine off in each theme and
  reading the computed tokens.
- **The status badge follows.** `kindBg` in `web/app.js` was the last status
  background built by mixing; it returns step 3 of the scale now, which is
  that step's stated job.
- **Not drift:** three `color-mix` calls that are not status backgrounds. Two
  in `web/style.css` tint `--txt` for a toggle track and Nit's parking slot;
  one in `web/app.js` builds the alert flash overlay, which is a fading
  animation rather than a surface. `--ovBg` and `--robotEdge` in
  `web/tokens.css` are the modal scrim and Nit's edge, both named as
  deliberate in Colour.
- **Not drift:** Nit's own tokens. `--robot`, `--robotEye` and `--robotGlow`
  keep him a charcoal device with a softer glow on a pale background.
  Character, not interface.

The download page is done too. It contains **no hex literal at all** — every
colour comes from `worker/public/tokens.css`, and the canvas resolves each one
through `getComputedStyle` at `worker/public/index.html:232`. The Apple system
palette and the blue/green brand pair are gone with it.

### Corner radius

Allowed: `4px`, `6px`, `10px`, `16px`, `999px`, `50%`, and their squircle
counterparts `7px`, `11px`, `18px`, `29px`.

Done in the app. `web/tokens.css:22-54` holds both sets and the
`@supports (corner-shape: squircle)` block that swaps between them, and
`web/style.css` resolves every `border-radius` to a ladder token. `--rk` is
gone. `web/app.js` sets no radius at all.

- **Which path the app renders in.** The window is Chromium, `corner-shape`
  shipped in Chrome 139, so the app draws real squircles: rungs resolve to
  `7 / 11 / 18 / 29` and `corner-shape` computes to `squircle`. The download
  page renders in whatever the visitor has, and falls back to the arc there.
  Verified by removing the `@supports` group at runtime — the exact cascade a
  browser without support sees — and re-reading: rungs fall back to
  `4 / 6 / 10 / 16` with `corner-shape: round`, matching the previous branch
  value for value.
- **Two opt-outs inside the block.** Real circles (`.pill .dot`, `.badge i`,
  `.tdot`, `.mark`, `.spin`, the toggle knob, `.newdot`) and pills (tracks,
  meters, chips, bars, count badges) keep `corner-shape: round`. A squircle
  bows the flat sides of a pill and flattens a circle.
- **One `border-radius` is deliberately not a token.** `.card::after` and
  `.panel::after` use `border-radius:inherit` so the alert-flash overlay
  follows its parent. That is a reference, not a value.
- **The asymmetric bar shape is back.** `.strip i`, `.hopbar i` and
  `.ftgraph i` are `var(--r-xs) var(--r-xs) 0 0` — rounded on top, square at
  the base — rather than the uniform rung the previous branch flattened them
  to.
- **The theme preview is exempt**, as illustration. Recorded in Shape.
- The download page is on the ladder and, since it took the shared token file,
  on the squircle set too — both surfaces now draw the same curve. The cursor
  took `var(--r-circle)`; no raw radius is left on either surface.
- The `nit-core.js` comment says the superellipse exists "to match the CSS".
  On a browser with `corner-shape` that is now literally true — the DOM draws
  the same n=4 curve at the same radii. On one without, it is the arc
  approximation, sub-pixel across every rung.

**How close the fallback sits to the curve.** Measured by sampling both corner
profiles:

| Rung | Plain `r` | Squircle `R` | Deepest bite, circle | Deepest bite, squircle | Largest gap |
| --- | --- | --- | --- | --- | --- |
| Extra small | `4px` | 7 | 1.66px | 1.57px | 0.08px |
| Small | `6px` | 11 | 2.49px | 2.48px | 0.17px |
| Medium | `10px` | 18 | 4.14px | 4.05px | 0.24px |
| Large | `16px` | 29 | 6.63px | 6.53px | 0.41px |

At the diagonal the two agree within 0.4% at every rung, and the largest gap
anywhere is 0.41px. **Where they diverge most** is not the diagonal but the
tangent points, where the squircle is still running flat along the edge while
the circle has already begun to turn: the squircle corner occupies 3px, 5px,
8px and 13px more edge than its rung does. On a browser with `corner-shape`
that difference is no longer an approximation at all.

### Spacing

Allowed: `4, 8, 16, 24, 32, 48, 64`.

Done in the app, and on tokens. 175 declarations in `web/style.css` and 10 in
`web/app.js` moved to the nearest rung, ties going to the smaller one; every
`clamp()` was resolved at the app's own 1500×940 window and snapped. Since
then every one of them has become `var(--sp-N)`: 298 in `web/style.css`, 20
inline in `web/app.js`, 2 inline in `web/index.html` and 12 on the download
page. No padding, margin or gap on either surface is a literal any more, and
`tools/check_tokens.py` fails the build if one comes back.

- **Five inline values in the app were still off the grid** and only showed up
  when they were tokenised: `10px`, `18px` and `9px` in the why-panel
  (`web/app.js`), `12px` on a frametime row, `14px` on the MTU skeleton, plus
  `12px` and `9px` in `web/index.html`. All seven took the nearest rung. They
  are the only places in this change where a pixel moved.

- **One layout break, fixed rather than exempted.** `.rail` reserved `92px` of
  bottom padding for Nit's parking slot. `64px` is the largest allowed value
  and there is no rung above it, so snapping put the last rail item 2px inside
  the slot. Fixed with `margin-bottom:16px` on `.rail .ri:last-child` —
  on-grid, and it restores 14px of clearance.
- **Three gaps could not go on the grid**, and they are graph geometry rather
  than layout: `.strip` (`2px`, 60 sparkline bars), `.hopbar` (`1.5px`, one bar
  per traceroute hop) and `.ftgraph` (`1px`, one bar per frame sample). At the
  `4px` floor the gaps alone would exceed the container: 60 bars need 236px of
  gap in a ~250px card, leaving 0.2px per bar. `.heat .cells` did move to `4px`
  — 24 columns in a ~600px row still leaves 21px cells.

  These sit with border widths and icon sizes: measured out of the data, not
  chosen from the ladder. Reducing the bar counts to fit the grid is a product
  decision, not a spacing one.
- **The theme preview keeps its own spacing**, as illustration, on the same
  grounds it keeps its own radii and type.
- `--railw:54px`, `--railOpen:212px`, `--rsize:48px`, `--rfree:84px`,
  `--rpad:64px` (`web/style.css:3-4`): `48` and `64` are on grid, `54`, `212`
  and `84` are not. These are component dimensions rather than spacing, so the
  grid does not bind them — but they are worth a look.
- The download page is on the grid and on the tokens: `0`, `--sp-8`,
  `--sp-16`, `--sp-24`, `--sp-32` and `--sp-64`, with no `clamp()` spacing
  anywhere.

### Border widths

Allowed: `1px` and `2px`, as `--bw-1` and `--bw-2`.

Done. 42 declarations in `web/style.css`, 2 inline in `web/app.js` and 2 on
the download page read the tokens, ring-style `box-shadow` spreads included.

- **One width is neither.** `.nithome` — Nit's parking slot — is
  `1.5px dashed`. It is off the two-value set and has no token. Moving it to
  `--bw-2` would be the right value but a visible change, so it is marked
  `raw-ok` and left for a change that is allowed to alter appearance.

### Motion

Allowed: one curve `cubic-bezier(0.2, 0, 0, 1)`, three durations `120ms`,
`240ms` and `839ms`.

Done in the app. `web/tokens.css` holds `--ease`, `--dur-state`, `--dur-move`
and `--dur-data`, and every transition and animation in `web/style.css` and
`web/app.js` uses them. Fifteen durations and seven bespoke curves — including
the `cubic-bezier(.16,1.1,.3,1)` spring with overshoot — are gone, and all
eight `transition: all` declarations name their properties.

- **`--dur-data` is on nine things**, all of them in one of the two cases the
  rule allows. Tracking data: the sparkline scroll (`web/app.js`), the
  sparkline bar heights, the latency fill, the meter fill, the bufferbloat bar
  and the download progress bar. Catching the eye: the card swell on a value
  change (`web/app.js`), the alert wash and the badge pop.
- **Nothing else got it.** Every hover, focus, selection, colour and border
  change is still `120ms`; every entrance and exit is still `240ms`.
- **Ambient loops keep their own period.** The status dot pulse (`2.2s`), the
  down-card pulse (`1.9s`), the arrange wobble (`1.1s`, with `-.18s` and
  `-.36s` offsets), the skeleton shimmer (`1.25s`) and the spinner (`0.7s`)
  repeat forever; they are none of the three cases, and at `120ms` they read
  as a strobe. Their easing is on the system curve where an easing applies.
  **The shimmer and the spinner keep `linear`**, because a rotation on an ease
  curve visibly stutters once per revolution. Each is marked `raw-ok` in the
  source so the check can see it is deliberate.
- **Nit is exempt**, as character: his body transitions and his typing caret
  (`steps(1)`) are untouched, and marked `raw-ok`. His speech bubble's own
  entrance is interface motion and is on `--dur-move`.
- The download page has all three durations now, from the shared file, and is
  on the system curve:
  `var(--ease)` twelve times, `120ms` and `240ms`, and `0ms` under
  `prefers-reduced-motion` (`worker/public/index.html:147-150`). It has no
  `--dur-data`, and nothing on it tracks incoming data, so nothing needs one.

### Shadows

Done in the app. `web/style.css` has no drop shadow, no inset depth and no
glow. Elevation is the surface ladder plus a hairline, and a card that is
picked up steps from Slate 3 to Slate 4 rather than growing a shadow.

Removed: the `--lift` on `.card` and `.panel`, the `--liftHi` on a grabbed
card, the drop shadow under a tilted down-card, the modal's shadow, the
shadows under Nit's hint and his speech bubble, the inset well inside his
quoted sample, the coloured glows on `.card.s-high` and `.card.s-down`, the
red glow in the `downpulse` keyframe, the glow on his primary button, the glow
on the new-version dot, and the shadow under the new-version edge tab. His two
CSS halos (`.robot.hot`, `.robot.held`) went with them — his eye glow is drawn
in canvas and is untouched.

**`--lift`, `--liftHi` and `--shadowSoft` are deleted**; nothing referenced
them. **`--shadow` stays** (`web/tokens.css:206-216`): `nit-core.js:28` reads
it through `rTheme()` and `robot.js:76` paints it as `rctx.shadowColor` so Nit
sits on a surface rather than floating. It is his, and the block is named for
him now rather than "legacy".

**Kept, because they are not depth:**

| Where | What it is | Why it stays |
| --- | --- | --- |
| `@keyframes pulse` | `0 0 0 8px` ring expanding from the live dot | zero blur — a ring, not a glow. It is the heartbeat that says the engine is running. |
| `.theme.on`, `.opt.on` | `0 0 0 1px` in Slate 12 | a border thickened to mark selection. A real 2px border would reflow the card by 1px on every click. |
| `.mbub .qpane` | `inset 0 0 0 1px` in Slate 6 | a hairline inside a clipped pane whose child is transform-scaled; a real border would be scaled with it. |
| `.mbub .asks button` | `inset 0 0 0 1px` in Slate 7 | same, and it lets the ring colour transition on hover without the button resizing. |

Every one of those has a blur radius of `0`. None of them casts.

- The download page has **no `box-shadow` and no `drop-shadow` at all**. The
  two inset CTA highlights are gone.

### Focus and states

- The app is done. `web/style.css:17-19` is one `:focus-visible` rule —
  `2px solid` Slate 12 at `2px` offset — scoped to `button`, `input`,
  `select`, `a` and `[tabindex]`, so nothing that cannot take focus gets a
  ring. No rule in `web/` sets `outline:none` any more.
- The download page matches: `worker/public/index.html:87` is
  `outline:2px solid var(--txt);outline-offset:2px`, the system ring, placed on
  the button's wrapper because an outline on the button itself would be clipped
  by its own clip path. Worth borrowing if the app ever clips a control.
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
