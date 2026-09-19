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

Nitpick's window is drawn by [Qt WebEngine](https://doc.qt.io/qt-6/qtwebengine-index.html)
through [Qt for Python](https://doc.qt.io/qtforpython-6/) (PySide6), under the
**LGPL-3.0**. Qt WebEngine embeds **Chromium**, under the BSD 3-clause licence.

Qt is shipped unmodified inside the app and is used as a library, which is what
the LGPL allows alongside Nitpick's own GPL-3.0. Nothing about it is patched,
and nothing is installed on the machine.

## Colour

The palette is [Radix Colors](https://www.radix-ui.com/colors) v3.0.0 — Slate,
Jade, Amber and Red — under the MIT licence.
