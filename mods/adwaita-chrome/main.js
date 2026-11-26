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
// Sidebar toggle, as libadwaita's split views: the sidebar slides out completely (then hides)
// and back in, 250 ms ease-out cubic. Herdr can't animate a layout node, so the width is
// stepped every frame; the terminals reflow as it moves. A toggle mid-slide reverses it, and an
// in-between width is never saved as the sidebar's width.
let sliding = null;
const fullWidth = () => shared("sidebar.width") ?? 268;
function slideSidebar(cx, from, to, done) {
  const token = sliding = { to };
  if (!cx?.spawn) { run("layout.resize", { id: "sidebar", px: to }); sliding = null; done?.(); return; }
  const start = Date.now();
  cx.spawn(async (acx) => {
    for (;;) {
      if (sliding !== token) return;  // a newer toggle took over
      const k = Math.min(1, (Date.now() - start) / 250);
      run("layout.resize", { id: "sidebar", px: Math.round(from + (to - from) * (1 - (1 - k) ** 3)) });
      if (k >= 1) { sliding = null; done?.(); return; }
      await acx.sleep(16);
    }
  });
}
function toggleSidebar(_e, cx) {
  const node = find(layout(), "sidebar");
  const width = node?.size?.px ?? fullWidth();
  if (node?.hidden || sliding?.to === 0) {
    // Show: from nothing (or from where a hide was) to the remembered width.
    if (node?.hidden) { run("layout.resize", { id: "sidebar", px: 0 }); run("layout.show", { id: "sidebar" }); }
    slideSidebar(cx, node?.hidden ? 0 : width, fullWidth());
  } else {
    if (!sliding && width >= 160) setShared("sidebar.width", width);  // not a mid-slide width
    // Hide: slide to nothing, then hide the node and give it its width back for any other show.
    slideSidebar(cx, width, 0, () => { run("layout.hide", { id: "sidebar" }); run("layout.resize", { id: "sidebar", px: fullWidth() }); });
  }
  setShared("sidebar.collapsed", false);
}

export default class WorkspaceChrome extends View {
  button(id, label, action) {
    const t = theme();
    return div().id(id).size(34).flex_none().flex().items_center().justify_center().rounded(9).text_color(t.foreground).hover(s => s.bg(t.hover).text_color(t.foreground))
      .on_mouse_down("left", (_e, cx) => cx.stop_propagation()).on_click(action).child(label);
  }
  // GNOME's ☰ main menu button; a dot when an update is ready (it's under Preferences).
  menuButton() {
    const t = theme();
    return this.button("main-menu", h_flex().relative().child(svg("mods/adwaita-chrome/open-menu.svg").size(16))
        .when(Boolean(updates().app.ready), b => b.child(div().absolute().top(-2).right(-3).size(6).rounded_full().bg(t.accent))),
      () => openOverlay({ mod: "adwaita-mainmenu", kind: "popup", width: 300, height: 145 }));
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
      return v_flex().size_full().bg(t.chrome).px(8).pt(4).pb(8).text_size(14.67)
        .when(collapsed, el => el.p(0).items_center())
        // The rail: just the ☰ main menu (Preferences is in it); the header has no room for it.
        .when(collapsed, el => el.justify_center().child(this.menuButton()))
        .when(!collapsed, el => el.child(row("machine", "plus", "Add machine", true, () => run("mod.open", { name: "adwaita-machine-add" }))));
    }
    const mac = window()?.platform === "macos";
    const menu = this.menuButton();
    // An AdwHeaderBar: buttons at the ends, 6px from the edges; the title bold at the interface
    // size (11pt = 14.67px), centred on the whole bar, no app icon.
    return h_flex().relative().size_full().bg(t.chrome).px(6).gap(6).items_center()
      .when(mac && !window()?.fullscreen && !collapsed, el => el.pl(76))
      .when(collapsed, el => el.justify_center())
      .when(!collapsed, el => el
        .child(div().absolute().left(0).right(0).top(0).bottom(0).flex().items_center().justify_center()
          .child(div().max_w(140).truncate().font_bold().text_size(14.67).text_color(t.foreground).child("Herdr")))
        .child(this.button("search", svg("mods/adwaita-chrome/search.svg").size(16), () => run("mod.open", { name: "adwaita-picker" })))
        .child(div().flex_1()))
      // The sidebar toggle is at the start of the content header (adwaita-tabs), as in libadwaita;
      // macOS keeps it here, beside the traffic lights (on its rail the agents list's » unfolds it).
      .when(mac && !collapsed, el => el.child(this.button("sidebar-toggle", svg("mods/adwaita-chrome/sidebar.svg").size(16), toggleSidebar)))
      // The rail's header: search.
      .when(collapsed && !mac, el => el.child(this.button("search", svg("mods/adwaita-chrome/search.svg").size(16), () => run("mod.open", { name: "adwaita-picker" }))))
      .when(!collapsed, el => el.child(menu));
  }
}
