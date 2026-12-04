#!/usr/bin/env python3
"""Write themes/Adwaita-{Light,Dark}.json for Herdr (shown as "Adwaita Light/Dark").

Herdr theme files take literal #rrggbb only (no alpha in most slots, no var()),
so libadwaita's translucent colours are flattened onto the surface they sit on.

Sources (GNOME 49 on Fedora 43, extracted on this machine):
- libadwaita: `gresource extract /usr/lib64/libadwaita-1.so.0 /org/gnome/Adwaita/styles/default.css`
- Ptyxis' default "GNOME" palette (terminal colours):
  `gresource extract /usr/bin/ptyxis /org/gnome/Ptyxis/palettes/gnome.palette`

Usage: scripts/palette.py [accent]   # GNOME accent name or #rrggbb, default yellow
"""
import json
import pathlib
import sys

ROOT = pathlib.Path(__file__).resolve().parent.parent

# libadwaita's accent fills (--accent-<name>) and whether the text on them is dark.
ACCENTS = {
    "blue": ("#3584e4", False), "teal": ("#2190a4", False), "green": ("#3a944a", False),
    "yellow": ("#c88800", True), "orange": ("#ed5b00", False), "red": ("#e62d42", False),
    "pink": ("#d56199", False), "purple": ("#9141ac", False), "slate": ("#6f8396", False),
}

# Ptyxis "GNOME" palette, verbatim.
PTYXIS = {
    "light": {
        "background": "#ffffff", "foreground": "#1d1d20", "cursor": "#1d1d20",
        "ansi": ["#1d1d20", "#c01c28", "#26a269", "#a2734c", "#12488b", "#a347ba", "#2aa1b3", "#cfcfcf",
                 "#5d5d5d", "#f66151", "#33d17a", "#e9ad0c", "#2a7bde", "#c061cb", "#33c7de", "#ffffff"],
    },
    "dark": {
        "background": "#1c1c1f", "foreground": "#ffffff", "cursor": "#ffffff",
        "ansi": ["#241f31", "#c01c28", "#2ec27e", "#f5c211", "#1e78e4", "#9841bb", "#0ab9dc", "#c0bfbc",
                 "#5e5c64", "#ed333b", "#57e389", "#f8e45c", "#51a1ff", "#c061cb", "#4fd2fd", "#f6f5f4"],
    },
}

# libadwaita surfaces. fg is (rgb, alpha): light text is rgb(0 0 6 / 80%), dark is white.
ADW = {
    "light": dict(window="#fafafb", view="#ffffff", headerbar="#ffffff", sidebar="#ebebed", secondary_sidebar="#f3f3f5",
                  popover="#ffffff", dialog="#fafafb", card="#ffffff", fg=("#000006", 0.80)),
    "dark": dict(window="#222226", view="#1d1d20", headerbar="#2e2e32", sidebar="#2e2e32", secondary_sidebar="#28282c",
                 popover="#36363a", dialog="#36363a", card=None, fg=("#ffffff", 1.0)),
}
STATUS = {  # Adwaita palette: blue_3, yellow_5/4, green_5/4, light_5/dark_1
    "light": dict(working="#1c71d8", blocked="#c88800", done="#26a269", idle="#9a9996", unknown="#9a9996"),
    "dark": dict(working="#62a0ea", blocked="#f5c211", done="#33d17a", idle="#77767b", unknown="#77767b"),
}


def rgb(h):
    h = h.lstrip("#")
    return tuple(int(h[i:i + 2], 16) / 255 for i in (0, 2, 4))


def hexc(c):
    return "#" + "".join(f"{round(max(0, min(1, v)) * 255):02x}" for v in c)


def mix(fg, alpha, bg):
    """fg at alpha over an opaque bg."""
    f, b = rgb(fg), rgb(bg)
    return hexc(tuple(fv * alpha + bv * (1 - alpha) for fv, bv in zip(f, b)))


# oklab, for libadwaita's standalone accent: oklab(from accent min(l,0.5)|max(l,0.85) a b)
def _lin(v):
    return v / 12.92 if v <= 0.04045 else ((v + 0.055) / 1.055) ** 2.4


def _gam(v):
    return 12.92 * v if v <= 0.0031308 else 1.055 * v ** (1 / 2.4) - 0.055


def to_oklab(c):
    r, g, b = (_lin(v) for v in c)
    l_ = (0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b) ** (1 / 3)
    m_ = (0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b) ** (1 / 3)
    s_ = (0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b) ** (1 / 3)
    return (0.2104542553 * l_ + 0.7936177850 * m_ - 0.0040720468 * s_,
            1.9779984951 * l_ - 2.4285922050 * m_ + 0.4505937099 * s_,
            0.0259040371 * l_ + 0.7827717662 * m_ - 0.8086757660 * s_)


def from_oklab(lab):
    L, a, b = lab
    l_ = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3
    m_ = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3
    s_ = (L - 0.0894841775 * a - 1.2914855480 * b) ** 3
    return tuple(_gam(v) for v in (
        4.0767416621 * l_ - 3.3077115913 * m_ + 0.2309699292 * s_,
        -1.2684380046 * l_ + 2.6097574011 * m_ - 0.3413193965 * s_,
        -0.0041960863 * l_ - 0.7034186147 * m_ + 1.7076147010 * s_))


def standalone(accent, mode):
    L, a, b = to_oklab(rgb(accent))
    L = min(L, 0.5) if mode == "light" else max(L, 0.85)
    return hexc(from_oklab((L, a, b)))


def theme(mode, accent, dark_text):
    s, p = ADW[mode], PTYXIS[mode]
    fg, fa = s["fg"]
    on = lambda base, a: mix(fg, fa * a, base)  # noqa: E731  text/lines at alpha a of fg
    text = mix(fg, fa, s["view"])
    chrome = s["sidebar"]
    card = s["card"] or mix("#ffffff", 0.08, s["window"])
    colors = {
        "canvas": s["view"],              # behind pane cards: the content area
        "surface": s["view"],
        "chrome": chrome,                 # sidebar and header bars
        "popover": s["popover"],
        "raised": card,
        "hover": on(chrome, 0.07),        # libadwaita flat button hover
        "selected": on(chrome, 0.10),     # sidebar row :selected
        "border": on(s["view"], 0.15),    # --border-opacity
        "input": on(s["view"], 0.10) if mode == "dark" else mix("#000006", 0.06, s["view"]),
        "foreground": text,
        "muted": on(s["view"], 0.55),     # --dim-opacity
        "dim": on(s["view"], 0.50),       # --disabled-opacity
        "accent": standalone(accent, mode),
        "accent_foreground": mix("#000000", 0.8, accent) if dark_text else "#ffffff",
        "solid": accent,
        "solid_foreground": mix("#000000", 0.8, accent) if dark_text else "#ffffff",
        "selection": mix(accent, 0.30, p["background"]),
        # libadwaita sidebar_border_color (rgb(0 0 6 / 36% dark, 7% light)) on the sidebar:
        # the sidebar meets the content with a shade, not a light line. Our own name,
        # used by layouts/adwaita.json's divider.
        "sidebar_border": mix("#000006", 0.36 if mode == "dark" else 0.07, chrome),
        # libadwaita's secondary sidebar and its border (secondary_sidebar_border_color, same
        # alphas). Our own names; no longer read since 2026-12-05: the side panels are top-level
        # sidebars at the window's end and take the sidebar colour (chrome, sidebar_border).
        "secondary_sidebar": s["secondary_sidebar"],
        "secondary_sidebar_border": mix("#000006", 0.36 if mode == "dark" else 0.07, s["secondary_sidebar"]),
        **STATUS[mode],
    }
    return {
        "background": p["background"],
        "foreground": p["foreground"],
        "selection": mix(accent, 0.30, p["background"]),
        "cursor": p["cursor"],
        "ansi": p["ansi"],
        "colors": colors,
    }


def main():
    name = sys.argv[1] if len(sys.argv) > 1 else "yellow"
    accent, dark_text = ACCENTS.get(name, (name, False))
    for mode in ("light", "dark"):
        out = ROOT / "themes" / f"Adwaita-{mode.capitalize()}.json"
        out.write_text(json.dumps(theme(mode, accent, dark_text), indent=2) + "\n")
        print(out)


if __name__ == "__main__":
    main()
