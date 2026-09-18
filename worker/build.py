#!/usr/bin/env python3
"""Assemble worker/public before a deploy.

    python3 worker/build.py              # page only: leaves the advertised version alone
    python3 worker/build.py --release    # a real build is staged here: publish its version

Copies Nit's rig and the logo in from the rest of the repo so the page cannot
drift from the app, and turns CHANGELOG.md into the release notes the app reads.

The advertised version is only ever written by --release, which the release
workflow runs with a freshly built Nitpick.exe already in place. A page-only
deploy carries the live version.js across untouched, so the site can never
advertise a version that was never built.
"""
import hashlib
import json
import os
import re
import shutil
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PUBLIC = os.path.join(ROOT, "worker", "public")
COPY = [("web", "nit-core.js"), ("assets", "logo.svg"), ("assets", "icon.svg"),
        ("web", "tokens.css"), ("web/fonts", "figtree.woff2"),
        ("web/fonts", "OFL-figtree.txt")]
# tokens.css keeps its own fonts/ next to it, and the page never offers the
# alternate faces, so only the official one is carried across.
SUBDIR = {"figtree.woff2": "fonts", "OFL-figtree.txt": "fonts"}


def human(n):
    return "%.1f MB" % (n / 1048576.0) if n >= 1048576 else "%d KB" % round(n / 1024.0)


def sha256(path):
    h = hashlib.sha256()
    with open(path, "rb") as f:
        for chunk in iter(lambda: f.read(1 << 20), b""):
            h.update(chunk)
    return h.hexdigest()


def vkey(v):
    return tuple(int(x) for x in (re.findall(r"\d+", v) + ["0", "0", "0"])[:3])


def notes():
    """CHANGELOG.md as a list, newest first."""
    with open(os.path.join(ROOT, "CHANGELOG.md"), encoding="utf-8") as f:
        text = f.read()
    out = []
    for m in re.finditer(r"^## +([0-9][0-9.]*) *(?:[-–—] *)?(.*)$", text, re.M):
        start = m.end()
        nxt = re.search(r"^## +[0-9]", text[start:], re.M)
        body = text[start:start + nxt.start()] if nxt else text[start:]
        items = [re.sub(r"\s+", " ", b).strip()
                 for b in re.findall(r"^\s*[-*] +(.+(?:\n(?!\s*[-*] |\s*##).+)*)", body, re.M)]
        out.append({"v": m.group(1), "title": m.group(2).strip(), "items": items})
    out.sort(key=lambda r: vkey(r["v"]), reverse=True)
    return out


def published_version():
    """Whatever version.js already says, so a page deploy does not move it."""
    try:
        with open(os.path.join(PUBLIC, "version.js"), encoding="utf-8") as f:
            m = re.search(r'NIT_VERSION\s*=\s*"([^"]+)"', f.read())
            return m.group(1) if m else ""
    except OSError:
        return ""


def main():
    release = "--release" in sys.argv
    with open(os.path.join(ROOT, "VERSION")) as f:
        version = f.read().strip()
    if not version:
        sys.exit("VERSION is empty")

    for folder, name in COPY:
        src = os.path.join(ROOT, *folder.split("/"), name)
        if not os.path.isfile(src):          # not landed on this branch yet
            print("skip %s (missing)" % name)
            continue
        dst = os.path.join(PUBLIC, SUBDIR.get(name, ""), name)
        os.makedirs(os.path.dirname(dst), exist_ok=True)
        shutil.copyfile(src, dst)

    exe = os.path.join(PUBLIC, "Nitpick.exe")
    have = os.path.isfile(exe)
    if release:
        if not have:
            sys.exit("--release needs the built Nitpick.exe staged in worker/public")
        with open(os.path.join(PUBLIC, "version.js"), "w", encoding="utf-8") as f:
            f.write('var NIT_VERSION = "%s";\n' % version.replace('"', ""))
            f.write('var NIT_SIZE = "%s";\n' % human(os.path.getsize(exe)))
            f.write('var NIT_BYTES = %d;\n' % os.path.getsize(exe))
            f.write('var NIT_SHA256 = "%s";\n' % sha256(exe))
        shown = version
    else:
        shown = published_version()
        if not shown:
            sys.exit("no version.js here and this is not a release build")

    # only notes for versions that actually exist to download
    rows = [r for r in notes() if vkey(r["v"]) <= vkey(shown)]
    with open(os.path.join(PUBLIC, "notes.json"), "w", encoding="utf-8") as f:
        json.dump({"latest": shown, "releases": rows}, f, separators=(",", ":"))
    print("worker/public ready, advertising %s%s, %d release%s in the notes"
          % (shown, " (this build)" if release else " (unchanged)", len(rows),
             "" if len(rows) == 1 else "s"))


if __name__ == "__main__":
    main()
