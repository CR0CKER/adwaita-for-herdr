#!/usr/bin/env bash
# After a Herdr update: show what changed in the shipped layout and mods our clones came from.
#
# Each clone records `cloned_from: {name, version}`. upstream/<version>/ holds Herdr's files as
# they were at that version; ~/.config/herdr-app holds the running version's (Herdr rewrites
# its shipped files on every start). This prints the upstream diff per clone, so the change can
# be merged into ours by hand, then saves the new version under upstream/<new>/.
#
#   scripts/sync.sh            # diff only
#   scripts/sync.sh --save     # also copy the new shipped files to upstream/<new>/
#
# After merging: bump `cloned_from.version` in the clone, run scripts/icons.sh if a mod's icon
# references changed, `herdr-app check` each mod, then scripts/install.sh.
set -euo pipefail
REPO="$(cd "$(dirname "$0")/.." && pwd)"
HOME_DIR="${HERDR_APP_HOME:-$HOME/.config/herdr-app}"
NOW="$(herdr-app --version | grep -oE '[0-9]+\.[0-9]+\.[0-9]+' | head -1)"
echo "Herdr installed: $NOW"

pairs() {  # "<kind> <source name> <clone path> <cloned version>"
  python3 -I - "$REPO" <<'PY'
import json, pathlib, sys
repo = pathlib.Path(sys.argv[1])
for f in sorted((repo / "layouts").glob("*.json")):
    c = json.loads(f.read_text()).get("cloned_from")
    if c: print("layouts", c["name"], f, c["version"])
for f in sorted((repo / "mods").glob("*/mod.json")):
    c = json.loads(f.read_text()).get("cloned_from")
    if c: print("mods", c["name"], f.parent, c["version"])
PY
}

changed=0
while read -r kind name clone ver; do
  if [ "$kind" = layouts ]; then old="$REPO/upstream/$ver/layouts/$name.json"; new="$HOME_DIR/layouts/$name.json"
  elif [[ $name == frame/* ]]; then old="$REPO/upstream/$ver/$name"; new="$HOME_DIR/$name"  # a copy of Herdr's own screen
  else old="$REPO/upstream/$ver/mods/$name"; new="$HOME_DIR/mods/$name"; fi
  [ -e "$old" ] || { echo "!! no upstream copy for $kind/$name at $ver ($old)"; continue; }
  if [ "$ver" = "$NOW" ]; then echo "== $(basename "$clone"): up to date ($ver)"; continue; fi
  if d=$(diff -ru -x 'gpui-kit.d.ts' -x 'herdr.d.ts' "$old" "$new"); then
    echo "== $(basename "$clone"): $name unchanged $ver -> $NOW (bump cloned_from.version)"
  else
    changed=1
    echo "== $(basename "$clone"): $name changed $ver -> $NOW"
    echo "$d"
  fi
done < <(pairs)

if [ "${1:-}" = --save ]; then
  mkdir -p "$REPO/upstream/$NOW/layouts" "$REPO/upstream/$NOW/mods"
  while read -r kind name _ _; do
    if [ "$kind" = layouts ]; then cp "$HOME_DIR/layouts/$name.json" "$REPO/upstream/$NOW/layouts/"
    elif [[ $name == frame/* ]]; then mkdir -p "$REPO/upstream/$NOW/frame"; rm -rf -- "${REPO:?}/upstream/$NOW/$name"
      cp -r "$HOME_DIR/$name" "$REPO/upstream/$NOW/$name"; rm -f -- "$REPO/upstream/$NOW/$name"/{gpui-kit,herdr}.d.ts
    else rm -rf -- "${REPO:?}/upstream/$NOW/mods/$name"; cp -r "$HOME_DIR/mods/$name" "$REPO/upstream/$NOW/mods/"
      rm -f -- "$REPO/upstream/$NOW/mods/$name"/{gpui-kit,herdr}.d.ts; fi
  done < <(pairs)
  echo "saved upstream/$NOW"
fi
exit 0
