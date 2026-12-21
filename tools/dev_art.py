"""Generate the plotter-style thumbnails for development.html.

Run from the repo root:  python3 tools/dev_art.py
Writes assets/img/dev/<name>.svg (200 x 150, 4:3, transparent background).
Point a post's `image` at one of these in development.js.

Same palette and line language as the cards on index.html: ink lines, a
vermilion pen for the thing that matters, a cobalt pen for measurements.
Everything is generated from maths (no hand-placed shapes) in the spirit of
the 1968 Cybernetic Serendipity plotter drawings.
"""
import math
import os
import random

INK, RED, BLUE = "#1e1c17", "#b5391a", "#2f4f9f"
CARD = "#f5eed8"
W, H = 200, 150
TAU = math.tau
OUT = os.path.join(os.path.dirname(__file__), "..", "assets", "img", "dev")


def f(n):
    return f"{n:.1f}".rstrip("0").rstrip(".")


def poly(pts, close=False):
    d = "".join(("L" if i else "M") + f"{f(x)} {f(y)}" for i, (x, y) in enumerate(pts))
    return d + ("Z" if close else "")


def circle(cx, cy, r):
    return f"M{f(cx - r)} {f(cy)}a{r:g} {r:g} 0 1 0 {f(2 * r)} 0a{r:g} {r:g} 0 1 0 {f(-2 * r)} 0"


def seg(x1, y1, x2, y2):
    return f"M{f(x1)} {f(y1)}L{f(x2)} {f(y2)}"


def path(d, stroke=INK, width=0.8, fill="none", extra=""):
    return f'<path d="{d}" stroke="{stroke}" stroke-width="{width:g}" fill="{fill}"{extra}/>'


def arrow_head(x, y, ang, size=4.5):
    """Filled arrowhead with its tip at (x, y), pointing along ang."""
    a, b = ang + math.pi - 0.38, ang + math.pi + 0.38
    return poly([(x, y), (x + size * math.cos(a), y + size * math.sin(a)),
                 (x + size * math.cos(b), y + size * math.sin(b))], True)


def svg(body, label):
    return (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W} {H}" width="{W * 3}" height="{H * 3}" '
            f'role="img" aria-label="{label}" stroke-linecap="round" stroke-linejoin="round" '
            f'font-family="Share Tech Mono, ui-monospace, monospace">\n{body}\n</svg>\n')


AXES = path(f"M{W / 2} 0V{H}M0 {H / 2}H{W}", RED, 0.5,
            extra=' stroke-dasharray="10 3 2 3" stroke-opacity="0.6"')


# --------------------------------------------------------------------------
# Actuator design: the cycloidal disc traced through one turn of the input,
# like a chronophotograph. Ghosts in ink, the current disc in red, the pin
# ring in ink and the eccentric's little orbit in blue.
def actuator():
    cx, cy, S = 100, 75, 52
    N, R, Rr, E = 12, 1.0, 0.085, 0.05

    def disc(phase, n=360):
        # disc profile, translated round the eccentric circle and turned back
        # by phase/(N-1), which is how the disc really moves
        ex, ey = E * math.cos(phase), E * math.sin(phase)
        rot = -phase / (N - 1)
        pts = []
        for i in range(n + 1):
            t = i * TAU / n
            psi = math.atan2(math.sin((1 - N) * t), R / (E * N) - math.cos((1 - N) * t))
            x = R * math.cos(t) - Rr * math.cos(t + psi) - E * math.cos(N * t)
            y = -R * math.sin(t) + Rr * math.sin(t + psi) + E * math.sin(N * t)
            xr = x * math.cos(rot) - y * math.sin(rot) + ex
            yr = x * math.sin(rot) + y * math.cos(rot) + ey
            pts.append((cx + S * xr, cy + S * yr))
        return poly(pts, True), (cx + S * ex, cy + S * ey), rot

    ghosts = ""
    for k in range(12):
        d, _, _ = disc(k * TAU / 12, 240)
        ghosts += d
    cur, (hx, hy), rot = disc(0.9)
    holes = "".join(circle(hx + S * 0.48 * math.cos(rot + j * TAU / 6 + 0.5),
                           hy + S * 0.48 * math.sin(rot + j * TAU / 6 + 0.5), S * 0.11) for j in range(6))
    pins = "".join(circle(cx + S * R * math.cos(j * TAU / N), cy + S * R * math.sin(j * TAU / N), S * Rr)
                   for j in range(N))
    housing = circle(cx, cy, S * 1.2) + circle(cx, cy, S * 1.26)
    out_pins = "".join(circle(cx + S * 0.48 * math.cos(j * TAU / 6 + 0.5),
                              cy + S * 0.48 * math.sin(j * TAU / 6 + 0.5), S * 0.11 - S * E) for j in range(6))
    orbit = circle(cx, cy, S * E)
    body = "\n".join([
        AXES,
        path(housing, INK, 0.6),
        path(ghosts, INK, 0.35, extra=' stroke-opacity="0.55"'),
        path(cur, RED, 1.1, CARD),
        path(holes + circle(hx, hy, S * 0.17), RED, 0.9),
        path(pins, INK, 0.8, CARD),
        path(out_pins, BLUE, 0.8),
        path(orbit + seg(cx, cy, hx, hy), BLUE, 0.8),
    ])
    return svg(body, "Cycloidal disc traced through one turn inside its ring of pins")


# --------------------------------------------------------------------------
# Simulating control: many training episodes, left to right. Each episode is a
# fan of the body's lean over time; early ones topple, later ones stay up.
# The reward climbs above them in blue.
def rl():
    rnd = random.Random(29)
    ground, L, n = 128, 66, 15
    ink, red, feet = "", "", ""
    rewards = []
    for i in range(n):
        x = 14 + i * (172 / (n - 1))
        skill = 1 - math.exp(-i / 4.2)
        spread = 1.25 * (1 - skill) + 0.05
        lean = rnd.uniform(-1, 1) * spread * 0.6
        drift = rnd.choice([-1, 1]) * spread
        steps = 7
        d = ""
        for k in range(steps):
            t = k / (steps - 1)
            a = lean + drift * t * t + 0.03 * math.sin(7 * t + i)   # falls accelerate
            a = max(-1.45, min(1.45, a))
            d += seg(x, ground, x + L * math.sin(a), ground - L * math.cos(a))
        if i >= n - 3:
            red += d
        else:
            ink += d
        feet += circle(x, ground, 1.6)
        rewards.append((x, 40 - 30 * skill + rnd.uniform(-2.5, 2.5) * (1 - skill)))
    curve = poly(rewards)
    dots = "".join(circle(x, y, 1.7) for x, y in rewards)
    body = "\n".join([
        path(f"M4 {ground}H196", INK, 0.9),
        path("".join(seg(x, ground, x - 5, ground + 6) for x in range(8, 200, 7)), INK, 0.4),
        path(ink, INK, 0.45, extra=' stroke-opacity="0.8"'),
        path(red, RED, 0.8),
        path(feet, INK, 0.8, CARD),
        path("M6 8V46H194", BLUE, 0.5, extra=' stroke-dasharray="2 2"'),
        path(curve, BLUE, 1.1),
        path(dots, BLUE, 0.8, CARD),
    ])
    return svg(body, "Training episodes drawn as fans of a falling body that steady as the reward rises")


# --------------------------------------------------------------------------
# Design files: the OpenSCAD idea as a drawing. hull() of two bosses, minus
# the bores, gives a printable link, shown hatched with its dimensions.
def openscad():
    def capsule(c1, r1, c2, r2, n=120):
        pts = []
        for i in range(n):
            a = i * TAU / n
            pts += [(c1[0] + r1 * math.cos(a), c1[1] + r1 * math.sin(a)),
                    (c2[0] + r2 * math.cos(a), c2[1] + r2 * math.sin(a))]
        pts.sort()
        cross = lambda o, a, b: (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0])
        lo, up = [], []
        for p in pts:
            while len(lo) > 1 and cross(lo[-2], lo[-1], p) <= 0:
                lo.pop()
            lo.append(p)
        for p in reversed(pts):
            while len(up) > 1 and cross(up[-2], up[-1], p) <= 0:
                up.pop()
            up.append(p)
        return poly(lo[:-1] + up[:-1], True)

    # top row: the operands, small
    y0 = 30
    ops = "\n".join([
        path(circle(22, y0, 12) + circle(58, y0, 8), INK, 0.8),
        path(circle(104, y0, 6) + circle(130, y0, 4) + circle(104, y0, 9.5), RED, 0.8),
    ])
    sym = (f'<g fill="{INK}" font-size="11" text-anchor="middle">'
           f'<text x="40" y="{y0 + 4}">∪</text><text x="81" y="{y0 + 4}">−</text>'
           f'<text x="152" y="{y0 + 4}">=</text></g>'
           f'<g fill="{BLUE}" font-size="6.5" text-anchor="middle">'
           f'<text x="40" y="{y0 + 22}">hull()</text><text x="117" y="{y0 + 22}">difference()</text></g>')
    # the result, large, hatched
    c1, r1, c2, r2 = (52, 98), 26, (150, 98), 17
    outline = capsule(c1, r1, c2, r2)
    bores = circle(c1[0], c1[1], 11) + circle(c2[0], c2[1], 7)
    bolts = "".join(circle(c1[0] + 17.5 * math.cos(a), c1[1] + 17.5 * math.sin(a), 1.8)
                    for a in [i * TAU / 6 + 0.25 for i in range(6)])
    hatch = "".join(seg(x, 60, x + 80, 140) for x in range(-60, 200, 4))
    clip = ('<defs><clipPath id="part"><path clip-rule="evenodd" d="' + outline + bores + bolts + '"/></clipPath></defs>')
    # dimension line under the part
    dy = 136
    dim = (seg(c1[0], dy - 12, c1[0], dy + 3) + seg(c2[0], dy - 12, c2[0], dy + 3) + seg(c1[0] + 4, dy, c2[0] - 4, dy))
    heads = arrow_head(c1[0], dy, math.pi) + arrow_head(c2[0], dy, 0)
    # a tiny result marker beside the "=" sign
    mini = capsule((168, y0), 7, (186, y0), 4.5)
    body = "\n".join([
        clip,
        ops, sym,
        path(mini, INK, 0.8),
        path(seg(c1[0] - 34, c1[1], c2[0] + 26, c2[1]), RED, 0.5, extra=' stroke-dasharray="10 3 2 3"'),
        f'<g clip-path="url(#part)">{path(hatch, INK, 0.35)}</g>',
        path(outline + bores + bolts, INK, 1),
        path(circle(c1[0], c1[1], 11) + circle(c2[0], c2[1], 7), RED, 1),
        path(dim, BLUE, 0.6), path(heads, "none", 0, BLUE),
        f'<text x="{(c1[0] + c2[0]) / 2}" y="{dy - 2.5}" fill="{BLUE}" font-size="7" text-anchor="middle">98.00</text>',
    ])
    return svg(body, "hull of two bosses minus their bores gives a hatched printable link with a dimension")


# --------------------------------------------------------------------------
# Where the weight goes: the standing robot, side on, as a free body diagram.
# Weights hang from each segment's centre of mass, the floor pushes back at
# the foot, and each joint carries a moment arc sized by its lever arm.
def fbd():
    ground = 140
    # side-on joint chain (x forward), crouched and reaching so every load shows
    toe, heel = (96, 140), (56, 140)
    ankle, knee, hip = (68, 130), (92, 100), (64, 76)
    waist, neck = (68, 62), (78, 30)
    shoulder, elbow, wrist = (78, 40), (99, 56), (123, 51)
    def limb(a, b):
        # outlined limb: a thick ink stroke with a thinner card stroke on top
        d = seg(*a, *b)
        return path(d, INK, 9) + path(d, CARD, 6.6)

    def torso(a, b, w_bot, w_top):
        # shield-shaped torso along the hip→neck axis
        dx, dy = b[0] - a[0], b[1] - a[1]
        L = math.hypot(dx, dy); ux, uy = dx / L, dy / L; nx, ny = -uy, ux
        at = lambda t, w: (a[0] + ux * L * t + nx * w, a[1] + uy * L * t + ny * w)
        pts = [at(0.05, -w_bot), at(0.35, -w_top), at(0.92, -w_top), at(1.0, -w_top * 0.75),
               at(1.0, w_top * 0.75), at(0.92, w_top), at(0.35, w_top), at(0.05, w_bot)]
        return path(poly(pts, True), INK, 1.2, CARD) + path(seg(*at(0.6, -w_top), *at(0.6, w_top)), INK, 0.5)

    foot = f"M{heel[0]} {ground}V134Q{heel[0]} 128 {heel[0] + 8} 128H{toe[0] - 10}Q{toe[0]} 128 {toe[0]} 136V{ground}Z"
    # OpenG1 dome head, visor and eye, facing forward (+x)
    hx, hy = 79, 27
    head = f"M{hx - 17} {hy}C{hx - 17} {hy - 13} {hx - 7} {hy - 19} {hx} {hy - 19}C{hx + 9} {hy - 19} {hx + 19} {hy - 12} {hx + 19} {hy}Q{hx} {hy + 3} {hx - 17} {hy}Z"
    visor = f"M{hx + 7} {hy - 5}H{hx + 17}V{hy}H{hx + 7}Z"
    figure = "\n".join([
        limb(ankle, knee), limb(knee, hip),
        torso(hip, neck, 8, 12),
        path(head, INK, 1.1, CARD), path(visor, INK, 0.8), path(seg(hx + 9, hy - 9, hx + 14, hy - 9), RED, 1.6),
        limb(shoulder, elbow), limb(elbow, wrist),
    ])
    joints = [ankle, knee, hip, waist, shoulder, elbow]
    jd = "".join(circle(x, y, 3.2) for x, y in joints)
    jx = "".join(seg(x - 2, y, x + 2, y) + seg(x, y - 2, x, y + 2) for x, y in joints)

    # weights at each segment's centre of mass, length ~ mass
    masses = [(ankle, knee, 0.5), (knee, hip, 0.9), (hip, neck, 1.7), (shoulder, elbow, 0.35), (elbow, wrist, 0.3)]
    wts, wheads, coms = "", "", ""
    tot, cx_sum = 0, 0
    for a, b, m in masses:
        x, y = (a[0] + b[0]) / 2, (a[1] + b[1]) / 2
        ln = 6 + 10 * m
        wts += seg(x, y + 3, x, y + ln)
        wheads += arrow_head(x, y + ln + 3, math.pi / 2, 3.6)
        coms += circle(x, y, 2)
        tot += m; cx_sum += m * x
    com_x = cx_sum / tot
    # floor reaction under the centre of mass
    grf = seg(com_x, ground + 9, com_x, ground + 4)
    grf_head = arrow_head(com_x, ground + 0.5, -math.pi / 2, 4.5)
    load = seg(com_x, 4, com_x, ground)
    # lever arms from each leg joint to the load line, and the moment they make
    levers = "".join(seg(x, y, com_x, y) for x, y in [ankle, knee, hip])
    arcs, aheads = "", ""
    for (x, y), r, sgn in zip([ankle, knee, hip], [9, 11, 10], [1, -1, 1]):
        a0, a1 = (-2.6, -0.5) if sgn > 0 else (-0.5, -2.6)
        a0 += math.pi / 2 if (x, y) == knee else 0
        a1 += math.pi / 2 if (x, y) == knee else 0
        pts = [(x + r * math.cos(a0 + (a1 - a0) * t / 20), y + r * math.sin(a0 + (a1 - a0) * t / 20)) for t in range(21)]
        arcs += poly(pts)
        ex, ey = pts[-1]
        aheads += arrow_head(ex, ey, a1 + sgn * math.pi / 2, 3.4)
    # strip on the right: share of each joint's limit, ink hatching up to a red 85% line
    bars = ""
    labels = ["ANK", "KNE", "HIP", "WST", "SHO"]
    share = [0.62, 0.81, 0.47, 0.33, 0.18]
    for i, s_ in enumerate(share):
        y = 34 + i * 17
        bars += "".join(seg(152 + k, y - 4.5, 152 + k, y + 4.5) for k in range(0, int(40 * s_) + 1, 2))
    frames = "".join(f"M152 {34 + i * 17 - 5.5}H192V{34 + i * 17 + 5.5}H152Z" for i in range(5))
    limit = seg(152 + 34, 22, 152 + 34, 112)
    text = "".join(f'<text x="148" y="{34 + i * 17 + 2.3}" text-anchor="end">{l}</text>' for i, l in enumerate(labels))
    body = "\n".join([
        path(f"M4 {ground}H136", INK, 0.9),
        path("".join(seg(x, ground, x - 5, ground + 6) for x in range(8, 140, 7)), INK, 0.4),
        path(load, RED, 0.5, extra=' stroke-dasharray="10 3 2 3"'),
        path(levers, BLUE, 0.5, extra=' stroke-dasharray="2 2"'),
        path(foot, INK, 1.1, CARD),
        figure,
        path(jd, INK, 0.9, CARD), path(jx, INK, 0.5),
        path(wts, INK, 0.8), path(wheads, "none", 0, INK),
        path(coms, INK, 0.7, INK),
        path(grf, RED, 1.2), path(grf_head, "none", 0, RED),
        path(arcs, BLUE, 0.9), path(aheads, "none", 0, BLUE),
        path(frames, INK, 0.4, extra=' stroke-opacity="0.5"'),
        path(bars, INK, 0.6),
        path(limit, RED, 0.8, extra=' stroke-dasharray="3 2"'),
        f'<g fill="{INK}" font-size="6.5">{text}</g>',
        f'<text x="186" y="121" fill="{RED}" font-size="6.5" text-anchor="middle">85%</text>',
    ])
    return svg(body, "Side-on free body diagram of the crouched robot with weights, floor reaction, joint moments and load bars")


if __name__ == "__main__":
    os.makedirs(OUT, exist_ok=True)
    for name, fn in [("actuator", actuator), ("rl-balance", rl), ("design-files", openscad), ("free-body", fbd)]:
        with open(os.path.join(OUT, name + ".svg"), "w", encoding="utf-8") as fh:
            fh.write(fn())
        print("wrote", name + ".svg")
