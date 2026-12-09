"""Assembler: a wide workshop hall on a concrete pad. Two ingredients come in
through the twin mouths on -X (A behind, B in front), the part leaves by the
chute on +X; a press on a gantry over the roof slams down while it works.

Origin at the pad center on the ground (Y up), authored at game size (SCALE 1).
Animated / recolored parts: `assembler_press` (ram and head, authored at its
top position, the game moves it down along Y), `assembler_lamp` (status light)
and `assembler_screen` (status display on the +Z front). Ports in game space,
as in src/shared/data/machines.ts (all at belt height).
"""

import math

from kit import M, Part, at, box, cyl, lathe
from smelter import bezel, display, insulator, mouth, skirt

SCALE = (1.0, 1.0, 1.0)
IN_PORTS = [(-3.2, 0.9, -1.1), (-3.2, 0.9, 1.1)]  # face -X (game space, ports in src/shared/data/machines.ts)
OUT_PORTS = [(3.2, 0.9, 0.0)]  # faces +X
HALL = (4.6, 2.7, 3.6)  # walls: width (X), height, depth (Z)
FLOOR = 0.38  # top of the steel deck
ROOF = FLOOR + HALL[1] + 0.46  # top of the roof housing
PORT = (-1.7, ROOF + 0.42, -1.2)  # cable attachment (top of the insulator)
LAMP = (1.75, ROOF, -1.25)
PRESS_Y = ROOF + 0.33  # bottom of the press head at rest; it strikes 0.15 m lower, on the die
SCREEN = (-0.95, 1.78, HALL[2] / 2 + 0.07)  # front of the display frame, facing +Z


def pad(p):
    p.add(box(6.0, 0.3, 4.6, at(0, 0.15, 0), bevel=0.04), M["concrete"])
    skirt(p, lambda h, y: box(6.0, h, 4.6, at(0, y, 0), bevel=0.01), SCALE)
    for side, length, edge in ((0, 6.0, 2.24), (1, 6.0, -2.24)):  # hazard stripes on the long edges
        for k in range(14):
            mat = M["hazard"] if k % 2 == 0 else M["dark"]
            x = -length / 2 + 0.2 + k * (length - 0.4) / 13
            p.add(box(0.3, 0.012, 0.1, at(x, 0.305, edge), bevel=0.0, segs=1), mat)
    p.add(box(5.2, 0.08, 4.0, at(0, FLOOR - 0.04, 0), bevel=0.015), M["gunmetal"])


def hall(p):
    w, h, d = HALL
    y = FLOOR + h / 2
    p.add(box(w, h, d, at(0, y, 0), bevel=0.07, segs=3), M["paint"])
    for sx in (-1, 1):  # corner pillars and a plinth band
        for sz in (-1, 1):
            p.add(box(0.22, h + 0.06, 0.22, at(sx * w / 2, y, sz * d / 2), bevel=0.025), M["gunmetal"])
    p.add(box(w + 0.06, 0.22, d + 0.06, at(0, FLOOR + 0.11, 0), bevel=0.02), M["gunmetal"])
    for sz in (-1, 1):  # accent band (the builder's color) along the long walls
        p.add(box(w - 0.3, 0.05, 0.02, at(0, FLOOR + h - 0.22, sz * (d / 2 + 0.005)), bevel=0.0, segs=1), M["accent"])
    # roof: trim, housing, die block with a glowing slot under the press
    p.add(box(w + 0.12, 0.08, d + 0.12, at(0, FLOOR + h + 0.04, 0), bevel=0.015), M["steel"])
    p.add(box(w - 0.2, 0.38, d - 0.2, at(0, FLOOR + h + 0.27, 0), bevel=0.04, segs=2, taper=(0.9, 0.86)), M["housing"])
    p.add(box(1.2, 0.16, 0.95, at(0, ROOF + 0.08, 0), bevel=0.02), M["gunmetal"])
    p.add(box(0.8, 0.02, 0.1, at(0, ROOF + 0.165, 0), bevel=0.0, segs=1), M["amber"])


def gantry(p):
    """Two posts and a crossbeam over the die, with the hydraulic cylinder the ram slides out of."""
    for sx in (-1, 1):
        p.add(box(0.24, 1.3, 0.5, at(sx * 0.95, ROOF + 0.65, 0), bevel=0.03), M["gunmetal"])
        p.add(box(0.36, 0.08, 0.62, at(sx * 0.95, ROOF + 0.04, 0), bevel=0.012), M["steel"])
        for k in range(3):  # hazard bands on the posts
            p.add(box(0.25, 0.06, 0.51, at(sx * 0.95, ROOF + 0.35 + k * 0.12, 0), bevel=0.0, segs=1), M["hazard"] if k % 2 == 0 else M["dark"])
    p.add(box(2.3, 0.3, 0.62, at(0, ROOF + 1.4, 0), bevel=0.04, segs=2), M["paint"])
    p.add(box(2.34, 0.05, 0.64, at(0, ROOF + 1.27, 0), bevel=0.0, segs=1), M["gunmetal"])
    p.add(cyl(0.2, 0.2, 0.5, at(0, ROOF + 1.02, 0), segs=20, bevel=0.015), M["steel"])
    p.add(cyl(0.23, 0.23, 0.05, at(0, ROOF + 0.8, 0), segs=20, bevel=0.008), M["copper"])
    for sx in (-1, 1):  # hydraulic lines from the cylinder down the posts
        p.add(box(0.62, 0.06, 0.06, at(sx * 0.52, ROOF + 1.12, -0.18), bevel=0.01), M["rubber"])
        p.add(box(0.06, 1.0, 0.06, at(sx * 0.8, ROOF + 0.6, -0.18), bevel=0.01), M["rubber"])


def faces(p):
    w, h, d = HALL
    # front (+Z): display, buttons and a glowing window into the shop floor
    bezel(p, SCREEN, 0.0, SCALE)
    for k in range(3):
        p.add(cyl(0.03, 0.03, 0.04, at(-0.2 + k * 0.12, 1.28, d / 2 + 0.02, rx=math.pi / 2), segs=10), (M["amber"], M["cyan"], M["rubber"])[k])
    p.add(box(1.7, 1.0, 0.06, at(1.05, 1.9, d / 2 + 0.01), bevel=0.015), M["gunmetal"])
    p.add(box(1.56, 0.86, 0.02, at(1.05, 1.9, d / 2 + 0.035), bevel=0.0, segs=1), M["cell"])
    for k in range(3):
        p.add(box(0.05, 0.9, 0.03, at(0.44 + k * 0.61, 1.9, d / 2 + 0.05), bevel=0.006), M["gunmetal"])
    # back (-Z): a louvered vent and two pipes
    p.add(box(2.2, 1.1, 0.06, at(0.2, 1.75, -d / 2 - 0.01), bevel=0.015), M["gunmetal"])
    for k in range(7):
        p.add(box(2.0, 0.05, 0.08, at(0.2, 1.3 + k * 0.15, -d / 2 - 0.04, rx=0.5), bevel=0.0, segs=1), M["dark"])
    for x in (-1.75, -1.5):
        p.add(cyl(0.07, 0.07, h - 0.3, at(x, FLOOR + h / 2, -d / 2 - 0.12), segs=12), M["copper"])
        for y in (0.9, 2.6):
            p.add(box(0.2, 0.06, 0.16, at(x, y, -d / 2 - 0.06), bevel=0.01), M["steel"])
    # panel seams and a rib on the long walls, seams on the sides between the mouths
    for sz in (-1, 1):
        p.add(box(w - 0.3, 0.07, 0.05, at(0, 1.1, sz * (d / 2 + 0.01)), bevel=0.01), M["gunmetal"])
    for x, z in ((-w / 2, 0.0), (w / 2, -1.0), (w / 2, 1.0)):
        p.add(box(0.05, h - 1.1, 0.05, at(x + (0.01 if x > 0 else -0.01), FLOOR + 1.1 + (h - 1.1) / 2, z), bevel=0.008), M["gunmetal"])
    for port in IN_PORTS:  # an amber lamp over each ingredient mouth
        p.add(box(0.05, 0.08, 0.5, at(-w / 2 - 0.02, 1.42, port[2]), bevel=0.01), M["amber"])
    p.add(box(0.05, 0.08, 0.5, at(w / 2 + 0.02, 1.42, 0), bevel=0.01), M["cyan"])
    p.add(box(0.5, 0.03, 0.6, at(OUT_PORTS[0][0] - 0.25, 0.66, 0, rz=-0.3), bevel=0.006), M["steel"])
    # exhaust stack on the roof, front left
    stack = (-1.55, 1.05)
    p.add(cyl(0.2, 0.17, 1.3, at(stack[0], ROOF + 0.6, stack[1]), segs=20, bevel=0.01), M["gunmetal"])
    for y in (ROOF + 0.45, ROOF + 0.95):
        p.add(cyl(0.22, 0.22, 0.05, at(stack[0], y, stack[1]), segs=20, bevel=0.008), M["copper"])
    p.add(lathe([(0.26, ROOF + 1.26), (0.2, ROOF + 1.32), (0.0, ROOF + 1.36)], at(stack[0], 0, stack[1]), 20, cap=True), M["gunmetal"])


def body():
    p = Part()
    pad(p)
    hall(p)
    gantry(p)
    faces(p)
    for port in IN_PORTS:
        mouth(p, port, -math.pi / 2, 0.95, SCALE, "in", w=0.64, h=0.48)
    mouth(p, OUT_PORTS[0], math.pi / 2, 0.95, SCALE, "out", w=0.56, h=0.42)
    insulator(p, PORT[0], PORT[1], PORT[2])
    p.add(cyl(0.06, 0.06, 0.1, at(PORT[0], ROOF + 0.05, PORT[2]), segs=12), M["gunmetal"])
    p.add(cyl(0.08, 0.08, 0.05, at(LAMP[0], ROOF + 0.025, LAMP[2]), segs=14, bevel=0.006), M["gunmetal"])
    return p.build("assembler_body", 0.4, rays=16, scale=SCALE)


def press():
    """Ram and head at rest (the game lowers it while the assembler works)."""
    p = Part()
    p.add(cyl(0.08, 0.08, 0.5, at(0, PRESS_Y + 0.42, 0), segs=12), M["steel"])
    p.add(box(0.9, 0.2, 0.7, at(0, PRESS_Y + 0.1, 0), bevel=0.025), M["gunmetal"])
    p.add(box(0.94, 0.04, 0.74, at(0, PRESS_Y + 0.02, 0), bevel=0.006), M["hazard"])
    return p.build("assembler_press", 0.05, rays=8, scale=SCALE)


def lamp():
    p = Part()
    p.add(lathe([(0.065, 0.0), (0.065, 0.035), (0.05, 0.08), (0.0, 0.1)], at(LAMP[0], LAMP[1] + 0.05, LAMP[2]), 14, cap=True), M["white"])
    return p.build("assembler_lamp", 0, scale=SCALE)


def build_all():
    return [body(), press(), lamp(), display("assembler_screen", SCREEN, 0.0, SCALE)]
