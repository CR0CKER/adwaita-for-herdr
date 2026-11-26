// Hands Herdr's notifications to GNOME's notification system (notify-send) instead of drawing
// them in the window. The layout names this mod as its `toast`, so every notification, Herdr's
// own and every mod's notify(), comes here with {title, body, level, icon, action, overlay}.
//
// Clicking the GNOME notification runs its action (e.g. go to the agent): notify-send waits for
// the click in a detached process, which then calls `herdr-app do`. GNOME Shell raises the
// window itself, through the desktop-entry hint. The overlay closes at once.

import { View, div } from "gpui-kit";
import { props, closeOverlay, appHome, checking, exec } from "herdr";

// GNOME shows no banner for "low", and keeps "critical" on screen until dismissed.
const URGENCY = { error: "critical" };

// Runs detached ($1 title, $2 body, $3 command, $4 JSON args, then notify-send options):
// values travel as arguments, never inside the script text.
const WAIT_FOR_CLICK = `t=$1 b=$2 c=$3 a=$4; shift 4
r=$(notify-send "$@" -A default=Open -- "$t" "$b") || exit 0
[ "$r" = default ] && exec herdr-app do "$c" "$a"`;

export default class Notify extends View {
  init() {
    const p = props() ?? {};
    if (checking() || !p.overlay) return;
    closeOverlay(p.overlay);
    const opts = ["-a", "Herdr", "-h", "string:desktop-entry:herdr-app", "-u", URGENCY[p.level] ?? "normal"];
    // Program icons are files in the app folder (icons/claude.svg).
    if (p.icon) opts.push("-i", p.icon.startsWith("/") ? p.icon : `${appHome()}/${p.icon}`);
    const title = p.title || "Herdr", body = p.body ?? "";
    const send = p.action?.name
      ? ["setsid", ["-f", "sh", "-c", WAIT_FOR_CLICK, "sh", title, body, p.action.name, JSON.stringify(p.action.args ?? {}), ...opts]]
      : ["notify-send", [...opts, "--", title, body]];
    exec(...send).catch(() => {});
  }

  render() {
    return div();
  }
}
