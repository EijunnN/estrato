"""Drone port: an octagonal landing pad on a concrete base, with helipad markings and edge lights, a control tower
at the back (the status display facing the pad, the cable insulator and a beacon on its mast) and two belt mouths
under the deck: items for the drone go in on -X, what drones bring comes out on +X.

Origin at the pad center on the ground (Y up), authored at game size (SCALE 1). Recolored parts: `drone_port_lamp`
(the beacon on the mast) and `drone_port_screen` (status display on the tower, facing +Z). The deck is at PAD_Y
(DRONE.PAD_Y in src/shared/drones/flight.ts): the drone lands there. PORT is the cable attachment, as in
src/client/machines/machineLibrary.ts.
"""

import math

from kit import M, Part, at, box, cyl, lathe, mat
from smelter import bezel, display, insulator, mouth, skirt

SCALE = (1.0, 1.0, 1.0)
IN_PORT = (-2.85, 0.9, 0.6)  # faces -X (game space, ports in src/shared/data/machines.ts)
OUT_PORT = (2.85, 0.9, 0.6)  # faces +X
PAD_Y = 1.2
PAD_R = 2.6  # octagon corner radius
TOWER = (0.0, -2.8)  # tower center (x, z)
TOWER_TOP = 4.3
PORT = (0.55, 4.66, -2.8)  # cable attachment (top of the roof insulator)
LAMP = (-0.45, 5.0, -2.8)  # the beacon atop the mast
SCREEN = (0.0, 2.35, -2.47)  # front of the display frame, on the tower, facing +Z

DECK = mat("#2a2e33", rough=0.7, metal=0.2)
MARK = mat("#f2efe6", rough=0.55)
EDGE = mat("#4fe0ff", glow=1.4, rough=0.2)
TI = mat("#b8c0c8", rough=0.3, metal=0.9)
OCT = math.pi / 8  # turns an 8-sided cylinder so its flats face the axes


def pad(p):
    p.add(cyl(PAD_R + 0.1, PAD_R + 0.1, 0.3, at(0, 0.15, 0, ry=OCT), segs=8, bevel=0.03), M["concrete"])
    skirt(p, lambda h, y: cyl(PAD_R + 0.1, PAD_R + 0.1, h, at(0, y, 0, ry=OCT), segs=8), SCALE)
    p.add(cyl(PAD_R - 0.15, PAD_R, PAD_Y - 0.38, at(0, 0.3 + (PAD_Y - 0.38) / 2, 0, ry=OCT), segs=8, bevel=0.02), M["gunmetal"])
    p.add(cyl(PAD_R, PAD_R, 0.08, at(0, PAD_Y - 0.04, 0, ry=OCT), segs=8, bevel=0.015), TI)
    p.add(cyl(PAD_R - 0.12, PAD_R - 0.12, 0.02, at(0, PAD_Y + 0.005, 0, ry=OCT), segs=8, bevel=0.0), DECK)
    for k in range(8):  # struts under the deck, between the legs of the octagon
        a = k * math.pi / 4 + OCT
        x, z = math.sin(a) * (PAD_R - 0.35), math.cos(a) * (PAD_R - 0.35)
        p.add(box(0.16, PAD_Y - 0.3, 0.16, at(x, 0.3 + (PAD_Y - 0.3) / 2, z, ry=a), bevel=0.02), M["steel"])
    y = PAD_Y + 0.02
    for k in range(8):  # hazard chevrons on each edge, a cyan light at each corner
        a = k * math.pi / 4
        r = (PAD_R - 0.28) * math.cos(OCT)
        for j in range(-2, 3):
            m = M["hazard"] if (j + k) % 2 == 0 else M["dark"]
            t = j * 0.36
            p.add(box(0.3, 0.008, 0.12, at(math.sin(a) * r + math.cos(a) * t, y, math.cos(a) * r - math.sin(a) * t, ry=a), bevel=0.0, segs=1), m)
        c = a + OCT
        p.add(cyl(0.07, 0.05, 0.06, at(math.sin(c) * (PAD_R - 0.1), PAD_Y + 0.03, math.cos(c) * (PAD_R - 0.1)), segs=10), EDGE)
    # helipad markings: a ring and an H
    ring = [(1.45, 0.0), (1.45, 0.006), (1.27, 0.006), (1.27, 0.0)]
    p.add(lathe(ring, at(0, y, 0), 40), MARK)
    for sx in (-1, 1):
        p.add(box(0.18, 0.008, 1.2, at(sx * 0.42, y, 0), bevel=0.0, segs=1), MARK)
    p.add(box(0.66, 0.008, 0.18, at(0, y, 0), bevel=0.0, segs=1), MARK)


def tower(p):
    x, z = TOWER
    p.add(box(1.7, 0.2, 0.9, at(x, 0.1, z), bevel=0.02), M["concrete"])
    p.add(box(1.6, TOWER_TOP - 0.2, 0.62, at(x, 0.2 + (TOWER_TOP - 0.2) / 2, z), bevel=0.04, segs=2), M["paint"])
    for sx in (-1, 1):  # corner posts and orange accent bands
        for sz in (-1, 1):
            p.add(box(0.1, TOWER_TOP - 0.2, 0.1, at(x + sx * 0.78, 0.2 + (TOWER_TOP - 0.2) / 2, z + sz * 0.29), bevel=0.015), M["gunmetal"])
    for yb in (1.45, 3.35):
        p.add(box(1.64, 0.08, 0.66, at(x, yb, z), bevel=0.01, segs=1), mat("#ff8a2a", glow=0.35, rough=0.4))
    # control room windows above the display
    p.add(box(1.3, 0.42, 0.04, at(x, 3.8, z + 0.31), bevel=0.01), M["visor"])
    p.add(box(1.68, 0.1, 0.7, at(x, TOWER_TOP, z), bevel=0.02), M["gunmetal"])
    # roof: insulator, mast and dish
    p.add(box(0.36, 0.06, 0.36, at(PORT[0], TOWER_TOP + 0.08, PORT[2]), bevel=0.01), M["steel"])
    insulator(p, PORT[0], PORT[1], PORT[2])
    p.add(cyl(0.05, 0.035, LAMP[1] - TOWER_TOP, at(LAMP[0], (LAMP[1] + TOWER_TOP) / 2, LAMP[2]), segs=10), M["steel"])
    p.add(cyl(0.11, 0.11, 0.05, at(LAMP[0], LAMP[1] - 0.02, LAMP[2]), segs=14, bevel=0.006), M["gunmetal"])
    p.add(lathe([(0.0, 0.0), (0.22, 0.05), (0.3, 0.12), (0.3, 0.13), (0.0, 0.03)], at(0.05, TOWER_TOP + 0.35, z, rx=-0.9), 20), M["steel"])
    p.add(cyl(0.03, 0.03, 0.3, at(0.05, TOWER_TOP + 0.2, z), segs=8), M["gunmetal"])
    # a walkway from the tower onto the deck
    p.add(box(0.8, 0.06, 0.4, at(x, PAD_Y - 0.03, z + 0.45), bevel=0.01), M["gunmetal"])


def body():
    p = Part()
    pad(p)
    tower(p)
    bezel(p, SCREEN, 0.0, SCALE)
    mouth(p, IN_PORT, -math.pi / 2, 0.42, SCALE, "in", w=0.66, h=0.48)
    mouth(p, OUT_PORT, math.pi / 2, 0.42, SCALE, "out", w=0.66, h=0.48)
    return p.build("drone_port_body", 0.4, rays=16, scale=SCALE)


def lamp():
    p = Part()
    p.add(lathe([(0.09, 0.0), (0.09, 0.05), (0.07, 0.12), (0.0, 0.16)], at(LAMP[0], LAMP[1], LAMP[2]), 16, cap=True), M["white"])
    return p.build("drone_port_lamp", 0, scale=SCALE)


def build_all():
    return [body(), lamp(), display("drone_port_screen", SCREEN, 0.0, SCALE)]
