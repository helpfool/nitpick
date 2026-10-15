# The Nitpick logo

The logo is Nitpick's visual identity: one pair of eyes at rest. It changes
rarely, at most once a year, and only on purpose. This page describes the
approved mark in full.

In one look: two soft, rounded, almost-square eyes side by side, level, with no
expression. Each is a touch wider than it is tall, with a narrow gap between
them. They are flat, solid colour: no glow, no shadow, no frown.

## One source for the eye shape

The logo is the single source of the eye shape. Nothing else in the project may
define what an eye looks like. Everything that draws an eye, the logo files,
the app and Nit, takes the shape from here.

The shape lives in two files in `logo/source`:

| File | What it holds |
| --- | --- |
| `source/eye.js` | How an eye is drawn: its corners, how far a corner may reach, its edges and how one eye is mirrored into the other. |
| `source/shape.json` | The values below: the logo's sizes, Nit's body and the colours. |

These are the only two files a person edits. Everything else is made from them.
If this page and those files ever disagree, the files are right.

## The values

All sizes are in the same units, the drawing units of the logo files.

| Value | What it means |
| --- | --- |
| `eyeWidth` | How wide one eye is: 216. |
| `eyeHeight` | How tall one eye is: 208, so each eye is very slightly wider than it is tall. |
| `gap` | The space between the two eyes: 44, about a fifth of one eye's width. |
| `cornerRadius` | How round the corners are: 118. All four corners of an eye are the same. This asks for more roundness than the corner reach allows (see below), so on the mark the corner reach is what sets the curve. |
| `scowlDrop` | How far the inner top corner of each eye drops, as a share of the eye's height: 0. The eyes are level, so the resting face carries no expression. |
| `boxWidth` | The width of the frame the pair sits in: 476, exactly two eyes plus the gap. The pair files are cropped tight to the eyes, with no empty margin. |
| `boxHeight` | The height of that frame: 208, exactly one eye's height. |
| `lightColor` | The eye colour for white or light backgrounds: black. |
| `darkColor` | The eye colour for black or dark backgrounds: white. |
| `bodyRoundness` | How far each corner of Nit's body runs along its edge: 0.4, 40%. |
| `bodyEyeSpan` | How wide the eye pair is on his body: 0.62, 62% of the body's width. |
| `bodyEyeY` | Where the pair's centre sits: 0.435, 43.5% of the way down his body. |
| `iconMargin` | The clear margin round the body in every icon: 0.0625 of the icon's side on each side, in whole pixels (1 at 16, 2 at 32, 3 at 48, 16 at 256). |
| `bodyColor` | His body: charcoal, `#111113`, the app's `--robot`. |
| `bodyEdgeColor` | The hairline round his body, so it shows on a dark taskbar: `#2E2F31`. |

The dark background in the icons and the social preview is not one of these
values. It is read from the darkest Gray in `DESIGN.md`.

## The corner reach

Each corner is a smooth curve, closer to a rounded square than to a circle. A
corner may run at most 45% of the way along each edge it touches, so the middle
tenth of every edge always stays straight and two corners never merge.

On the mark the corners take that full 45%: about 97 units along the top and
bottom, about 94 down the sides.

The corner reach is not one of these values. It lives in `source/eye.js`,
the shared code that draws every shape: the logo files, both of Nit's eyes in
every face, his body, the About window's eyes and the gallery. Change it and
all of them change together.

## Nit is built from the logo

Nit is the small character in the Windows app: a dark rounded square, his body,
with the logo's eyes on it. His eyes move and react to what the app is doing.
Every one of his faces, movements and blinks is the logo's shape, bent for a
moment. When the shape changes, Nit changes with it.

His body follows these rules:

- **Body roundness: 40% of each edge.** Each corner of his body runs 40% of the
  way along each edge (`bodyRoundness`). It is drawn by the same shared
  corner code as the eyes, so it obeys the same 45% corner reach, and a change to
  that reach reshapes his body too.
- **Body size: 88% of his drawing area.** The rest is room to bounce and nod
  without being cut off at the top or bottom.
- **Eye width: 62% of his body** (`bodyEyeSpan`). The pair on his body is exactly the logo's
  pair, scaled until it spans 62% of the body's width. The eyes keep the logo's
  width, height and gap in proportion.
- **Eye height: centred 43.5% of the way down his body** (`bodyEyeY`),
  slightly above the middle.

## The icon is Nit's body; beside the name, the bare eyes

Wherever Windows or a browser shows Nitpick as an icon, the icon is **Nit's
body**: the rounded charcoal square with the logo's pair on it, exactly where it
sits on him. That covers the program file and its shortcut, the taskbar, the
window, the browser tab and a phone's home screen. Every icon has a clear
background, so his rounded corners show, and the same margin on every side.

Beside the product name, as in the app's sidebar and the download page's
header, the **bare eyes** are used, with no body round them.

Until 2.6.0 the icon was the bare eyes on a filled dark square. That is gone.

## The resting face carries no expression

At rest, Nit's eyes are the mark: level, all four corners alike, nothing
dropped. Every face starts from the mark's own corners.

Only one face changes a corner: **angry**. Its inner top corners drop and turn
almost sharp while he shakes. That is the only place the old frown survives; it
is an expression now, not his everyday face.

## The glow is gone

Nit's eyes used to have two coloured haloes drawn behind them in every face.
They are removed completely. His eyes are flat, solid colour in every face and
every movement.

The two movements that used to animate the glow now change how see-through the
eyes are. **Pulse** fades the eyes gently in and out. **Flicker** makes them
almost vanish for an instant, now and then.

His body still has a soft drop shadow under it. That belongs to the body, not
the eyes.

## What the logo deliberately leaves out

The app's About window draws the logo's eyes with a few touches of its own:
they follow the pointer, wander when it rests, blink, sit a little shorter than
the mark, and have a faint curve along their top and bottom edges. Their
corners and their level resting face are the mark's own.

The logo does not reproduce these touches, on purpose. They belong to that one
animated scene, not to the mark. Do not "correct" the logo to match them.

## Which file to use where

Every file below is in `logo/exports`.

**Eye pair: the main logo**

| File | Use it for |
| --- | --- |
| `nit-eyes-on-light.svg` | Black eyes for white or light backgrounds. Use this one wherever you can, because it stays sharp at any size. |
| `nit-eyes-on-dark.svg` | White eyes for black or dark backgrounds. |
| `png/nit-eyes-on-light-400.png`, `-800.png`, `-1600.png` | The same black eyes as pictures, for places that won't take an SVG (documents, slides, chat). Pick the size closest to what you need. |
| `png/nit-eyes-on-dark-400.png`, `-800.png`, `-1600.png` | The same white eyes as pictures. |

These are cropped tight to the eyes. Leave your own space around them.

**Single eye: for small or tight spaces**

| File | Use it for |
| --- | --- |
| `nit-eye-on-light.svg` | One black eye, trimmed close, for light backgrounds. |
| `nit-eye-on-dark.svg` | One white eye, trimmed close, for dark backgrounds. |
| `png/nit-eye-on-light-128.png`, `-256.png`, `-512.png` | The black single eye as pictures. |
| `png/nit-eye-on-dark-128.png`, `-256.png`, `-512.png` | The white single eye as pictures. |

**Website and app icons**

| File | Use it for |
| --- | --- |
| `favicon.svg` | The browser tab icon: Nit's body. |
| `favicon-16.png`, `favicon-32.png` | Tab icons for older browsers that can't use the SVG one: Nit's body. |
| `apple-touch-icon-180.png` | The icon an iPhone or iPad shows when someone adds the site to their home screen: Nit's body. |
| `nitpick.ico` | The Windows app icon, for the program file, its shortcut, the taskbar and the window. One file that holds every size Windows asks for, 16, 20, 24, 32, 40, 48, 64 and 256, each Nit's body on a clear background. |
| `social-preview-1280x640.png` | The picture shown when the site or repo link is shared (for example the GitHub social preview). White eyes on the darkest background colour from `DESIGN.md`. |

The social preview fills its whole rectangle with the darkest Gray from
`DESIGN.md`. Every other file, the icons included, has a see-through background.

Three of these are also copied into the app's `assets` folder by the command
below: `nit-eyes-on-light.svg` as `assets/logo.svg` (the mark in the app's
sidebar), `favicon.svg` as `assets/icon.svg` (the app's and the download page's
tab icon) and `nitpick.ico` as `assets/nitpick.ico` (the Windows program icon).

## One icon, one source

The icon on the program file and the icon in the taskbar are always the same
drawing, made from the same source. The icon built into `nitpick.exe` and the
one Windows shows in the taskbar and on the window while Nitpick runs are both
`assets/nitpick.ico`, and that file is made from `logo/source` by
`logo/generate.mjs`. It is never edited by hand. To change the icon, change
the source and run the command below, and both change together. The brand book
carries the same rule.

## Never edit a made file by hand

Every file in `logo/exports` is made by the command below and must never be
edited by hand. The same goes for `web/nit-shape.js`, `logo/manifest.json` and
`assets/logo.svg`, `assets/icon.svg` and `assets/nitpick.ico`.
A hand edit is lost the next time the command runs, and until then the logo and
Nit no longer match. To change any of them, change `logo/source` and run the
command.

## The one command

From the `nitpick` folder:

```
node logo/generate.mjs
```

It remakes every file in `logo/exports`, the app's copy of the shape, the three
files in `assets` and the file list. Only Node is needed, nothing to install.

## Nit's faces

Nit's sixteen faces and eleven movements, reworked for this mark and approved
in the brand book, live in `logo/faces`. They are not in the app yet. See
`logo/faces/FACES.md` for what each one looks like, what changed and how to
bring them into the app. That folder is their approved source.
