"""Floodlight tower (Torre de iluminación): an 11 m tapered steel mast on a concrete pad, with a crossbar of four
reflector housings at the top, tilted down and forward (+Z). A control cabinet with the status display stands at its
foot, facing +Z; the cable lands on an insulator bracket on the mast's back.

Origin at the pad center on the ground (Y up), authored at game size (SCALE 1). Animated / recolored parts:
`floodlight_heads` (the four lenses, authored around their own origin: the game puts it at HEADS and makes them glow
warm white while the tower works; the shared spot lights leave from there), `floodlight_lamp` (status light on the
mast's cap) and `floodlight_screen` (status display). PORT is the cable attachment, as in
src/client/utility/utilityModels.ts. No item ports.
"""

import math
import utility_detail

from extractor import beam, hazard_band, rod
from kit import M, Part, at, box, cyl, lathe
from smelter import bezel, display, insulator, skirt

SCALE = (1.0, 1.0, 1.0)
HEADS = (0.0, 10.55, 0.42)  # the lenses' center; they face +Z, tilted down by TILT
TILT = 0.55
PORT = (0.0, 6.2, -0.42)  # cable attachment (top of the insulator)
MAST_TOP = 10.8
LAMP = (0.0, MAST_TOP, -0.02)
SCREEN = (0.0, 1.05, 0.66)  # front of the display frame, facing +Z
LENSES = (-0.81, -0.27, 0.27, 0.81)
OCT = math.pi / 8


def base(p):
    p.add(cyl(1.0, 1.0, 0.3, at(0, 0.15, 0, ry=OCT), segs=8, bevel=0.03), M["concrete"])
    skirt(p, lambda h, y: cyl(1.0, 1.0, h, at(0, y, 0, ry=OCT), segs=8), SCALE)
    hazard_band(p, 1.0 * math.cos(OCT), 0.15, 0.12, per_side=4, start=22.5)
    p.add(cyl(0.34, 0.38, 0.14, at(0, 0.37, 0), segs=12, bevel=0.02), M["gunmetal"])  # mast flange
    for k in range(6):
        a = k / 6 * math.tau
        p.add(cyl(0.025, 0.025, 0.08, at(math.cos(a) * 0.3, 0.47, math.sin(a) * 0.3), segs=6), M["steel"])
    # control cabinet with the display, in front of the mast
    p.add(box(1.54, 1.3, 0.42, at(0, 0.95, 0.42), bevel=0.04), M["paint"])
    p.add(box(1.6, 0.06, 0.5, at(0, 1.63, 0.42), bevel=0.012), M["gunmetal"])
    p.add(box(1.5, 0.08, 0.02, at(0, 0.42, 0.64), bevel=0.0, segs=1), M["accent"])
    bezel(p, SCREEN, 0.0, SCALE)
    for sx in (-1, 1):  # vents on the sides
        for k in range(3):
            p.add(box(0.02, 0.05, 0.3, at(sx * 0.78, 0.65 + k * 0.1, 0.42), bevel=0.0, segs=1), M["dark"])


def mast(p):
    p.add(cyl(0.2, 0.12, MAST_TOP - 0.44, at(0, (MAST_TOP + 0.44) / 2, 0), segs=8, bevel=0.01), M["gunmetal"])
    for y in (2.5, 5.0, 7.5):  # welded collars
        r = 0.2 + (0.12 - 0.2) * (y - 0.44) / (MAST_TOP - 0.44)
        p.add(cyl(r + 0.03, r + 0.03, 0.08, at(0, y, 0), segs=8, bevel=0.01), M["steel"])
    hazard_band(p, 0.21, 1.2, 0.5, sides=8, per_side=2, start=22.5)
    for k in range(22):  # ladder rungs up the back
        y = 1.8 + k * 0.4
        r = 0.2 + (0.12 - 0.2) * (y - 0.44) / (MAST_TOP - 0.44)
        rod(p, (-0.16, y, -r - 0.1), (0.16, y, -r - 0.1), 0.014, M["steel"], 6)
    for sx in (-1, 1):
        rod(p, (sx * 0.16, 1.7, -0.29), (sx * 0.16, 10.3, -0.2), 0.02, M["steel"], 6)
    # cable bracket and insulator on the back
    beam(p, (0, PORT[1] - 0.3, -0.1), (0, PORT[1] - 0.3, PORT[2] - 0.05), 0.07, 0.07, M["gunmetal"], 0.006)
    insulator(p, PORT[0], PORT[1], PORT[2])
    p.add(cyl(0.16, 0.13, 0.06, at(0, MAST_TOP - 0.03, 0), segs=12, bevel=0.01), M["steel"])  # cap


def crossbar(p):
    """The bar the reflectors hang from, its struts, and the four housings (the lenses are floodlight_heads)."""
    hx, hy, hz = HEADS
    p.add(box(2.24, 0.12, 0.14, at(0, hy - 0.32, 0.12), bevel=0.015), M["gunmetal"])
    for sx in (-1, 1):
        beam(p, (0, hy - 1.2, 0.05), (sx * 0.9, hy - 0.36, 0.12), 0.06, 0.06, M["gunmetal"], 0.006)
    beam(p, (0, hy - 0.32, 0.1), (0, hy - 0.32, -0.05), 0.12, 0.1, M["gunmetal"], 0.01)
    f = at(hx, hy, hz, rx=TILT)
    for x in LENSES:
        p.add(box(0.5, 0.38, 0.32, f @ at(x, 0, -0.17), bevel=0.03), M["housing"])
        p.add(box(0.5, 0.03, 0.12, f @ at(x, 0.2, 0.02, rx=-0.25), bevel=0.006), M["gunmetal"])  # visor
        for s in (-1, 1):
            p.add(box(0.02, 0.3, 0.3, f @ at(x + s * 0.255, 0, -0.17), bevel=0.004), M["steel"])
        p.add(box(0.06, 0.1, 0.36, at(hx + x, hy - 0.26, 0.2), bevel=0.008), M["steel"])  # hanger
        for k in range(3):  # cooling fins on the back
            p.add(box(0.44, 0.3, 0.012, f @ at(x, 0, -0.36 - k * 0.04), bevel=0.0, segs=1), M["dark"])


def body():
    p = utility_detail.Cell()
    base(p)
    mast(p)
    crossbar(p)
    utility_detail.lighting(p, HEADS, TILT, LENSES)
    return p.build("floodlight_body", 0.3, rays=10, scale=SCALE)


def heads():
    p = Part()
    f = at(0, 0, 0, rx=TILT)
    for x in LENSES:
        p.add(box(0.42, 0.3, 0.02, f @ at(x, 0, 0.0), bevel=0.004, segs=1), M["lamp"])
    return p.build("floodlight_heads", 0, scale=SCALE)


def lamp():
    p = Part()
    p.add(lathe([(0.07, 0.0), (0.07, 0.03), (0.055, 0.08), (0.0, 0.11)], at(*LAMP), 12, cap=True), M["white"])
    return p.build("floodlight_lamp", 0, scale=SCALE)


def build_all():
    return [body(), heads(), lamp(), display("floodlight_screen", SCREEN, 0.0, SCALE)]
