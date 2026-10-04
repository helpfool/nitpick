# Replacing Exo 2: a typeface proposal

Saira stays the default. Exo 2 goes. This proposes three replacements to choose from. Nothing here is applied.

## Who reads this screen

Built on [PERSONA.md](PERSONA.md). The parts about their software and games are inferred from that persona, not measured.

- **What they play.** Two or three online games almost nobody has heard of, bought and launched through Steam. When a match goes wrong they want to know whether it is them or the game.
- **What they already have open.** Steam, all day. Discord, in voice with the people they play with. Their game's launcher. Often a performance overlay in the corner of the game: Steam's FPS counter, the graphics driver's overlay, or MSI Afterburner.
- **What their eyes are used to.**
  - Steam is set in Motiva Sans, a humanist sans with tabular figures.
  - Discord is set in gg sans, its own humanist face that replaced Whitney in December 2022.
  - Game interfaces lean on squared and DIN-style faces. Counter-Strike 2 uses Stratum 2. Call of Duty: Modern Warfare 2 pairs Stratum 2 with DIN Next Condensed.
  - So: calm humanist text in the apps they live in, and harder, narrower letters on the game screen.
- **How long they look.** Up to twelve hours, beside or behind a game, on a dark screen. The numbers change every second.
- **What they read.** Mostly numbers: pings, percentages, times. Then addresses such as 162.254.195.44, then short plain sentences. They have no vocabulary to fall back on, so a misread character costs them more than it would cost an engineer.

## What the face has to do

1. **Digits of one width.** Every number updates every second. If an 8 is wider than a 1, the number shifts sideways as it changes, and that movement is exactly what PERSONA.md says must never pull the eye off a game. I checked each candidate's font file myself: the advance width of 0 to 9, with the font's tabular-figures feature (`tnum`) on.
2. **Unmistakable characters.** 0 against O, and 1 against l against I, in addresses and pings.
3. **Comfort in the dark for hours.** An open, even texture at 13 to 15 px. Nothing condensed or decorative at body size.
4. **Something different from Saira.** Saira is already the squared, technical voice. Exo 2 was a second squared, athletic face, and it was the one you did not like. The alternatives should offer a different temperament, not a variation on the same one.
5. **Free to bundle.** SIL Open Font License, self-hosted, weights 400 to 700, Latin and Latin Extended, like the two faces now.

## What the files say

Measured with fontTools on the files in Google's font repository. "Fixed" means all ten digits have the same advance width.

| Face | Digits by default | With tabular figures | Notes |
| --- | --- | --- | --- |
| Saira (current default) | vary | fixed | |
| **Exo 2 (current option)** | vary | **not fixed**: the 4 is 615 units, the rest 620 | Live numbers containing a 4 still shift by a hair |
| Barlow | vary | fixed | |
| Atkinson Hyperlegible Next | vary | fixed | |
| Inter | vary | fixed | |
| Geist, Space Grotesk, Sora, Figtree, Rubik, Public Sans, Plus Jakarta Sans, Manrope | vary | fixed | Pass, but not proposed |
| IBM Plex Sans, Titillium Web, Oxanium, Nunito Sans, Source Sans 3 | fixed | no feature | Pass; Oxanium is too close to Saira |
| Red Hat Display | vary | not fixed (the 9) | Fails |
| Chakra Petch, Rajdhani, Kanit, Russo One, Saira Semi Condensed, Lexend | vary | no feature | **Fail**: digits change width |

Exo 2's uneven 4 is a concrete reason to drop it, beyond taste.

## The proposal

### 1. Barlow: the one that looks like the game

Its designer, Jeremy Tribby, describes it as "a slightly rounded, low-contrast, grotesk type family". He drew it from California's licence plates, highway signs, buses and trains.

- **Why it fits:** it is in the family of DIN, the face that game HUDs and stat overlays use for numbers. So the numbers here look like the numbers on their game screen, without Exo 2's athletic styling. It is upright, plain and slightly rounded, so it stays comfortable over a long evening.
- **Digits:** fixed with tabular figures. Clear 0/O. Barlow is a whole family; Barlow Semi Condensed would give narrow cards more room for the ping without changing the voice.
- **Cost:** no variable font is published, so it ships as four static files (400, 500, 600, 700). That is a slightly larger app.
- **Risk:** of the three, it is the closest to Saira's technical mood.

### 2. Atkinson Hyperlegible Next: the one you cannot misread

The Braille Institute drew it for low-vision readers. Its stated aim: "certain letters and numbers can be hard to distinguish from one another". It gives similar uprights (1, I, i) distinctly different shapes and keeps large open counters. The Next version (February 2025) added seven weights, a variable font and more than 150 languages.

- **Why it fits:** it reads like the humanist faces they spend all day in (Steam's Motiva Sans, Discord's gg sans), and nothing in it can be confused. For someone who cannot fall back on technical vocabulary, the address and the ping being unambiguous is the whole job.
- **Digits:** fixed with tabular figures.
- **Cost:** one variable file.
- **Risk:** it is the most distinctive of the three. Its slightly quirky shapes stand out at large sizes, such as the hero ping.

### 3. Inter: the proven one for live data

Inter is Grafana's default typeface since Grafana 9. Grafana is the dashboard tool engineers keep open on a second screen, which is the same job Nitpick does.

- **Why it fits:** a tall x-height for small numbers, tabular figures and an optional slashed zero. It is the most tested face on this list for exactly this kind of screen.
- **Digits:** fixed with tabular figures.
- **Cost:** one variable file, the largest of the three. It would be cut down to Latin.
- **Risk:** it is everywhere, so it adds the least character. Some find it soft on 100 % scaled displays; a Grafana user said so in that same issue.

## My recommendation

**Atkinson Hyperlegible Next** if the second option should be the opposite of Saira: calm, human and unmistakable. **Barlow** if it should still feel like a game screen, without Exo 2's styling. Inter is the safe third.

Whichever you pick, the change is one `@font-face` line and one `data-font` block in `web/tokens.css`, the font file and its licence in `web/fonts/`, one line in the app's font list, and the credits. Both the size correction (`--fontSize`) and the tracking correction (`--fontTrack`) would be measured against Saira, as with the current two.

## Sources

- Steam's typeface: [Fonts In Use, Valve's Steam gaming platform](https://fontsinuse.com/uses/5330/valve-s-steam-gaming-platform); [MyFonts, Motiva Sans](https://www.myfonts.com/collections/motiva-sans-font-niramekko/)
- Discord's typeface: [Dinamo, Discord](https://abcdinamo.com/custom/discord); [Discord Previews on gg sans](https://x.com/DiscordPreviews/status/1597657104021602307)
- Game interfaces: [Fonts In Use, Counter-Strike 2](https://fontsinuse.com/uses/62434/counter-strike-2-video-game); [Fonts In Use, Call of Duty: Modern Warfare 2](https://fontsinuse.com/uses/65890/call-of-duty-modern-warfare-2-video-game)
- Tabular figures for changing numbers: [MDN, font-variant-numeric](https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/Properties/font-variant-numeric); [Use tabular-nums for any number that changes](https://seangeng.com/writing/tabular-nums-for-changing-numbers)
- Barlow: [jpt/barlow on GitHub](https://github.com/jpt/barlow)
- Atkinson Hyperlegible: [Braille Institute, free font](https://www.brailleinstitute.org/freefont/); [Braille Institute, Atkinson Hyperlegible Next](https://www.brailleinstitute.org/about-us/news/braille-institute-launches-enhanced-atkinson-hyperlegible-font-to-make-reading-easier/)
- Inter in Grafana: [grafana/grafana issue 75351](https://github.com/grafana/grafana/issues/75351)
- Digit measurements: the font files in [google/fonts](https://github.com/google/fonts), measured with fontTools
