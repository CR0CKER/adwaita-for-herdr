#!/usr/bin/env bash
# Install Adwaita for Herdr into the Herdr app's config folder.
# Herdr hot-reloads, so the running window follows within a second.
#
#   scripts/install.sh            # copy themes, layout and mods; add keys; switch layout
#   scripts/install.sh --remove   # remove our files and settings keys; switch back to "main"
#
# Copies, not symlinks: Herdr's file watcher doesn't follow symlinks, so a linked mod
# only reloads when the window restarts. Rerun this after every edit (it's quick).
set -euo pipefail

REPO="$(cd "$(dirname "$0")/.." && pwd)"
HOME_DIR="${HERDR_APP_HOME:-$HOME/.config/herdr-app}"
MODE=copy
case "${1:-}" in --remove) MODE=remove ;; "") ;; *) echo "unknown option $1" >&2; exit 2 ;; esac

[ -d "$HOME_DIR" ] || { echo "no Herdr config at $HOME_DIR (start Herdr once)" >&2; exit 1; }

# What we own in the Herdr folder: themes/Adwaita-*.json, layouts/Adwaita.*, mods/adwaita-*.
items() {
  for f in "$REPO"/themes/Adwaita-*.json; do echo "themes/$(basename "$f")"; done
  for f in "$REPO"/layouts/Adwaita.*; do [ -e "$f" ] && echo "layouts/$(basename "$f")"; done
  for d in "$REPO"/mods/adwaita-*/; do [ -d "$d" ] && echo "mods/$(basename "$d")"; done
  return 0
}

# Keys older versions set in settings.json (the layout carries them now); only removed, and only
# when they still hold our values.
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

# keys.json (this repo's): Ctrl+Q quits, as in GNOME apps, and the Preferences/picker/help keys open
# the theme's copies; only while the Adwaita layout is shown. (Any edit makes
# keys.json the person's own: Herdr stops adding new default shortcuts to it.)
keys() {
  python3 -I - "$HOME_DIR/keys.json" "$1" "$REPO/keys.json" <<'PY'
import json, os, sys
path, mode, ours_path = sys.argv[1:4]
try:
    with open(path) as f: k = json.load(f)
except FileNotFoundError:
    k = {}
with open(ours_path) as f: ours = json.load(f)   # this repo's keys.json: {section: {key: action}}
for section, keys in ours.items():
    sec = k.setdefault(section, {})
    for key, action in keys.items():
        if mode == "set": sec[key] = action
        elif sec.get(key) == action: del sec[key]
    if not sec: k.pop(section)
with open(path + ".tmp", "w") as f:
    json.dump(k, f, indent=2); f.write("\n")
os.replace(path + ".tmp", path)
PY
}

if [ "$MODE" = remove ]; then
  command -v herdr-app >/dev/null && herdr-app 'do' layout.switch '{"name":"main"}' >/dev/null 2>&1 || true
  items | while read -r rel; do rm -rf -- "${HOME_DIR:?}/$rel"; echo "removed $rel"; done
  settings unset
  keys unset
  echo "Adwaita for Herdr removed."
  exit 0
fi

items | while read -r rel; do
  dest="$HOME_DIR/$rel"
  mkdir -p "$(dirname "$dest")"
  rm -rf -- "$dest"
  cp -r "$REPO/$rel" "$dest"
  rm -f -- "$dest"/gpui-kit.d.ts "$dest"/herdr.d.ts 2>/dev/null || true
  echo "copied $rel"
done
# The layout carries its theme and fonts; older installs set them in settings.json: remove those.
settings unset
keys set
command -v herdr-app >/dev/null && herdr-app 'do' layout.switch '{"name":"Adwaita"}' >/dev/null 2>&1 || true
sleep 1
for e in "$HOME_DIR"/keys.error "$HOME_DIR"/*.error "$HOME_DIR"/layouts/*.error; do
  [ -e "$e" ] && { echo "Herdr reported a problem in $e:" >&2; cat "$e" >&2; exit 1; }
done
echo "Adwaita for Herdr installed."
