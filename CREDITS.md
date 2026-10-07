# Credits

Nitpick is free and open source under the **GPL-3.0**.

## Typefaces

Every typeface below is bundled with the app or the download page. None is
fetched from the internet at runtime. All are used under the **SIL Open Font
License 1.1**, which asks that they be credited.

| Family | Authors | Where |
| --- | --- | --- |
| Saira | The Saira Project Authors | the app |
| Figtree | The Figtree Project Authors | the download page |

The files shipped here are subset to latin and latin-ext and have their weight
axis instanced to 400–700. Subsetting and instancing are permitted by the licence and do not change
it, and none of these families declares a Reserved Font Name. Each family's
full licence text is in `web/fonts/` as `OFL-<family>.txt`, and the app's list
appears in the app under Settings → About.

## The window

Nitpick's window is drawn by the web engine the machine already has, reached through
[pywebview](https://pywebview.flowrl.com/) under the **BSD 3-clause** licence. That
engine is the
[Microsoft Edge WebView2 runtime](https://developer.microsoft.com/microsoft-edge/webview2/),
which is part of Windows 11 and a free Microsoft download for Windows 10.

No engine is shipped inside Nitpick and nothing is installed on the machine.
pywebview is used unmodified, as a library, which is what its licence allows
alongside Nitpick's own GPL-3.0.

## The busy orb

The animated dotted orb is not shown anywhere in the app for now; the library
stays in the project for later. It is
[thinking-orbs](https://github.com/Jakubantalik/thinking-orbs) by **Jakub Antalik**,
under the **MIT** licence, pinned at **0.3.1**.

Only the library's framework-free engine is used — `dist/engine.cjs` from the
published package, vendored unmodified at `web/thinking-orbs.js` with its
copyright notice intact. The React component is not used and React is not a
dependency. `web/orb.js` is Nitpick's own host: the canvas, the shared clock,
the theme, and the rule that nothing quicker than a third of a second is worth
an orb at all.

## Pictures

The planets in the welcome are photographs taken by NASA spacecraft
(Apollo, Viking, MESSENGER, Mariner, Cassini, Voyager and others), which are
in the **public domain**. Each is cut out of its black background and resized;
the sources are listed in `web/img/planets/SOURCES.md`.

The country flags are from [flag-icons](https://github.com/lipis/flag-icons)
by Panayiotis Lipiridis, under the **MIT** licence; the licence text is at the
top of `web/flags.js`. Iran's Lion and Sun flag is Wikimedia Commons' "State
flag of Iran (1964–1980)", in the **public domain**.

The marks beside each service in Game servers worldwide, and beside the
programs Nitpick recognises, are from [Simple Icons](https://simpleicons.org)
16.34.0, under **CC0 1.0**. Each mark belongs to its owner and is used only to
name that service.

The game pictures in the welcome, and the posters behind the board in each
game theme, are each game's own artwork, shown straight from Steam's servers
when they are needed. Nitpick does not carry them.

## Sounds

Every sound in the app — the small sounds for what you do and the alert
tones — is set 11 of **"UI Utility Pack Vol 1"** by **JC Sounds**, from
[OpenGameArt](https://opengameart.org/content/jc-sounds-ui-utility-pack-vol-1),
used under the [**Creative Commons Attribution 4.0 International**](https://creativecommons.org/licenses/by/4.0/)
licence (CC BY 4.0). Credit: JC Sounds.

Changes made: the seven files of set 11 were mixed down to mono and converted
from WAV to Ogg Vorbis, and renamed (`web/sounds/`). Nothing else in them was
changed. Nitpick plays them very quietly, through a low pass and a short fade
in. The licence notice ships beside them as `web/sounds/LICENSE-jcsounds.txt`
and the credit appears in the app under About. The material is provided as
is, with no warranties, as the licence says.

## Colour

The palette is the dark theme of GitHub's
[Primer](https://primer.style/foundations/color) design system, from
[`@primer/primitives`](https://github.com/primer/primitives) 7, under the MIT
licence.
