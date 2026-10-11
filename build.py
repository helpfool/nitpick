#!/usr/bin/env python3
"""
Build the standalone single-file version.

    python3 build.py

Inlines the stylesheet, every script and the shared logo back into
web/index.html, base64 encodes the result and writes dist/nitpick.py - one
file, no web folder, behaving exactly like the split version.
"""

import base64
import os
import re
import sys
import textwrap
import urllib.parse

HERE = os.path.dirname(os.path.abspath(__file__))
WEB = os.path.join(HERE, "web")
IMG = os.path.join(WEB, "img", "planets")
SND = os.path.join(WEB, "sounds")
SKN = os.path.join(HERE, "assets", "skins")
DIST = os.path.join(HERE, "dist")

TOKENS_TAG = '<link rel="stylesheet" href="tokens.css">\n'
CSS_TAG = '<link rel="stylesheet" href="style.css">\n'
JS_FILES = ("nit-shape.js", "nit-core.js", "nit-eyes.js", "catalog.js", "motion.js", "burn.js", "app.js", "export.js", "flags.js", "welcome.js", "speed.js", "rough.js", "skins.js")
JS_TAGS = "".join('<script src="%s"></script>\n' % f for f in JS_FILES)


def read(*parts):
    with open(os.path.join(*parts), encoding="utf-8") as f:
        return f.read()


def data_uri(name):
    """The shared logo, inline, since the single file serves nothing else."""
    svg = read(HERE, "assets", name)
    return "data:image/svg+xml," + urllib.parse.quote(svg, safe="")


def font_uri(name):
    """The typeface, inline, for the same reason."""
    with open(os.path.join(WEB, "fonts", name), "rb") as f:
        return "data:font/woff2;base64," + base64.b64encode(f.read()).decode("ascii")


def img_uri(name):
    with open(os.path.join(IMG, name), "rb") as f:
        return "data:image/webp;base64," + base64.b64encode(f.read()).decode("ascii")


def skin_uri(rel):
    with open(os.path.join(SKN, rel), "rb") as f:
        return "data:image/webp;base64," + base64.b64encode(f.read()).decode("ascii")


def snd_uri(name):
    with open(os.path.join(SND, name), "rb") as f:
        return "data:audio/ogg;base64," + base64.b64encode(f.read()).decode("ascii")


def bundle():
    """Every web file as one HTML document."""
    html = read(WEB, "index.html")
    for tag in (TOKENS_TAG, CSS_TAG, JS_TAGS):
        if html.count(tag) != 1:
            sys.exit("build: web/index.html must contain exactly one %r" % tag)
    css = read(WEB, "style.css").replace('url("logo.svg")', 'url("%s")' % data_uri("logo.svg"))
    # the faces live in tokens.css; inline whatever is in web/fonts, by name
    tokens = read(WEB, "tokens.css")
    # the download page's face is not the app's to carry
    tokens = re.sub(r"/\* page-only:.*?\*/\s*@font-face\{[^{}]*\}\s*", "", tokens, flags=re.S)
    for f in sorted(os.listdir(os.path.join(WEB, "fonts"))):
        if f.endswith(".woff2"):
            tokens = tokens.replace('url("fonts/%s")' % f, 'url("%s")' % font_uri(f))
    if 'url("fonts/' in tokens:
        sys.exit("build: a font in tokens.css is missing from web/fonts")
    html = html.replace(TOKENS_TAG, "<style>\n" + tokens + "</style>\n")
    html = html.replace(CSS_TAG, "<style>\n" + css + "</style>\n")
    html = html.replace('href="icon.svg"', 'href="%s"' % data_uri("icon.svg"))
    # one script tag each, not one big one: concatenating them hoists every
    # function declaration ahead of the vars in the file before it, which the
    # split version never does
    js = "".join("<script>\n" + read(WEB, f) + "</script>\n" for f in JS_FILES)
    # the welcome's pictures, inline, by name
    pics = sorted(f for f in os.listdir(IMG) if f.endswith(".webp"))
    js = "<script>\nvar PLANETURI = {%s};\n</script>\n" % ",".join(
        '"%s":"%s"' % (f[:-5], img_uri(f)) for f in pics) + js
    # the characters and their backgrounds, inline, by the path they are asked for
    skins = sorted(f for f in os.listdir(SKN) if f.endswith(".webp"))
    skins += sorted("backgrounds/" + f for f in os.listdir(os.path.join(SKN, "backgrounds")) if f.endswith(".webp"))
    js = "<script>\nvar SKINURI = {%s};\n</script>\n" % ",".join(
        '"%s":"%s"' % (f[:-5], skin_uri(f)) for f in skins) + js
    # the interface sounds, inline, by name
    snds = sorted(f for f in os.listdir(SND) if f.endswith(".ogg"))
    js = "<script>\nvar SOUNDURI = {%s};\n</script>\n" % ",".join(
        '"%s":"%s"' % (f[:-4], snd_uri(f)) for f in snds) + js
    return html.replace(JS_TAGS, js)


def swap(src, name, replacement):
    """Replace a `# --- name ... --- ... # --- end name ---` region in the engine."""
    pat = re.compile(r"^# --- %s .*?^# --- end %s ---\n" % (name, name), re.S | re.M)
    if len(pat.findall(src)) != 1:
        sys.exit("build: could not find the '%s' region in nitpick.py" % name)
    return pat.sub(lambda m: replacement, src, count=1)


def swap_indented(src, name, replacement):
    """Same, for a region nested inside a method."""
    pat = re.compile(r"^(\s*)# --- %s .*?^\s*# --- end %s ---\n" % (name, name), re.S | re.M)
    m = pat.search(src)
    if not m or len(pat.findall(src)) != 1:
        sys.exit("build: could not find the '%s' region in nitpick.py" % name)
    return pat.sub(lambda mm: textwrap.indent(replacement, mm.group(1)), src, count=1)


def check_tokens():
    """No presentation value may be written into a component."""
    import subprocess
    r = subprocess.run([sys.executable, os.path.join(HERE, "tools", "check_tokens.py")])
    if r.returncode:
        sys.exit("build: hardcoded presentation values, see above")


def main():
    check_tokens()
    ui = bundle()
    b64 = base64.b64encode(ui.encode("utf-8")).decode("ascii")
    chunks = "\n".join('    "%s"' % b64[i:i + 100] for i in range(0, len(b64), 100))

    src = read(HERE, "nitpick.py")
    ver = read(HERE, "VERSION").strip()
    tag = "VERSION = _my_version()"
    if tag not in src:
        sys.exit("build: could not find the version line in nitpick.py")
    src = src.replace(tag, 'VERSION = "%s"' % ver, 1)   # no VERSION file beside one file

    anchor = "import hashlib, json, os,"
    if anchor not in src:
        sys.exit("build: the engine's import line moved; update this replacement")
    src = src.replace(anchor, "import base64, " + anchor[len("import "):], 1)
    # ASSETS stays defined, empty: one file has no assets folder, and the window
    # asks for its icon there.
    src = swap(src, "static files",
               "ASSETS = \"\"\n\nUI_B64 = (\n%s\n)\n\nUI = base64.b64decode(UI_B64).decode(\"utf-8\")\n" % chunks)
    src = swap_indented(src, "serve static",
                        'if p == "/":\n    return self.send(UI, "text/html; charset=utf-8")\n')

    os.makedirs(DIST, exist_ok=True)
    out = os.path.join(DIST, "nitpick.py")
    with open(out, "w", encoding="utf-8", newline="\n") as f:
        f.write(src)
    os.chmod(out, 0o755)

    print("wrote %s  (%d bytes, UI %d bytes)" % (out, len(src.encode()), len(ui.encode())))


if __name__ == "__main__":
    main()
