# Changelog

This file is the only place release notes are written. `worker/build.py` turns
it into `notes.json` next to the download page, and the app reads them from
there, so publishing a version publishes its notes with it.

One `## x.y.z — a short title` heading per release, newest first, then plain
bullets. Anything above the first heading is ignored.

## 1.1.0 — Updating from inside the app

- Nitpick now checks for a new version once when it starts, and Nit asks you
  himself whether you want it. Nothing else announces it.
- Updates download in the background. You are never interrupted, and nothing
  restarts until you say so.
- Skip a version and it is never mentioned again. The next one still is.
- Settings has a permanent row showing your version, the latest version, and a
  button when there is something to install.
- A small marker appears on Settings in the sidebar, and at the right edge of
  the screen, when an update is waiting.
- These release notes, in the app, with the full history.

## 1.0.0 — First release

- Watches any address once a second and tells you in plain language which part
  of the chain is at fault: your router, the internet, Steam, or the long path out.
- DNS, Steam relays, Steam access, per-hop path, spikes, frametimes, your PC's
  own stutter causes, and what your link actually negotiated.
- Frametime capture on Windows through Intel PresentMon, with a session report.
- Nit, who explains anything on screen if you point at it.
- Two themes, both built from the same four colours.
- One executable. No installer, no account, nothing written beside it.
