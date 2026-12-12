"""Robotics tower (Torre Robótica): a drone hive. An octagonal concrete pad carries a tapered eight-sided mast with
eight open hexagonal bays round it at two levels (four on the diagonals, four on the axes above them), each with a
glowing charging wall, a landing lip and a brace; a flat take-off deck tops the mast. The equipment cabinet with the
status display stands in front (+Z) and an insulator bracket takes the cable on the mast's back (-Z).

Origin at the pad center on the ground (Y up), authored at game size (SCALE 1). Animated / recolored parts:
`roboport_ring` (the scanner ring with its four antenna pods, authored around its own origin: the game puts it at
RING and turns it around Y while the tower works), `roboport_lamp` (status light on the cabinet) and
`roboport_screen` (status display). PORT is the cable attachment (top of the insulator), DOCK the center of the
take-off deck's top, where the construction bots (bot_model.py) take off and land. No item ports.
"""

import math

from extractor import beam
from kit import M, Part, at, box, cyl, flat, lathe, mat, surf
from mathutils import Vector
from smelter import bezel, display, insulator, skirt

SCALE = (1.0, 1.0, 1.0)
PAD_R = 2.6  # octagon corner radius (the footprint)
DECK_Y = 8.7  # the take-off deck's top
DOCK = (0.0, DECK_Y, 0.0)  # where bots take off
RING = (0.0, 7.55, 0.0)  # the scanner ring's pivot (it turns around Y)
PORT = (0.0, 4.5, -1.05)  # cable attachment (top of the insulator)
CABIN = (-0.8, 0.8, 1.45, 2.05, 2.1)  # x0, x1, z0, z1, roof height
SCREEN = (0.0, 1.35, 2.12)  # front of the display frame on the cabinet, facing +Z
LAMP = (0.55, 2.16, 1.75)  # on the cabinet's roof
MAST = (0.52, 0.38, 0.3, 8.3)  # radius at the foot and under the deck, from, to
BAYS = [(math.pi / 4 + k * math.pi / 2, 3.1) for k in range(4)] + [(k * math.pi / 2, 5.5) for k in range(4)]  # angle (0 = +Z), y
BAY_R, BAY_IN, BAY_LEN = 0.62, 0.52, 1.25  # hexagon corner radius outside and inside, depth from the mast axis out
OCT = math.pi / 8

TI = mat("#b8c0c8", rough=0.3, metal=0.9)
DECK = mat("#2a2e33", rough=0.7, metal=0.2)
MARK = mat("#f2efe6", rough=0.55)
EDGE = mat("#4fe0ff", glow=1.4, rough=0.2)
CHARGE = mat("#37d8ff", glow=0.8, rough=0.3)  # the bays' back walls


def mast_r(y):
    r0, r1, y0, y1 = MAST
    return r0 + (r1 - r0) * (y - y0) / (y1 - y0)


def stripes(p, apothem, y, h, sides=8, per_side=6, start=22.5):
    """A cheap hazard band (flat blocks, as extractor.hazard_band without the bevels)."""
    width = 2 * apothem * math.tan(math.pi / sides)
    for k in range(sides):
        a = math.radians(start + k * 360 / sides)
        f = at(0, y, 0, ry=a)
        p.add(flat(box(width, h, 0.03, f @ at(0, 0, apothem + 0.012), bevel=0.0)), M["dark"])
        for s in range(k % 2, per_side, 2):
            p.add(flat(box(width / per_side * 0.98, h, 0.034, f @ at(((s + 0.5) / per_side - 0.5) * width, 0, apothem + 0.012), bevel=0.0)), M["hazard"])


def pad(p):
    p.add(cyl(PAD_R, PAD_R, 0.3, at(0, 0.15, 0, ry=OCT), segs=8, bevel=0.03), M["concrete"])
    skirt(p, lambda h, y: cyl(PAD_R, PAD_R, h, at(0, y, 0, ry=OCT), segs=8), SCALE)
    stripes(p, PAD_R * math.cos(OCT), 0.15, 0.12, per_side=4)
    p.add(cyl(0.95, 0.8, 0.3, at(0, 0.45, 0, ry=OCT), segs=8, bevel=0.03), M["gunmetal"])  # mast socket


def mast(p):
    r0, r1, y0, y1 = MAST
    p.add(cyl(r0, r1, y1 - y0, at(0, (y0 + y1) / 2, 0, ry=OCT), segs=8, bevel=0.0), M["paint"])
    for y in (2.1, 4.3, 6.5):  # welded collars
        p.add(cyl(mast_r(y) + 0.07, mast_r(y) + 0.07, 0.14, at(0, y, 0, ry=OCT), segs=8, bevel=0.0), M["gunmetal"])
    for k in range(4):  # energy conduits up the flats: cyan under the upper bays, amber over the lower ones
        for a, ya, yb, m in ((k * math.pi / 2, 2.3, 4.1, M["cyan"]), (math.pi / 4 + k * math.pi / 2, 4.5, 6.3, M["amber"])):
            ym = (ya + yb) / 2
            lean = math.atan2(r0 - r1, y1 - y0)
            p.add(box(0.07, yb - ya, 0.02, at(0, 0, 0, ry=a) @ at(0, ym, mast_r(ym) * math.cos(OCT) + 0.004, rx=-lean), bevel=0.0, segs=1), m)
    # the ring's bearing, the capital under the deck
    p.add(cyl(0.56, 0.56, 0.34, at(0, RING[1], 0, ry=OCT), segs=8, bevel=0.0), M["housing"])
    p.add(cyl(0.585, 0.585, 0.06, at(0, RING[1], 0, ry=OCT), segs=8, bevel=0.0), M["cyan"])
    p.add(cyl(r1, 1.25, 0.5, at(0, y1 + 0.03, 0, ry=OCT), segs=8, bevel=0.0), M["gunmetal"])
    # cable bracket and insulator on the back
    y = PORT[1] - 0.3
    beam(p, (0, y, -mast_r(y) + 0.1), (0, y, PORT[2] - 0.08), 0.1, 0.08, M["gunmetal"], 0.0)
    insulator(p, PORT[0], PORT[1], PORT[2])


def bay(p, a, y):
    """One open hexagonal cell: its mouth looks out at angle `a`, a flat of the hexagon is its floor."""
    f = surf(a, y, 0.0)  # local Z out of the mast, Y up
    tube = f @ at(0, 0, 0.3, rx=math.pi / 2) @ at(ry=math.pi / 6)  # lathe axis (local Y) along the cell
    depth = BAY_LEN - 0.3
    p.add(flat(lathe([(BAY_R, 0.0), (BAY_R, depth), (BAY_IN, depth)], tube, 6)), M["paint"])
    p.add(flat(lathe([(BAY_IN, depth), (BAY_IN, 0.22)], tube, 6)), M["housing"])
    p.add(flat(cyl(BAY_IN, BAY_IN, 0.02, tube @ at(0, 0.22, 0), segs=6, bevel=0.0)), CHARGE)
    floor = -BAY_IN * math.cos(math.pi / 6)
    p.add(flat(box(0.56, 0.05, 0.42, f @ at(0, floor - 0.03, BAY_LEN + 0.17), bevel=0.0)), M["gunmetal"])  # landing lip
    p.add(box(0.56, 0.03, 0.04, f @ at(0, floor + 0.0, BAY_LEN + 0.37), bevel=0.0, segs=1), M["amber"])
    lo = f @ Vector((0, -1.25, mast_r(y - 1.25) - 0.05))
    beam(p, lo, f @ Vector((0, -BAY_R * math.cos(math.pi / 6) + 0.02, BAY_LEN - 0.25)), 0.1, 0.1, M["gunmetal"], 0.0)


def deck(p):
    p.add(cyl(1.7, 1.7, 0.16, at(0, DECK_Y - 0.1, 0, ry=OCT), segs=8, bevel=0.02), TI)
    p.add(cyl(1.58, 1.58, 0.02, at(0, DECK_Y - 0.01, 0, ry=OCT), segs=8, bevel=0.0), DECK)
    p.add(lathe([(0.95, 0.0), (0.95, 0.008), (0.78, 0.008)], at(0, DECK_Y, 0), 16), MARK)
    p.add(cyl(0.26, 0.26, 0.012, at(0, DECK_Y + 0.004, 0), segs=8, bevel=0.0), EDGE)
    for k in range(8):  # a light at each corner, hazard blocks along the edges
        a = k * math.pi / 4
        p.add(box(0.12, 0.1, 0.12, surf(a + OCT, DECK_Y + 0.03, 1.6), bevel=0.0, segs=1), EDGE)
        p.add(box(0.6, 0.008, 0.12, surf(a, DECK_Y + 0.004, 1.38), bevel=0.0, segs=1), M["hazard"] if k % 2 == 0 else MARK)
    # a short mast with the tower's aerial on the back edge
    p.add(flat(box(0.05, 0.42, 0.05, at(0, DECK_Y + 0.2, -1.52), bevel=0.0)), M["steel"])
    p.add(box(0.09, 0.07, 0.09, at(0, DECK_Y + 0.42, -1.52), bevel=0.0, segs=1), M["amber"])


def cabin(p):
    x0, x1, z0, z1, top = CABIN
    cz = (z0 + z1) / 2
    p.add(box(x1 - x0, top - 0.3, z1 - z0, at(0, (top + 0.3) / 2, cz), bevel=0.035), M["paint"])
    p.add(flat(box(x1 - x0 + 0.08, 0.08, z1 - z0 + 0.08, at(0, top + 0.02, cz), bevel=0.0)), M["gunmetal"])
    p.add(box(x1 - x0 - 0.1, 0.06, 0.02, at(0, top - 0.16, z1 + 0.005), bevel=0.0, segs=1), M["accent"])
    for k in range(5):  # hazard stripe at the foot of the front
        p.add(box(0.28, 0.1, 0.012, at(-0.56 + k * 0.28, 0.42, z1 + 0.004), bevel=0.0, segs=1), M["hazard"] if k % 2 == 0 else M["dark"])
    bezel(p, SCREEN, 0.0, SCALE)
    for sx in (-1, 1):  # vents
        for k in range(3):
            p.add(box(0.02, 0.06, 0.4, at(sx * (x1 + 0.005), 1.3 + k * 0.14, cz), bevel=0.0, segs=1), M["dark"])
    p.add(flat(box(0.5, 0.3, z0 - 0.6, at(0, 0.45, (z0 + 0.6) / 2), bevel=0.0)), M["housing"])  # cable duct to the mast
    p.add(box(0.52, 0.03, 0.2, at(0, 0.61, 1.0), bevel=0.0, segs=1), M["cyan"])
    p.add(flat(box(0.2, 0.04, 0.2, at(LAMP[0], LAMP[1] - 0.02, LAMP[2]), bevel=0.0)), M["steel"])


def body():
    p = Part()
    pad(p)
    mast(p)
    for a, y in BAYS:
        bay(p, a, y)
    deck(p)
    cabin(p)
    return p.build("roboport_body", 0.4, rays=12, scale=SCALE)


def ring():
    """Around its own origin (the pivot): a hub on the bearing, four spokes, the hoop and four antenna pods."""
    p = Part()
    p.add(flat(lathe([(0.6, -0.06), (0.68, -0.06), (0.68, 0.06), (0.6, 0.06)], at(ry=OCT), 8)), M["gunmetal"])
    p.add(lathe([(2.0, -0.05), (2.12, -0.05), (2.12, 0.05), (2.0, 0.05), (2.0, -0.05)], at(), 24), TI)
    p.add(lathe([(2.125, -0.015), (2.125, 0.015)], at(), 24), M["cyan"])
    for k in range(4):
        f = at(ry=k * math.pi / 2 + math.pi / 4)
        p.add(flat(box(0.07, 0.06, 1.36, f @ at(0, 0, 1.34), bevel=0.0)), M["gunmetal"])
        p.add(flat(box(0.3, 0.22, 0.24, f @ at(0, 0, 2.12), bevel=0.0)), M["paint"])
        p.add(box(0.2, 0.12, 0.02, f @ at(0, 0, 2.25), bevel=0.0, segs=1), M["lens"])
        p.add(box(0.32, 0.03, 0.26, f @ at(0, 0.125, 2.12), bevel=0.0, segs=1), M["amber"])
        p.add(flat(box(0.03, 0.34, 0.03, f @ at(0, 0.28, 2.08), bevel=0.0)), M["steel"])
    return p.build("roboport_ring", 0.12, rays=8, scale=SCALE)


def lamp():
    p = Part()
    p.add(lathe([(0.08, 0.0), (0.08, 0.035), (0.06, 0.09), (0.0, 0.12)], at(*LAMP), 12, cap=True), M["white"])
    return p.build("roboport_lamp", 0, scale=SCALE)


def build_all():
    return [body(), ring(), lamp(), display("roboport_screen", SCREEN, 0.0, SCALE)]
