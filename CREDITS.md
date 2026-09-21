# Credits

Nitpick is free and open source under the **GPL-3.0**.

## Typefaces

Every typeface below is bundled with the app and with the download page. None
is fetched from the internet at runtime. All are used under the **SIL Open
Font License 1.1**, which asks that they be credited.

| Family | Authors |
| --- | --- |
| Figtree | The Figtree Project Authors |
| Comfortaa | The Comfortaa Project Authors |
| Literata | The Literata Project Authors |
| Orbitron | The Orbitron Project Authors |
| Exo 2 | The Exo 2 Project Authors |
| Saira | The Saira Project Authors |

**Saira is credited once and covers two cuts.** The condensed face the app
offers is Saira with its width axis pinned to 75, instanced from the same
source file, so it carries Saira's licence and Saira's credit rather than a
separate one.

The files shipped here are subset to latin and latin-ext and have their weight
axis instanced to 400–700. Subsetting and instancing are permitted by the
licence and do not change it. Each family's full licence text is in
`web/fonts/` as `OFL-<family>.txt`, and the same list appears in the app under
Settings → About.

## The window

Nitpick's window is drawn by the web engine the machine already has, reached
through [pywebview](https://pywebview.flowrl.com/) under the **BSD 3-clause**
licence. On Windows that engine is the
[Microsoft Edge WebView2 runtime](https://developer.microsoft.com/microsoft-edge/webview2/),
which is part of Windows 11 and a free Microsoft download for Windows 10. On
macOS it is WebKit, and on Linux WebKitGTK.

No engine is shipped inside Nitpick and nothing is installed on the machine.
pywebview is used unmodified, as a library, which is what its licence allows
alongside Nitpick's own GPL-3.0.

## The busy orb

The animated dotted orb that shows something is happening is
[thinking-orbs](https://github.com/Jakubantalik/thinking-orbs) by **Jakub Antalik**,
under the **MIT** licence, pinned at **0.3.1**.

Only the library's framework-free engine is used — `dist/engine.cjs` from the
published package, vendored unmodified at `web/thinking-orbs.js` with its
copyright notice intact. The React component is not used and React is not a
dependency. `web/orb.js` is Nitpick's own host: the canvas, the shared clock,
the theme, and the rule that nothing quicker than a third of a second is worth
an orb at all.

## Colour

The palette is [Radix Colors](https://www.radix-ui.com/colors) v3.0.0 — Slate,
Jade, Amber and Red — under the MIT licence.
