"""Radar tower (Torre de radar): a four-legged steel lattice to an 11 m platform with a railing, a bearing and a
turning parabolic dish on top (about 14 m in all). An equipment cabin with the status display stands in front (+Z),
an insulator bracket takes the cable on the lattice's +X side and a red aviation light tops the cabin's mast.

Origin at the pad center on the ground (Y up), authored at game size (SCALE 1). Animated / recolored parts:
`radar_tower_dish` (dish, feed horn and counterweight, authored around its own origin: the game puts it at DISH and
turns it around Y while the tower works), `radar_tower_lamp` (status light) and `radar_tower_screen` (status display).
PORT is the cable attachment, as in src/client/utility/utilityModels.ts. No item ports.
"""

import math
import utility_detail

from extractor import beam, hazard_band, rod
from kit import M, Part, at, box, cyl, lathe, sphere
from smelter import bezel, display, insulator, skirt

SCALE = (1.0, 1.0, 1.0)
DISH = (0.0, 11.8, 0.0)  # the dish's pivot: top of the bearing's spindle (it turns around Y)
PORT = (1.05, 7.65, 0.0)  # cable attachment (top of the insulator)
DECK = 10.9  # the platform's top
BASE = 1.0  # half the width between the legs at the ground
WAIST = 0.62  # half the width at the platform
LEVELS = (0.4, 2.6, 4.8, 6.9, 8.9, DECK - 0.1)
CABIN = (-0.85, 0.85, 1.12, 1.86, 2.3)  # x0, x1, z0, z1, roof height
SCREEN = (0.0, 1.35, CABIN[3] + 0.07)  # front of the display frame, facing +Z
LAMP = (0.55, CABIN[4] + 0.04, 1.4)
ELEV = math.radians(65)  # the dish's axis: up from straight ahead (+Z) by 25 degrees
OCT = math.pi / 8
RED = {"color": (1.0, 0.05, 0.03), "tint": 0.0, "glow": 1.6, "rough": 0.3, "metal": 0.0}


def half(y):
    return BASE + (WAIST - BASE) * min(1.0, y / DECK)


def corners(y):
    h = half(y)
    return [(-h, y, -h), (h, y, -h), (h, y, h), (-h, y, h)]


def pad(p):
    p.add(cyl(2.2, 2.2, 0.3, at(0, 0.15, 0, ry=OCT), segs=8, bevel=0.03), M["concrete"])
    skirt(p, lambda h, y: cyl(2.2, 2.2, h, at(0, y, 0, ry=OCT), segs=8), SCALE)
    hazard_band(p, 2.2 * math.cos(OCT), 0.15, 0.12, per_side=8, start=22.5)
    for x, _, z in corners(0.3):
        p.add(box(0.42, 0.12, 0.42, at(x, 0.36, z), bevel=0.012), M["gunmetal"])


def lattice(p):
    for k in range(4):
        beam(p, corners(LEVELS[0])[k], corners(DECK)[k], 0.12, 0.12, M["gunmetal"], bevel=0.01)
    for i, y in enumerate(LEVELS):
        c = corners(y)
        for k in range(4):
            beam(p, c[k], c[(k + 1) % 4], 0.07, 0.07, M["gunmetal"], bevel=0.006)
        if i == 0:
            continue
        lo = corners(LEVELS[i - 1])
        for k in range(4):
            rod(p, lo[k], c[(k + 1) % 4], 0.028, M["steel"], 6)
            rod(p, lo[(k + 1) % 4], c[k], 0.028, M["steel"], 6)
    # cable bracket and insulator on +X
    y = PORT[1] - 0.3
    beam(p, (half(y), y, 0), (PORT[0] + 0.05, y, 0), 0.08, 0.08, M["gunmetal"], 0.006)
    insulator(p, PORT[0], PORT[1], PORT[2])
    # a cable tray down the -Z face to the cabin
    beam(p, (0, 0.5, -half(0.5) - 0.08), (0, DECK - 0.3, -half(DECK) - 0.08), 0.16, 0.06, M["dark"], 0.006)


def platform(p):
    w = 2 * WAIST + 0.7
    p.add(box(w, 0.12, w, at(0, DECK - 0.06, 0), bevel=0.015), M["gunmetal"])
    p.add(box(w - 0.1, 0.02, w - 0.1, at(0, DECK + 0.005, 0), bevel=0.0, segs=1), M["dark"])
    h = w / 2
    for sx in (-1, 1):  # railing: posts and two rails all round
        for sz in (-1, 1):
            p.add(box(0.05, 1.0, 0.05, at(sx * (h - 0.04), DECK + 0.5, sz * (h - 0.04)), bevel=0.006), M["steel"])
    for y in (DECK + 0.5, DECK + 0.98):
        for s in (-1, 1):
            p.add(box(w, 0.04, 0.04, at(0, y, s * (h - 0.04)), bevel=0.005), M["hazard"] if y > DECK + 0.9 else M["steel"])
            p.add(box(0.04, 0.04, w, at(s * (h - 0.04), y, 0), bevel=0.005), M["hazard"] if y > DECK + 0.9 else M["steel"])
    # the bearing and its spindle up to the pivot
    p.add(cyl(0.55, 0.6, 0.3, at(0, DECK + 0.15, 0), segs=16, bevel=0.02), M["housing"])
    p.add(cyl(0.48, 0.48, 0.06, at(0, DECK + 0.33, 0), segs=16, bevel=0.0), M["cyan"])
    p.add(cyl(0.3, 0.3, DISH[1] - DECK - 0.36, at(0, (DISH[1] + DECK + 0.36) / 2, 0), segs=12, bevel=0.01), M["steel"])


def cabin(p):
    x0, x1, z0, z1, top = CABIN
    p.add(box(x1 - x0, top - 0.3, z1 - z0, at(0, (top + 0.3) / 2, (z0 + z1) / 2), bevel=0.05), M["paint"])
    p.add(box(x1 - x0 + 0.08, 0.08, z1 - z0 + 0.08, at(0, top + 0.04, (z0 + z1) / 2), bevel=0.012), M["gunmetal"])
    p.add(box(x1 - x0 - 0.1, 0.06, 0.02, at(0, top - 0.18, z1 + 0.005), bevel=0.0, segs=1), M["accent"])
    bezel(p, SCREEN, 0.0, SCALE)
    for sx in (-1, 1):  # vents and a door
        for k in range(4):
            p.add(box(0.02, 0.05, 0.5, at(sx * (x1 + 0.005), 0.8 + k * 0.1, (z0 + z1) / 2), bevel=0.0, segs=1), M["dark"])
    p.add(box(0.02, 1.7, 0.6, at(x0 - 0.005, 1.2, (z0 + z1) / 2), bevel=0.0, segs=1), M["housing"])
    # the aviation mast on the cabin
    p.add(cyl(0.03, 0.03, 0.9, at(-0.6, top + 0.45, 1.3), segs=8), M["steel"])
    p.add(sphere(0.07, at(-0.6, top + 0.93, 1.3), 10, 8), RED)


def body():
    p = utility_detail.Cell()
    pad(p)
    lattice(p)
    platform(p)
    cabin(p)
    utility_detail.radar(p,LEVELS,corners,DECK,half)
    return p.build("radar_tower_body", 0.35, rays=10, scale=SCALE)


def dish():
    """Around its own origin (the pivot): a turret, the parabolic dish on its back frame tilted up, the feed horn on
    three struts at the focus and a counterweight behind."""
    p = Part()
    p.add(cyl(0.42, 0.42, 0.34, at(0, 0.17, 0), segs=16, bevel=0.02), M["housing"])
    p.add(box(0.5, 0.5, 0.5, at(0, 0.55, -0.1), bevel=0.03), M["paint"])
    p.add(box(0.52, 0.06, 0.52, at(0, 0.82, -0.1), bevel=0.01), M["accent"])
    centre = (0.0, 1.0, 0.12)
    f = at(*centre, rx=ELEV)  # local +Y: the dish's axis
    r, depth = 1.35, 0.42
    prof = [(r * k / 6, depth * (k / 6) ** 2) for k in range(7)]
    back = [(r * 1.01, depth - 0.05)] + [(r * k / 6, depth * (k / 6) ** 2 - 0.06) for k in range(5, -1, -1)]
    p.add(lathe(prof + back, f, 28, cap=False), utility_detail.ivory)
    p.add(lathe([(r, depth - 0.02), (r + 0.05, depth + 0.01), (r + 0.05, depth - 0.07), (r, depth - 0.07)], f, 28), M["gunmetal"])
    for k in range(6):  # back frame ribs
        a = k / 6 * math.tau
        rod(p, f @ at(0, -0.1, 0).translation, f @ at(math.cos(a) * r * 0.8, depth * 0.64 - 0.08, math.sin(a) * r * 0.8).translation, 0.025, M["gunmetal"], 6)
    rod(p, (0, 0.8, -0.1), f @ at(0, -0.12, 0).translation, 0.07, M["gunmetal"], 8)
    focus = f @ at(0, 1.05, 0).translation
    for k in range(3):
        a = k / 3 * math.tau + 0.5
        rod(p, f @ at(math.cos(a) * r * 0.92, depth * 0.85, math.sin(a) * r * 0.92).translation, focus, 0.02, M["steel"], 6)
    p.add(cyl(0.1, 0.06, 0.22, f @ at(0, 1.05, 0), segs=10, bevel=0.01), M["housing"])
    p.add(cyl(0.07, 0.07, 0.02, f @ at(0, 0.94, 0), segs=10, bevel=0.0), M["cyan"])
    p.add(box(0.5, 0.36, 0.3, at(0, 0.62, -0.62), bevel=0.03), M["gunmetal"])  # counterweight
    utility_detail.receiver(p,f)
    return p.build("radar_tower_dish", 0.12, rays=8, scale=SCALE)


def lamp():
    p = Part()
    p.add(lathe([(0.08, 0.0), (0.08, 0.035), (0.06, 0.09), (0.0, 0.12)], at(*LAMP), 12, cap=True), M["white"])
    return p.build("radar_tower_lamp", 0, scale=SCALE)


def build_all():
    return [body(), dish(), lamp(), display("radar_tower_screen", SCREEN, 0.0, SCALE)]
