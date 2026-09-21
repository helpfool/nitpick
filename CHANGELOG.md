# Changelog

This file is the only place release notes are written. `worker/build.py` turns
it into `notes.json` next to the download page, and the app reads them from
there, so publishing a version publishes its notes with it.

One `## x.y.z — a short title` heading per release, newest first, then plain
bullets. Anything above the first heading is ignored.

## 1.3.0 — You can see when it is working

- Anywhere Nitpick is busy, a small moving orb now says so: looking something
  up, waiting for a game's server to answer for the first time, working out
  what is wrong, downloading an update, and Nit while he thinks of an answer.
- Every old spinning circle is gone. There is one way of saying "this is
  happening" now, and it is the same everywhere.
- The orb is always plain grey. Never green, amber or red, so it can never be
  mistaken for a verdict. It only ever means something is happening.
- Nothing flickers at you. If a job finishes in under a third of a second, no
  orb ever appears at all.
- Nit has a slow resting orb when nothing is going on. You can switch it off in
  his settings if you would rather nothing moved.
- The orbs follow your theme, stop while the window is behind something else,
  and hold still if your PC is set to reduce motion.

## 1.2.1 — A window without a browser in it

- Nitpick draws its own window using the web engine Windows already has,
  instead of carrying one. The download is a fraction of the size.
- Nothing about the app itself changed. Same screens, same Nit, same
  everything.
- Your theme, your alert choices and where you parked Nit come with you from
  the old version.
- If a Windows 10 PC has not got that engine, Nitpick now says so in plain
  words and points at Microsoft's free installer, instead of opening a window
  that never works.

## 1.2.0 — Right click anything

- Nit is no longer something you switch on. He is always there and always
  listening.
- Right click anything in Nitpick and he tells you what it is. That is now the
  only way to ask him, and the browser's own menu never appears.
- He shows you the thing you asked about: a still copy of that exact button,
  number or box sits at the top of his bubble, with the explanation under it.
- Where a picture explains faster than a sentence he draws one - a ping scale,
  the four things a box can say, what packet loss looks like, the route out of
  your house.
- His bubble is bigger and lighter to read.
- Every message in the app now comes from him. There are no more pop-ups in the
  corner.
- Anything he suggests comes with buttons in his own bubble.
- He has a parking space in the bottom-left. Drag him into it and he stays put,
  click him and he comes out and follows you. Where you left him is remembered.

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
  of the chain is at fault: your router, the internet, Steam, or the long path
  out.
- DNS, Steam relays, Steam access, per-hop path, spikes, frametimes, your PC's
  own stutter causes, and what your link actually negotiated.
- Frametime capture on Windows through Intel PresentMon, with a session report.
- Nit, who explains anything on screen if you point at it.
- Two themes, both built from the same four colours.
- One executable. No installer, no account, nothing written beside it.
