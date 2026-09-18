#!/usr/bin/env python3
"""Assemble worker/public before a deploy.

    python3 worker/build.py

Copies Nit's rig and the logo in from the rest of the repo so the page cannot
drift from the app, and writes the real version and executable size out as a
script the page reads. Everything it writes is generated, not committed.
"""
import os
import shutil
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PUBLIC = os.path.join(ROOT, "worker", "public")
COPY = [("web", "nit-core.js"), ("assets", "logo.svg"), ("assets", "icon.svg")]


def human(n):
    return "%.1f MB" % (n / 1048576.0) if n >= 1048576 else "%d KB" % round(n / 1024.0)


def main():
    with open(os.path.join(ROOT, "VERSION")) as f:
        version = f.read().strip()
    if not version:
        sys.exit("VERSION is empty")

    for folder, name in COPY:
        shutil.copyfile(os.path.join(ROOT, folder, name), os.path.join(PUBLIC, name))

    # the real size, off the real file, when the build has put one here
    exe = os.path.join(PUBLIC, "Nitpick.exe")
    size = human(os.path.getsize(exe)) if os.path.isfile(exe) else ""
    with open(os.path.join(PUBLIC, "version.js"), "w", encoding="utf-8") as f:
        f.write('var NIT_VERSION = "%s";\n' % version.replace('"', ""))
        f.write('var NIT_SIZE = "%s";\n' % size)
    print("worker/public ready, version %s, size %s" % (version, size or "unknown"))


if __name__ == "__main__":
    main()
