import { View, div, image, svg } from "gpui-kit";
import { h_flex, v_flex } from "gpui-base";
import { theme, run, props, window, shared, setShared, updates, layout, openOverlay } from "herdr";

function find(node, id) {
  if (node?.id === id) return node;
  for (const child of node?.children ?? []) {
    const found = find(child, id);
    if (found) return found;
  }
  return null;
}

// The sidebar's rail goes by its width, not a flag: dragging its edge narrows it too.
const narrow = () => (find(layout(), "sidebar")?.size?.px ?? Infinity) < 160;

// To the rail (on macOS wide enough for the traffic lights), or back to the width it had.
// libadwaita's split view slides its sidebar (250 ms, ease-out cubic). Herdr can't animate a
// layout node, so step its width each frame; the terminals reflow as it moves.
let sliding = null;
function slideSidebar(cx, to) {
  const from = find(layout(), "sidebar")?.size?.px ?? to;
  const token = sliding = {};
  if (!cx?.spawn || from === to) { sliding = null; run("layout.resize", { id: "sidebar", px: to }); return; }
  const start = Date.now();
  cx.spawn(async (acx) => {
    for (;;) {
      if (sliding !== token) return;  // a newer toggle took over
      const k = Math.min(1, (Date.now() - start) / 250);
      run("layout.resize", { id: "sidebar", px: Math.round(from + (to - from) * (1 - (1 - k) ** 3)) });
      if (k >= 1) { sliding = null; return; }
      await acx.sleep(16);
    }
  });
}

function toggleSidebar(_e, cx) {
  const width = find(layout(), "sidebar")?.size?.px;
  if (!narrow() && !sliding) setShared("sidebar.width", width);  // not a mid-slide width
  // Mods edited before the rail went by width still read the flag.
  setShared("sidebar.collapsed", !narrow());
  slideSidebar(cx, narrow() ? (shared("sidebar.width") ?? 268) : window()?.platform === "macos" ? 76 : 44);
}

export default class WorkspaceChrome extends View {
  button(id, label, action) {
    const t = theme();
    return div().id(id).size(34).flex_none().flex().items_center().justify_center().rounded(9).text_color(t.foreground).hover(s => s.bg(t.hover).text_color(t.foreground))
      .on_mouse_down("left", (_e, cx) => cx.stop_propagation()).on_click(action).child(label);
  }
  render() {
    const t = theme();
    const collapsed = narrow();
    if (props()?.footer) {
      const row = (id, icon, label, dim, action) => h_flex().id(id).h(36).px(8).gap(12).items_center().rounded(9)
        .when(collapsed, el => el.relative().w(32).px(0).justify_center().tooltip(label))
        .text_color(dim ? t.dim : t.muted).hover(s => s.bg(t.hover).text_color(t.foreground)).cursor_pointer()
        .on_click(action).child(svg(`mods/adwaita-chrome/${icon}.svg`).size(16))
        .when(!collapsed, el => el.child(label));
      const ready = div().size(6).rounded_full().bg(t.accent);
      return v_flex().size_full().bg(t.chrome).px(8).pt(4).pb(8).text_size(13)
        .when(collapsed, el => el.px(0).items_center())
        // Wide: Settings is in the header bar's ☰ main menu, as in GNOME apps. The rail has no room for it.
        .when(collapsed, el => el.child(row("settings", "settings", "Settings", false, () => run("app.settings"))
          .when(Boolean(updates().app.ready), el => el.child(ready.absolute().top(5).right(6)))))
        .child(row("machine", "plus", "Add machine", true, () => run("mod.open", { name: "machine-add" })));
    }
    return h_flex().size_full().bg(t.chrome).pl(collapsed ? 6 : 14).pr(6).gap(4).items_center().text_size(13.5)
      .when(window()?.platform === "macos" && !window()?.fullscreen && !collapsed, el => el.pl(76))
      .when(!collapsed, el => el.child(h_flex().flex_1().gap(8).items_center().child(image("frame/welcome/herdr.png").size(20).rounded(5)).child(div().font_bold().text_color(t.foreground).child("Herdr"))))
      .when(!collapsed, el => el.child(this.button("search", svg("mods/adwaita-chrome/search.svg").size(16), () => run("mod.open", { name: "picker" }))))
      // On the macOS rail the traffic lights fill the row; the agents list's » unfolds it.
      .when(!(collapsed && window()?.platform === "macos"), el => el.child(this.button("sidebar-toggle", svg("mods/adwaita-chrome/sidebar.svg").size(16), toggleSidebar)))
      // GNOME's ☰ main menu at the end of the sidebar's header bar.
      .when(!collapsed, el => el.child(this.button("main-menu", h_flex().relative().child(svg("mods/adwaita-chrome/open-menu.svg").size(16))
          .when(Boolean(updates().app.ready), b => b.child(div().absolute().top(-2).right(-3).size(6).rounded_full().bg(t.accent))),
        () => openOverlay({ mod: "adwaita-mainmenu", kind: "popup", width: 240, height: 145 }))));
  }
}
