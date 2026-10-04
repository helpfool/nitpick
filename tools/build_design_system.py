#!/usr/bin/env python3
"""Generate the standalone design system page at the repo root.

    python3 tools/build_design_system.py           # write design-system.html
    python3 tools/build_design_system.py --check   # fail if it is stale

One self-contained file. Everything the page needs is inlined - both
stylesheets, the script, the seven fonts and the icon, as data URIs - so it
opens by double clicking it with no server and no network.

It is generated, never edited. The sources are web/design-system.html,
web/design-system.js, web/tokens.css, web/style.css and web/fonts/.

A page opened from disk cannot read document.styleSheets, so the parse the
served page does at runtime is baked in here as window.BAKED. Every rendered
preview still reads the live CSS through getComputedStyle.
"""
import base64
import json
import os
import re
import subprocess
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
WEB = os.path.join(ROOT, "web")
OUT = os.path.join(ROOT, "design-system.html")

SOURCES = ["web/design-system.html", "web/design-system.js", "web/tokens.css", "web/style.css"]
# what the stamp is taken from. design-system.html is not among them, so committing
# a regenerated file never moves its own stamp.
STAMPED = SOURCES + ["web/fonts", "assets/icon.svg", "assets/logo.svg",
                     "tools/build_design_system.py"]


def stamp():
    """The commit that last touched a source, and its date."""
    try:
        out = subprocess.run(["git", "log", "-1", "--format=%h %cs", "--"] + STAMPED,
                             cwd=ROOT, capture_output=True, text=True, timeout=20)
        line = out.stdout.strip()
    except Exception:
        line = ""
    if not line:
        return "an unknown commit"
    sha, _, date = line.partition(" ")
    return "commit %s, %s" % (sha, date)


def read(*parts):
    with open(os.path.join(*parts), encoding="utf-8") as f:
        return f.read()


def data_uri(path, mime, b64=True):
    with open(path, "rb") as f:
        raw = f.read()
    if b64:
        return "data:%s;base64,%s" % (mime, base64.b64encode(raw).decode("ascii"))
    import urllib.parse
    # text is inlined as LF whatever the checkout wrote, so every machine builds the same page
    return "data:%s,%s" % (mime, urllib.parse.quote(raw.decode("utf-8").replace("\r\n", "\n"), safe=""))


def inline_fonts(css):
    """Every url("fonts/x.woff2") becomes the file itself."""
    def sub(m):
        name = m.group(1)
        return 'url("%s")' % data_uri(os.path.join(WEB, "fonts", name), "font/woff2")
    css, n = re.subn(r'url\("fonts/([^"]+)"\)', sub, css)
    if 'url("fonts/' in css:
        sys.exit("build_design_system: a font url survived inlining")
    return css, n


def inline_assets(css):
    """style.css points at logo.svg; the standalone file carries it."""
    def sub(m):
        return 'url("%s")' % data_uri(os.path.join(ROOT, "assets", m.group(1)),
                                      "image/svg+xml", b64=False)
    return re.sub(r'url\("([a-z-]+\.svg)"\)', sub, css)


# ---- the parse the served page does through document.styleSheets ----

DECL = re.compile(r"(--[A-Za-z0-9-]+)\s*:\s*([^;}]*)")
VARUSE = re.compile(r"var\(\s*(--[\w-]+)")


def blocks(css):
    """(selector, body) for every rule, with @supports groups marked."""
    out = []
    depth_stack = []
    i = 0
    while i < len(css):
        j = css.find("{", i)
        if j < 0:
            break
        sel = css[i:j].strip()
        # find the matching close brace
        depth, k = 1, j + 1
        while k < len(css) and depth:
            if css[k] == "{":
                depth += 1
            elif css[k] == "}":
                depth -= 1
            k += 1
        body = css[j + 1:k - 1]
        if sel.startswith("@keyframes"):
            pass                      # keyframe steps are not selectors
        elif sel.startswith("@"):
            for s, b, _ in blocks(body):
                out.append((s, b, True))
        elif sel:
            out.append((sel, body, False))
        i = k
    return out


def strip_comments(css):
    return re.sub(r"/\*.*?\*/", "", css, flags=re.S)


def parse_tokens(css):
    """declared, base (the plain :root values) and the data-font ids."""
    css = strip_comments(css)
    sheet = {"declared": {}, "base": {}, "fonts": []}
    for sel, body, in_supports in blocks(css):
        names = []
        for m in DECL.finditer(body):
            names.append((m.group(1), m.group(2).strip()))
            sheet["declared"][m.group(1)] = True
            if not in_supports and re.search(r"(^|,)\s*:root\s*(,|$)", sel):
                sheet["base"][m.group(1)] = m.group(2).strip()
        m = re.search(r'\[data-font="([^"]+)"\]', sel)
        if m and m.group(1) not in sheet["fonts"] and any(n == "--font" for n, _ in names):
            sheet["fonts"].append(m.group(1))
    return sheet


def parse_rules(css):
    """Every selector in style.css with the tokens its declarations read."""
    css = strip_comments(css)
    out = []
    for sel, body, _ in blocks(css):
        out.append({"sel": " ".join(sel.split()),
                    "toks": sorted(set(VARUSE.findall(body)))})
    return out


def generate():
    html = read(WEB, "design-system.html")
    tokens, nfonts = inline_fonts(read(WEB, "tokens.css"))
    style = inline_assets(read(WEB, "style.css"))
    js = read(WEB, "design-system.js")

    baked = {"sheet": parse_tokens(read(WEB, "tokens.css")),
             "rules": parse_rules(read(WEB, "style.css"))}
    blob = json.dumps(baked, separators=(",", ":")).replace("</", "<\\/")

    icon = data_uri(os.path.join(ROOT, "assets", "icon.svg"), "image/svg+xml", b64=False)
    html = html.replace('<link rel="icon" href="icon.svg">',
                        '<link rel="icon" href="%s">' % icon)
    html = html.replace('<link rel="stylesheet" href="tokens.css">',
                        "<style>\n%s\n</style>" % tokens)
    html = html.replace('<link rel="stylesheet" href="style.css">',
                        "<style>\n%s\n</style>" % style)
    html = html.replace('<script src="design-system.js"></script>',
                        "<script>window.BAKED=%s;</script>\n<script>\n%s\n</script>"
                        % (blob, js.replace("</script", "<\\/script")))
    built = stamp()
    html = html.replace("<!--BUILT-->",
                        "Generated by tools/build_design_system.py from " + built
                        + ". Not edited by hand.")
    note = ("<!-- Generated by tools/build_design_system.py from "
            + ", ".join(SOURCES) + " at " + built + ". Do not edit. -->\n")
    return note + html, nfonts, len(baked["sheet"]["declared"]), len(baked["rules"])


def main():
    out, nfonts, ntok, nrules = generate()
    if "--check" in sys.argv:
        try:
            on_disk = read(OUT)
        except OSError:
            on_disk = None
        if on_disk != out:
            sys.exit("design-system.html is not what its sources generate.\n"
                     "Run: python3 tools/build_design_system.py")
        print("design-system.html matches its sources")
        return
    with open(OUT, "w", encoding="utf-8", newline="\n") as f:
        f.write(out)
    print("wrote %s (%d bytes) - %d fonts, %d tokens, %d style rules inlined"
          % (os.path.relpath(OUT, ROOT), len(out.encode("utf-8")), nfonts, ntok, nrules))


if __name__ == "__main__":
    main()
