#!/usr/bin/env python3
"""Assemble worker/public before a deploy.

    python3 worker/build.py

Copies Nit's rig in from web/ so the page and the dashboard cannot drift apart,
and turns the VERSION file into a script the page reads. Both outputs are
generated, not committed.
"""
import os
import shutil
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PUBLIC = os.path.join(ROOT, "worker", "public")


def main():
    with open(os.path.join(ROOT, "VERSION")) as f:
        version = f.read().strip()
    if not version:
        sys.exit("VERSION is empty")

    shutil.copyfile(os.path.join(ROOT, "web", "nit-core.js"),
                    os.path.join(PUBLIC, "nit-core.js"))
    with open(os.path.join(PUBLIC, "version.js"), "w", encoding="utf-8") as f:
        f.write('var NIT_VERSION = "%s";\n' % version.replace('"', ""))
    print("worker/public ready, version %s" % version)


if __name__ == "__main__":
    main()
