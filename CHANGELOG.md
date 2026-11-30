# Changelog

## Unreleased (2026-11-26, Herdr 0.1.18)

First version, built and installed locally.

- 2026-11-29: a waiting chat says what it waits for under its name in the Agents list.
- 2026-11-29: herdr-chat: chats in the Agents list, the rail and the tab's status dot (from the
  chats' status files); a chat's Claude Code is stopped when its tab is closed; the chat toggle's
  helper overlay no longer draws a grey line across the window (it was window-sized).
- 2026-11-28: herdr-chat support when it's installed: "Chat with Claude" in the + menu, Claude's
  icon on chat tabs, a chat/terminal toggle in the tab bar and the `adwaita-tabs.chat` command.
- 2026-11-27: the side panel runs the window's full height, with its own header bar in the window's
  top bar (title, Files' ⋮ menu and Back, the window's close button while open); the tab bar's
  icons end at its edge. Files back on the sidebar
  grey with the dark shade line, as Changes.
- 2026-11-27: Files and Changes panels rebuilt the way GNOME Text Editor and Image Viewer build
  their side panels: icon-only toggles, no panel header, sidebar colour, preferences-page layout;
  Files as a navigation list with a ⋮ view menu (sort, Show Hidden Files, off by default); Changes
  as a boxed list, diff card, entry row and pill button, or a status page (`adwaita-changes`, a
  copy of Herdr's `changes`).
- 2026-11-27: Files panel, as in the macOS theme: the Files / Changes buttons slide the panel open
  and shut; sort by name, modified or created; hide dot files (`adwaita-files`, a copy of Herdr's
  `files`). The panel's minimum width is 1px so the slide can finish.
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
