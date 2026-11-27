# Adwaita for Herdr

Herdr as a native GNOME 49 app: libadwaita's colours in light and dark with the system's accent
(yellow here), GNOME Ptyxis' terminal colours, Adwaita Sans and Mono at GNOME's 11pt, flat 47px
header bars, GNOME's round window controls, a GNOME Files-style sidebar with a ☰ main menu, round
close buttons in dialogs, and notifications through GNOME's notification system.

![Adwaita for Herdr](preview.png)

## What you see

- **Window:** follows the system's light or dark style. Square corners; the GNOME Shell extension
  Rounded Window Corners Reborn rounds them (15px).
- **Sidebar (left, 268px, `#2e2e32` dark / `#ebebed` light):**
  - Header bar, 47px: search button at the start; **"Herdr" centred, bold, 14.67px**; ☰ at the end. Buttons are 34px flat squares with 9px corners, Adwaita symbolic icons at 16px.
  - "Spaces" heading (dim, 12.98px) with a +; space rows 36px tall, 9px corners, a coloured
    18px letter tile, the name at 14.67px; the selected row filled with the text colour at 10%.
  - A 1px line (text colour at 15%, 8px from the sides, 6px above and below), then "Agents" with
    its rows, 36px.
  - Footer, 48px: "+ Add machine". No lines anywhere else.
  - Rail, 72px (the toggle, or dragging the sidebar's edge below 160px): search, a +, then per
    space a 44px letter badge (11px corners) in a 60px cell, the selected one ringed 2px grey
    (`idle`) with a 3px gap, a 14px status dot on its corner (blocked pulsing, done green); under
    it the space's agents as 28px program icons in 40px cells, a column as wide as the badge whose
    left edge is a 2px line in the space's colour; the active agent a 4px bar on that line that
    slides (220ms) when focus moves; each icon's status on its corner (spinner, pulsing "!",
    ring, dot). 10px above each badge, 14px below its agents. The Agents block is hidden on the
    rail. ☰ in the footer.
  - Hover cards on the rail (600ms delay, right of the icon, 250px, 12px corners): name, folder,
    Alt+1–9 shortcut, the space's agents with their status.
- **The sidebar meets the content** with libadwaita's sidebar shade (`#1d1d22` dark), not a light
  line.
- **Content header, 47px, flat in the terminal's own colour, no line below:** the sidebar toggle
  first (libadwaita puts it at the content header's start; macOS keeps it in the sidebar), then tabs as AdwTabBar
  tabs (34px, 9px corners, title 14.67px, 16px program icon, GTK close icon on the selected tab; the
  selected tab filled at 10%), a 34px tab-new button, then the window controls from GNOME's
  `button-layout` (right side only): 24px circles at 10% with GTK's `window-*-symbolic` icons; with
  GNOME's default only close.
- **Content:** a tab's only terminal fills the area with no frame; split panes get 12px corners, a
  1px border and an accent focus ring at 60%, and their pane headers no line.
- **Status bar** in the terminal colour, no line, no "Ctrl+Shift+P commands" hint.
- **Colours (dark):** canvas/surface `#1d1d20`, chrome `#2e2e32`, popover `#36363a`, hover
  `#3d3d40`, selected `#434346`, border `#3f3f41`, text `#ffffff`, muted `#99999b`, accent
  `#ffc057` (fill `#c88800`). Light: chrome `#ebebed`, surface `#ffffff`, text `#333338`, accent
  `#905300`. Terminals: Ptyxis "GNOME" palette (dark background `#1c1c1f`, light `#ffffff`).

## How it behaves

- **Agent status:** as Herdr's: working shows a spinner in blue (`#62a0ea`), blocked yellow,
  done green, idle grey, in the agents list and the tab.
- **☰ main menu:** a 300px popover, rows 30px with 6px corners, no icons: Command Palette |
  Preferences, What's New, Keyboard Shortcuts, each with its shortcut dimmed on the right. A dot on
  ☰ (and Preferences) when an update is ready.
- **Sidebar toggle** (start of the content header): slides the sidebar to the 72px rail over 250ms
  (ease-out cubic). The open content keeps its width and moves out with the edge (clipped, no
  re-layout); within 12px of the rail it gives way to the rail, which fades in (180ms, from 35%).
  Unfolding slides the open content in the same way. Again, back to its remembered width (`sidebar.width`, default 268). A toggle mid-slide reverses it.
  Ctrl+Shift+B and F9 do the same (`adwaita-tabs.sidebar`, received with `nextCommand()`).
- **Dialogs** Preferences (titled so, Herdr's Settings), Go to…, Keyboard Shortcuts (Herdr's
  Keybinds) and Add a machine have a 24px round close button at the top right instead of an "Esc"
  label, bold titles; Esc still closes them.
- **Notifications** become GNOME notifications under Herdr's name and icon; clicking one runs its
  action (go to the agent) and GNOME raises the window. Errors are critical (stay until dismissed).
  Without `notify-send` they stay in-window toasts.
- **Keys (this layout only):** Ctrl+Q quits the window (agents keep running), Ctrl+, Preferences,
  Ctrl+Shift+K Go to…, Ctrl+? Keyboard Shortcuts, Ctrl+Shift+B and F9 the sidebar slide.

- **Dragging:** a press moved 10px starts a drag. Within the tab bar it reorders: the tab dims to
  40%, a 34px popover pill (icon, name) follows the pointer and a 2px accent line marks the gap
  (before or after the tab under the pointer, by its half); release runs `tab.move`. Out of the
  bar, or from an Agents row or a rail icon, it's an agent drag: spaces of the same machine
  outline in the accent colour (rail: the badge's ring), a dashed "New space" row ends the list,
  and the pill reads "→ Space". The drop moves the tab with `terminal.park` / `terminal.keep`
  (running), renames it back and focuses it; a drop within 250ms of the drag's start is ignored.

## Built from

- `layouts/Adwaita.json`: a copy of Herdr 0.1.18's `main` with root `theme`
  `{light: "Adwaita-Light", dark: "Adwaita-Dark"}`, `ui_font` "Adwaita Sans", `font` "Adwaita Mono",
  `toast` "adwaita-notify", `preview` `layouts/Adwaita.svg`, `divider` colour `sidebar_border`;
  brand and tabs blocks 47px, sidebar-footer 48px, `work-body` padding 0, pane frame
  `{gap 6, radius 12, lone false, border 1 "border", focus 1 "#c8880099"}`; mods renamed to the
  copies below.
- `themes/Adwaita-{Light,Dark}.json`: `background`, `foreground`, `selection`, `cursor`, `ansi` from
  Ptyxis; `colors` from libadwaita (translucent values flattened), plus our `sidebar_border`.
- Copies of shipped mods: `adwaita-tabs` (tabs), `adwaita-chrome` (workspace-chrome),
  `adwaita-spaces` (spaces), `adwaita-agents` (agents), `adwaita-pane` (pane), `adwaita-status`
  (workspace-status), `adwaita-picker` (picker), `adwaita-help` (help), `adwaita-machine-add`
  (machine-add), `adwaita-new-menu` (new-menu, the tab bar's +), and `adwaita-settings` (Herdr's `frame/settings`, given a `mod.json` overlay of
  880×620). Every text size ×14.67/13; titles `font_bold`.
- Our own mods: `adwaita-mainmenu` (the ☰ popover), `adwaita-notify` (the layout's `toast`).
- `mods/adwaita-chrome/fonts/AdwaitaSans-{SemiBold,Bold}.ttf`: static instances of the variable
  Adwaita Sans (SIL OFL), and Adwaita symbolic icons under Herdr's icon file names.
- `keys.json`: a `layout:Adwaita` section (`ctrl-q` `app.quit`, `ctrl-,`
  `mod.open:adwaita-settings`, `ctrl-shift-k` `mod.open:adwaita-picker`, `ctrl-?`/`ctrl-shift-/`/
  `ctrl-shift-?` `mod.open:adwaita-help`).
- Programs run: `adwaita-tabs` runs `gsettings get org.gnome.desktop.wm.preferences button-layout`
  once at start; `adwaita-notify` runs `sh -c 'command -v notify-send'` once, then `notify-send`
  (detached with `setsid` when the notification has an action, which then runs `herdr-app do`).
  Nothing reaches the network or reads files outside the mods' own folders.
- Herdr functions: `theme`, `layout`, `window`, `spaces`, `agents`, `panes`, `keys`, `updates`,
  `settings`, `shared`/`setShared`, `run`, `openOverlay`/`closeOverlay`, `exec`, `notify` (via
  `toast`), `props`, `checking`, `appHome`; commands `layout.resize`, `mod.open`, `app.palette`,
  `app.whats_new`, `app.quit`, `window.close|minimize|maximize`, plus everything the copied mods
  already ran.

## Watch out

- **Copy, don't symlink:** Herdr's file watcher doesn't follow symlinks.
- **Variable fonts render Regular only:** without the static Bold/SemiBold files bold text isn't
  bold.
- **Popups need a click:** `mod.open` of the ☰ popup from the command line shows nothing; test it
  by clicking. Dialogs open fine with `mod.open`.
- **Herdr opens its originals itself:** confirmations, rename prompts, the command palette, and
  Settings or Add a machine opened from the palette, the welcome screen or a notification keep
  Herdr's look and "Esc". Only the theme's own buttons and keys open the copies.
- **The sidebar slide** steps `layout.resize` every 16ms; the terminals reflow as it moves. A
  toggle mid-slide takes over, and a mid-slide width is never saved as `sidebar.width`.
- **Copies drift:** they're Herdr 0.1.18's; after an update compare them with Herdr's originals
  (the repo's `scripts/sync.sh` does) before trusting them on a new version.
- Assumes GNOME (gsettings, Adwaita fonts and icons, notify-send); on macOS and Windows the colours
  and layout work, the window controls fall back to close only, and notifications stay in-window.
- An edited `keys.json` no longer receives Herdr's new default shortcuts.

## Done when

- `herdr-app check` passes for every `mods/adwaita-*` folder, and `herdr-app status` shows no errors.
- In dark mode a screenshot samples the sidebar at `#2e2e32`, the terminal at `#1c1c1f`, the
  selected space row at `#434346`; light mode switches with the system.
- Only a round close button shows at the top right with GNOME's default button layout.
- The sidebar title "Herdr" is centred on the sidebar; ☰ opens the four-item menu with shortcuts
  fully visible.
- The sidebar toggle slides to the 72px rail (space badges with their agents under them) and back to its width.
- `herdr-app do mod.open '{"name":"adwaita-settings"}'` shows "Preferences" with a round close
  button; the same for adwaita-picker, adwaita-help ("Keyboard Shortcuts") and adwaita-machine-add.
- A `notify()` with an action shows a GNOME notification; clicking it runs the action.
- Ctrl+Q quits the window while the layout is shown.
