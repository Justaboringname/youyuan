#!/usr/bin/env python3
"""README image kit: shared look for every repo's banner and figures.

Copy this whole file into <repo>/assets/build/gen.py, then add the repo's own
hero() (and any extra figure functions) at the bottom and list them in BUILDERS.
Each figure is ONE layout function fed a theme dict, so the dark and light
variants share geometry exactly and differ only in colour.

Run from the repo root:  python3 assets/build/gen.py
Writes assets/<name>-dark.svg and assets/<name>-light.svg.
Standard library only.
"""
import os
import sys

OUT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

SANS = ('-apple-system, BlinkMacSystemFont, "Segoe UI", "Helvetica Neue", Arial, '
        '"PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", "Noto Sans CJK SC", sans-serif')
MONO = 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace'

# Same palette as claude-code-model-routing. Do not add colours: two accents only
# (clay = the thing that matters / warm, sage = the supporting / healthy side).
THEMES = {
    "dark": dict(
        bg="#181818", panel="#212121", hair="#2f2f2f",
        text="#ecece8", muted="#9b9a94",
        clay="#d97757", sage="#9bb07c",
        grid="#2a2a2a", axis="#4b4a46", conn="#5a5955", dots="#3b3b39", node="#333332",
        band="#ecece8", band_op="0.055", band_label="#9b9a94",
    ),
    "light": dict(
        bg="#faf9f5", panel="#ffffff", hair="#e6e3d9",
        text="#1f1e1c", muted="#6f6d66",
        clay="#b3532f", sage="#5f7347",
        grid="#ebe8df", axis="#c4c0b4", conn="#c4bfb2", dots="#dcd8cd", node="#dedacf",
        band="#1f1e1c", band_op="0.045", band_label="#67655e",
    ),
}

# Hero geometry (keep identical across repos so the profile reads as one set)
HERO_W, HERO_H = 1280, 420
LEFT_X = 72                 # eyebrow / tagline x; title sits 4px left of it
TITLE_MAX_W = 560           # title must end before x = 632
RIGHT_X0, RIGHT_X1 = 660, 1216   # right-hand diagram lives in this band
DIAG_Y0, DIAG_Y1 = 56, 364


def esc(s):
    return str(s).replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;")


def svg_open(w, h, title, desc=None):
    out = [
        '<?xml version="1.0" encoding="UTF-8"?>',
        f'<svg xmlns="http://www.w3.org/2000/svg" width="{w}" height="{h}" '
        f'viewBox="0 0 {w} {h}" role="img" aria-labelledby="t">',
        f'<title id="t">{esc(title)}</title>',
    ]
    if desc:
        out.append(f"<desc>{esc(desc)}</desc>")
    return out


def base_style(t, extra=""):
    return f"""<style>
.sans {{ font-family: {SANS}; }}
.mono {{ font-family: {MONO}; }}
.tx {{ fill: {t['text']}; }}
.mu {{ fill: {t['muted']}; }}
.clay {{ fill: {t['clay']}; }}
.sage {{ fill: {t['sage']}; }}
.eyebrow {{ font-size: 22px; letter-spacing: 4px; }}
.title {{ font-weight: 700; letter-spacing: -1.5px; }}
.tag {{ font-size: 28px; }}
.node {{ font-size: 24px; font-weight: 600; }}
.sub {{ font-size: 22px; }}
.cap {{ font-size: 22px; }}
.small {{ font-size: 20px; }}
.num {{ font-variant-numeric: tabular-nums; }}
{extra}</style>"""


def card(w, h, t):
    # 1px hairline border drawn on the half-pixel so it stays crisp.
    return (f'<rect x="0.5" y="0.5" width="{w - 1}" height="{h - 1}" rx="20" '
            f'fill="{t["bg"]}" stroke="{t["hair"]}" stroke-width="1"/>')


def hero_left(eyebrow, title, taglines, title_size=76):
    """Left block of the hero: mono eyebrow, big wordmark, up to 3 tagline lines.

    eyebrow: short category in CAPS, e.g. "MACOS MENU-BAR APP" (<= ~24 chars)
    title:   the wordmark, usually the repo name or a shorter form of it
    taglines: 1-3 short lines (<= ~34 characters each at 28px)
    title_size: lower it (min 56) if the title would pass TITLE_MAX_W.
    """
    out = [f'<text class="mono eyebrow mu" x="{LEFT_X}" y="104">{esc(eyebrow)}</text>',
           f'<text class="sans title tx" x="{LEFT_X - 4}" y="190" '
           f'style="font-size:{title_size}px">{esc(title)}</text>']
    for i, line in enumerate(taglines[:3]):
        out.append(f'<text class="sans tag mu" x="{LEFT_X}" y="{250 + 40 * i}">{esc(line)}</text>')
    return out


def write_all(builders):
    """builders: {"hero": fn(t) -> svg string, ...}. Writes <name>-{dark,light}.svg."""
    for name, fn in builders.items():
        for mode, t in THEMES.items():
            path = os.path.join(OUT, f"{name}-{mode}.svg")
            with open(path, "w", encoding="utf-8") as f:
                f.write(fn(t))
            print("wrote", os.path.relpath(path))




def hero(t):
    """The island pavilion, its lanterns and a stone arch over the pond."""
    W, H = HERO_W, HERO_H
    s = svg_open(W, H, "Youyuan 游园. A lantern walk through a Suzhou garden.",
                 "A moonlit pavilion, an arched bridge and their reflections.")
    s += [base_style(t), card(W, H, t)]
    s += hero_left("3D BROWSER GAME", "Youyuan 游园",
                   ["A lantern walk in a Suzhou garden.", "Fourteen sights, one HTML file.", "Play offline in your browser."])
    def path(d, color="text", width=3, fill="none", opacity=1):
        s.append(f'<path d="{d}" fill="{t.get(fill, fill)}" stroke="{t.get(color, color)}" '
                 f'stroke-width="{width}" stroke-linecap="round" stroke-linejoin="round" opacity="{opacity}"/>')

    def circle(x, y, r, color, opacity=1):
        s.append(f'<circle cx="{x}" cy="{y}" r="{r}" fill="{t[color]}" opacity="{opacity}"/>')

    circle(811, 123, 52, "sage", .12)
    circle(811, 123, 40, "sage")
    path("M670 179 Q717 139 753 165 T843 169 Q898 135 949 173 T1030 183 L1198 254 H670Z", "none", 0, "sage", .09)
    path("M697 122 H758 M728 132 H789 M825 104 H880 M874 114 H909", "conn", 2)
    for x, y in [(722, 82), (886, 64), (1172, 112), (1197, 176), (826, 203), (677, 148)]:
        circle(x, y, 2.4, "clay")

    # Arch and reflected intrados.
    path("M671 275 Q809 162 948 275 H909 C867 193 752 193 710 275 Z", "text", 3, "panel")
    path("M676 252 Q809 145 943 252", "muted", 3)
    for x in [688, 724, 764, 809, 854, 894, 930]:
        y = round(198.5 + .00301 * (x - 809) ** 2)
        path(f"M{x} {y-5} v23", "muted", 3)
        circle(x, y-6, 3.6, "muted")
    path("M710 281 Q746 334 810 334 T909 281", "conn", 2)
    path("M678 276 H1204 M697 288 H764 M868 289 H1005 M1158 289 H1194", "axis", 2)
    # Pavilion on a stone platform.
    path("M923 275 L943 261 H1154 L1173 275Z", "text", 3, "bg")
    path("M939 253 H1157 V261 H939Z", "text", 3, "panel")
    for x in (954, 997, 1099, 1142):
        path(f"M{x} 164 V251", "text", 7)
    path("M950 185 H1146 M953 225 H997 M1098 225 H1141", "text", 4)
    for x in range(963, 1142, 10):
        if x < 996 or x > 1102:
            path(f"M{x} 226 V252", "muted", 2)
    path("M1048 77 V97", "text", 4)
    circle(1048, 81, 5, "clay")
    path("M1048 94 C1016 130 951 155 900 127 Q922 164 965 168 H1131 Q1174 164 1196 127 C1145 155 1080 130 1048 94Z", "text", 4, "text")
    path("M1048 98 Q1021 144 977 157 M1048 98 Q1075 144 1119 157", "bg", 2, opacity=.6)
    path("M924 148 Q935 169 1048 163 Q1161 169 1172 148", "bg", 2, opacity=.6)
    for x in [930, 1048, 1166]:
        path(f"M{x} 160 V183 M{x} 210 v12", "clay", 2.5)
        circle(x, 196, 22, "clay", .1)
        s.append(f'<ellipse cx="{x}" cy="196" rx="12" ry="15" class="clay"/>')
        path(f"M{x-6} 181 h12 M{x-6} 211 h12", "text", 3)
        path(f"M{x} 184 q-8 11 0 23", "bg", 1.5, opacity=.65)
        for i, w in enumerate([14, 9, 13, 6, 3]):
            dx = x + [0, -3, 4, 0, 2][i]
            path(f"M{dx-w} {299+i*10} h{2*w}", "clay", 3, opacity=1-.15*i)
    for i, w in enumerate([25, 37, 26, 12]):
        x = 810 + [0, -5, 3, -3][i]
        path(f"M{x-w} {282+i*11} h{2*w}", "sage", 4, opacity=.9-.15*i)
    path("M682 312 h42 M733 322 h37 M770 347 h73 M863 312 h34 M972 315 h44 M1077 301 h57 M1103 343 h37 M1160 357 h-86 M912 354 h94", "axis", 2)
    s.append("</svg>")
    return "\n".join(s) + "\n"


BUILDERS = {"hero": hero}
if __name__ == "__main__":
    sys.exit(write_all(BUILDERS))
