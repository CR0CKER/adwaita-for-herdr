#!/usr/bin/env bash
# Replace Herdr's sidebar icons (Lucide, in mods/adwaita-chrome/) with GNOME's Adwaita
# symbolic icons under the same file names, and point the other cloned mods at them.
# Icons Adwaita has no counterpart for (git branch/compare, layers, pin-off, ...) stay.
#
# Run after re-cloning a mod from a new Herdr version. Idempotent.
set -euo pipefail
REPO="$(cd "$(dirname "$0")/.." && pwd)"
SRC=/usr/share/icons/Adwaita/symbolic
CHROME="$REPO/mods/adwaita-chrome"

# herdr name -> Adwaita icon
MAP="
search system-search
sidebar sidebar-show
panel-left sidebar-show
panel-right sidebar-show-right
settings preferences-system
plus list-add
minus list-remove
chevron-down pan-down
chevron-right pan-end
chevron-left pan-start
check object-select
clock document-open-recent
folder folder
folder-plus folder-new
file-text text-x-generic
monitor computer
server network-server
pin view-pin
square-pen document-edit
terminal utilities-terminal
x window-close
"

echo "$MAP" | while read -r name adw; do
  [ -n "$name" ] || continue
  f=$(find "$SRC" -name "$adw-symbolic.svg" -print -quit)
  [ -n "$f" ] || { echo "missing Adwaita icon $adw" >&2; exit 1; }
  cp "$f" "$CHROME/$name.svg"
done

# The cloned mods still load icons from the shipped workspace-chrome folder.
for m in "$REPO"/mods/adwaita-*/main.js; do
  sed -i 's|mods/workspace-chrome/|mods/adwaita-chrome/|g' "$m"
done
echo "icons replaced"
