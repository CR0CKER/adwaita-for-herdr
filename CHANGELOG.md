# Changelog

## Unreleased (2026-11-26, Herdr 0.1.18)

First version, built and installed locally.

- 2026-11-27: dragging, as in the macOS theme: reorder tabs with a visible gap marker, and move an
  agent to another space (or a new one) by dragging its tab, Agents row or rail icon.
- 2026-11-27: the sidebar toggle (and Ctrl+Shift+B, F9) folds the sidebar to a 72px rail again
  instead of hiding it: space badges with their agents under them on a line in the space's colour,
  a sliding bar for the active agent, a pulsing "needs you", hover cards. The open sidebar moves
  out with the edge instead of re-laying out every frame, and the rail fades in as the edge
  settles.

- Adwaita light and dark palettes from libadwaita 49, yellow accent, Ptyxis' GNOME terminal colours;
  Adwaita Sans and Adwaita Mono; static bold Adwaita Sans so bold text renders bold.
- Layout copy of Herdr's `main`: 47px header bars, flat content header in the terminal colour,
  frameless single panes, sidebar shade instead of a line, no hairlines, GNOME Files' separator
  between Spaces and Agents.
- GNOME window controls from `button-layout` (close only by default); AdwTabBar-style tabs;
  34px flat header buttons; Adwaita symbolic icons.
- Sidebar: Files-sized rows, centred bold title, ☰ main menu (Command Palette, Preferences,
  What's New, Keyboard Shortcuts), a tidy narrow rail, and a 250 ms slide between them.
- 11pt interface text in every copied part.
- Notifications through GNOME (`notify-send`), clicking runs the notification's action.
- Round close buttons in place of "Esc" in Preferences, Add a machine, Go to… and Keyboard
  Shortcuts.
- Ctrl+Q quits; status bar without the palette hint.
- The + menu styled like ☰; the layout and themes are named "Adwaita", "Adwaita Light/Dark".
- Scripts: `install.sh` (and `--remove`), `palette.py`, `fonts.py`, `icons.sh`, `sync.sh`.
