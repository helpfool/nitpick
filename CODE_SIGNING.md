# Code signing policy

Nitpick.exe is not signed yet. Windows may show "Windows protected your PC" or
"unrecognised app" the first time it is opened: click **More info**, then **Run
anyway**. The warning fades on its own as more people download the same file.

Nitpick will apply again to the SignPath Foundation's free code signing programme for
open source projects once it is better known. If accepted, every Windows release will
say: Free code signing provided by [SignPath.io](https://signpath.io), certificate by
[SignPath Foundation](https://signpath.org).

## Check your copy

Every release on the [Releases](https://github.com/helpfool/nitpick/releases) page lists
the SHA-256 of its `Nitpick.exe`. To check yours, open PowerShell where the file is and
run:

```
Get-FileHash .\Nitpick.exe
```

The long code it prints must match the one on GitHub exactly.

## What will be signed

Only `Nitpick.exe`, the one file people download. It is built from this repository by
[`.github/workflows/release.yml`](.github/workflows/release.yml) on GitHub's own
Windows runners, never on anyone's computer, and the same file is published on the
[Releases](https://github.com/helpfool/nitpick/releases) page with its SHA-256 and at
[helpfool.dev/nitpick](https://helpfool.dev/nitpick).

PresentMon, which Nitpick carries to measure frametimes, is Intel's own program and is
included as Intel publishes it.

## Team

Nitpick has one maintainer, [@helpfool](https://github.com/helpfool), who holds every
role:

- **Committers and reviewers:** [@helpfool](https://github.com/helpfool). Changes from
  anyone else arrive as pull requests and are reviewed before they are merged.
- **Approvers:** [@helpfool](https://github.com/helpfool). Every signing request is
  approved by hand.

Two-factor sign-in is required on GitHub and SignPath for every role.

## Privacy

Nitpick sends nothing about you anywhere. Its only connections are listed in the
[Privacy section of the README](README.md#privacy).
