#!/bin/bash
# Nitpick dev launcher for macOS. Double-click it: Terminal opens, the repo
# pulls, and the app starts from source. Never a published build.
#
# Terminal starts a .command in your home folder, not this one, so the first
# thing it does is move here.

cd "$(dirname "$0")" || { echo "Could not find Nitpick's folder."; exit 1; }

say() { printf '\n%s\n\n' "$1"; }
wait_then_quit() { printf 'Press return to close this window. '; read -r _; exit "$1"; }

printf '\nNitpick, from source\n%s\n\n' "$(pwd)"

if [ ! -f nitpick.py ]; then
  say "nitpick.py is not here. Keep this launcher in the same folder as it."
  wait_then_quit 1
fi

# ---- latest code ----
if ! command -v git >/dev/null 2>&1; then
  echo "Git is not installed, so this cannot pull. Running the code as it is."
elif [ ! -d .git ]; then
  echo "This folder is not a git checkout, so there is nothing to pull."
else
  branch=$(git rev-parse --abbrev-ref HEAD 2>/dev/null)
  echo "Pulling the latest ${branch:-code}..."
  # --ff-only so a pull can never quietly merge or leave a conflict behind.
  # Held in a variable, not piped: a pipe would report sed's exit code, not git's.
  out=$(git pull --ff-only 2>&1); pulled=$?
  if [ "$pulled" -eq 0 ]; then
    printf '%s\n' "$out" | sed 's/^/  /'
    echo "  now at $(git log --oneline -1)"
  else
    echo
    echo "  The pull did not work, so you are running the code already on this"
    echo "  Mac, which may be behind GitHub. Usually that means local changes,"
    echo "  a branch that has moved apart from the remote, or no network."
    echo
    printf '%s\n' "$out" | sed 's/^/  git: /'
  fi
fi

# ---- python ----
# On a Mac with no developer tools, python3 exists but only to pop a dialog,
# so run it rather than trusting that it is there.
if ! python3 --version >/dev/null 2>&1; then
  say "Python 3 is not working on this Mac.
Install it from python.org, or run  xcode-select --install  and try again."
  wait_then_quit 1
fi

echo
echo "$(python3 --version 2>&1)"
echo "Starting Nitpick. Close the dashboard window, or press Ctrl+C here, to stop."
echo

python3 nitpick.py
code=$?
[ "$code" -ne 0 ] && wait_then_quit "$code"
exit 0
