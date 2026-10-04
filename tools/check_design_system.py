#!/usr/bin/env python3
"""Fail if the design system page has fallen behind web/tokens.css.

    python3 tools/check_design_system.py

Two things are checked:

1. Coverage. Every token declared in web/tokens.css must be named somewhere in
   web/design-system.html or web/design-system.js, so the page can show it. The page
   also checks itself at runtime and prints anything it could not place.
2. The step jobs. The Colour section quotes the Job column of the Gray, Cyan,
   Blue, Gold and Crimson tables in DESIGN.md; the quotes must still match.
"""
import os
import re
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
TOKENS = os.path.join(ROOT, "web", "tokens.css")
PAGE = [os.path.join(ROOT, "web", "design-system.html"),
        os.path.join(ROOT, "web", "design-system.js")]
DESIGN = os.path.join(ROOT, "DESIGN.md")

DECL = re.compile(r"(--[A-Za-z0-9-]+)\s*:")
USE = re.compile(r"var\(\s*(--[A-Za-z0-9-]+)")
NAME = re.compile(r"--[A-Za-z0-9-]+")
# a token built from a slug the page loops over, e.g. --t-body-size
BUILT = re.compile(r"^--(t)-(.+)-(size|weight|line|track)$")


def read(path):
    with open(path, encoding="utf-8") as f:
        return f.read()


def declared():
    """Token names web/tokens.css defines, minus the ones it only reads."""
    css = read(TOKENS)
    used = set(USE.findall(css))
    out = set()
    for m in DECL.finditer(css):
        out.add(m.group(1))
    return out - (used - out)


def shown():
    """Token names the page can name: written out, or built from a slug."""
    text = "\n".join(read(p) for p in PAGE)
    names = set(NAME.findall(text))
    slugs = set(re.findall(r'\["([a-z0-9-]+)",\s*"[^"]+",\s*"', text))
    for s in slugs:
        for part in ("size", "weight", "line", "track"):
            names.add("--t-%s-%s" % (s, part))
    # the scales the Colour section loops over
    for m in re.finditer(r'\["([a-z]+)",\s*"[A-Z][a-z]+",\s*"[^"]+",\s*\[([\d,\s]+)\]', text):
        for step in m.group(2).replace(" ", "").split(","):
            if step:
                names.add("--%s-%s" % (m.group(1), step))
    # the sets the page enumerates out of the stylesheet by pattern
    for pat, src in ((r"^--sp-\d+$", "spacing"), (r"^--bw-\d+$", "border"),
                     (r"^--dur-", "motion")):
        for t in declared():
            if re.match(pat, t):
                names.add(t)
    return names


def jobs_match():
    """The Job column of every colour table in DESIGN.md, against the page."""
    md = read(DESIGN)
    quoted = dict(re.findall(r'"([a-z]+-\d+)"\s*:\s*"([^"]*)"', read(PAGE[1])))
    bad = []
    for scale in ("gray", "cyan", "blue", "gold", "crimson"):
        head = re.search(r"### %s[^\n]*\n+((?:\|.*\n)+)" % scale.capitalize(), md)
        if not head:
            bad.append("no %s table in DESIGN.md" % scale)
            continue
        for line in head.group(1).split("\n"):
            cells = [c.strip() for c in line.split("|")[1:-1]]
            if len(cells) < 2 or not cells[0].isdigit():
                continue
            key, job = "%s-%s" % (scale, cells[0]), cells[1]
            if key not in quoted:
                bad.append("%s has no job quoted on the page" % key)
            elif quoted[key] != job:
                bad.append("%s reads %r, DESIGN.md says %r" % (key, quoted[key], job))
    return bad


def main():
    miss = sorted(declared() - shown())
    bad = jobs_match()
    if not miss and not bad:
        print("design system page covers all %d tokens, and the step jobs match DESIGN.md"
              % len(declared()))
        return 0
    if miss:
        print("web/tokens.css declares tokens the design system page never names:\n")
        for t in miss:
            print("  %s" % t)
        print("\nAdd each to a section in web/design-system.js, or to a list it loops over.")
    if bad:
        print("\nThe Colour section no longer quotes DESIGN.md:\n")
        for b in bad:
            print("  %s" % b)
    return 1


if __name__ == "__main__":
    sys.exit(main())
