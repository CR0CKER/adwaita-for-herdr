#!/usr/bin/env bash
# Install Adwaita for Herdr into the Herdr app's config folder.
# Herdr hot-reloads, so the running window follows within a second.
#
#   scripts/install.sh            # link themes, layout and mods; set theme + fonts
#   scripts/install.sh --copy     # copy instead of symlinking (for a release install)
#   scripts/install.sh --remove   # remove our files and settings keys; switch back to "main"
set -euo pipefail

REPO="$(cd "$(dirname "$0")/.." && pwd)"
HOME_DIR="${HERDR_APP_HOME:-$HOME/.config/herdr-app}"
MODE=link
case "${1:-}" in --copy) MODE=copy ;; --remove) MODE=remove ;; "") ;; *) echo "unknown option $1" >&2; exit 2 ;; esac

[ -d "$HOME_DIR" ] || { echo "no Herdr config at $HOME_DIR (start Herdr once)" >&2; exit 1; }

# What we own in the Herdr folder: themes/adwaita-*.json, layouts/adwaita.*, mods/adwaita-*.
items() {
  for f in "$REPO"/themes/adwaita-*.json; do echo "themes/$(basename "$f")"; done
  for f in "$REPO"/layouts/adwaita.*; do [ -e "$f" ] && echo "layouts/$(basename "$f")"; done
  for d in "$REPO"/mods/adwaita-*/; do [ -d "$d" ] && echo "mods/$(basename "$d")"; done
  return 0
}

# Keys we set in settings.json. ui_font/font follow GNOME's interface and monospace fonts.
settings() {
  python3 -I - "$HOME_DIR/settings.json" "$1" <<'PY'
import json, sys
path, mode = sys.argv[1], sys.argv[2]
ours = {"theme": {"light": "adwaita-light", "dark": "adwaita-dark"},
        "ui_font": "Adwaita Sans", "font": "Adwaita Mono"}
with open(path) as f:
    s = json.load(f)
for k, v in ours.items():
    if mode == "set":
        s[k] = v
    elif s.get(k) == v:
        del s[k]
with open(path + ".tmp", "w") as f:
    json.dump(s, f, indent=2)
    f.write("\n")
import os; os.replace(path + ".tmp", path)
PY
}

if [ "$MODE" = remove ]; then
  command -v herdr-app >/dev/null && herdr-app do layout.switch '{"name":"main"}' >/dev/null 2>&1 || true
  items | while read -r rel; do rm -rf -- "${HOME_DIR:?}/$rel"; echo "removed $rel"; done
  settings unset
  echo "Adwaita for Herdr removed."
  exit 0
fi

items | while read -r rel; do
  dest="$HOME_DIR/$rel"
  mkdir -p "$(dirname "$dest")"
  rm -rf -- "$dest"
  if [ "$MODE" = copy ]; then cp -r "$REPO/$rel" "$dest"; else ln -s "$REPO/$rel" "$dest"; fi
  echo "$MODE $rel"
done
settings set
sleep 1
for e in "$HOME_DIR"/*.error "$HOME_DIR"/layouts/*.error; do
  [ -e "$e" ] && { echo "Herdr reported a problem in $e:" >&2; cat "$e" >&2; exit 1; }
done
echo "Adwaita for Herdr installed."
