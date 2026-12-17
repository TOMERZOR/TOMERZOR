#!/usr/bin/env python3
"""Generate team-emblem sketches as standalone SVG files."""
import os, sys

OUT = sys.argv[1] if len(sys.argv) > 1 else "."

# ---------------------------------------------------------------- components

# Adjustable ("Swedish") wrench, vertical, origin at centre, head at top.
import math as _m

def _wrench_path():
    # head drawn upright, then tilted 15deg about the neck like a real adjustable wrench
    head = [
        ("L", -46, -96, "C", (-16, -64), (-46, -72)),
    ]
    def rot(x, y, a=-15, cx=0, cy=-58):
        r = _m.radians(a); dx, dy = x - cx, y - cy
        return (cx + dx * _m.cos(r) - dy * _m.sin(r), cy + dx * _m.sin(r) + dy * _m.cos(r))
    def P(x, y):
        X, Y = rot(x, y); return f"{X:.1f} {Y:.1f}"
    d = (
        "M -16 132 L -16 -58 "
        f"C -16 -68 {P(-48, -72)} {P(-48, -98)} "
        f"L {P(-48, -126)} Q {P(-48, -140)} {P(-35, -140)} "
        f"L {P(-27, -140)} Q {P(-15, -140)} {P(-15, -129)} "
        f"L {P(-15, -121)} Q {P(-15, -110)} {P(-4, -110)} "
        f"L {P(4, -110)} Q {P(15, -110)} {P(15, -121)} "
        f"L {P(15, -143)} Q {P(15, -154)} {P(26, -154)} "
        f"L {P(35, -154)} Q {P(48, -154)} {P(48, -140)} "
        f"L {P(48, -98)} C {P(48, -72)} 16 -68 16 -58 "
        "L 16 132 A 16 16 0 0 1 -16 132 Z "
        "M 0 113 m -7 0 a 7 7 0 1 0 14 0 a 7 7 0 1 0 -14 0 Z"
    )
    return d, P

WRENCH_BODY, _WP = _wrench_path()


def wrench(fill, stroke, detail, sw, angle, cx, cy, s, mirror=False):
    sx = -s if mirror else s
    knurl = "".join(
        f'<line x1="{x}" y1="-104" x2="{x}" y2="-90"/>' for x in (-29, -24, -19, -14, -9)
    )
    return f'''
    <g transform="translate({cx} {cy}) rotate({angle}) scale({sx} {s})">
      <path d="{WRENCH_BODY}" fill="{fill}" fill-rule="evenodd" stroke="{stroke}"
            stroke-width="{sw / s:.2f}" stroke-linejoin="round"/>
      <rect x="-7" y="-40" width="14" height="135" rx="7" fill="{detail}" opacity=".55"/>
      <g transform="rotate(-15 0 -58)">
        <line x1="-48" y1="-111" x2="-15" y2="-111" stroke="{stroke}" stroke-width="{sw * .6 / s:.2f}"/>
        <rect x="-33" y="-105" width="28" height="16" rx="4" fill="{detail}" stroke="{stroke}" stroke-width="{sw * .5 / s:.2f}"/>
        <g stroke="{stroke}" stroke-width="{sw * .35 / s:.2f}">{knurl}</g>
      </g>
    </g>'''


def crossed_wrenches(st, cx, cy, s, sw=None):
    sw = st["ow"] if sw is None else sw
    a = wrench(st["wrench"], st["wrench_ol"], st["wrench_detail"], sw, -42, cx, cy, s)
    b = wrench(st["wrench"], st["wrench_ol"], st["wrench_detail"], sw, 42, cx, cy, s, mirror=True)
    return a + b


# Bold "5" in a 0..68 x 0..100 box.
FIVE = (
    "M 10 0 H 64 V 19 H 28 L 26.5 35 C 31 33.5 36 33 41 33 "
    "C 57 33 69 45 69 64 C 69 86 53 101 32 101 C 18 101 7 95 0 86 "
    "L 13 72 C 18 78 24 82 32 82 C 43 82 50 75 50 65 C 50 55 43 49 34 49 "
    "C 27 49 21 52 17 57 L 3 53 Z"
)


def five(cx, cy, h, fill, stroke="none", sw=0):
    s = h / 101
    return (
        f'<path d="{FIVE}" transform="translate({cx - 34.5 * s:.2f} {cy - 50.5 * s:.2f}) scale({s:.4f})" '
        f'fill="{fill}" stroke="{stroke}" stroke-width="{sw / s:.2f}" stroke-linejoin="round" '
        f'paint-order="stroke"/>'
    )


def almond(w, h):
    c = h * 1.33
    return f"M {-w} 0 C {-w * .5} {-c}, {w * .5} {-c}, {w} 0 C {w * .5} {c}, {-w * .5} {c}, {-w} 0 Z"


def eye(uid, st, cx, cy, w, h, pupil="dot", five_in=None, lashes=False):
    """pupil: 'dot' | 'keyhole' | 'five'"""
    ir = h * .9
    parts = [f'<g transform="translate({cx} {cy})">']
    parts.append(f'<clipPath id="eyeclip{uid}"><path d="{almond(w, h)}"/></clipPath>')
    if lashes:
        for ang in (-60, -35, -12, 12, 35, 60):
            parts.append(
                f'<line x1="0" y1="{-h - 8}" x2="0" y2="{-h - 26}" stroke="{st["eye_ol"]}" '
                f'stroke-width="{st["ow"] * .8}" stroke-linecap="round" transform="rotate({ang} 0 {h * .9})"/>'
            )
    parts.append(f'<path d="{almond(w, h)}" fill="{st["sclera"]}"/>')
    parts.append(f'<g clip-path="url(#eyeclip{uid})">')
    parts.append(f'<circle r="{ir}" fill="{st["iris"]}"/>')
    parts.append(f'<circle r="{ir * .78}" fill="none" stroke="{st["iris2"]}" stroke-width="{ir * .08}" opacity=".6"/>')
    if pupil == "dot":
        parts.append(f'<circle r="{ir * .42}" fill="{st["pupil"]}"/>')
    elif pupil == "keyhole":
        k = ir * .3
        parts.append(
            f'<path d="M 0 {-k * 1.6} a {k} {k} 0 0 1 {k * .62} {k * 1.83} L {k * .9} {k * 2.0} '
            f'H {-k * .9} L {-k * .62} {k * .23} A {k} {k} 0 0 1 0 {-k * 1.6} Z" '
            f'transform="translate(0 {-k * .1})" fill="{st["pupil"]}"/>'
        )
    elif pupil == "five":
        parts.append(f'<circle r="{ir * .68}" fill="{st["pupil"]}"/>')
        parts.append(five(0, 1, ir * 1.0, st["five_in_eye"]))
    parts.append(f'<circle cx="{-ir * .42}" cy="{-ir * .42}" r="{ir * .16}" fill="#fff" opacity=".9"/>')
    parts.append("</g>")
    parts.append(
        f'<path d="{almond(w, h)}" fill="none" stroke="{st["eye_ol"]}" stroke-width="{st["ow"]}" stroke-linejoin="round"/>'
    )
    parts.append("</g>")
    return "".join(parts)


# Bat wing, right side, shoulder at origin.
WING = (
    "M 0 0 C 50 -40, 100 -110, 150 -132 L 148 -156 L 166 -134 "
    "C 205 -138, 245 -126, 274 -96 "
    "Q 214 -52, 242 12 Q 190 4, 176 54 Q 122 34, 100 86 Q 52 54, 0 92 Z"
)
WING_BONES = "M 152 -132 Q 210 -60 242 12 M 152 -132 Q 170 -40 176 54 M 152 -132 Q 125 -10 100 86"


def wings(st, sx, sy, s, gap):
    """sx,sy: right shoulder.  gap: mirror centre x."""
    body = (
        f'<path d="{WING}" fill="{st["wing"]}" stroke="{st["wing_ol"]}" stroke-width="{st["ow"] / s:.2f}" '
        f'stroke-linejoin="round"/>'
        f'<path d="{WING_BONES}" fill="none" stroke="{st["wing_bone"]}" stroke-width="{st["ow"] * .55 / s:.2f}" '
        f'stroke-linecap="round"/>'
    )
    r = f'<g transform="translate({sx} {sy}) scale({s})">{body}</g>'
    l = f'<g transform="translate({2 * gap - sx} {sy}) scale({-s} {s})">{body}</g>'
    return l + r


def hand_emoji_shapes():
    # thumb on the viewer's left
    fingers = [
        # x, top, w, rot, pivot-y
        (195, 118, 48, -6),
        (249, 92, 48, -1),
        (303, 108, 48, 4),
        (357, 148, 48, 10),
    ]
    out = []
    for x, top, w, rot in fingers:
        out.append(
            f'<rect x="{x}" y="{top}" width="{w}" height="{320 - top}" rx="{w / 2}" '
            f'transform="rotate({rot} {x + w / 2} 320)"/>'
        )
    out.append('<rect x="-26" y="-150" width="52" height="172" rx="26" transform="translate(224 408) rotate(-40)"/>')
    out.append(
        '<path d="M 193 262 L 407 262 L 407 392 C 407 448 372 478 330 482 '
        'L 270 482 C 228 478 193 448 193 392 Z"/>'
    )
    return "".join(out)


def hand_hamsa_shapes():
    out = []
    for x, top in ((232, 132), (278, 104), (324, 132)):
        out.append(f'<rect x="{x}" y="{top}" width="44" height="{330 - top}" rx="22"/>')
    # outer "thumbs", flared, symmetric
    out.append('<rect x="-23" y="-150" width="46" height="170" rx="23" transform="translate(214 412) rotate(-17)"/>')
    out.append('<rect x="-23" y="-150" width="46" height="170" rx="23" transform="translate(386 412) rotate(17)"/>')
    out.append(
        '<path d="M 206 262 L 394 262 L 404 380 C 410 446 360 492 300 500 '
        'C 240 492 190 446 196 380 Z"/>'
    )
    return "".join(out)


def hand(uid, st, kind="emoji"):
    shapes = hand_emoji_shapes() if kind == "emoji" else hand_hamsa_shapes()
    grad = ""
    fill = st["hand"]
    if st.get("hand2"):
        grad = (
            f'<linearGradient id="hg{uid}" gradientUnits="userSpaceOnUse" x1="0" y1="90" x2="0" y2="500">'
            f'<stop offset="0" stop-color="{st["hand"]}"/><stop offset="1" stop-color="{st["hand2"]}"/>'
            f"</linearGradient>"
        )
        fill = f"url(#hg{uid})"
    return f'''
    <defs>{grad}<g id="hs{uid}">{shapes}</g></defs>
    <use href="#hs{uid}" fill="{st["hand_ol"]}" stroke="{st["hand_ol"]}" stroke-width="{st["ow"] * 2}" stroke-linejoin="round"/>
    <clipPath id="hc{uid}">{shapes}</clipPath>
    <rect width="600" height="600" fill="{fill}" clip-path="url(#hc{uid})"/>'''


def svg(body, bg_note=""):
    return (
        '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 600" width="600" height="600">'
        + body
        + "</svg>"
    )


# ---------------------------------------------------------------- sketches

def sketch_a():
    """Round patch: navy + gold. Crossed wrenches across the palm, eye on the
    crossing, the 5 is the pupil."""
    st = dict(
        ow=5, hand="#f2c14e", hand2="#d99a2b", hand_ol="#1b1d2b",
        wing="#1b1d2b", wing_ol="#0b0c14", wing_bone="#3a3f5c",
        wrench="#cfd6df", wrench_ol="#1b1d2b", wrench_detail="#8794a6",
        sclera="#ffffff", iris="#2f7fd1", iris2="#bfe0ff", pupil="#0d2540",
        five_in_eye="#f2c14e", eye_ol="#1b1d2b",
    )
    body = f'''
    <defs>
      <radialGradient id="bgA" cx=".5" cy=".42" r=".62">
        <stop offset="0" stop-color="#25335a"/><stop offset="1" stop-color="#0e1630"/>
      </radialGradient>
    </defs>
    <circle cx="300" cy="300" r="292" fill="#0b0f1f"/>
    <circle cx="300" cy="300" r="280" fill="url(#bgA)" stroke="#f2c14e" stroke-width="10"/>
    <circle cx="300" cy="300" r="262" fill="none" stroke="#f2c14e" stroke-width="2" opacity=".55" stroke-dasharray="2 9" stroke-linecap="round"/>
    <g transform="translate(300 306) scale(.86) translate(-300 -300)">
      {wings(st, 386, 330, .78, 300)}
      {hand("A", st, "emoji")}
      {crossed_wrenches(st, 300, 366, .8)}
      {eye("A", st, 300, 366, 84, 46, pupil="five")}
    </g>'''
    return svg(body)


def sketch_b():
    """Hamsa: olive / khaki. Symmetric hand, eye in the centre, wrenches crossed
    in the lower palm with the 5 on a hub at the crossing."""
    st = dict(
        ow=5, hand="#e6d6a8", hand2="#c9b47a", hand_ol="#2e3320",
        wing="#3d4429", wing_ol="#1f2314", wing_bone="#6b7547",
        wrench="#b9bfae", wrench_ol="#2e3320", wrench_detail="#7b8270",
        sclera="#fffdf3", iris="#5b7a3a", iris2="#d6e8a8", pupil="#1f2314",
        eye_ol="#2e3320",
    )
    body = f'''
    <rect width="600" height="600" fill="#f3efe2"/>
    <path d="M 300 18 L 552 110 L 552 330 C 552 460 440 545 300 584 C 160 545 48 460 48 330 L 48 110 Z"
          fill="#556b2f" stroke="#2e3320" stroke-width="8" stroke-linejoin="round"/>
    <path d="M 300 38 L 534 124 L 534 330 C 534 448 430 528 300 564 C 170 528 66 448 66 330 L 66 124 Z"
          fill="none" stroke="#e6d6a8" stroke-width="3" opacity=".8"/>
    <g transform="translate(300 300) scale(.84) translate(-300 -292)">
      {wings(st, 390, 366, .78, 300)}
      {hand("B", st, "hamsa")}
      {crossed_wrenches(st, 300, 410, .6)}
      <circle cx="300" cy="410" r="27" fill="#556b2f" stroke="#2e3320" stroke-width="5"/>
      {five(300, 411, 34, "#e6d6a8")}
      {eye("B", st, 300, 296, 66, 34, pupil="dot", lashes=True)}
    </g>'''
    return svg(body)


def sketch_c():
    """Monochrome line art (print / embroidery). Big 5 in the palm, wrenches
    crossed behind it, eye at the base of the fingers."""
    ink = "#111"
    st = dict(
        ow=6, hand="#ffffff", hand_ol=ink,
        wing="#ffffff", wing_ol=ink, wing_bone=ink,
        wrench="#ffffff", wrench_ol=ink, wrench_detail="#ffffff",
        sclera="#ffffff", iris="#ffffff", iris2=ink, pupil=ink,
        eye_ol=ink,
    )
    body = f'''
    <rect width="600" height="600" fill="#ffffff"/>
    <g transform="translate(300 300) scale(.9) translate(-300 -300)">
      {wings(st, 386, 330, .78, 300)}
      {hand("C", st, "emoji")}
      {crossed_wrenches(st, 300, 378, .76)}
      <circle cx="300" cy="380" r="52" fill="#fff" stroke="{ink}" stroke-width="6"/>
      {five(300, 381, 70, ink)}
      {eye("C", st, 300, 262, 62, 30, pupil="dot", lashes=True)}
    </g>'''
    return svg(body)


def sketch_d():
    """Tactical: black + red. Eye with a keyhole pupil (info-sec), crossed
    wrenches with a hex nut carrying the 5."""
    st = dict(
        ow=5, hand="#2a2c30", hand2="#1c1d20", hand_ol="#d32f2f",
        wing="#111214", wing_ol="#d32f2f", wing_bone="#5a1c1c",
        wrench="#9aa1aa", wrench_ol="#0c0c0e", wrench_detail="#5d636b",
        sclera="#f4f4f4", iris="#d32f2f", iris2="#ffb3b3", pupil="#0c0c0e",
        eye_ol="#0c0c0e",
    )
    hexpts = " ".join(
        f"{300 + 34 * __import__('math').cos(__import__('math').radians(a)):.1f},"
        f"{404 + 34 * __import__('math').sin(__import__('math').radians(a)):.1f}"
        for a in range(0, 360, 60)
    )
    body = f'''
    <rect width="600" height="600" fill="#0c0c0e"/>
    <g opacity=".25" stroke="#d32f2f" stroke-width="1">
      <circle cx="300" cy="300" r="270" fill="none"/>
      <circle cx="300" cy="300" r="250" fill="none" stroke-dasharray="4 8"/>
    </g>
    <g transform="translate(300 300) scale(.9) translate(-300 -300)">
      {wings(st, 386, 330, .78, 300)}
      {hand("D", st, "emoji")}
      {crossed_wrenches(st, 300, 400, .68)}
      <polygon points="{hexpts}" fill="#d32f2f" stroke="#0c0c0e" stroke-width="5" stroke-linejoin="round"/>
      <circle cx="300" cy="404" r="24" fill="none" stroke="#0c0c0e" stroke-width="2" opacity=".5"/>
      {five(300, 405, 38, "#f4f4f4")}
      {eye("D", st, 300, 280, 70, 36, pupil="keyhole")}
    </g>'''
    return svg(body)


SKETCHES = {
    "sketch-1-round-patch": sketch_a,
    "sketch-2-hamsa-shield": sketch_b,
    "sketch-3-line-art": sketch_c,
    "sketch-4-tactical": sketch_d,
}

if __name__ == "__main__":
    os.makedirs(OUT, exist_ok=True)
    for name, fn in SKETCHES.items():
        with open(os.path.join(OUT, name + ".svg"), "w") as f:
            f.write(fn())
        print("wrote", name)
