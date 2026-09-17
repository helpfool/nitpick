# Intel PresentMon

Nitpick reads frametimes using [Intel PresentMon](https://github.com/GameTechDev/PresentMon),
MIT licensed. `LICENSE.txt` next to this file is Intel's, copied unmodified.

## The executable

`PresentMon-2.5.1-x64.exe` is here, taken from
https://github.com/GameTechDev/PresentMon/releases

Nitpick picks up any file in this folder whose name starts with `PresentMon` and ends with `.exe`,
so upgrading is a matter of dropping the newer one in and deleting the old. If the folder has no
such file, the FRAMETIME tab says the tool is missing and points here.

## How Nitpick runs it

Unmodified, read-only, with these arguments:

    PresentMon-<version>-x64.exe
        --output_file frametimes.csv
        --no_console_stats
        --stop_existing_session
        --session_name Nitpick
        --terminate_on_proc_exit
        --process_name <game>.exe

No `--v1_metrics` or `--v2_metrics`: the default metric set is the one that carries both
`MsBetweenPresents` and `MsGPUBusy`, which is what the CPU-versus-GPU verdict needs.

Column names and meanings are from PresentMon's own documentation:
https://github.com/GameTechDev/PresentMon/blob/main/README-ConsoleApplication.md
