// The ☰ main menu at the end of the sidebar's header bar, as GNOME apps have it: no icons,
// 30px rows with 6px corners in a popover (libadwaita popover.menu), a separator between
// sections, shortcuts dimmed on the right.

import { div } from "gpui-kit";
import { View } from "gpui-kit";
import { h_flex, v_flex } from "gpui-base";
import { theme, run, exec, appHome, closeOverlay, props, updates, keys, window } from "herdr";

// The same shortcut text the shipped menus show (Ctrl+Shift+P).
function shortcut(action) {
  const k = keys().find(b => b.section === "global" && b.action === action);
  if (!k?.keys.trim()) return "";
  const names = { ctrl: "Ctrl", alt: "Alt", shift: "Shift", cmd: "Super", fn: "Fn" };
  const alias = { secondary: "ctrl", super: "cmd", win: "cmd" };
  return k.keys.trim().split(/\s+/).map(stroke => {
    const parts = stroke.split("-");
    let key = parts.pop();
    if (key === "") { key = "-"; parts.pop(); }
    const held = new Set(parts.map(m => alias[m.toLowerCase()] ?? m.toLowerCase()));
    if (/^[A-Z]$/.test(key)) held.add("shift");
    const label = key.length === 1 ? key.toUpperCase() : key[0].toUpperCase() + key.slice(1).toLowerCase();
    return [...Object.keys(names).filter(m => held.has(m)).map(m => names[m]), label].join("+");
  }).join(" ");
}

// Reload Chats: when another mod is reloaded (its files change, e.g. an install), an open
// herdr-chat view can freeze for good: no new records, sends never arrive (2026-12-10, Herdr
// 0.1.21). Herdr has no reload command, but touching the chat mod's main.js makes it rebuild every
// chat view. -c: never create the file where herdr-chat isn't installed.
const reloadChats = () => exec("touch", ["-c", `${appHome()}/mods/herdr-chat/main.js`]);

export const SECTIONS = [
  [["palette", "Command Palette", "app.palette"], ["reload-chats", "Reload Chats", reloadChats]],
  [["settings", "Preferences", "mod.open", { name: "adwaita-settings" }, "app.settings"], ["whats-new", "What's New", "app.whats_new"], ["help", "Keyboard Shortcuts", "mod.open", { name: "adwaita-help" }, "app.help"]],
];
export const HEIGHT = 6 * 2 + SECTIONS.flat().length * 30 + (SECTIONS.length - 1) * 13;

// Rows: [id, label, command or function, args?, shortcut-of?]: Help opens our copy of the help dialog, and
// shows app.help's shortcut, which keys.json's layout:adwaita section points at the copy.
export default class MainMenu extends View {
  render() {
    const t = theme();
    const ready = Boolean(updates()?.app?.ready);
    const row = ([id, label, action, args, keyOf]) => h_flex().id(`menu-${id}`).h(30).px(12).gap(12).rounded(6).items_center().flex_none()
      .text_color(t.foreground).hover(s => s.bg(t.foreground + "12")).active(s => s.bg(t.foreground + "29"))
      .on_click(() => { closeOverlay(props()?.overlay); typeof action === "function" ? action() : run(action, args ?? {}); })
      .child(div().flex_1().min_w(0).truncate().child(label))
      .when(id === "settings" && ready, el => el.child(div().size(6).rounded_full().bg(t.accent)))
      .child(div().flex_none().text_color(t.dim).child(typeof action === "function" ? "" : shortcut(keyOf ?? action)));
    const separator = (i) => div().id(`menu-sep-${i}`).flex_none().h(1).mx(0).my(6).bg(t.foreground + "26");
    return v_flex().id("main-menu").w_full().h(HEIGHT).p(6).bg(t.popover).text_size(14.67)
      .children(SECTIONS.flatMap((s, i) => i ? [separator(i), ...s.map(row)] : s.map(row)));
  }
}
