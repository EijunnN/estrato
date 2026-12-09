"""Industrial battery: a tall cabinet of vertical cells behind a guard, cooling fins on the sides, the charge
gauge and the status display in front, and an insulator on the roof for the cables.

Origin at the plinth center on the ground (Y up), authored at game size (SCALE 1). Animated / recolored parts:
`battery_fill` (the charge gauge, 1 m tall from y = 0; the game places it at FILL_Y and scales it in Y),
`battery_lamp` (status LED) and `battery_screen` (status display facing +Z). No item ports; FILL_Y and PORT are in
game space as in src/client/machines/machineLibrary.ts.
"""

import math

from kit import M, Part, at, box, cyl, lathe, mat
from smelter import bezel, display, insulator, skirt

SCALE = (1.0, 1.0, 1.0)
FILL_Y = 0.55
GAUGE_X = 0.72
PORT = (0.55, 2.68, -0.45)  # cable attachment (top of the roof insulator)
LAMP = (-0.72, 2.42, 0.42)
FRONT = 0.62  # cabinet face (z)
SCREEN = (-0.2, 1.95, FRONT + 0.02)  # front of the display frame, facing +Z
ROOF = 2.4

CELL = mat("#1f6d5a", glow=0.08, rough=0.3, metal=0.5)
CELL_BAND = mat("#7dffa4", glow=0.8, rough=0.25)


def cabinet(p):
    p.add(box(2.1, 0.18, 1.5, at(0, 0.09, 0), bevel=0.03), M["concrete"])
    skirt(p, lambda h, y: box(2.1, h, 1.5, at(0, y, 0), bevel=0.01), SCALE)
    for k in range(14):  # hazard stripe round the plinth front
        m = M["hazard"] if k % 2 == 0 else M["dark"]
        p.add(box(0.14, 0.08, 0.012, at(-0.92 + k * 0.142, 0.09, 0.756), bevel=0.0, segs=1), m)
    p.add(box(1.9, ROOF - 0.18, 1.24, at(0, 0.18 + (ROOF - 0.18) / 2, 0), bevel=0.04, segs=2), M["paint"])
    p.add(box(1.98, 0.08, 1.32, at(0, ROOF, 0), bevel=0.015), M["gunmetal"])
    for sx in (-1, 1):  # corner posts
        for sz in (-1, 1):
            p.add(box(0.1, ROOF - 0.18, 0.1, at(sx * 0.93, 0.18 + (ROOF - 0.18) / 2, sz * 0.6), bevel=0.015), M["gunmetal"])
    # cooling fins on both sides
    for sx in (-1, 1):
        for k in range(9):
            p.add(box(0.1, 1.7, 0.03, at(sx * 1.0, 1.15, -0.48 + k * 0.12), bevel=0.004), M["steel"])


def cells(p):
    """Four vertical cells in a recess of the front, each with a glowing band, behind two guard bars."""
    p.add(box(1.3, 1.25, 0.06, at(-0.25, 0.95, FRONT - 0.03), bevel=0.01), M["dark"])
    for k in range(4):
        x = -0.76 + k * 0.34
        p.add(cyl(0.14, 0.14, 1.12, at(x, 0.95, FRONT + 0.02), segs=18, bevel=0.02), CELL)
        p.add(cyl(0.145, 0.145, 0.05, at(x, 1.28, FRONT + 0.02), segs=18, bevel=0.0), CELL_BAND)
        p.add(cyl(0.09, 0.09, 0.05, at(x, 1.53, FRONT + 0.02), segs=14), M["steel"])  # terminal
    for y in (0.65, 1.25):
        p.add(cyl(0.02, 0.02, 1.34, at(-0.25, y, FRONT + 0.2, rz=math.pi / 2), segs=8), M["steel"])
    for x in (-0.92, 0.42):
        p.add(box(0.04, 0.04, 0.2, at(x, 0.95, FRONT + 0.1), bevel=0.005), M["gunmetal"])


def gauge(p):
    """The charge window: a frame round the 1 m gauge and tick marks every quarter."""
    x, z = GAUGE_X, FRONT
    p.add(box(0.26, 1.12, 0.04, at(x, FILL_Y + 0.5, z - 0.005), bevel=0.01), M["dark"])
    for s in (-1, 1):
        p.add(box(0.03, 1.14, 0.03, at(x + s * 0.12, FILL_Y + 0.5, z + 0.02), bevel=0.004), M["gunmetal"])
    for k in range(5):
        p.add(box(0.06, 0.008, 0.01, at(x + 0.16, FILL_Y + k * 0.25, z + 0.02), bevel=0.0, segs=1), M["steel"])


def roof(p):
    p.add(cyl(0.08, 0.08, 0.04, at(LAMP[0], ROOF + 0.05, LAMP[2]), segs=14, bevel=0.006), M["gunmetal"])
    p.add(box(0.36, 0.06, 0.36, at(PORT[0], ROOF + 0.06, PORT[2]), bevel=0.01), M["steel"])
    insulator(p, PORT[0], PORT[1], PORT[2])
    p.add(box(0.5, 0.12, 0.3, at(-0.2, ROOF + 0.1, -0.3), bevel=0.02), M["housing"])  # breaker box
    for k in range(3):
        p.add(box(0.36, 0.012, 0.02, at(-0.2, ROOF + 0.12 + k * 0.025, -0.14), bevel=0.0, segs=1), M["dark"])


def body():
    p = Part()
    cabinet(p)
    cells(p)
    gauge(p)
    bezel(p, SCREEN, 0.0, SCALE)
    roof(p)
    return p.build("battery_body", 0.3, rays=14, scale=SCALE)


def fill():
    p = Part()
    p.add(box(0.16, 1.0, 0.012, at(GAUGE_X, 0.5, FRONT + 0.02), bevel=0.0, segs=1), M["white"])
    return p.build("battery_fill", 0, scale=SCALE)


def lamp():
    p = Part()
    p.add(lathe([(0.06, 0.0), (0.06, 0.03), (0.045, 0.07), (0.0, 0.09)], at(LAMP[0], ROOF + 0.07, LAMP[2]), 14, cap=True), M["white"])
    return p.build("battery_lamp", 0, scale=SCALE)


def build_all():
    return [body(), fill(), lamp(), display("battery_screen", SCREEN, 0.0, SCALE)]
