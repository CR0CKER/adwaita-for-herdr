// Hands Herdr's notifications to GNOME's notification system (notify-send) instead of drawing
// them in the window. The layout names this mod as its `toast`, so every notification, Herdr's
// own and every mod's notify(), comes here with {title, body, level, icon, action, overlay}.
//
// Clicking the GNOME notification runs its action (e.g. go to the agent): notify-send waits for
// the click in a detached process, which then calls `herdr-app do`. GNOME Shell raises the
// window itself, through the desktop-entry hint. The overlay closes at once.
//
// Without notify-send (macOS, Windows, a Linux without libnotify) it stays an in-window toast,
// drawn like libadwaita's: a pill at the bottom, title and body, click to run the action.

import { View, div, image } from "gpui-kit";
import { h_flex, v_flex } from "gpui-base";
import { props, closeOverlay, appHome, checking, exec, run, theme, window } from "herdr";

// GNOME shows no banner for "low", and keeps "critical" on screen until dismissed.
const URGENCY = { error: "critical" };

// Runs detached ($1 title, $2 body, $3 command, $4 JSON args, then notify-send options):
// values travel as arguments, never inside the script text.
const WAIT_FOR_CLICK = `t=$1 b=$2 c=$3 a=$4; shift 4
r=$(notify-send "$@" -A default=Open -- "$t" "$b") || exit 0
[ "$r" = default ] && exec herdr-app do "$c" "$a"`;

// Asked once per app run: does this machine have notify-send?
let available = null;
async function haveNotifySend() {
  if (available === null) {
    available = window()?.platform === "linux"
      && await exec("sh", ["-c", "command -v notify-send"]).then(r => r.code === 0, () => false);
  }
  return available;
}

export default class Notify extends View {
  init(_props, cx) {
    const p = props() ?? {};
    this.inWindow = false;
    if (checking() || !p.overlay) return;
    cx.spawn(async (acx) => {
      if (!(await haveNotifySend())) { this.inWindow = true; acx.notify(); return; }
      closeOverlay(p.overlay);
      const opts = ["-a", "Herdr", "-h", "string:desktop-entry:herdr-app", "-u", URGENCY[p.level] ?? "normal"];
      // Program icons are files in the app folder (icons/claude.svg).
      if (p.icon) opts.push("-i", p.icon.startsWith("/") ? p.icon : `${appHome()}/${p.icon}`);
      const title = p.title || "Herdr", body = p.body ?? "";
      const send = p.action?.name
        ? ["setsid", ["-f", "sh", "-c", WAIT_FOR_CLICK, "sh", title, body, p.action.name, JSON.stringify(p.action.args ?? {}), ...opts]]
        : ["notify-send", [...opts, "--", title, body]];
      exec(...send).catch(() => {});
    });
  }

  render() {
    if (!this.inWindow) return div();
    const t = theme(), p = props() ?? {};
    return h_flex().id("toast").size_full().px(18).gap(12).items_center().bg(t.popover).cursor_pointer()
      .hover((s) => s.bg(t.hover))
      .on_click(() => { if (p.action?.name) run(p.action.name, p.action.args ?? {}); closeOverlay(p.overlay); })
      .when(Boolean(p.icon), (el) => el.child(image(p.icon).w(18).h(18).flex_none()))
      .child(v_flex().flex_1().min_w(0)
        .child(div().truncate().font_bold().text_size(14.67).text_color(t.foreground).child(p.title ?? ""))
        .when(Boolean(p.body), (el) => el.child(div().truncate().text_size(13.54).text_color(t.muted).child((p.body ?? "").split("\n", 1)[0]))));
  }
}
