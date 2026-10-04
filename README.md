<p align="center"><img src="assets/icon.svg" alt="Nitpick" width="96"></p>

# Nitpick

**Find out what is ruining your game.**

Nitpick watches your connection, your frametimes and your PC, tells you in plain language
which part is actually broken, and then gives you the steps to fix it yourself.

One file. No installer. Nothing to install alongside it: Nitpick carries its own
window, so it never touches a browser you have. Runs on macOS, Windows and Linux.

Everything in Nitpick is written for one person. [PERSONA.md](PERSONA.md) says who they
are and what that means for anything they can see. Read it before changing wording,
alerts, colours or behaviour.

---

## Why this exists

Search for a tool to fix game lag and you get registry-tweak scripts, "FPS boosters", and
installers with names like `Setup_v1.0_Crack_Keygen`. They change things silently, they
can't tell you what was wrong, and you have no idea what they did.

Nitpick takes the opposite position:

- **It measures.** Every number comes from a real test, run on your machine, once a second.
- **It explains.** Every number on screen can be hovered for a plain-English explanation.
- **It hands you the fix.** When something is wrong you get numbered steps, and where there
  is more than one way to fix it, you get all of them.

## What it actually tells you

**Where the fault is.** It watches your router, well-known internet landmarks, Steam's
servers, and a second path out to somewhere distant — all at once, every second. Comparing them
is what lets it say "this is your Wi-Fi" instead of "something is wrong".

**What you feel, not what averages hide.** Average ping looks fine while a game stutters.
Nitpick tracks the 95th and 99th percentiles, jitter, packet loss, and counts spikes —
the numbers that match what actually kills you in a match.

**Which router is dropping your packets.** Live per-hop monitoring of every router between
you and a server, with a verdict naming whose fault it is: your house, your ISP, or the
wider internet.

**Whether your DNS is lying.** It races five DNS resolvers against each other and flags it
when they disagree.

**Where Steam is routing you.** It pulls Valve's live relay list, pings every location
worldwide, and ranks them.

**Whether your own PC is the problem.** Checks for the things that cause stutter:
memory running below its rated speed, stacked game overlays, power plan, shader cache,
free disk space.

**Speed test.** Download, upload, ping and packet loss against Cloudflare's free speed
test, graded for gaming, streams and video calls in plain words, and whether your line
stays usable while something else downloads. It can also keep watching quietly, for hours,
on almost no data.

## Install

### Windows

Download **Nitpick.exe** and run it. There is nothing to install and nothing to set
up. Nitpick draws its own window using the web engine Windows already has, so it
carries no browser of its own and never opens one of yours.

Windows 11 has that engine already. A Windows 10 PC might not, and if it does not,
Nitpick says so in plain words and points you at Microsoft's free one-minute
installer rather than failing silently.

### macOS and Linux, from source

Python 3 is already on your Mac. The window needs pywebview, which is a thin layer
over the engine your machine already has, so install that once:

```bash
python3 -m pip install --user pywebview
python3 nitpick.py
```

## Running the checked-out code

### macOS

Two launchers in the repo root run whatever is in the checkout, never a published build.
Both pull first, so they always start the newest code.

**Nitpick Dev.app** is a real application bundle. Double-click it, or drag it to the Dock
and click it there. No Terminal window appears, and anything that goes wrong - a pull that
failed, a missing Python - becomes a macOS alert rather than silence. Its own output goes
to `~/Library/Application Support/Nitpick/dev-launcher.log`. It finds the code by looking
three folders up from itself, so it has to stay in the repo root; dragging it to the Dock
leaves it there and only puts a shortcut in the Dock.

**Nitpick (dev).command** does the same thing in a Terminal window, which is what you want
when you need to watch the output live.

Both need pywebview installed once, as above. The built app carries it; a checkout does not.

### Windows

Double-click **Start Nitpick.vbs**, with Qt installed once as above. Nothing appears on screen except the app window
itself: Windows runs a `.vbs` under `wscript.exe`, which is a windowed program and never
gets a console, and the launcher then starts the app with `pythonw.exe`, which has no
console either. A `.bat` cannot do this - `cmd.exe` is a console program, so Windows
opens a window for it before the first line of the file is read.

If Python is missing you get a message telling you to install Python 3 from the
Microsoft Store. Anything that goes wrong while there is no console is written to
`nitpick-errors.log`.

Nitpick never writes anything into its own folder. Settings, the error log and frametime
captures all live in the per-user application data folder:
`%LOCALAPPDATA%\Nitpick` on Windows, `~/Library/Application Support/Nitpick` on macOS,
`~/.local/share/Nitpick` on Linux. A `settings.json` left beside the app by an older
build is moved there on first run and the old copy is deleted.

If your workplace blocks Windows Script Host, run `pythonw nitpick.py` instead.

## Frametimes and stutter (Windows)

The network half of the picture is only half. The FRAMETIME tab measures every frame your game
actually draws:

- A live frametime graph in milliseconds, with the current frame and a rolling window.
- Average FPS alongside your **1% low** and **0.1% low** — the slowest frames, which are what
  stutter actually feels like. The average hides them.
- **GPU Busy against frametime.** How much of each frame the graphics card is really working.
  If the two nearly match you are GPU bound; if GPU Busy sits well short, the graphics card is
  waiting on your processor and you are CPU bound.
- Dropped frames, and a count of stutters — any frame taking more than twice the rolling median.
- A plain sentence at the end naming the most likely cause: shader compilation, CPU bound, GPU
  bound, background interference, or memory, chosen from the evidence including the RIG checks.

When the game closes you get a session report that puts the frame findings next to the network
findings from the same period, and says which of the two was actually at fault.

This needs Windows, because the frame events come from Windows event tracing. On macOS and Linux
the tab explains that and everything else keeps working.

### Administrator rights

Windows will not hand frame events to a normal program, so the capture needs administrator rights.
Nitpick never elevates itself quietly: before the first capture it shows you the exact command it
is about to run and why, and Windows' own prompt is what actually grants it. Say no and nothing
happens.

## Adding what you want to watch

Press **Add target** and you get three ways in:

- **Search** a built-in catalogue of games, game platforms, voice chat, DNS resolvers and
  streaming ingests.
- **Paste an address** — any IP or hostname, with your own threshold and probe type.
- **Browse** the catalogue by category.

Every address in the catalogue was checked before it went in, and each entry points at a
host the thing's own client actually talks to. Where something really does run a separate
machine per region — Valve's relay network, Twitch's ingest sites, Battle.net — you get the
regions as separate options rather than one address pretending to be all of them.

Your router, your ISP's first hop and your own DNS resolver are found automatically and
appear under **My network**.

## Local servers

One card on the board is an invitation rather than a measurement. Click it and Nitpick asks
whether it may use your location — only then, never at startup. Refuse and it offers a
region list instead, and does not ask again. Once it knows roughly where you are it
suggests the closest relays, ingests and the fastest resolver it has actually measured, and
each one is a single click to add.

## Starting from nothing

Nitpick ships with eight targets so the dashboard is useful the second it opens. They are
not sacred: remove any of them, or clear the whole board from **Settings → The board** and
build your own from the catalogue.

## Ask Nit

Nit is a small robot in the bottom-left corner. He watches your cursor. Click him and he
comes off the wall and follows you around, explaining anything you point at — every number,
every label, every status word. He is sarcastic about it. You can turn him off.

## Nitpick's own window

Nitpick is an application, not a page. It has its own window, its own icon, its own
button on the taskbar and its own entry when you switch between apps.

It does not use your browser. It never opens one, never borrows one, never brings one
to the front and never closes one. Nothing you have open is touched, and nothing
Nitpick does can reach your logins, history, extensions or tabs.

The window is drawn by the web engine Windows already has - the Edge WebView2
runtime, which is Chromium and is part of Windows 11. Nitpick carries no engine of
its own, which is what keeps the download small. If a Windows 10 PC has not got it,
Nitpick says so in plain words and links to Microsoft's free installer rather than
opening a window that never works.

Closing the window quits Nitpick. Nothing is left running.

## Privacy

Everything runs on your own machine. The dashboard is served to `127.0.0.1` and is not
reachable from anywhere else. Nothing is uploaded, there is no telemetry, and there is no
account. The only outbound connections are the ones you can see on screen: pinging the
targets you chose, asking Valve for its public relay list, and checking whether Steam's
own services respond.

## The logo

Nit's angry eyes. It is drawn by the same rig that animates him in the app, so
the mark on the download page, the mark in the sidebar, the favicons and the
Windows executable icon are all one shape and cannot drift.

`assets/logo.svg` is the mark, in `currentColor`, for anywhere it sits in the
interface. `assets/icon.svg` is the same eyes white on near-black, squared up,
used for favicons. `assets/nitpick.ico` is that icon at seven sizes, stamped
into the executable by the release build. `assets/nitpick.icns` is the same
icon at ten sizes for macOS, carried inside **Nitpick Dev.app**.

    node packaging/make_logo.mjs     # redraws both SVGs from web/nit-core.js
    node packaging/make_icon.mjs     # redraws the .ico from assets/icon.svg
    node packaging/make_icns.mjs     # redraws the .icns from assets/icon.svg
    cp assets/nitpick.icns "Nitpick Dev.app/Contents/Resources/nitpick.icns"

Nothing else in the project defines the shape. Change the pose in
`packaging/make_logo.mjs`, run all three, and every mark follows.

## Updating

Nitpick asks the download site once, when it starts, whether there is a newer
version. Never on a timer, never more than once a launch, and never in the
foreground. If there is one, Nit asks you himself whether you want it - nothing
else announces it, and nothing installs or restarts without you saying so.

Skip a version and it is never mentioned again; the next one still is. Settings
always has a row with your version, the latest version, a button when there is
something to install, and the release notes.

Release notes come from `CHANGELOG.md`. `worker/build.py` turns it into
`notes.json` beside the download page, so publishing a version publishes its
notes with it. The app caches the list, so it still reads offline.

## Releasing

`VERSION` is the single source of truth for the version number. Two workflows read it.

`worker/build.py --release` is the only thing that moves the version the site
advertises, and it refuses to run without the freshly built executable staged
beside the page. A page-only deploy carries the published executable and the
version it advertises across untouched, so the site can never advertise a
version that was never built, and a page change can never delete the download.

**The app** is built by `.github/workflows/release.yml`, only when a version tag is pushed.
Windows runners cost double, so this never runs on an ordinary push. The tag has to match
`VERSION` or the build stops, so the download page can never advertise a number that was
never built.

    # edit VERSION to 1.0.1 first, then
    git tag v1.0.1 && git push origin v1.0.1

**The download page** is built by `.github/workflows/page.yml`, which runs on any push to
main that touches `worker/`, `web/nit-core.js` or `VERSION`. It runs on Linux and builds no
executable. A deploy replaces the whole asset list, so it downloads the published
`Nitpick.exe` and `version.js` from the live site first and stages them again, which is what
stops a page change from taking the download with it.

**The download itself** is a static asset beside the page. Cloudflare will not serve a
single asset over 25 MiB, so the release workflow checks the size before staging it and
fails the build rather than deploying something the site cannot serve.

`python3 worker/build.py` assembles `worker/public` for both: it copies Nit's rig in from
`web/nit-core.js` so the page and the dashboard cannot drift apart, and writes the version
out as a file the page reads. Neither output is committed.

## Contributing

Issues and pull requests are welcome. See [CONTRIBUTING.md](CONTRIBUTING.md).

There are rules about what a contribution may and may not do. They are in CONTRIBUTING.md.

## Credits

Frametime measurement uses [Intel PresentMon](https://github.com/GameTechDev/PresentMon), an open
source frame capture tool from Intel, bundled in `tools/presentmon` under the MIT licence. Its
licence is included alongside it in `tools/presentmon/LICENSE.txt`. Nitpick runs it unmodified and
only reads the CSV it produces.

## License

GPL-3.0. You can use it, change it and sell it. If you distribute a changed version, that
version has to be open under GPL-3.0 too. See [LICENSE](LICENSE).
