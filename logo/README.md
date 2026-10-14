# Nit logo

## Opening the gallery

The gallery is a page in two parts. The first is the logo: the eyes, their
values, the rules and every logo file. The second is Nit the character: every
state he can be in, drawn from the logo. It runs on your own computer and works
with no internet.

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

The logo's rules, its values and which file to use where are in
[`LOGO.md`](LOGO.md). Read that first.

## What is in this folder

| Path | What it is |
| --- | --- |
| `source/` | The eye shape (`eye.js`) and its values, and Nit's body (`shape.json`). The only files to edit. |
| `exports/` | Every logo file, made by `generate.mjs`. Never edit these by hand. |
| `gallery/` | The gallery page, in two parts: the logo, and Nit the character. Also the small script that serves it (see the top of this file). |
| `generate.mjs` | Makes every file in `exports/`, the app's copy of the shape (`web/nit-shape.js`) and `assets/logo.svg`, `icon.svg` and `nitpick.ico`. |
| `manifest.json` | The list of every file in `exports/` with its size and background, written by `generate.mjs`. The gallery reads it. |
| `LOGO.md` | The logo's rules. |
| `README.md` | This file. |

## Regenerate everything

From the repo root:

```
node logo/generate.mjs
```

No install step is needed. Only Node is required.
`node logo/generate.mjs --manifest-only` writes just `manifest.json`.
