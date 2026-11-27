import { View, div, svg, image } from "gpui-kit";
import { h_flex, ScrollHandle } from "gpui-base";
import { spaces, panes, run, openOverlay, theme, window, shared, setShared, layout, settings, exec, checking, nextCommand } from "herdr";

// GNOME's button layout ("appmenu:close"): the window controls after the colon, in order.
const CONTROLS = new Set(["minimize", "maximize", "close"]);
function endControls(gsetting) {
  const end = gsetting.trim().replace(/^'|'$/g, "").split(":")[1] ?? "";
  return end.split(",").map(s => s.trim()).filter(s => CONTROLS.has(s));
}
// libadwaita: flat buttons hover at 7% of the text colour, press at 16%; window controls
// are circles filled at 10%, 15% on hover, 30% pressed.
const alpha = (hex, a) => hex + Math.round(a * 255).toString(16).padStart(2, "0");

function find(node, id) {
  if (node?.id === id) return node;
  for (const child of node?.children ?? []) {
    const found = find(child, id);
    if (found) return found;
  }
  return null;
}

// Same as the agents mod: drops a status glyph, keeps a leading bracket or quote.
const clean = (s) => (s ?? "").replace(/^[^\p{L}\p{N}\p{Ps}\p{Pi}]+/u, "").replace(/^\[ [!.] \] /, "").trim();

// A tab Herdr named (unnamed, or after its program) follows its agent's live
// title, as the agents list does; a name the person gave stays.
function label(tab, lead) {
  const prog = lead?.program?.name;
  const base = tab.named ? tab.name : prog ?? "Terminal";
  if (!lead?.program?.agent) return base;
  const live = clean(lead.title);
  // clean() would strip a path's leading ~ or /: test the title with only its status glyph gone.
  const path = /^[~/]|^[A-Za-z]:\\/.test((lead.title ?? "").replace(/^[^\p{L}\p{N}~/]+/u, ""));
  const telling = live && live !== lead.terminal && live !== prog && !path && !live.includes("@") && live.toLowerCase() !== lead.program.key;
  return (tab.name === prog || !tab.named) && telling ? live : base;
}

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

export default class Tabs extends View {
  init(_props, cx) {
    // keys.json's layout:Adwaita sends "adwaita-tabs.sidebar" (Ctrl+Shift+B, F9): the same
    // toggle as the button, not Herdr's hide-entirely.
    if (!checking()) cx.spawn(async (acx) => { for (;;) { if (await nextCommand() === "sidebar") toggleSidebar(null, acx); } });
    this.controls = ["close"];
    if (!checking()) {
      exec("gsettings", ["get", "org.gnome.desktop.wm.preferences", "button-layout"])
        .then(r => { if (r.code === 0) { this.controls = endControls(r.stdout); cx.notify(); } })
        .catch(() => {});
    }
    this.pressed = null;
    this.scroll = ScrollHandle.new();
    try { this.panels = JSON.parse(localStorage.getItem("panels") ?? "{}"); } catch { this.panels = {}; }
    if (!this.panels || typeof this.panels !== "object" || Array.isArray(this.panels)) this.panels = {};
    this.swipe = { acc: 0, steps: 0, at: 0, last: 0 };
  }

  // One tab per wheel notch. A touchpad or smooth-scrolling mouse sends many
  // small events per gesture: a short swipe or one smoothed notch (about
  // 25 px) switches one tab, a longer swipe keeps going a tab per 60 px, at
  // most one every 100 ms so each shows.
  wheel(e) {
    if (e.delta_lines) {
      if (e.delta_lines.y) run(e.delta_lines.y > 0 ? "tab.prev" : "tab.next");
      return;
    }
    const s = this.swipe, now = Date.now();
    // Phases often arrive only as moves (a macOS touchpad included): a pause
    // or a turn starts a new gesture.
    if (e.touch_phase === "started" || now - s.at > 250 || e.delta.y * s.acc < 0) Object.assign(s, { acc: 0, steps: 0 });
    s.at = now;
    s.acc += e.delta.y;
    const need = s.steps ? 60 : 20;
    if (Math.abs(s.acc) < need || now - s.last < 100) return;
    s.acc -= Math.sign(s.acc) * need;
    s.steps++;
    s.last = now;
    run(e.delta.y > 0 ? "tab.prev" : "tab.next");
  }

  // The side panel is remembered per space: switching shows that space's choice
  // (closed if it never had one), and opening or closing it records it.
  syncPanel(space, panel, body, enabled) {
    if (!space || !panel) return;
    const now = panel.hidden ? null : body?.active ?? null;
    if (space.id !== this.space) {
      const first = this.space === undefined;
      this.space = space.id; this.pending = null;
      if (!(first && !(space.id in this.panels))) {
        const stored = this.panels[space.id] ?? null, want = enabled.includes(stored) ? stored : null;
        if (want !== now) {
          this.pending = { want, until: Date.now() + 1000 };
          if (want) { run("layout.select", { stack: "panel-body", child: want }); run("layout.show", { id: "panel" }); }
          else run("layout.hide", { id: "panel" });
          return;
        }
      }
    }
    // Until the restore lands (or something else won), the old state isn't a choice.
    if (this.pending) {
      if (this.pending.want !== now && Date.now() < this.pending.until) return;
      this.pending = null;
    }
    if (this.panels[space.id] === now) return;
    this.panels[space.id] = now;
    localStorage.setItem("panels", JSON.stringify(this.panels));
  }

  render() {
    const t = theme();
    const space = spaces().find(p => p.active);
    const shown = space?.tabs ?? [];
    const active = shown.findIndex(tab => tab.active);
    const selected = shown[active]?.id;
    if (selected !== this.selected || active !== this.selectedIndex) {
      this.selected = selected;
      this.selectedIndex = active;
      if (active >= 0) this.scroll.scroll_to_item(active);
    }
    const stop = (_e, cx) => cx.stop_propagation();
    const button = (id, label, action) => div().id(id).size(34).flex_none().flex().items_center().justify_center().rounded(9).text_color(t.foreground)
      .hover(s => s.bg(alpha(t.foreground, 0.07))).active(s => s.bg(alpha(t.foreground, 0.16)))
      .on_mouse_down("left", stop).on_click(action).child(label);
    // A window control: a 24px circle with GTK's own icon, inside a 34px hit area.
    const control = (name) => {
      const icon = name === "maximize" && w?.maximized ? "window-restore" : `window-${name}`;
      return div().id(`window-${name}`).size(34).flex_none().flex().items_center().justify_center()
        .on_mouse_down("left", stop).on_click(() => run(`window.${name}`))
        .child(div().id(`window-${name}-circle`).size(24).rounded(12).flex().items_center().justify_center()
          .bg(alpha(t.foreground, 0.10)).text_color(t.foreground)
          .hover(s => s.bg(alpha(t.foreground, 0.15))).active(s => s.bg(alpha(t.foreground, 0.30)))
          .child(svg(`mods/adwaita-tabs/${icon}-symbolic.svg`).size(16)));
    };
    const item = (c, i) => {
      const lead = panes().find(p => p.tab === c.id && p.program?.agent) ?? panes().find(p => p.tab === c.id);
      const program = lead?.program;
      const name = label(c, lead);
      // An AdwTabBar tab: flat, 9px radius; the selected one filled at 10% of the text colour.
      return h_flex().id(`tab-${c.id}`).h(34).px(10).gap(7).rounded(9).items_center().flex_none().text_size(14.67)  // 11pt, the interface size, as AdwTabBar
        // A rename or status dot on this or an earlier tab can push the active one out.
        .when(i <= active, el => el.on_size_change((_size, cx) => { this.scroll.scroll_to_item(active); cx.notify(); }))
        .bg(c.active ? alpha(t.foreground, 0.10) : alpha(t.foreground, 0)).text_color(c.active ? t.foreground : t.muted)
        .hover(s => s.bg(alpha(t.foreground, c.active ? 0.13 : 0.07)))
        .on_mouse_down("left", (e, cx) => { cx.stop_propagation(); this.pressed = i; if (e.click_count === 2) run("tab.rename", { id: c.id }); })
        .on_mouse_up("left", () => {
          const from = this.pressed; this.pressed = null;
          if (from !== null && from !== i) run("tab.move", { id: shown[from].id, index: space.tabs.findIndex(x => x.id === c.id) + 1 });
          else run("tab.select", { id: c.id });
        })
        .on_mouse_down("right", (_e, cx) => { cx.stop_propagation(); openOverlay({ mod: "menu", kind: "popup", width: 200, props: { tab: "tab", target: { id: c.id, space: space.id } } }); })
        .when(Boolean(program?.icon), el => el.child(program.tint ? svg(program.icon).size(16).text_color(t.muted) : image(program.icon).size(16)))
        .child(div().max_w(170).truncate().child(c.zoomed ? `${name} Z` : name))
        .when(c.status === "working", el => el.child(svg("mods/adwaita-chrome/spinner.svg").size(12).flex_none().text_color(t.working).spin(900)))
        .when(c.status === "blocked" || c.status === "done", el => el.child(div().size(6).rounded(3).bg(t[c.status])))
        .when(c.active, el => el.child(div().id(`close-${c.id}`).text_color(t.dim).on_mouse_down("left", stop).on_click((_e, cx) => { cx.stop_propagation(); run("tab.close", { id: c.id }); }).child(svg("mods/adwaita-tabs/window-close-symbolic.svg").size(16))));
    };
    const root = layout(), sidebar = find(root, "sidebar"), w = window();
    // Old saved rails and a dragged-narrow sidebar can be smaller than the window buttons.
    const lightsPadding = w?.platform === "macos" && w.titlebar === "none" && !w.fullscreen && root?.traffic_lights
      ? Math.max(10, (root.traffic_lights[0] + 64) / settings().zoom - (sidebar?.hidden ? 0 : sidebar?.size?.px ?? 0))
      : 6;  // libadwaita's header bar padding, as on the sidebar's header
    const panel = find(root, "panel"), body = find(root, "panel-body");
    const enabled = shared("workspace.panels") ?? ["files", "changes"];
    this.syncPanel(space, panel, body, enabled);
    const panelButton = (id, label, icon) => {
      const on = panel && !panel.hidden && body?.active === id;
      return h_flex().id(`panel-${id}`).h(26).px(8).gap(5).flex_none().items_center().rounded(6)
        .text_size(13.54).bg(on ? t.selected : t.chrome).text_color(on ? t.foreground : t.muted)
        .hover(s => s.bg(t.hover)).on_mouse_down("left", stop)
        .on_click(() => {
          if (on) run("layout.hide", { id: "panel" });
          else { run("layout.select", { stack: "panel-body", child: id }); run("layout.show", { id: "panel" }); }
        }).child(svg(icon).size(14)).child(label);
    };
    // The content-side header bar is flat: the terminal's own colour, no line below.
    return h_flex().size_full().min_w(0).px(6).pl(lightsPadding).gap(3).items_center().bg(t.background)
      // macOS has its own toggle by the traffic lights (adwaita-chrome); on the rail, or with the
      // sidebar hidden, it shows here too.
      .when(w?.platform !== "macos" || !sidebar || sidebar.hidden || (sidebar.size?.px ?? Infinity) < 160, el => el.child(button("sidebar-toggle", svg("mods/adwaita-chrome/sidebar.svg").size(16), toggleSidebar)))
      .on_mouse_up("left", () => { this.pressed = null; })
      .on_scroll_wheel(e => this.wheel(e))
      .child(h_flex().id("tab-scroll").flex_1().min_w(0).h_full().items_center().gap(3).overflow_x_scrollbar().track_scroll(this.scroll)
        .on_size_change((_size, cx) => { if (active >= 0) { this.scroll.scroll_to_item(active); cx.notify(); } })
        .children(shown.map(item)))
      .child(button("tab-new", svg("mods/adwaita-tabs/tab-new-symbolic.svg").size(16), () => openOverlay({ mod: "adwaita-new-menu", kind: "popup", width: 300, height: 530 })))
      .when(enabled.includes("files"), el => el.child(panelButton("files", "Files", "mods/files/file.svg")))
      .when(enabled.includes("changes"), el => el.child(panelButton("changes", "Changes", "mods/changes/changes.svg")))
      .when(Boolean(w?.buttons) && this.controls.length > 0, el => el.child(div().w(6).flex_none()).children(this.controls.map(control)));
  }
}
