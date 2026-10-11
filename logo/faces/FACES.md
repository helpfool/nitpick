# Nit's faces

**Status: approved in the brand book, not yet in the app.**

Nit's sixteen faces and eleven movements were reworked for the new round
mark and approved. This folder holds them, ready for the app to take in.
Until then the app still shows the old faces.

**Where to see them:** https://helpfool.dev/brandbook, the Nit tab, the grid
"Faces and Movements". Hover a face to replay it with its sound.

## What is in this folder

| File | What it holds |
| --- | --- |
| `faces.js` | All sixteen faces, all eleven movements, the sounds and which face carries which movement. |
| `rig.js` | The new way an eye bends: the whole-eye bow and the bend. |
| `FACES.md` | This page. |

## The sixteen faces

| Face | What it looks like | Movement | Sound |
| --- | --- | --- | --- |
| Resting | Exactly the logo: two level, rounded eyes. | None | None |
| Hello | Eyes taller and lifted, the tops gently domed. | None | Two quick, rising high notes |
| Noticing you | A little taller and lifted, like Hello but softer. | None | One soft high tick |
| Happy | Eyes bent into a soft upward arch, a smile. | Bouncing | Three bright, rising notes |
| Thinking | Both eyes look up and to the side; the right one is a little shorter. | None | Two slow, muffled notes |
| Talking | Eyes open, slightly shorter, opening and closing in turn. | Mouth moving | Two quick, soft notes |
| Smug | Half-closed, with a slight smile underneath. | None | Two easy, rising notes |
| Skeptical | Left eye narrowed, right eye taller and raised. | None | Two low, slightly flat notes |
| Bored | Heavy, half-closed lids, outer corners drooping, sitting low. | Eyes wandering | None |
| Alarmed | Wide open. | Pulsing | The same high note twice |
| Angry | Inner top corners dropped and a little sharper. The only face that changes a corner. | Shaking | Two low, heavy, falling notes |
| Lost connection | Dim, narrow and a little low. | Flickering | Three falling, dull notes |
| Back again | Open and relieved, with a small smile. | Pulsing | Three notes climbing wide |
| Asleep | Thin, soft crescents, sitting low. | Breathing | None |
| Searching | Narrowed. | Looking side to side | None |
| Surprised | The widest and tallest of all. | None | None |

He also has three sounds with no face: waking up, going to sleep and a quiet
blink. They are in `faces.js` with the rest.

## The eleven movements

A movement plays on top of a face. None of them has a sound of its own.

| Movement | What it looks like | Used by |
| --- | --- | --- |
| Shaking | A quick shake from side to side. | Angry |
| Shivering | A small, fast tremble. | No face yet |
| Bouncing | Little hops up. | Happy |
| Nodding | A steady nod up and down. | No face yet |
| Pulsing | The eyes fade gently in and out. | Alarmed, Back again |
| Glitching | The eyes jump sideways and drop out at random. | No face yet |
| Looking side to side | The eyes slide left and right. | Searching |
| Eyes wandering | The eyes drift slowly around. | Bored |
| Mouth moving | The eyes open and close in turn, like a mouth. | Talking |
| Breathing | The eyes grow and shrink very slightly. | Asleep |
| Flickering | The eyes almost vanish for an instant, now and then. | Lost connection |

## What changed from the old faces, and why

The old faces were made for an eye with small corners and long straight
edges. To make an expression they bent the straight middle of an edge in or
out.

The new mark is almost round: each corner runs 45% of the way along every
edge, so only the middle tenth of an edge is straight. Bending that short
piece made sharp spikes and notches, and several faces stopped reading as
their expression.

Three things fix it:

- **The bow covers the whole eye.** An edge now curves as one smooth line from
  side to side, strongest in the middle and not at all at the sides. It is
  kept small enough that it can never fold into a point.
- **A new bend.** It lifts the whole eye into an even arch, so both ends stay
  round. Happy uses it for its smile.
- **The faces were retuned** to use height, width, position, tilt and how far
  a corner drops, with gentle curves on top. Resting is still exactly the
  logo, and Angry is still the only face that changes a corner.

## How to bring them into the app

1. In `web/nit-core.js`, replace the movements (`RMOT`), the faces (`RX`) and
   the sounds (`RSCALE`, `RSND`) with the ones in `faces.js`. The rest of
   `nit-core.js` stays. `faces.js` uses the app's own names (`rfx`, `rBoth`,
   `RROUND`), so nothing else needs renaming.
2. In `logo/source/eye.js`, replace `reye()` and `rEyePath()` with the ones in
   `rig.js`, and add its two helpers, `bowed()` and `rEyeOutline()`. The rest of
   `eye.js` stays. The app's own `rDrawEye()` then draws the new faces with no
   change.
3. From the `nitpick` folder run `node logo/generate.mjs`, so the app's copy of
   the shape (`web/nit-shape.js`) and every logo file are made again. At rest the
   eye is unchanged, so the logo files come out the same.

## The rule

This folder is the approved source for Nit's faces. The brand book is a
copy. Whenever the faces are changed in the brand book, this folder must be
updated to match in the same piece of work.
