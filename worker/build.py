#!/usr/bin/env python3
"""Assemble worker/public before a deploy.

    python3 worker/build.py              # page only: leaves the advertised version alone
    python3 worker/build.py --release    # a real build is staged here: publish its version
    python3 worker/build.py --check      # fail if worker/public is stale, change nothing

Copies Nit's rig, the logo and the token layer in from the rest of the repo so
the page cannot drift from the app, and turns CHANGELOG.md into the release notes the app reads.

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
        ("web/fonts", "figtree.woff2"), ("web/fonts", "OFL-figtree.txt")]
SUBDIR = {"figtree.woff2": "fonts", "OFL-figtree.txt": "fonts"}

TOKENS_SRC = os.path.join(ROOT, "web", "tokens.css")
TOKENS_DST = os.path.join(PUBLIC, "tokens.css")


def tokens_for_page():
    """web/tokens.css with the faces this page does not ship taken out.

    One file is edited, web/tokens.css. The page carries only Figtree, so the
    @font-face rules and data-font blocks for the alternates would promise six
    faces that are not in worker/public/fonts. Which ones survive is decided by
    what is actually there, not by a list kept in step by hand.
    """
    with open(TOKENS_SRC, encoding="utf-8") as f:
        css = f.read()
    have = set()
    fonts = os.path.join(PUBLIC, "fonts")
    if os.path.isdir(fonts):
        have = {n for n in os.listdir(fonts) if n.endswith(".woff2")}

    dropped = set()

    def keep_face(m):
        block = m.group(0)
        f = re.search(r'url\("fonts/([^"]+)"\)', block)
        if f and f.group(1) not in have:
            fam = re.search(r'font-family:"([^"]+)"', block)
            if fam:
                dropped.add(fam.group(1))
            return ""
        return block

    css = re.sub(r"@font-face\{[^{}]*\}\n?", keep_face, css)

    # a face with no file has no business being offered by data-font either.
    # match on the family the block names, not on the slug: "Exo 2" is "exo2".
    def keep_pick(m):
        fam = re.search(r'--font:"([^"]+)"', m.group(0))
        return "" if fam and fam.group(1) in dropped else m.group(0)

    css = re.sub(r':root\[data-font="[^"]+"\]\{[^{}]*\}\n?', keep_pick, css)
    css = re.sub(r"\n{3,}", "\n\n", css)
    return css, sorted(dropped)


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


def check_tokens():
    """No presentation value may be written into a component."""
    import subprocess
    r = subprocess.run([sys.executable, os.path.join(ROOT, "tools", "check_tokens.py")])
    if r.returncode:
        sys.exit("hardcoded presentation values, see above")


def main():
    release = "--release" in sys.argv
    check = "--check" in sys.argv
    check_tokens()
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

    css, dropped = tokens_for_page()
    if check:
        try:
            with open(TOKENS_DST, encoding="utf-8") as f:
                on_disk = f.read()
        except OSError:
            on_disk = None
        if on_disk != css:
            sys.exit("worker/public/tokens.css is not what web/tokens.css generates.\n"
                     "Edit web/tokens.css, then run: python3 worker/build.py")
        print("tokens.css matches web/tokens.css")
    else:
        with open(TOKENS_DST, "w", encoding="utf-8", newline="\n") as f:
            f.write(css)
        print("tokens.css from web/tokens.css, without %s"
              % (", ".join(dropped) if dropped else "nothing"))
    if check:
        return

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
