#!/usr/bin/env python3
"""Fail if a presentation value is written into a component instead of a token.

    python3 tools/check_tokens.py

Scans CSS in web/ and worker/ - stylesheets, <style> blocks and inline
style="..." attributes built in JS - for raw hex colours, corner radii,
transition durations, easing curves, spacing and border widths. Every one of
those lives in web/tokens.css; a component names the token.

It also checks the inverted text pair, which is the one place in tokens.css
where a scale value is written twice: each theme's --invTxt / --invMute must
still equal the other theme's steps 12 and 11.

Exemptions are marked in the source, not listed here, so they cannot drift:

    ... ;}   /* raw-ok: why */          one line
    /* raw-ok:start why */ ... /* raw-ok:end */   a block
"""
import os
import re
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

# Canvas and SVG geometry is not CSS. nit-core.js is the curvature source of
# truth; the rest draw Nit and the graphs pixel by pixel. flags.js is the
# countries' own flags, drawn in their own colours.
SKIP = {"nit-core.js", "robot.js", "nit-say.js", "catalog.js", "flags.js"}
DIRS = ("web", "worker")
EXTS = (".css", ".js", ".html")

SPACING = {"4", "8", "16", "24", "32", "48", "64"}
BORDERW = {"1": "--bw-1", "2": "--bw-2"}
RADIUS = {"4": "--r-xs", "6": "--r-sm", "10": "--r-md", "16": "--r-lg",
          "999": "--r-pill", "7": "--r-xs", "11": "--r-sm", "18": "--r-md",
          "29": "--r-lg"}
DURATION = {"120ms": "--dur-state", "240ms": "--dur-move", "839ms": "--dur-data",
            ".12s": "--dur-state", "0.12s": "--dur-state",
            ".24s": "--dur-move", "0.24s": "--dur-move"}

# A declaration and its value, in a stylesheet or an inline style attribute.
DECL = re.compile(r"\b([a-z-]+)\s*:\s*([^;{}\n\"']*)")
PX = re.compile(r"(?<![\w.\-])(\d+(?:\.\d+)?)px")
PCT = re.compile(r"(?<![\w.\-])(\d+(?:\.\d+)?)%")
HEX = re.compile(r"(?<![&\w])#([0-9a-fA-F]{3,8})\b")
TIME = re.compile(r"(?<![\w.])(-?\d*\.?\d+)(ms|s)\b")
CURVE = re.compile(r"(?<![\w-])(cubic-bezier\([^)]*\)|ease-in-out|ease-in|ease-out|ease|linear|step-(?:start|end)|steps\([^)]*\))(?![\w-])")

SPACE_PROPS = re.compile(r"^(padding|margin|gap|row-gap|column-gap)(-(top|right|bottom|left|inline|block)(-(start|end))?)?$")
BORDER_PROPS = re.compile(r"^(border|border-(top|right|bottom|left|inline|block)(-(start|end))?|outline)(-width)?$")
NO_TOKEN = {
    "spacing": "off the 8px grid, equally near two rungs - see Spacing in DESIGN.md",
    "duration": "not one of --dur-state, --dur-move, --dur-data",
    "corner radius": "not a rung of the radius ladder",
    "border width": "border widths are 1px and 2px only",
    "hex colour": "colour comes from a step in web/tokens.css, never a literal",
}

MOTION_PROPS = re.compile(r"^(transition|animation)(-(duration|delay|timing-function))?$")


def rung(value, table):
    return table.get(value)


def nearest_rung(value):
    """The rung an off-grid spacing value should have been, or '' if it is a tie."""
    try:
        v = float(value)
    except ValueError:
        return ""
    rungs = sorted(int(r) for r in SPACING)
    best = sorted(rungs, key=lambda r: (abs(r - v), r))
    if len(best) > 1 and abs(best[0] - v) == abs(best[1] - v):
        return ""
    return "--sp-%d" % best[0]


def scan_line(path, no, line, out):
    """Every finding on one line: (file, line, value, what, token or '')."""
    def add(value, what, token=""):
        out.append((path, no, value, what, token))

    for m in DECL.finditer(line):
        prop, val = m.group(1), m.group(2)

        if SPACE_PROPS.match(prop):
            for px in PX.finditer(val):
                v = px.group(1)
                add(px.group(0), "spacing",
                    "--sp-" + v if v in SPACING else nearest_rung(v))

        elif BORDER_PROPS.match(prop):
            for px in PX.finditer(val):
                add(px.group(0), "border width", rung(px.group(1), BORDERW) or "")

        elif prop == "border-radius" or prop.startswith("border-") and prop.endswith("-radius"):
            for px in PX.finditer(val):
                add(px.group(0), "corner radius", rung(px.group(1), RADIUS) or "")
            for pc in PCT.finditer(val):
                if pc.group(1) == "50":
                    add(pc.group(0), "corner radius", "--r-circle")

        elif MOTION_PROPS.match(prop):
            for t in TIME.finditer(val):
                add(t.group(0), "duration", DURATION.get(t.group(0), ""))
            for c in CURVE.finditer(val):
                add(c.group(1), "easing", "--ease")

    for h in HEX.finditer(line):
        add("#" + h.group(1), "hex colour", "")


def check():
    findings = []
    for d in DIRS:
        for base, _, names in os.walk(os.path.join(ROOT, d)):
            for n in sorted(names):
                if not n.endswith(EXTS) or n in SKIP:
                    continue
                full = os.path.join(base, n)
                rel = os.path.relpath(full, ROOT)
                if rel.replace(os.sep, "/") in ("web/tokens.css", "worker/public/tokens.css"):
                    continue          # the definition layer is where values live
                if rel.replace(os.sep, "/") == "worker/public/design-system.html":
                    continue          # generated: it inlines the definition layer
                with open(full, encoding="utf-8") as f:
                    lines = f.read().split("\n")
                skip = False
                for i, line in enumerate(lines):
                    if "raw-ok:start" in line:
                        skip = True
                    if "raw-ok:end" in line:
                        skip = False
                        continue
                    if skip or "raw-ok:" in line:
                        continue
                    scan_line(rel, i + 1, line, findings)
    return findings


# --invTxt / --invMute name the OTHER theme's step, so CSS cannot reach them
# through var(). These are the only duplicated values in tokens.css.
INVERTED = {"--invTxt": "--slate-12", "--invMute": "--slate-11"}
BLOCK = re.compile(r"([^{}]*)\{([^{}]*)\}", re.S)
COMMENT = re.compile(r"/\*.*?\*/", re.S)


def blocks(css):
    """(selector, {token: value}) for every rule in the file."""
    out = []
    for m in BLOCK.finditer(COMMENT.sub("", css)):
        decls = {}
        for d in m.group(2).split(";"):
            name, _, value = d.partition(":")
            name = name.strip()
            if name.startswith("--"):
                decls[name] = value.strip()
        out.append((" ".join(m.group(1).split()), decls))
    return out


def inverted():
    """Findings where an inverted token no longer matches the other theme."""
    with open(os.path.join(ROOT, "web", "tokens.css"), encoding="utf-8") as f:
        rules = blocks(f.read())
    scale, inv = {}, {}
    for sel, decls in rules:
        light = "light" in sel
        for name, value in decls.items():
            if name in ("--slate-12", "--slate-11") and value.startswith("#"):
                scale[(light, name)] = value
            if name in INVERTED and value.startswith("#"):
                inv[(light, name)] = value
    out = []
    themes = sorted({light for light, _ in scale})
    if len(themes) < 2:
        return out                # one theme: nothing to invert against
    for name, step in INVERTED.items():
        for light in (False, True):
            want = scale.get((not light, step))
            got = inv.get((light, name))
            if want is None or got is None:
                out.append("%s is missing from the %s theme, or %s is not a hex there"
                           % (name, "light" if light else "dark", step))
            elif want != got:
                out.append("%s is %s in the %s theme; %s of the other theme is %s"
                           % (name, got, "light" if light else "dark", step, want))
    return out


def main():
    stale = inverted()
    if stale:
        print("The inverted text pair has drifted from the scale.\n")
        for line in stale:
            print("  web/tokens.css  " + line)
        print("\nSee 'Text on a primary fill' in DESIGN.md.")
        return 1
    findings = check()
    if not findings:
        print("no raw presentation values in web/ or worker/, "
              "and the inverted pair matches the scale")
        return 0
    print("Raw presentation values found. These belong in web/tokens.css.\n")
    for path, no, value, what, token in findings:
        fix = "  ->  use var(%s)" % token if token else "  ->  %s" % NO_TOKEN.get(what, "no token for this value")
        print("  %s:%d  %s  %s%s" % (path, no, what, value, fix))
    print("\n%d value(s). Mark a deliberate exception with /* raw-ok: why */ on "
          "the line, or /* raw-ok:start why */ ... /* raw-ok:end */ around a block."
          % len(findings))
    return 1


if __name__ == "__main__":
    sys.exit(main())
