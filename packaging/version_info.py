#!/usr/bin/env python3
"""Write the Windows version resource PyInstaller stamps into Nitpick.exe.

    python packaging/version_info.py 1.2.0 version.txt

Nitpick is the product and the company. No person is named anywhere in it.
"""
import sys

TEMPLATE = """VSVersionInfo(
  ffi=FixedFileInfo(
    filevers=(%(a)d, %(b)d, %(c)d, 0),
    prodvers=(%(a)d, %(b)d, %(c)d, 0),
    mask=0x3f, flags=0x0, OS=0x40004, fileType=0x1, subtype=0x0,
    date=(0, 0)
  ),
  kids=[
    StringFileInfo([
      StringTable('040904B0', [
        StringStruct('CompanyName', 'Nitpick'),
        StringStruct('FileDescription', 'Nitpick'),
        StringStruct('FileVersion', '%(v)s'),
        StringStruct('InternalName', 'Nitpick'),
        StringStruct('LegalCopyright', 'Nitpick'),
        StringStruct('OriginalFilename', 'Nitpick.exe'),
        StringStruct('ProductName', 'Nitpick'),
        StringStruct('ProductVersion', '%(v)s')])
    ]),
    VarFileInfo([VarStruct('Translation', [1033, 1200])])
  ]
)
"""


def main():
    version = (sys.argv[1] if len(sys.argv) > 1 else "0.0.0").lstrip("vV")
    out = sys.argv[2] if len(sys.argv) > 2 else "version.txt"
    parts = [int(x) for x in (version.split("-")[0].split(".") + ["0", "0", "0"])[:3]]
    with open(out, "w", encoding="utf-8") as f:
        f.write(TEMPLATE % {"a": parts[0], "b": parts[1], "c": parts[2], "v": version})
    print("wrote %s for version %s" % (out, version))


if __name__ == "__main__":
    main()
