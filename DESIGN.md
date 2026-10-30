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
| Face correction | `--font`, `--fontSize`, `--fontTrack`, `--fontLine`, `--fontCh` | [Typography](#typography) |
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
`robot.js`, `nit-say.js` and `catalog.js` draw pixel by pixel, and
`flags.js` holds each country's flag in that country's own colours.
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
the same theme switch as the app, on the same `localStorage` key. `nitpick.py` serves it at `/design-system.html`; it is a repository tool and
is not in the packed single file.

Every preview carries its exact token name. `tools/check_design_system.py` fails
if `web/tokens.css` declares a token the page never names, and if the Colour
section stops quoting the Job column of the tables below. It runs in
`.github/workflows/check.yml`. The page also checks itself on load and prints
anything it could not place.

**A standalone copy lives at `design-system.html` in the repository root.**
`tools/build_design_system.py` generates it from the same four sources with both
stylesheets, the script, the fonts and the icon inlined, so it opens by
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

**GitHub Primer, dark.** The palette is the classic dark theme of
[Primer](https://primer.style/foundations/color), GitHub's design system, as
published in `@primer/primitives` 7. Gray is the neutral scale. Blue is
informational. Good, slow and broken are Cyan, Gold and Crimson, chosen as a
set; those four are the meanings and nothing else. **There is one theme,
dark.** Light mode is coming later; the header switch says so and does nothing
else.

Why Primer, and not Radix (what was here before), Material or IBM Carbon:

- **It is far darker where it counts.** Primer has a true near-black canvas
  (`#010409`, its `canvas.inset`) under a `#0d1117` canvas, so cards sit on a
  window darker than the old Radix Slate 1 and are themselves darker than the
  old Slate 3 cards. Carbon's darkest theme starts at `#161616`, lighter than
  what it would replace, and Material's dark surfaces are tinted.
- **Its greys are cool and quiet.** The steps are close together at the dark
  end, which is what a screen left beside a game for twelve hours wants.
- **It already has exactly our four meanings**: `success`, `accent`
  (informational), `attention` (slow or degraded) and `danger` (broken), each
  with a foreground, a strong fill and a subtle background, all tested by
  GitHub against WCAG on these canvases.
- **It is used by millions of people for hours a day**, in exactly this
  setting: dense, technical, dark.

Step 0 is the lightest value of each scale and step 9 the darkest; Primer
numbers its dark scales that way.

### Rules are written by step, never by hex

**Every colour rule in this file names a scale and a step, never a hex value.**
"Primary actions use Gray 0" is the rule; `#f0f6fc` is what it happens to be
today. The hex tables below exist to be read, not to be quoted in a rule.

`web/tokens.css` is the only file that holds a colour. Everything else names a
product token (`--panel`, `--dim`, `--badInk`), and the product token names a
step. `tools/check_tokens.py` fails the build on a hex value anywhere else, and
the window's first frame reads `--bg` out of `tokens.css` too.

### Gray — neutral

| Step | Job | Dark |
| --- | --- | --- |
| inset | `--black`: the window behind everything. | `#010409` |
| 0 | Full-strength text. Headings, numbers, primary copy, and the fill of primary buttons. | `#f0f6fc` |
| 1 | Secondary text. Values beside a label, body copy in panels. | `#c9d1d9` |
| 2 | Not used yet. Kept as the step between the two text steps. | `#b1bac4` |
| 3 | Muted text. Labels, captions, units, timestamps. | `#8b949e` |
| 4 | Disabled controls only. Never text that has to be read. | `#6e7681` |
| 5 | Secondary text on a Gray 0 fill. | `#484f58` |
| 6 | Strong border. Dialog edges, inputs, hover edges. | `#30363d` |
| 7 | Subtle border and control surface. Card edges, separators, chips, buttons. | `#21262d` |
| 8 | Raised surface. Dialogs and Nit's bubble. | `#161b22` |
| 9 | Card surface. Cards and panels. | `#0d1117` |

Status uses three colours chosen together, so good, slow and broken sit well
side by side: cyan, gold and crimson. Each scale has one source, step 3, and
its other steps are mixed from it — step 2 toward Gray 0 for text, step 9 into
Gray 9 for backgrounds — so no hue outside the three enters.

### Cyan — good

| Step | Job | Dark |
| --- | --- | --- |
| 2 | Good text: a status word, a number that is fine. Cyan 3 lifted toward Gray 0. | 85% Cyan 3 |
| 3 | Good fill: status dots, graph lines, meters. The source. | `#22d3ee` |
| 9 | Good badge and pill background. Cyan 3 sunk into Gray 9. | 16% Cyan 3 |

### Blue — informational

| Step | Job | Dark |
| --- | --- | --- |
| 3 | Informational text: an event that is news, not a problem. | `#58a6ff` |
| 4 | Informational fill. | `#388bfd` |
| 9 | Informational badge and pill background. | `#051d4d` |

### Gold — slow or degraded

| Step | Job | Dark |
| --- | --- | --- |
| 2 | Slow text. Gold 3 lifted toward Gray 0. | 85% Gold 3 |
| 3 | Slow fill: dots, graph lines, meters. The source. | `#fbbf24` |
| 9 | Slow badge background, and the tint on a slow card. Gold 3 sunk into Gray 9. | 16% Gold 3 |

### Crimson — broken

| Step | Job | Dark |
| --- | --- | --- |
| 2 | Broken text, and the ping number of a box that is down. Crimson 3 lifted toward Gray 0. | 75% Crimson 3 |
| 3 | Broken fill: dots, a lost check on a graph. The source. | `#fb4870` |
| 9 | Broken badge background, and the tint on a down card. Crimson 3 sunk into Gray 9. | 16% Crimson 3 |

Crimson is the darkest of the three, so its text step is lifted further (75%).

### The four meanings

Each meaning has the same four product tokens: a fill (`--fast`, `--info`,
`--slow`, `--bad`), an ink one step lighter for text (`--fastInk`, ...), a deep
background for a badge or pill (`--fastBg`, ...), and for slow and broken a
wash that tints a whole card (`--slowWash`, `--badWash`). Ink is always the
lighter step so text in a status colour stays readable on every surface.

### Three text steps, all comfortable

**Gray 0, Gray 1 and Gray 3 carry text** (`--txt`, `--mute`, `--dim`). Gray 4
is a disabled control, never words someone has to read.

Measured in the running app, every visible piece of text against what is
actually behind it: **the lowest is 5.62:1**, muted text on a dialog. Every
text on the dashboard itself is at least 6.15:1, full-strength text is at
least 15.9:1, and status text is at least 6.4:1, including on its own badge.
To get there, wells and pills that hold muted text are drawn as a hairline
outline on the surface under them rather than as a lighter fill: muted text on
Gray 7 would only reach 4.95:1.

### Text on a primary fill

A Gray 0 fill (the primary button) carries `--invTxt`, the inset black, and
`--invMute`, Gray 5, for anything secondary. Gray 0 is the only light surface
in the product.

### Shallow gradients are dithered

A slow or down card is washed from the top in its status colour. That wash is
a shallow gradient on a near-black surface: only about ten 8-bit steps over
the height of a card, which show as horizontal lines and crawl while the card
grows into its detail. So it is eased over five stops, mixed in oklab, and
laid under `--grain`, a 4% monochrome noise that breaks the steps up. Any new
gradient this shallow takes the grain too.

### Game themes

A game theme is that game's own poster from Steam, its key art, at the
largest size Steam has it (3840 by 1240), set by
`data-gtheme` on the root and painted by `.poster`
behind the whole window: the sidebar stands on it like the board's panels. A dark fade lies over it, heaviest at the top, the bottom and both
sides, the way a streaming service darkens its hero art, so everything on
top keeps its contrast; the theme's one hue, `--gt`, tints that fade by 6%.
A game theme changes the background and nothing else: no token is swapped,
and no window, box, panel or button changes colour. Game themes belong to
the Glass skin alone (see [Skins](#skins)). The poster is fetched
from Steam when the theme is picked and fades in once it has loaded. Behind
the boxes it is softly blurred, a backdrop. With the boxes gathered into
poster view it is the whole point of the screen: it eases to fully sharp, the
fade lifts off it so nothing lies over the picture, and the only treatment is
a hairline of light all the way round its edge.

### Colour roles

Between the scales and the product names sits a small set of roles, named
for what they do: `--canvas` (the window), `--surface`
(cards and panels), `--raised` (dialogs and popovers), `--primary` and
`--primaryInk` (the main action and the text on it), `--secondary` (quiet
controls, chips and wells) and `--accent` (the mark beside what is
selected). Product names resolve to a role where one fits. Nothing swaps a
role today; the names are there for when colours are picked by hand.

### The logo has its own token

`--logoInk` is Gray 0. The logo gets its own name so it can never resolve to a
status colour.

### Status colours are reserved

**Cyan means one thing: good.** It is a status colour and only a status
colour, and so are Blue, Gold and Crimson.

- Cyan is **never** used for buttons — not fill, not label, not border.
- Cyan is **never** used for links, the logo, the active state in the rail, a
  focus ring or a selected tab.

**Primary actions use Gray 0** as the fill with the inset black as the label.
Secondary actions use a Gray 7 fill with Gray 0 text. There is no separate
accent or brand colour. The brand is the wordmark, Nit's eyes and the shape
language — not a hue. (Primer's own primary button is green; that is the one
part of Primer this product does not take.)

### Nit keeps his own colours

Nit is left exactly as he was: his body, edge, eyes and glow are written as
they always were, in their own block at the end of `tokens.css`, rather than
moved onto the palette.

### The download page

`worker/public/index.html` is built from this token layer and still names four
Radix steps (`--slate-3`, `--slate-7`, `--slate-8`, `--slate-12`). They stay
defined as aliases of Gray 7, 6, 5 and 0 so the page keeps working when it is
next rebuilt.

### The code rain is exempt

The falling green code in the journey on the download page is **decoration
inside an illustration, not interface.** It is a homage drawn on a canvas, the
same reason its Japanese monospace face is exempt from the one-typeface rule.

It is therefore exempt from [Status colours are reserved](#status-colours-are-reserved): this is the
one green in the product that does not mean all clear.

The exemption is narrow.

- **One named constant.** `RAIN` — head, trail and tail — is the only place the
  rain's green is written, and it resolves to a token, never a hex.
- **The rain alone.** No other green on either surface is covered. Not a
  button, not a link, not the wordmark, not a focus ring, not a selected tab.

---

## Typography

**Saira is the app's one face.** Everything the app ships — verdicts,
buttons, labels, prose and every measured number — is set in Saira, and it
cannot be changed. Barlow and Inter were offered as alternates and are gone,
with their picker. Any face considered for the product has to hold every
digit at one width with tabular figures on; Comfortaa, Orbitron and Exo 2
were removed for failing that, and Atkinson Hyperlegible Next after its trial.

**The face is one token.** `--font` in `web/tokens.css` holds it, and every
text style inherits it. **No font family is declared anywhere else in the
product.** The root element carries `data-font="saira"`; a choice an older
version saved is cleared at start.

Saira is self-hosted in `web/fonts/` as one variable `woff2`, subset to latin
and latin-ext, with the weight axis instanced to 400–700. Nothing requests an
external server at runtime.

**Figtree is the download page's face only.** Its file and `@font-face` stay
in `web/fonts/` and `tokens.css` because `worker/build.py` builds the page's
token layer from them. The app does not offer it, and `build.py` leaves it out
of the packed app.

**Weights: 400 for body, 500 for labels, 600 for section titles, 700 for
headings.** No light weights (100–300) and nothing above 700. All four are real
instances: the variable face covers 400–700 continuously.

**700 is the Wordmark and Heading roles only**, on both surfaces, and
**Subheading is 600.** Nothing else in the scale reaches 700 — not a button,
not a verdict, not a metric. A wordmark that has broken apart is still the
Wordmark role, so it stays at 700 too.

### Correcting a face without touching the scale

The faces do not share an x-height or a density, so the same pixel size
reads larger in one than another. Two tokens per face absorb that, and the type
scale never changes:

- `--fontSize` — a multiplier on every size in the scale. It is Figtree's
  x-height divided by the face's, so a 13px label looks 13px in every face.
- `--fontTrack` — a tracking correction in `em`, added to the role's own
  tracking. It is a quarter of the residual width difference after the size
  correction, capped at ±0.02em, because letter-spacing beyond that changes
  the face rather than correcting it.
- `--fontLine` — a multiplier on every role's line height. It is `1`, except
  inside a window in Doodle and Ink, where it is `1 / --fontSize`: the face is
  drawn larger to look the same size, but its lines stay as tall as the
  scale's, so a page fits there as it does in every other skin. The board is
  left as it is.
- `--fontCh` — a multiplier on a measure written in `ch`. A `ch` is the width
  of the face's zero, which is narrower in some faces than their letters are,
  so 64ch would hold fewer words. It is Saira's zero (at its own correction)
  divided by the face's, measured in the engine.

| Face | `--fontSize` | `--fontTrack` | `--fontCh` | Why |
| --- | --- | --- | --- | --- |
| Figtree | `1` | `0em` | `1` | the reference the sizes were drawn against |
| Saira | `0.980` | `-0.007em` | `1` | the app's face |
| Caveat | `1.3` | `0em` | `1.124` | Doodle |
| Cormorant Garamond | `1.14` | `0.01em` | `1.209` | Ink |

### Tabular figures

**Every face has proportional digits by default**, so a number that
refreshes will jump sideways unless it is told not to. `font-variant-numeric:
tabular-nums` goes on the metric roles in the scale below, not on `body` — a
blanket rule is one line cheaper but puts tabular figures on prose as well,
which they do not want.

This applies to any number that refreshes or is compared against another
number: live readings, timers and elapsed times, percentages, byte counts,
frame times, latencies, and any column of figures in a table. Numbers inside
running prose do not need it.

**Saira holds every digit at one width.** Measured two ways: the shipped files shaped
with HarfBuzz at 400, 500, 600 and 700, and every number on the running board
measured in the browser in its own element and style.

| Face | Digit widths with `tabular-nums` |
| --- | --- |
| Saira | identical at 400, 500, 600 and 700 |

### The card

**At rest a card is four things: the name, the address, the status and the
ping.** The ping is the Hero metric, exactly twice the Large metric and capped
there: on a narrow card it shrinks with the card's width (`24cqi`), on a wide
one it stops at 60px. It is coloured by the card's state, so a box that is
down shows its number, or `--`, in the broken ink as well as its badge.

**Open, the card is larger in two places**: its name takes the Verdict size,
and its ping is a third above the Hero cap, 80px, because the detail has
the room and the number is the point. Its statistics become two rows of
five, number over name: how fast first, then how steady and how lossy.

**One chart scale for every card.** From the floor (0, or a little under the
fastest readings when they are all above 40ms) to a knee just above nine in
ten readings is linear and takes 72% of the height, so a healthy line's
two or three milliseconds show; anything above the knee is drawn on a log
scale in the top 28%, so a jump to 100ms or a second shows without
flattening the rest. A check with no answer is a hairline in crimson; at
the one-minute range it says "timed out" above itself.

The address leads the second line in the secondary text step, beside the
status chip. On the board a watch shows nothing else there: its group and how
it is tested are engine words, shown only once it is open, as Micro labels
beside its status. The address gives way with an ellipsis.

**An empty board says so.** With no watches it shows what the board is for,
with Add A Watch and Run Setup Again; Route says there is nothing to follow,
and the Watches window offers nothing to reset or remove.

**Paused is said in words.** A line over the board says testing is paused and
the numbers are frozen, with Resume Testing; the statuses go grey. A page that
loads while paused still names every watch.

**The open watch grows with the window**: 1040 by 760 at least, up to 62% of
the window's width and 80% of the room under its bar, so at 4K it is not a
small island. The sidebar's windows grow the same way (`--sidew`), and
Settings is as tall as the page it shows.

**Last 24 Hours is kept on disk** (`hourly.json` in Nitpick's data folder,
saved once a minute and on the way out), so it survives a restart, and Reset
Stats leaves it alone.

**Route labels its columns** (Step, There And Back, Last Minute, Lost), and a
reply under a millisecond reads "<1ms", never "--".

**The welcome's way through is Earth**: one button under the planets says
I Play From Earth. The other planets are still there to be picked for fun.
The country Windows is set to leads the country list, marked as such. A game
whose picture will not load shows its name on its tile.

**Appearance is not offered while it is locked.** Its tab appears once the
password has been given; Ctrl+Shift+A in Settings asks for it.

The extra statistics are off by default and switched from the header (the
lines icon beside pause). They sit under the graph as a two-column list:
label on the left in the muted step, the number on the right at full
strength, a hairline between rows.

**A card is a size container** (`container: card / size`), so what it shows
follows the room it has, not the window. Below the room they need, the
statistics go first (to one column, then away), then the tags, then the
badge's word (its dot stays), then the graph. Nothing is ever clipped or
masked: whatever shows, shows whole.

### Type scale

Tracking rule: **positive tracking only on small capitalised labels, zero
tracking through the middle of the scale, and negative tracking only at display
size** — the large measured numbers and the wordmark. Nothing below 32px ever
carries negative tracking.

| Role | Family | Size | Weight | Line height | Tracking |
| --- | --- | --- | --- | --- | --- |
| Wordmark | `--font` | `clamp(40px, 13.4vw, 150px)` | 700 | 0.88 | `-0.03em` |
| Hero metric | `--font` | 60px, never more; `24cqi` on a narrow card | 500 | 1.0 | `-0.02em` |
| Display number | `--font` | 48px | 500 | 1.0 | `-0.02em` |
| Large metric | `--font` | 30px | 500 | 1.0 | `-0.01em` |
| Verdict | `--font` | 24px | 600 | 1.25 | `0` |
| Heading | `--font` | 18px | 700 | 1.3 | `0` |
| Subheading | `--font` | 16px | 600 | 1.4 | `0` |
| Body / tagline | `--font` | 15px | 400 | 1.55 | `0` |
| Button | `--font` | 15px | 600 | 1.0 | `0` |
| Secondary body | `--font` | 13px | 400 | 1.5 | `0` |
| Inline metric | `--font` | 13px | 400 | 1.4 | `0` |
| Label | `--font` | 13px | 600 | 1.3 | `0` |
| Micro label (uppercase) | `--font` | 11px | 600 | 1.2 | `+0.12em` |

Every role is four tokens — `--t-<role>-size`, `-weight`, `-line` and
`-track`:

```css
--t-body-size:15px; --t-body-weight:400; --t-body-line:1.55; --t-body-track:0em;
```

Roles are `wordmark`, `metric-xl`, `display`, `metric-lg`, `verdict`, `heading`,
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
declared on, so the `calc` stays at the use site.

**A metadata row takes Secondary body, never Label.** Label is for text that
names a value coming after it — a form label, a column header, a section title.
A metadata row is itself the value: a version, a platform, a file size, set
down with nothing to name. Capitalising and tracking out a line of facts makes
it read as a heading for whatever sits below it.

**One heading voice: Title Case.** Every heading, section title, form label,
column header and the name over a value is Title Case in the Label role, never
capitals. Only the Micro label is capitalised, and only on a status chip and
the chips that sit beside it (ONLINE, SLOW, a watch's group, how it is
tested). Nothing else uses `text-transform: uppercase`.

**Nothing renders below 11px** (`--t-floor`). The two label roles take
`max(var(--t-floor), size × --fontSize)`, so no face's correction can take
them under it. The three metric roles carry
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
| Section heading | Label |
| Table column header | Label |
| Unit and trend | Inline metric |
| Caption and sublabel | Secondary body |
| Form label | Label |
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
outline, the cards in the corridor — is cut with the superellipse defined in
`logo/source/eye.js`. That file is the only place the eye shape is defined; the
app and the download page load the generated copy `web/nit-shape.js`, and the
logo's sizes live beside it in `logo/source/shape.json`. This section describes
the curve rather than copying the code; read `seCorner` in `logo/source/eye.js`
for it.

The exact values:

| Quantity | Value | Where in `logo/source/eye.js` |
| --- | --- | --- |
| Exponent `n` | **4** | `SEN` |
| Curve | `\|x\|⁴ + \|y\|⁴ = R⁴` | derived: `k = 2/n = 0.5`, so `u = cos(t)^0.5`, `w = sin(t)^0.5`, and `u⁴ + w⁴ = cos²t + sin²t = 1` |
| Samples per corner | **12** | `SESTEP` |
| Corner centre | `c = s + e − v` (tangent points minus the vertex) | `seCorner` |
| Default corner radii | `r0 = r1 = r2 = r3 = 0.07` | `reye()` |
| Radius unit | a fraction of `min(w, h) / 2` — so `0.07` is 3.5% of the shorter side | `rEyePath` |
| Radius clamp | `min(r · m, len · 0.46)` — a corner never eats more than 46% of the edge it sits on | `rEyePath` |
| Edge bow | `amt = b · min(w, h) · 2`, applied as a single `quadraticCurveTo` per edge | `rEyePath` |

The same path is emitted as SVG by `rEyeSvg()` (rounded to 2 decimal places) so
markup hosts and canvas hosts cannot drift apart.

Current consumers of this geometry:

- The logo files: `logo/generate.mjs`, with the sizes in `logo/source/shape.json`.
- Nit's eyes, download page and the app's About window: sizes read from
  `NITSHAPE` in `web/nit-shape.js`, radii fed in as a fraction
  `rr = r / (min(EYE.w, h) / 2)` and then scaled per corner —
  `rr*0.56`, `rr*0.04`, `rr*0.52`, `rr*0.52` (`worker/public/index.html` and
  `web/nit-eyes.js`).
- Download button outline: `r = min(h * 0.46, w * 0.28)`, corners re-fitted as
  real cubics so the browser can re-cut the edge at any size
  (`ctaSquircle`, `worker/public/index.html`).
- Corridor cards: `CARD_R = 46` design units, with the silhouette inset
  computed as `CARD_R * (1 − (1 − t^SEN)^(1/SEN))`
  (`worker/public/index.html`).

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

**MOTION.md is the language; this is how it is spelled.** Every movement
reads its timing, curve and distance from tokens in `web/tokens.css`, and the
helpers that move things (`handoff`, `swapContent`, `swapText`,
`followHeight`, `indicator`, the focus ring) live in `web/motion.js`.

```css
--ease:      cubic-bezier(0.2, 0, 0, 1);    /* the standard curve */
--ease-out:  cubic-bezier(0.16, 1, 0.3, 1); /* arriving: decelerates, no overshoot */
--ease-in:   cubic-bezier(0.4, 0, 1, 1);    /* leaving: accelerates away */
--ease-open: cubic-bezier(0.45, 0, 0.2, 1); /* opening to fit: even start, soft landing */
--dur-state: 120ms;  --dur-move: 180ms;
--dur-quick-exit: 100ms; --dur-quick: 160ms; /* a frequent hand-off: a tab, a group */
--dur-exit:  220ms;  --dur-enter: 300ms;    /* a once-a-session hand-off */
--dur-expand: 240ms; --dur-open: 280ms;     /* closing and opening to fit */
--dur-grow: 260ms;   --dur-shrink: 220ms;   /* a card into its detail and back */
--dur-data:  839ms;                         /* kept, and no longer used: see below */
--overlap: 0.8;  --rise: 16px;  --sink: 8px;  --stagger: 30ms;
--press: 1.03; --lift: (a very soft shadow)
```

- **Hand-offs.** The outgoing state drifts `--sink` toward its exit and fades
  over `--dur-exit` on `--ease-in`; the incoming one starts at `--overlap` of
  that and arrives over `--dur-enter` on `--ease-out`, travelling `--rise`.
  Measured frame by frame: the outgoing state is down to about 10% when the
  incoming one passes 50%, and no frame is blank. Forward is right or down,
  back is left or up.
- **Surfaces persist.** One scrim serves every dialog, so moving between
  layered dialogs changes the content and never the dim. A tool's panel eases
  to the height of what is inside it (`followHeight`) and never jumps.
- **Identity.** Cards are never rebuilt: one that stays moves and resizes as
  itself on its own layer; one that is carried in arrange mode is the real
  card under the pointer, lifted by `--press` and `--lift`. The detail view
  arrives from the card it belongs to.
- **Indicators travel.** The selected tab, settings group and segment share
  one surface that moves between them; the keyboard focus ring moves too.
- **Opening to fit** uses `--ease-open` over `--dur-open`; closing uses
  `--ease` over `--dur-expand`.
- **Held out of the board.** A card held grows a touch (`--hold-grow`), then
  lifts to `--lifted` in one movement over `--dur-pop` on `--ease-lift`: quick,
  a breath past, and settled. While it is out, every other card trembles the
  way icons do on a phone held down: a tight, quick `--wiggle` either side of
  upright over `--dur-wiggle`, on `--ease-swing`, each a little out of step.
  Put back, each swings home before it stops.
- **Poster view.** Three clicks on the bare board, in any character. In
  the row layout the rows do not pile: they gather into one column at the
  bottom left of the board, one under another in the board's order, each
  down to its name and its ping, all one size and an even `--sp-8` apart,
  over `--dur-pile`, and go back out on the same snap as the pile.
  The pile opens and closes under the pointer on
  `--ease` over `--dur-pile`. Brought back, the whole stack goes home at
  once in one movement over `--dur-unpile` on `--ease-snap`: every watch
  starts and lands together, snapping most of the way in the first frames
  and settling. Every
  watch in or out of the pile is placed frame by frame against the board as
  it is laid out at that moment, so a column folding or the window changing
  size moves the pile as a whole and never scrambles it.
- **No setting turns motion off.** Nitpick has no motion switch of its own;
  the only thing that quietens it is Windows' own animation effects setting.
- **Reduced motion.** With Windows' animation effects off,
  `prefers-reduced-motion` sets every distance to 0 and every duration to
  about 120ms: things fade, nothing travels.

### How often it happens

MOTION.md's first rule sorts every motion by how often the person causes it,
and the tokens follow: once a session takes `--dur-enter`, `--dur-open` or
`--dur-grow` with the full hand-off; several times a minute takes
`--dur-state`, `--dur-quick` and `--dur-move`, or nothing; anything the
once-a-second measurement drives is never animated. So the board does not
slide its sparklines, pulse its live dot, fade its washes, flash a card on
an alert, pop a badge, fill a meter, drip events into the list one by one or
shimmer a placeholder. A value that changes is simply the new value. That
retires the two cases below, which are kept as the record of why 839ms was
the number.

### When 839ms applied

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

Nit's own expression timing is not covered by this section. Those durations
live in `nit-core.js` (`RTIME`, per-property tweens of 0.09s / 0.24s / 0.28s,
with `easeOutBack` overshoot) because they are character animation, not
interface motion.

---

## Icons

**One set, one style.** Every icon is drawn from `ICONPATH` in `web/app.js`:
a 24-unit grid, round caps and joins, a 1.75 stroke, no fills. Header and
sidebar icons are 18px; inline icons are 16px; the glyphs inside a status mark
are 12px. HTML never carries a hand-written `<svg>`: it carries an
`<i data-ic="name">` slot that `fillIcons()` fills once at start.

## Dialogs

Every dialog is a fixed title row over one scrolling body (`.mo h2`, then
`.mo .mb`). Close is a 32px square with the close icon,
quiet until the pointer is on it, the same size as every icon button in the
product. A dialog opened from another one gets a 32px back control on its
title line, and the name of where it goes back to sits above the title as a
label.

Only the desktop shows through, and only behind the whole window. Windows
blurs it, and the page lays its own dark over it (`--glass-window`, 0.86), so
something is plainly behind the window but never readable. While the
window is dragged to size it stays exactly that: the engine lays the page out
a little past the window's edge (`SIZE_LEAD`, 96px) and tells it the window's
own size, so everything keeps to the window while the same glass runs on under
the edge, and nothing the window grows into shows the bare desktop as a line
before the page catches up. The taskbar preview and Peek are
Windows' own picture of the window, so they show it as it is. Every surface
inside the window, the sidebar in every state, the watches, every window, an
open watch and every popover, is solid (`--glass-body`, #111720 to #0a0e14)
with the 4% grain (`--grain`) over it, and shows nothing of Nitpick through
itself: nothing inside the window is blurred or frosted from another part of
it, and nothing behind an open window is blurred either (`--ovBg`, black at
85%, no blur). Behind anything open the board also sits back a touch
(`--sitback`, 0.985), so what opens comes forward from it. That is what kept 4K fast, the sidebar from showing the
watches and an opening watch from flashing. A container's edge is the rim
(`--glass-rim`, 4px, `--glass-rim-w`): a thin band of light inside the edge,
brightest along the top left, with a faint hairline at its outer edge. It has
no border at all, and hovering a watch changes its colour and nothing else.
Buttons keep their edge (Clickable or not, below). A window adds a strong
black shadow (`--glass-shadow`), a sheen of 0.015 that follows the pointer and
28px corners (`--r-win`). There is no chromatic rim and no coloured glow.
Nothing in it clips: each layer rounds itself, and the window fades by its
layers at a fixed size. The download page's own window still frosts, with
the blur
and the two masked passes (`--glass-frost`, `--glass-mask-1`, `--glass-mask-2`).

## Alerts

An alert is one line that slides in at the top centre of the window, stays
for a few seconds and leaves by itself. It never waits to be closed, never
stacks (the same thing again adds a count) and sits above any dialog. Each
kind of alert has two independent ways of reaching the person, a note at the
top and a sound, each a labelled toggle on that kind's tile. Settings has one
Alerts page in three bands, each across the whole page, in the order an alert
reaches you: what alerts you (a tile per kind, two to a row), how it sounds
(three tiles side by side), then which watches may alert you, every watch a
chip in even columns, lit or struck through. Nothing on it folds away, and no
part of it sits empty. Each watch can also be kept quiet from Turn Alerts Off in
its open card's menu or the bell in the Watches window: it sends no note and no sound. The top right carries a mute button that silences every sound
at once without touching those choices. The small sounds for what the person
does, and the alert tones too, are set 11 of JC Sounds' UI Utility Pack
(CC BY 4.0, credited in CREDITS.md and About), played very quietly at the
quietest level by default, and Settings
can turn them off.
Confirmations of things the person did use the same line; a question gets a
line of its own just under it, with its answers, and stays until answered.

## Watches

The things on the board are **watches**: what they watch today is an address,
and the word holds when they watch a program too. They have the board to
themselves, on the board, the first screen and the one Nitpick opens on.
**Every sidebar item above What's New is a screen of its own**: chosen, it
takes the board's place beside the sidebar, one solid surface at the board's
own edges, and its data fills it; one screen shows at a time and the sidebar
stays on every one, with Board at its top to come back. The header keeps the
readings; the board's own controls wait for the board. **The top right holds
five icons that work in every state**, whatever is open: the camera, mute, and
the window's own minimise, maximise and close, one group above everything that
opens. About,
Settings and What's New still open as windows over whatever screen is
showing, and so does an open watch, with its tabs and its size. Each
screen is laid out for its room, side by side when it is wide and in one
column when it is not: Live Events has what the session adds up to down the
left and, on the right, its filter tabs straight above every moment they
filter, newest first, with the way to its watch. **Saving is two icons and
nothing is asked**: the camera at the top right saves a picture of the whole window,
exactly as it is on screen, to the desktop; Live Events and Speed Test each
have a JSON mark (braces round a down arrow) beside their other icons, and an
open watch has Download JSON in its menu, each saving that log as JSON to the
desktop. **An open watch's actions are one menu**: a bare three-dot icon in its
corner, no frame of any kind. Under the pointer, or pressed, a small window of
the watch's own glass comes in from the right (`--rise`) and fades in, its own
three dots landing exactly where the watch's were (so a click there never
picks anything), while the watch steps left (`--sidestep`), sits back
(`--recede`) and dims (`--ovBack`), and the board behind goes one step darker
again (`--ovDeep` over the scrim). Each layer back is darker than the one in
front of it. It holds Close, Edit, Turn Alerts Off (or On), Download JSON and
Remove, each its icon and its name, no edge, like the sidebar's entries;
Remove goes red under the pointer. Nothing saves a
picture of a chart or a PDF any more. A count on its sidebar entry says how many
problems and recoveries came in since it was last open. Packet Size has what
it found down the left and the four sizes filling the right; Route picks its
own watch from a list of every watch on the board and follows it; What's
Online flows its programs into as many columns as fit; Your PC shows every
check with its reason and its steps; Last 24 Hours stretches its hours to
the whole screen. Steam's relays, ranked by your ping, are part of Game
Servers. Under The Hood keeps its four checks (Address Book, Steam Answers,
Spikes, Connection) as a row of
tabs, each page saying first what that check is and when to look at it. The
header's main button is one surface in two halves split by a hairline:
**Watches** opens the Watches window, and its **plus** adds one at once. In
poster view only the plus is left, as one of the icons. The Watches window
holds everything about the watches as a set: one row each, in the board's
order, with its name and address, group, how it is tested, where slow starts,
its ping now and its alert bell, edit and remove; a handle drags a row into a
new order and the board follows; an add button; and, at its foot, what acts
on every watch at once (reset stats, remove several). The window's header
and its rows share one column grid (a subgrid), and the header is set in
exactly as far as a row is, so every heading sits over its column at any
size and in every skin. Settings has three pages, General, Alerts and
Appearance, and always opens on General. General holds updating: the version
in one line like the Alerts summary, with its button and What's New at its
end, and Update By Itself as the switch under it.

**The header gives way in order.** As the window narrows, the small print
goes first (how long it has run, then the connection, then the last
update). The icons, Watches and the five at the top right are never pushed
out. The header has no status tag and no summary line, on purpose: the
board is the reading, each watch saying how it is. Nothing in the product
promises a plain-words verdict the board does not give; the welcome, About
and the Edit window's help say what is shown, side by side.

**Every window opens below the header bar.** Windows and an open watch are
placed and sized in the room under it (`--barh`), so the five icons at the
top right never sit on a window's own title row or close button, at any
window size.

Easter eggs are never listed or explained anywhere in the product; finding
one says so once, in a note. About's lower half is two stacks on one top line
(Nitpick's facts, the version first; what it is made with), each a heading
with its parts close under it, never spread to fill the height, and it fits
the smallest window without scrolling.

**Packet Size answers before it explains.** Its sentence leads, coloured by
the result, with the biggest size that got through under it and what to do
in a tile of its own; where it was measured (any watch outside the house, or
Cloudflare; a router at home always passes, so it is never the default) and
Test Again close the page. Beside it, a ladder: the four sizes lines usually
have, full size at the top, each with its cause, and the result as a tag on
the rail between them, so the number explains itself. **What's Online has two
columns and no tabs**: what you play (games and the launchers, stores and
voice chat around them) and everything else on the PC, each a list of
programs that open to their connections, what you play open and the rest
folded. **Keep Watching draws what it watches first**: this PC, the internet,
and between them the connection itself, named on the line, coloured by how it
is doing while watched and dashed while not; every heading under it names
the connection and asks the question its number answers. **The welcome's
games**: chosen games as chips at the top, the most played in one row the
wheel scrolls sideways, search under it with its finds under the search.

**An open watch has tabs**: Chart, Route, Traceroute, Packet Size and
Every Check, on one baseline as Under The Hood's are. Everything above them
(the watch's name, address, ping, what it is, and its controls) stays put on
every tab, so the window never changes size and needs no back button; only
the part under the tabs changes. The slow line can be dragged: hovered or
held, it carries one tip with its exact value just above the line where the
pointer is, the same tip in the same place in both, riding with the line
while it is held.

**The board has two layouts**, switched by an icon among the header's: a
grid, or one watch to a row at full width. A row reads left to right (its
name, the address under it and the status and tags under that; the ping
and its word; with more shown, its numbers) and its chart starts at the
row's right edge and runs left, fading out just under the last of the words.
The choice is kept. Both carry the skin and everything a watch does:
dragging, opening, slow and down, and poster view.

**Watches stand apart.** Between two watches, and from them to the sidebar, is the skin's gap and a quarter step more (`--board-gap`). **Held, a watch can be thrown away**: a bin waits in
the board's bottom right corner while one is held and turns red under it;
let go there and the watch goes at once, and the bin becomes a note in the
same corner that offers it back for six seconds, history and all (the engine
keeps a removed watch for a minute). Picking up another watch while the note
shows turns it back into the bin, its time held, so the next one can go in at
once; watches deleted one after another come back together with one Undo.

**Every title has a capital on every word**, short words included: window
titles, the sidebar, tabs, section headings, column heads, field names and
buttons. Sentences, notes, values and the options in a list do not.

**A window that loads is laid out in full from its first frame.** Its
placeholder holds every block of the finished page in the same place at the
same size, its lines of description included, and what arrives is put in
place with only a fade; nothing moves. A window whose data is already on
this PC (every check, the session report, the release notes) is fetched
first and opens with it.

**A watch is checked once a second**, everywhere, open or not.

**Anything that is an address copies on a click**, wherever it is: an IP, a
host name, a link. One shared behaviour does it (`.cp`, or `[data-copy]` for a
shortened label), and a small note saying Copied appears right beside what was
copied and goes by itself. **Every chart reads out under the pointer**: a
marker on the nearest real reading, and beside it its number, unit and time,
kept inside the chart's own box and never over its own point.

## States

**State chrome is always neutral.** Selection, focus and hover are Gray and
nothing else — a selected card, a chosen option, a focused field, an active
toggle, a hovered row, a drag target. Cyan, Blue, Gold and Crimson are reserved for
measured readings: a latency, a loss figure, a signal strength, an up or down
verdict. If a colour is not reporting a measurement, it is Gray. The test is
simple: would the colour change if the network changed? If not, it is chrome.

**Focus.** Every interactive element shows a focus ring on `:focus-visible`:
`2px solid` Gray 0 (`#f0f6fc`) at `outline-offset: 2px`, with the outline
radius following the element's own radius. Focus rings are never removed, only
replaced — `outline: none` without a replacement ring is a bug. The ring is
Gray 0, never Cyan.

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

**Clickable or not, told apart at rest.** A button proper (a button, an icon
button, the buttons in a watch or a window, a watch on the board, a field)
has a visible edge at rest (`--act-border`) and the pointer over it. Sidebar
entries, links, the sidebar's pin, tabs, a chart's range stops and the
welcome's choices (its planets, places, countries, games and the watches it
offers) are told apart by their own means instead (an icon, an underline, a
tab's baseline, a tick on the scale, a planet's ring, a filled row), never by
a button's frame. Anything
that only shows (a tile, a row, a box of facts, any container) has no edge at
all: a background (`--rowBg` for a row) and spacing, and nothing about it
changes under the pointer. A segmented control and the Watches split button
carry one edge round all their parts.

**One tab style** (`.utabs`): wherever a choice changes what is shown (an
open watch, Under The Hood, Speed Test, Live Events' filter, Add, Settings),
the names sit on one baseline over a hairline, the picked one lit and
underlined, no frame round any. A segmented control is only for picking a
value (how loud, how long).

**One screen head.** Every screen opens with its sidebar icon in a tile, its
name and a line on what it is for, its own controls at the right; its tabs,
if any, sit under that. A screen's name is its sidebar entry's name, word
for word.

**One way to ask before something cannot be undone**: the Quit window's
shape. A window titled with the action, a sentence on what it does, the
action in red and Cancel. Removing one watch, several, resetting stats and
quitting all ask this way; nothing asks inside a card, a row or a popover.
The word is Remove, everywhere.

**One clock**: every time shown is in the format Windows is set to.

**A switch reads on or off at a glance**: on is the main action's fill with
its ink for a knob, off a hollow track.

**One hover.** Under the pointer a control takes `--hoverLayer`, a white layer
at 2% laid over whatever it is, at once: no border change, no colour change,
no motion. A picked tab in Settings keeps that same layer for good; Under The
Hood's tabs sit on a baseline and the picked one is underlined. Quit, the
window's close and a watch's trash can turn red under the pointer instead.
A text field shows focus with its own edge (Gray 4) and the caret, not with
the 2px ring, which is for everything else.

**Selection.** Selected text takes a Gray 7 background and Gray 0 text,
declared once in `tokens.css` so both surfaces get it. Left to the browser it
is a colour from outside this system, on a surface the system chose.

**Disabled.** A disabled element takes Gray 4 (`#6e7681`) text and icons, a Gray 7
(`#21262d`) border, and
`cursor: default`. It does not respond to hover and carries no transition.
Disabled state is expressed with real colours, never with `opacity` — opacity
compounds when elements nest and drags the background through.

**Shadows.** One, outside the skins. A card that is picked up sits on `--lift`, a very soft
shadow, while it is held, as MOTION.md asks; nothing else in the product's own
interface has a drop shadow, an inset highlight or a glow. The skins set their
own depth: in Glass nothing is flat, so every watch, row, tile and control
stands off what is under it on a soft shadow, and a control pointed at rises
on a deeper one rather than changing colour. Elevation is carried by the Gray surface
ladder — the inset black behind 9 behind 8 — plus a 1px Gray 7 border. A surface that lifts
moves **up a step**, it does not grow a shadow: a card picked up goes Gray 9 →
Gray 8.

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


### Dialogs: one window

**There is one window.** Every dialog is drawn on a single surface, the sheet;
a dialog's own box holds content and has no background or edge. Moving from
one dialog to another (Settings to its release notes, a box to one of its
tools), the sheet stays and reshapes into the next one on `--ease-open` over
`--dur-open`, while the content inside hands off. Content is clipped to the
sheet as it reshapes, so nothing shows outside the window. **An open watch is
the same glass.** It carries the sheet's own layers, styled by the same rules
(`:is(.sheet,.card.open)`), so every decision about the window's glass, its
corners included, holds for an open watch in every character; the sheet takes
over its outline exactly before reshaping away from it, and hands it back on
the way home.

**Hand-offs pin before they show.** The outgoing content is pinned where it
is, and only then is the incoming content put in the layout. The other way
round, the outgoing content is measured with the new content already pushing
it, and visibly shifts before it leaves.

### Scrolling

**A box scrolls only when it has to.** A container marked `data-fit` scrolls
only while its content is taller than it; a dialog a few pixels over grows
past its cap while the window has room. Nothing ever shows a scrollbar (see
No scrollbars, below).

**Windows with
content that arrives later keep one height.** Settings is as
tall as its tallest group; the speed test, the packet size test, the last
24 hours and the connections each open at the height of their finished
state, so nothing resizes when a test starts or its results land.
Until its first hour has finished, the last 24 hours is an empty state that
says it is collecting and to check back in an hour. Release notes are Body
text, a step apart.

**Tooltips are ours.** A `title` is turned into our own tooltip the moment it
is set, so the system's never shows. It arrives after 250ms at rest, at once
for the next thing while one is up or has just gone, leaves the instant the
pointer does, sits under what it names (over it when there is no room),
wraps at 320px, never takes a click, and wears the character's pop-up
surface like a menu.

**No scrollbars.** None is ever drawn, and no room is kept for one. Whatever
scrolls fades into its bottom edge over `--fade` while there is more below,
and into its top edge once it has been scrolled down; a box that fits has no
fade. The wheel and the keys scroll as ever.


## Skins

**The user sees characters, never skins.** Each skin is worn by a character,
and the character's name is the only name the interface uses: Iris Valmont
(Glass), Lucien Charbonneau (Doodle), Vera Brandt (Slab), Nyx Arai (Neon) and
Theodore Blackwell (Ink). The style words below are for this document and
the code alone. `SKINS` in `web/skins.js` is the one place a character is
bound to its skin and its picture (`pic`, in `assets/skins/`). Every
character has a background of its own, behind the app for good: the file of
the same name in `assets/skins/backgrounds/`. Which of them are there is
found at start, so a new one is a file dropped in and nothing else; until
then the skin's own background shows. A background is shown on the poster
layer, under the same fade and blur a game poster gets, so everything over
it reads the same, and poster view shows it whole. Nyx Arai alone offers the
game posters: one picked takes the place of that character's own background.

A skin is a whole look, not a colour nudged: surfaces, edges, depth,
texture, type weight and how panels and windows are drawn all change, so
switching between two of them feels like opening a different product. There
are five. **Glass** is the default: every surface frosted glass, the boxes, the columns, the sidebar, the windows and every
popover, with the product's own colours.
**Doodle** is ink on paper,
every outline sketched by rough.js twice over, the chart drawn the same way
and hatched under it while something is wrong. **Slab** is flat blocks, 3px
black outlines and hard offset shadows, where a slow box floods yellow and a
broken one pink. **Neon** is nothing but lit tube: a watch has no fill at
all and no light inside it, its edge is the whole of it, a white-hot core
whose glow spills out the same width on every side, narrower than the gap
between two; the chart is the same tube drawn a little thinner. Every word
is lit too, and whatever is picked burns brighter. Open a window or a watch
and the wall behind goes nearly dark under one veil, so what is open reads
on its own; the open watch has a dark surface of its own. Closed, the wall
comes back and a few of its tubes, never the same ones twice, stutter as
they do. Apart from that, often and at no fixed time, one thing on screen
misbehaves the way a real sign does, a watch most often: its tube buzzes
out and back, a word stutters, a letter drops out; it waits while the wall
is coming back. Nothing in it dims by a filter: a filter over a glow makes
every frame of a moving window redraw the wall. **Ink** is sumi-e: hairlines instead of
cards, washes instead of fills, a brushed chart and a red seal on a watch
that is down, all of it in Cormorant Garamond.

Doodle and Ink draw the speed test's dial smaller, in their own faces, so
they leave its top mark unnumbered (`--sk-dialsparse`): that number would
sit against the dial's caption. Every mark is still drawn.

A skin reaches everything on screen. Every surface is one of a few roles,
and every skin, Glass included, sets every role: boxes and the two columns,
the sidebar, windows, tiles inside them, fields, secondary controls, icon
buttons, popovers (menus, notices, the small asks, tooltips), and the heading
and number faces. A skin is a set of properties on the root (`data-skin`),
read by those roles (`--sk-*` in style.css), plus a few rules of its own.
Every state reads the skin too: hover, held, carried, gathered into the pile,
open, and slow or down, so a skin keeps its look through everything a box
does. Every skin but Glass also swaps the product's colour tokens. Its values
live together in one marked block at the end of style.css. Only top-level
surfaces are frosted, because a frosted surface inside something that fades
would lose what is behind it until the fade ended; and nothing that fades
ever passes through a look it does not have at rest. A skin may use one face besides Saira: Slab
heads in Bebas Neue, Doodle is written in Caveat and Ink in Cormorant
Garamond, every word of it, all under the SIL Open Font License and shipped in
`web/fonts/`. No skin's surfaces use an image file (the pictures are the
characters' own, and their backgrounds): every texture is a gradient, an
SVG filter or something drawn once at startup (the noise tile, and Doodle's
three pen strokes, drawn by rough.js and laid round each element as its
border image, so they are there on its first frame at any size). The skin is
on the root before the first paint, so nothing is drawn in one look and then
another. In every skin the ping, the
status colours and the slow line stay readable and the chart runs edge to
edge. A size a skin sets never leaks into a state it does not draw: the
folded sidebar's icons, for one, are one size in every skin, whatever face
the skin writes in. Switching cross-fades the whole window, unless Windows'
animation effects are off.

Appearance in Settings is built around them: the five characters first, each
standing whole, head to foot, every one at full strength. The one worn now
stands on a lit ground on a tile of its own and says so; one clicked stands
on dashed ground. Pointed at, a character grows a little from its feet; it
never rises. Under them, the chosen look drawn in itself over its own
background: two watches and the controls it restyles. The character is never
drawn twice. One button at the bottom right names what it will do, Switch To
and the name, and only it puts the look on. For Nyx Arai the game posters
follow.

Every character's background drifts: a few pixels across and a breath of
scale over a few minutes, in steps under a third of a pixel twice a second,
so it is never seen moving and costs under one percent of a core. It cannot
be changed; Nyx Arai alone can show a game's poster in its place.

## Licensing

Both faces (Saira in the app, Figtree on the download page) are under the
**SIL Open Font License 1.1**, and none declares a Reserved Font Name. The licence
permits bundling, subsetting and instancing, which is what the build does, on
two conditions this product has to keep meeting.

- **The licence files ship with the build.** `web/fonts/` carries one
  `OFL-<family>.txt` per family. They go into the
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

Done. `web/tokens.css:1-42` carries the faces, self-hosted from
`web/fonts/`, and the `--font` / `--fontSize` / `--fontTrack` tokens with a
block per face keyed off `data-font`. `web/style.css:10` sets
`font-family:var(--font)` and `letter-spacing:var(--fontTrack)` on `body`, and
declares no family anywhere else. `nitpick.py:1932` serves `/fonts/` by
prefix, so a new font file needs no code change, and `build.py:53` inlines
every `.woff2` in `web/fonts/` as a data URI for the single-file build.
Nothing requests an external server: verified by loading the app and watching
the network through every face.

Instrument Sans is gone from `web/` entirely.

| Where | Current | Should be |
| --- | --- | --- |
| `web/style.css:283` | `pre.trace` — `font:12px/1.5 ui-monospace,Consolas,monospace` | **not drift** — raw traceroute output, a named exception |
| `web/style.css` `.termbody` | `font:13px/1.5 ui-monospace,"Cascadia Mono",Consolas,monospace` | **not drift** — See every check is drawn as the terminal a ping runs in, so it takes a terminal's face |
| `worker/public/index.html:1204` | `RAINFONT = '"MS Gothic",…'` | **not drift** — the code rain is a decorative homage; Colour names the exemption |

The download page is done too. `worker/public/index.html:21` sets
`font-family:var(--font)` with the comment "the token, never a family name",
and `:1299` reads the same token into the canvas rather than repeating a family
string. No surface names a typeface any more.

There is no picker any more. Saira is the app's only face; `setFont` in
`web/app.js` pins `data-font="saira"` and clears the old `nit.font` choice.

### Tabular figures

The blanket rule is gone. `web/style.css` no longer sets
`font-feature-settings` on `body`; `font-variant-numeric: tabular-nums` is
declared once per metric role in the type scale block at the foot of the file
and nowhere else.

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

**The two cannot drift silently.** `python worker/build.py --check` fails if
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
- The comment in `logo/source/eye.js` says the superellipse exists "to match the CSS".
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
- `--railw:58px`, `--railOpen:232px`, `--rsize:48px`, `--rfree:84px`,
  `--rpad:64px` (`web/style.css:3-4`): `48` and `64` are on grid, `58`, `232`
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
  sparkline bar heights, the latency fill, the meter fill, the speed test bars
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
them. **`--shadow` stays** (`web/tokens.css:206-216`): `nit-core.js` reads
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
