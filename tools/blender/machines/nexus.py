"""Research nexus: the team's science terminal, an intake housing on an
octagonal pad with a glowing core column, a scanner ring and an antenna mast.
Materials come in by hand or through the two belt mouths, one on each side
(-X and +X); a display on the +Z front shows the active research.

Origin at the pad center on the ground (Y up), authored at game size (SCALE 1).
Animated / recolored parts: `nexus_ring` (the scanner ring around the column,
centered on the Y axis: the game spins it while research is running),
`nexus_lamp` (status light) and `nexus_screen` (status display on the +Z front).
Ports in game space, as in src/shared/data/machines.ts (at belt height).
"""

import math

from kit import M, Part, at, box, cyl, lathe, mat
from smelter import bezel, display, mouth, skirt

SCALE = (1.0, 1.0, 1.0)
IN_PORTS = [(-2.4, 0.9, 0.0), (2.4, 0.9, 0.0)]  # face -X and +X (game space, ports in src/shared/data/machines.ts)
HOUSING = (3.2, 1.6, 2.6)  # intake housing: width (X), height, depth (Z)
DECK = 0.3  # top of the pad
TOP = DECK + HOUSING[1]  # roof of the housing
RING_Y = 3.75  # center height of the scanner ring
LAMP = (1.25, TOP, -0.95)
SCREEN = (0.0, 1.22, HOUSING[2] / 2 + 0.07)  # front of the display frame, facing +Z
VIOLET = mat("#7a3cff", glow=0.55, rough=0.25)


def pad(p):
    p.add(cyl(2.05, 2.15, DECK, at(0, DECK / 2, 0, ry=math.pi / 8), segs=8, bevel=0.03, bsegs=2), M["concrete"])
    skirt(p, lambda h, y: cyl(2.15, 2.15, h, at(0, y, 0, ry=math.pi / 8), segs=8), SCALE)
    for k in range(16):  # hazard ring around the deck
        a = k / 16 * math.tau
        mt = M["hazard"] if k % 2 == 0 else M["dark"]
        p.add(box(0.5, 0.012, 0.1, at(math.sin(a) * 1.85, DECK + 0.006, math.cos(a) * 1.85, ry=a), bevel=0.0, segs=1), mt)


def housing(p):
    w, h, d = HOUSING
    y = DECK + h / 2
    p.add(box(w, h, d, at(0, y, 0), bevel=0.06, segs=3), M["paint"])
    p.add(box(w + 0.06, 0.18, d + 0.06, at(0, DECK + 0.09, 0), bevel=0.02), M["gunmetal"])
    p.add(box(w + 0.08, 0.08, d + 0.08, at(0, TOP + 0.04, 0), bevel=0.015), M["steel"])
    for sx in (-1, 1):  # corner posts
        for sz in (-1, 1):
            p.add(box(0.2, h + 0.04, 0.2, at(sx * w / 2, y, sz * d / 2), bevel=0.02), M["gunmetal"])
    for sz in (-1, 1):  # the builder's color along the long sides, and a violet science band
        p.add(box(w - 0.4, 0.05, 0.02, at(0, TOP - 0.2, sz * (d / 2 + 0.005)), bevel=0.0, segs=1), M["accent"])
    p.add(box(w - 0.6, 0.04, 0.02, at(0, DECK + 0.32, -d / 2 - 0.005), bevel=0.0, segs=1), VIOLET)
    for sx in (-1, 1):  # side panels framing each mouth, with a chevron of violet lights above it
        p.add(box(0.04, h - 0.4, 1.3, at(sx * (w / 2 + 0.01), y + 0.1, 0), bevel=0.01), M["gunmetal"])
        for k in range(3):
            p.add(box(0.04, 0.06, 0.18, at(sx * (w / 2 + 0.03), 1.42, -0.3 + k * 0.3), bevel=0.006), VIOLET)
    # back (-Z): a louvered vent
    p.add(box(1.8, 0.8, 0.05, at(0, 1.1, -d / 2 - 0.01), bevel=0.012), M["gunmetal"])
    for k in range(5):
        p.add(box(1.6, 0.05, 0.07, at(0, 0.8 + k * 0.14, -d / 2 - 0.04, rx=0.5), bevel=0.0, segs=1), M["dark"])
    # front (+Z): the display, a keypad and a delivery hatch below
    bezel(p, SCREEN, 0.0, SCALE)
    for k in range(4):
        p.add(cyl(0.035, 0.035, 0.04, at(-0.45 + k * 0.3, 0.68, d / 2 + 0.02, rx=math.pi / 2), segs=10), (M["amber"], VIOLET, M["cyan"], M["rubber"])[k])
    p.add(box(1.0, 0.24, 0.05, at(0, 0.5, d / 2 + 0.01), bevel=0.01), M["gunmetal"])
    p.add(box(0.9, 0.14, 0.02, at(0, 0.5, d / 2 + 0.035), bevel=0.0, segs=1), M["glossy"])


def column(p):
    """The core column on the roof: a collar, a glowing violet core between steel ribs, a cap and the mast."""
    p.add(cyl(0.85, 0.95, 0.24, at(0, TOP + 0.12, 0), segs=24, bevel=0.02), M["gunmetal"])
    p.add(cyl(0.48, 0.42, 1.7, at(0, TOP + 1.07, 0), segs=24, bevel=0.01), VIOLET)
    for k in range(6):
        a = k / 6 * math.tau
        p.add(box(0.1, 1.74, 0.14, at(math.sin(a) * 0.47, TOP + 1.07, math.cos(a) * 0.47, ry=a), bevel=0.015), M["steel"])
    for y in (TOP + 0.45, TOP + 1.65):
        p.add(cyl(0.53, 0.53, 0.06, at(0, y, 0), segs=24, bevel=0.008), M["copper"])
    p.add(lathe([(0.56, TOP + 1.92), (0.5, TOP + 2.02), (0.2, TOP + 2.12), (0.0, TOP + 2.15)], at(), 24, cap=True), M["gunmetal"])
    p.add(cyl(0.035, 0.025, 0.72, at(0, TOP + 2.5, 0), segs=10), M["steel"])
    p.add(cyl(0.07, 0.07, 0.07, at(0, TOP + 2.86, 0), segs=12, bevel=0.01), M["lamp"])
    for k in range(3):  # little crossbars on the mast
        p.add(box(0.26 - k * 0.06, 0.02, 0.02, at(0, TOP + 2.25 + k * 0.17, 0, ry=k * 0.9), bevel=0.0, segs=1), M["steel"])


def body():
    p = Part()
    pad(p)
    housing(p)
    column(p)
    for port in IN_PORTS:
        mouth(p, port, math.copysign(math.pi / 2, port[0]), 0.85, SCALE, "in", w=0.66, h=0.5)
    p.add(cyl(0.08, 0.08, 0.05, at(LAMP[0], TOP + 0.105, LAMP[2]), segs=14, bevel=0.006), M["gunmetal"])
    return p.build("nexus_body", 0.4, rays=16, scale=SCALE)


def ring():
    """Scanner ring: 20 segments around the column, three spokes to a hub and violet emitters."""
    p = Part()
    r, n = 1.08, 20
    for k in range(n):
        a = k / n * math.tau
        p.add(box(0.12, 0.14, 2 * r * math.tan(math.pi / n) + 0.02, at(math.sin(a) * r, RING_Y, math.cos(a) * r, ry=a + math.pi / 2), bevel=0.015), M["gunmetal"])
        if k % 5 == 0:
            p.add(box(0.05, 0.18, 0.2, at(math.sin(a) * (r + 0.07), RING_Y, math.cos(a) * (r + 0.07), ry=a), bevel=0.01), VIOLET)
    p.add(cyl(0.6, 0.6, 0.1, at(0, RING_Y, 0), segs=24, bevel=0.01), M["steel"])
    for k in range(3):
        a = k / 3 * math.tau
        p.add(box(0.07, 0.06, r - 0.55, at(math.sin(a) * (r + 0.55) / 2, RING_Y, math.cos(a) * (r + 0.55) / 2, ry=a), bevel=0.01), M["steel"])
    return p.build("nexus_ring", 0.05, rays=8, scale=SCALE)


def lamp():
    p = Part()
    p.add(lathe([(0.065, 0.0), (0.065, 0.035), (0.05, 0.08), (0.0, 0.1)], at(LAMP[0], LAMP[1] + 0.13, LAMP[2]), 14, cap=True), M["white"])
    return p.build("nexus_lamp", 0, scale=SCALE)


def build_all():
    return [body(), ring(), lamp(), display("nexus_screen", SCREEN, 0.0, SCALE)]
