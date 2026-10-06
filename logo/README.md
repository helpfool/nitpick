# Nit logo

## Opening the gallery

The gallery is a page that shows every state Nit can be in and every file in
this folder. It runs on your own computer and works with no internet.

1. Open the `nitpick` folder in File Explorer. It is the folder that holds
   `DESIGN.md` and this `logo` folder.
2. Click once on the address bar at the top of the window, where the folder's
   location is written, so the text turns highlighted.
3. Type this exactly, then press Enter:

   ```
   powershell -NoProfile -ExecutionPolicy Bypass -File logo\gallery\serve.ps1
   ```

4. A window with text opens and says the gallery is running. Leave it open.
5. Open your web browser and go to this address:

   ```
   http://localhost:8642/logo/gallery/
   ```

To stop, close the window from step 4. Next time, do steps 1 to 5 again.

## About the logo

Nit's two eyes are the logo. Every file here is drawn by the same code that draws
Nit on the download page and in the app (`web/nit-core.js`), so they always match.

## Regenerate everything

From the repo root:

```
node logo/generate.mjs
```

No install step is needed. Only Node is required. It also writes
`manifest.json`; `node logo/generate.mjs --manifest-only` writes just that.

## Which file to use where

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
| `favicon-16.png`, `favicon-32.png` | Tab icons for older browsers that can't use the SVG one. |
| `apple-touch-icon-180.png` | The icon an iPhone or iPad shows when someone adds the site to their home screen. White eyes on the darkest background colour from `DESIGN.md`. |
| `nitpick.ico` | The Windows app icon. One file that holds every size Windows asks for. |
| `social-preview-1280x640.png` | The picture shown when the site or repo link is shared (for example the GitHub social preview). White eyes on the darkest background colour from `DESIGN.md`. |

All files have a see-through background except `apple-touch-icon-180.png` and
`social-preview-1280x640.png`.

**Source files (don't use these as images)**

| File | What it is |
| --- | --- |
| `nit-logo.config.json` | The sizes and the two colours, black and white. |
| `generate.mjs` | The script that makes every file above. |
| `manifest.json` | The list of every file above with its size and background, written by `generate.mjs`. The gallery reads it. |
| `gallery/` | The gallery page and the small script that serves it (see the top of this file). |
| `README.md` | This file. |

## Keep the proportions in step with the page

The six shape values in `nit-logo.config.json` (`eyeWidth`, `eyeHeight`, `gap`,
`cornerRadius`, `scowlDrop`, `boxWidth`/`boxHeight`) are **a copy** of the values
the download page uses. Nothing links them. If the page's proportions ever
change, update them here by hand and run the command above again.
