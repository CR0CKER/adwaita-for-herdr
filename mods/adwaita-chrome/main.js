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

// The sidebar's rail goes by its width, not a flag: dragging its edge narrows it too. During a
// toggle's slide (shared "sidebar.slide", until it settles or its time is up) the sidebar keeps
// its open layout, both ways.
const slideNow = () => { const s = shared("sidebar.slide"); return Boolean(s) && !s.settled && typeof s.until === "number" && Date.now() < s.until; };
const narrow = () => !slideNow() && (find(layout(), "sidebar")?.size?.px ?? Infinity) < 160;

// Sidebar toggle: folds the sidebar to the rail and back.
// The width slides over 250 ms (ease-out cubic): Herdr can't animate a layout node, so it is
// stepped every frame and the terminals reflow as it moves. During the slide the sidebar's mods
// keep their open layout and move with the edge (their fade()); the rail replaces it when the
// fold ends. On the rail the spaces list shows each space's agents, so the agents block is hidden
// once a fold ends and shown as soon as an unfold starts.
// The slide in progress is shared ("sidebar.slide"), so a newer toggle from any mod stops it,
// and a toggle mid-slide counts from where that slide was heading: an in-between width is never
// saved as the sidebar's width. Same code in adwaita-tabs (button, keys) and adwaita-chrome.
const RAIL = 72, SLIDE_MS = 250, SETTLE_PX = 12;
const fullWidth = () => shared("sidebar.width") ?? 268;
// "sidebar.railHidAgents" records that the rail hid the block, so unfolding (or adwaita-spaces,
// after a drag of the sidebar's edge) only brings back a block it hid itself.
function agentsBlock(show) {
  const node = find(layout(), "agents");
  if (!node || Boolean(node.hidden) !== show) return;
  if (show && !shared("sidebar.railHidAgents")) return;
  run(show ? "layout.show" : "layout.hide", { id: "agents" });
  setShared("sidebar.railHidAgents", !show);
}
function slideSidebar(cx, from, to, done) {
  const id = `${Date.now()}-${Math.random()}`;
  const start = Date.now();
  setShared("sidebar.slide", { id, to, until: start + SLIDE_MS + 100 });
  if (!cx?.spawn) { run("layout.resize", { id: "sidebar", px: to }); done?.(); setShared("sidebar.slide", null); return; }
  let settled = false;
  cx.spawn(async (acx) => {
    for (;;) {
      if (shared("sidebar.slide")?.id !== id) return;  // a newer toggle took over
      const k = Math.min(1, (Date.now() - start) / SLIDE_MS);
      const px = Math.round(from + (to - from) * (1 - (1 - k) ** 3));
      run("layout.resize", { id: "sidebar", px });
      // The ease-out spends its last ~100 ms on the final few pixels: hand over to the rail (and
      // hide the agents block) as the edge settles, so the rail fades in while it moves and the
      // sidebar never sits empty. The record stays, marked settled, so a toggle now still
      // counts from this slide's target.
      if (!settled && (k >= 1 || Math.abs(to - px) <= SETTLE_PX)) {
        settled = true;
        done?.();
        const slide = shared("sidebar.slide");
        if (slide?.id === id) setShared("sidebar.slide", { ...slide, settled: true });
      }
      if (k >= 1) {
        if (shared("sidebar.slide")?.id === id) setShared("sidebar.slide", null);
        return;
      }
      await acx.sleep(16);
    }
  });
}
function toggleSidebar(_e, cx) {
  const node = find(layout(), "sidebar");
  // A sidebar hidden entirely (Herdr's layout.toggle) comes back as it was, open or the rail.
  if (node?.hidden) { run("layout.show", { id: "sidebar" }); return; }
  const slide = shared("sidebar.slide");
  const midSlide = slide && typeof slide.until === "number" && Date.now() < slide.until;
  const from = node?.size?.px ?? fullWidth();
  const folding = (midSlide ? slide.to : from) >= 160;
  // Mods edited before the rail went by width still read the flag.
  setShared("sidebar.collapsed", folding);
  if (folding) {
    if (!midSlide) setShared("sidebar.width", from);
    slideSidebar(cx, from, RAIL, () => agentsBlock(false));
  } else {
    agentsBlock(true);
    slideSidebar(cx, from, fullWidth());
  }
}

// A toggle's slide moves the open sidebar rather than re-laying it out, as libadwaita's split
// views do: the content keeps its open width and its right edge rides the sidebar's edge, so
// nothing inside re-wraps from frame to frame. Whenever the sidebar switches between open and the
// rail (the end of a fold, the start of an unfold, a drag of its edge) the new content fades and
// slides in. Native transitions, no animation loop. Same code in adwaita-chrome, adwaita-spaces
// and adwaita-agents.
const FADE_IN = { duration: 180, easing: "ease-out" };
function fade(view, el, cx) {
  const mode = narrow();
  if (view.lastMode !== undefined && view.lastMode !== mode && cx) {
    view.entering = true;
    cx.timer.after(16, (cx) => { view.entering = false; cx.notify(); });
  }
  view.lastMode = mode;
  const slide = shared("sidebar.slide");
  // A slide whose record wasn't cleared still ends on time.
  if (cx && slideNow()) cx.timer.after(Math.max(0, slide.until - Date.now()) + 10, (cx) => cx.notify());
  const px = find(layout(), "sidebar")?.size?.px;
  const open = shared("sidebar.width") ?? 268;
  const moving = slideNow() && typeof px === "number" && px < open;
  // New content starts partly visible, so the switch never shows an empty sidebar.
  const content = view.entering
    ? el.relative().left(-4).opacity(0.35)
    : el.relative().left(0).opacity(1).transition("opacity", FADE_IN).transition("left", FADE_IN);
  return div().size_full().overflow_hidden().child(div().relative().h_full().flex_none()
    .when(moving, (d) => d.w(open).left(px - open))
    .when(!moving, (d) => d.size_full())
    .child(content));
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
      () => openOverlay({ mod: "adwaita-mainmenu", kind: "popup", width: 300, height: 175 }));
  }
  render(cx) {
    const t = theme();
    const collapsed = narrow();
    if (props()?.footer) {
      const row = (id, icon, label, dim, action) => h_flex().id(id).h(36).px(8).gap(12).items_center().rounded(9)
        .when(collapsed, el => el.relative().w(32).px(0).justify_center().tooltip(label))
        .text_color(dim ? t.dim : t.muted).hover(s => s.bg(t.hover).text_color(t.foreground)).cursor_pointer()
        .on_click(action).child(svg(`mods/adwaita-chrome/${icon}.svg`).size(16))
        .when(!collapsed, el => el.child(label));
      return fade(this, v_flex().size_full().bg(t.chrome).px(8).pt(4).pb(8).text_size(14.67)
        .when(collapsed, el => el.p(0).items_center())
        // The rail: just the ☰ main menu (Preferences is in it); the header has no room for it.
        .when(collapsed, el => el.justify_center().child(this.menuButton()))
        .when(!collapsed, el => el.child(row("machine", "plus", "Add machine", true, () => run("mod.open", { name: "adwaita-machine-add" })))), cx);
    }
    const mac = window()?.platform === "macos";
    const menu = this.menuButton();
    // An AdwHeaderBar: buttons at the ends, 6px from the edges; the title bold at the interface
    // size (11pt = 14.67px), centred on the whole bar, no app icon.
    return fade(this, h_flex().relative().size_full().bg(t.chrome).px(6).gap(6).items_center()
      .when(mac && !window()?.fullscreen && !collapsed, el => el.pl(76))
      .when(collapsed, el => el.justify_center())
      .when(!collapsed, el => el
        .child(div().absolute().left(0).right(0).top(0).bottom(0).flex().items_center().justify_center()
          .child(div().max_w(140).truncate().font_bold().text_size(14.67).text_color(t.foreground).child("Herdr")))
        .child(this.button("search", svg("mods/adwaita-chrome/search.svg").size(16), () => run("mod.open", { name: "adwaita-picker" })))
        .child(div().flex_1()))
      // The sidebar toggle is at the start of the content header (adwaita-tabs), as in libadwaita;
      // macOS keeps it here, beside the traffic lights (on its rail, the content header's unfolds it).
      .when(mac && !collapsed, el => el.child(this.button("sidebar-toggle", svg("mods/adwaita-chrome/sidebar.svg").size(16), toggleSidebar)))
      // The rail's header: search.
      .when(collapsed && !mac, el => el.child(this.button("search", svg("mods/adwaita-chrome/search.svg").size(16), () => run("mod.open", { name: "adwaita-picker" }))))
      .when(!collapsed, el => el.child(menu)), cx);
  }
}
