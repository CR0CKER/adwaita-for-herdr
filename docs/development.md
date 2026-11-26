# Development notes

## How Herdr is styled

Herdr (herdrdev/herdr-app) is Rust + GPUI, not a web view: no CSS. Everything lives as files in
`~/.config/herdr-app/`, and its `AGENTS.md` (rewritten on every start) is the full spec; read the
"Layouts", "The look" and "Mods" sections first. `herdr.d.ts` and `gpui-kit.d.ts` there are the
API.

Three layers, by how well they survive Herdr updates:

| Layer | Files | Updates |
|---|---|---|
| Theme + settings | `themes/*.json`, `settings.json` keys | untouched |
| Layout | `layouts/adwaita.json` (clone of `main`) | never updated by Herdr |
| Mods | `mods/adwaita-*/` (clones) | never updated by Herdr |

- Theme files take `background`, `foreground`, `selection`, `cursor`, `ansi[16]` and `colors`
  (overrides for the panel colours: `canvas`, `surface`, `chrome`, `popover`, `raised`, `hover`,
  `selected`, `border`, `input`, `foreground`, `muted`, `dim`, `accent`, `accent_foreground`,
  `solid`, `solid_foreground`, `working`, `blocked`, `done`, `idle`, `unknown`). Extra names work
  too: `sidebar_border` is ours, used by the layout's divider, so it can differ per appearance.
- Shipped layouts and mods are read-only: an edited one is moved aside on the next start. Clone
  with `herdr-app do layout.clone '{"name":"main","as":"x"}'` / `mod.clone`; the clone records
  `cloned_from` and gets its own asset paths rewritten (`mods/<clone>/...`). References to other
  mods' assets (`mods/workspace-chrome/x.svg`) are not rewritten; `scripts/icons.sh` repoints them.
- Mods are JS describing GPUI elements (`div().size(34).rounded(9)...`). Colours with alpha work as
  `#rrggbbaa`; the tab mod's `alpha(hex, a)` builds them from theme colours.

## Dev loop

1. Edit in this repo.
2. `herdr-app check mods/<mod>` for each changed mod (it runs `init()` for real; `checking()`
   guards side effects such as the gsettings read).
3. `scripts/install.sh`: copies into `~/.config/herdr-app/`; Herdr reloads within a second.
   **Copies, not symlinks:** Herdr's watcher doesn't see changes through a symlink, so a linked mod
   only reloads when the window restarts (found 2026-11-26).
4. `herdr-app shot <file.png>` captures the window (app only, physical pixels, 166.67% here). Sample
   pixels with PIL to check colours. `herdr-app status` lists errors; `*.error` files appear next
   to an invalid layout or settings file.
5. Light mode without touching the desktop: add `"appearance": "light"` to settings.json, shoot,
   remove it.
6. Restarting the window doesn't touch terminals (they live in herdr-core): quit it (Ctrl+Q) and
   open Herdr from the app launcher. **Never start `herdr-app` (or `hc`'s server) from an agent's
   shell**: herdr-core inherits that shell's environment and hands it to every terminal. Started
   from a Claude Code session, Claude Code inside Herdr saw `CLAUDE_CODE_CHILD_SESSION` and turned
   transcript saving off (2026-11-26). `herdr-app shot`/`do`/`check` are clients and are safe.

## Sources of values

- libadwaita: `gresource extract /usr/lib64/libadwaita-1.so.0 /org/gnome/Adwaita/styles/default.css`
  (light values at the top, dark in `@media (prefers-color-scheme: dark)`). Standalone accent:
  `oklab(from accent min(l, 0.5) a b)` light, `max(l, 0.85)` dark; implemented in `palette.py`.
- Ptyxis: `gresource extract /usr/bin/ptyxis /org/gnome/Ptyxis/palettes/gnome.palette`.
- Metrics (libadwaita): header bar 47px, flat buttons 34px with 9px radius, window controls 24px
  circles at 10% / 15% hover / 30% pressed of the text colour, flat-button hover 7% / pressed 16%.
  Sidebar rows 36px with 9px radius (measured against GNOME Files for Adwaita for Tine).
- Icons: `/usr/share/icons/Adwaita/symbolic/`, mapping in `scripts/icons.sh`.

## Updating to a new Herdr version

1. `scripts/sync.sh` diffs Herdr's current originals against `upstream/<cloned version>/`.
2. Merge relevant changes into the clones by hand (keep our edits: search the clones for
   `adwaita`, `alpha(`, `rounded(9)`, `h(36)`, and the removed `border_t(1)`/`border_b(1)` lines).
   For a large change, re-clone (`herdr-app do mod.clone`), move the clone here, redo our edits
   (see `git log -p` for them) and run `scripts/icons.sh`.
3. Bump `cloned_from.version`, `scripts/sync.sh --save`, check, install, look in both modes.
