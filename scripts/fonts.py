#!/usr/bin/env python3
"""Static SemiBold and Bold instances of GNOME's variable Adwaita Sans for Herdr.

Herdr's text renderer (GPUI) takes the variable font's default instance only, so
font_semibold()/font_bold() render Regular. GNOME draws header bar titles and
headings bold. These static files, loaded from a mod's fonts/ folder, give
Herdr real weights under the same family name.

Run with the repo's venv (fontTools): .venv/bin/python scripts/fonts.py
Source: /usr/share/fonts/adwaita-sans-fonts/AdwaitaSans-Regular.ttf (SIL OFL 1.1).
"""
import pathlib
import shutil

from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont

SRC = pathlib.Path("/usr/share/fonts/adwaita-sans-fonts/AdwaitaSans-Regular.ttf")
LICENSE = pathlib.Path("/usr/share/licenses/adwaita-sans-fonts/LICENSE")
OUT = pathlib.Path(__file__).resolve().parent.parent / "mods" / "adwaita-chrome" / "fonts"
WEIGHTS = {"SemiBold": 600, "Bold": 700}


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    for style, wght in WEIGHTS.items():
        font = TTFont(SRC)
        inst = instantiateVariableFont(font, {"wght": wght}, updateFontNames=False)
        name = inst["name"]
        # Family "Adwaita Sans", subfamily = the weight, so a bold request finds it.
        for rec in list(name.names):
            if rec.nameID in (16, 17, 25):  # typographic family/subfamily, variations prefix
                name.removeNames(nameID=rec.nameID)
        name.setName("Adwaita Sans", 1, 3, 1, 0x409)
        name.setName(style, 2, 3, 1, 0x409)
        name.setName(f"Adwaita Sans {style}", 4, 3, 1, 0x409)
        name.setName(f"AdwaitaSans-{style}", 6, 3, 1, 0x409)
        inst["OS/2"].usWeightClass = wght
        inst["OS/2"].fsSelection = (inst["OS/2"].fsSelection & ~0b1100001) | (0b100000 if wght >= 700 else 0)
        inst["head"].macStyle = 1 if wght >= 700 else 0
        path = OUT / f"AdwaitaSans-{style}.ttf"
        inst.save(path)
        print(path)
    shutil.copy(LICENSE, OUT / "LICENSE-AdwaitaSans.txt")


if __name__ == "__main__":
    main()
