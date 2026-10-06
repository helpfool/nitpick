# The Nitpick logo

The logo is Nitpick's visual identity: one settled pair of eyes. It changes
rarely, at most once a year, and only on purpose.

## One source for the eye shape

The logo is the single source of the eye shape. Nothing else in the project may
define what an eye looks like. Everything that draws an eye, the logo files,
the app and Nit, takes the shape from here.

The shape lives in two files in `logo/source`:

| File | What it holds |
| --- | --- |
| `source/eye.js` | How an eye is drawn: its corners, its edges and how one eye is mirrored into the other. |
| `source/shape.json` | The nine values below: the logo's sizes and its two colours. |

These are the only two files a person edits. Everything else is made from them.

## Nit is built from the logo

Nit is the small character in the Windows app. His eyes are the logo's eyes,
moving and reacting to what the app is doing. Every one of his faces, movements
and blinks is the logo's shape, bent for a moment.

So when the shape changes, Nit changes with it. After any change in
`logo/source`, run the command at the end of this page. It rewrites the app's
copy of the shape and its sizes (`web/nit-shape.js`) together with every logo
file, so the logo and every one of Nit's states stay identical.

## The nine values

All sizes are in the same units, the drawing units of the logo files. The
numbers themselves are only in `source/shape.json`; the gallery shows them as
they are today.

| Value | What it means |
| --- | --- |
| `eyeWidth` | How wide one eye is. |
| `eyeHeight` | How tall one eye is. |
| `gap` | The space between the two eyes. |
| `cornerRadius` | How round the corners are. All four corners of an eye are the same. |
| `scowlDrop` | How far the inner top corner of each eye drops, as a share of the eye's height. This is what makes the frown. 0 would be level. |
| `boxWidth` | The width of the frame the pair of eyes sits in. It sets the space around the eyes in the pair files and the icons. |
| `boxHeight` | The height of that frame. |
| `lightColor` | The eye colour for white or light backgrounds: black. |
| `darkColor` | The eye colour for black or dark backgrounds: white. |

The dark background in the icons and the social preview is not one of these
values. It is read from the darkest Gray in `DESIGN.md`.

## What the logo deliberately leaves out

The download page draws the eyes with extra adjustments on top of the shape:
every corner less round than the logo's and the inner top one almost sharp, a
slight curve along the top and bottom edges, eyes slightly squashed, and a frown
that eases off when the pointer moves fast. The app's About window copies the
page. Both take their sizes from the logo; only these adjustments are their own.

The logo does not reproduce these adjustments, on purpose. They belong to that
one animated scene, not to the mark. Do not "correct" the logo to match them.

## Which file to use where

Every file below is in `logo/exports`.

**Eye pair: the main logo**

| File | Use it for |
| --- | --- |
| `nit-eyes-on-light.svg` | Black eyes for white or light backgrounds. Use this one wherever you can, because it stays sharp at any size. |
| `nit-eyes-on-dark.svg` | White eyes for black or dark backgrounds. |
| `png/nit-eyes-on-light-400.png`, `-800.png`, `-1600.png` | The same black eyes as pictures, for places that won't take an SVG (documents, slides, chat). Pick the size closest to what you need. |
| `png/nit-eyes-on-dark-400.png`, `-800.png`, `-1600.png` | The same white eyes as pictures. |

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
| `favicon.svg` | The browser tab icon. It switches to black eyes when the browser uses a light theme and white eyes when it uses a dark one. |
| `favicon-16.png`, `favicon-32.png` | Tab icons for older browsers that can't use the SVG one. White eyes on a dark square, so they show on light and dark tabs alike. |
| `apple-touch-icon-180.png` | The icon an iPhone or iPad shows when someone adds the site to their home screen. White eyes on the darkest background colour from `DESIGN.md`. |
| `nitpick.ico` | The Windows app icon. One file that holds every size Windows asks for, each white eyes on a dark square, so it shows on light and dark taskbars alike. |
| `social-preview-1280x640.png` | The picture shown when the site or repo link is shared (for example the GitHub social preview). White eyes on the darkest background colour from `DESIGN.md`. |

The icons and the social preview fill their whole square or rectangle with the
darkest Gray from `DESIGN.md`. All other files have a see-through background.

Three of these are also copied into the app's `assets` folder by the command
below: `nit-eyes-on-light.svg` as `assets/logo.svg` (the mark in the app's
sidebar), `favicon.svg` as `assets/icon.svg` (the app's and the download page's
tab icon) and `nitpick.ico` as `assets/nitpick.ico` (the Windows program icon).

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

## Decided but not yet applied

- **A neutral resting face.** Nit's resting face will become neutral, with level
  eyes. The current frown will become one expression among the others instead
  of his everyday face. Until this is applied, the logo and Nit keep the frown.
