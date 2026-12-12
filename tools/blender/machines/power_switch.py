"""Logic power switch (Interruptor eléctrico lógico): an industrial breaker cabinet on a concrete pad. The painted
cabinet carries hazard stripes, a high-voltage sign on its door and an open knife switch on a dark backboard on the
front (+Z): the lever hangs from its hinge and closes into the copper jaw below. Two ceramic insulators stand on the
roof, the taller one takes the cables.

Origin at the pad center on the ground (Y up), authored at game size (SCALE 1). Animated / recolored parts:
`power_switch_lever` (the knife switch, authored around its own origin = the hinge pin: the game puts it at LEVER
and turns it around X, 0 = closed (blades down in the jaw), about -1.0 rad = open (the handle swung out toward +Z
and up)) and `power_switch_lamp` (status light on the roof). PORT is the cable attachment (top of the taller
insulator). No item ports, no display.
"""

import math

from extractor import rod
from kit import M, Part, at, box, cyl, flat, hull, lathe, mat
from mathutils import Vector
from smelter import insulator, skirt

SCALE = (1.0, 1.0, 1.0)
FRONT = 0.25  # the cabinet's face (z)
ROOF = 1.97
PORT = (-0.26, 2.7, -0.05)  # cable attachment (top of the taller insulator)
POST = (0.26, 2.44, -0.05)  # top of the shorter insulator
LEVER = (0.0, 1.66, 0.36)  # the hinge pin of the knife switch, in front of the face
BLADE = 0.54  # hinge to the blades' tip
LAMP = (0.36, 1.97, 0.16)  # on the roof

GRIP = mat("#d8261c", rough=0.5)


def bolt_sign(p, f, r):
    """High-voltage sign in frame `f` (local +Z out of it): a yellow triangle edged black with a lightning bolt."""
    def tri(k, z0, z1):
        return [Vector((k * math.sin(a), k * math.cos(a) - 0.12 * r, z)) for a in (0, math.tau / 3, -math.tau / 3) for z in (z0, z1)]

    p.add(hull(tri(r, 0.0, 0.01), f), M["dark"])
    p.add(hull(tri(r * 0.82, 0.004, 0.016), f), M["hazard"])
    k = r * 0.74
    for pts in (((0.10, 0.50), (-0.16, -0.05), (0.03, -0.05)), ((-0.10, -0.50), (0.16, 0.05), (-0.03, 0.05))):
        p.add(hull([Vector((x * k, y * k - 0.14 * r, z)) for x, y in pts for z in (0.01, 0.022)], f), M["dark"])


def cabinet(p):
    p.add(box(1.3, 0.2, 1.1, at(0, 0.1, 0), bevel=0.025), M["concrete"])
    skirt(p, lambda h, y: flat(box(1.3, h, 1.1, at(0, y, 0), bevel=0.0)), SCALE)
    for k in range(8):  # hazard stripe on the pad's front
        p.add(box(0.15, 0.09, 0.012, at(-0.5625 + k * 0.1607, 0.1, 0.554), bevel=0.0, segs=1), M["hazard"] if k % 2 == 0 else M["dark"])
    p.add(box(1.0, 1.7, 0.6, at(0, 1.05, FRONT - 0.3), bevel=0.035), M["paint"])
    p.add(flat(box(1.08, 0.07, 0.68, at(0, ROOF - 0.035, FRONT - 0.3), bevel=0.0)), M["gunmetal"])
    for k in range(7):  # hazard band under the roof
        p.add(box(0.132, 0.08, 0.012, at(-0.396 + k * 0.132, 1.84, FRONT + 0.002), bevel=0.0, segs=1), M["hazard"] if k % 2 == 0 else M["dark"])
    # the door with the high-voltage sign, vents on the sides
    p.add(flat(box(0.84, 0.6, 0.02, at(0, 0.64, FRONT + 0.004), bevel=0.0)), M["housing"])
    bolt_sign(p, at(0, 0.66, FRONT + 0.014), 0.26)
    p.add(flat(box(0.03, 0.12, 0.03, at(0.36, 0.64, FRONT + 0.02), bevel=0.0)), M["steel"])
    p.add(flat(box(0.8, 1.3, 0.02, at(0, 1.05, FRONT - 0.604), bevel=0.0)), M["housing"])  # service door on the back
    p.add(box(0.5, 0.08, 0.012, at(0, 1.5, FRONT - 0.616), bevel=0.0, segs=1), M["hazard"])
    p.add(flat(box(0.03, 0.12, 0.03, at(-0.33, 1.05, FRONT - 0.62), bevel=0.0)), M["steel"])
    for sx in (-1, 1):
        for k in range(4):
            p.add(box(0.02, 0.05, 0.4, at(sx * 0.503, 0.6 + k * 0.11, FRONT - 0.3), bevel=0.0, segs=1), M["dark"])
        p.add(flat(box(0.012, 0.36, 0.3, at(sx * 0.503, 1.4, FRONT - 0.3), bevel=0.0)), M["hazard"])
        bolt_sign(p, at(sx * 0.51, 1.4, FRONT - 0.3, ry=sx * math.pi / 2), 0.13)


def switch(p):
    """The fixed half of the knife switch: backboard, hinge block and jaw on ceramic standoffs, the bus bars."""
    x, y, z = LEVER
    p.add(flat(box(0.52, 0.8, 0.03, at(0, 1.36, FRONT + 0.012), bevel=0.0)), M["dark"])
    for yy in (y, y - BLADE + 0.05):
        p.add(cyl(0.07, 0.07, 0.07, at(0, yy, FRONT + 0.05, rx=math.pi / 2), segs=10, bevel=0.0), M["ceramic"])
    for sx in (-1, 1):  # hinge ears, jaw clips
        p.add(flat(box(0.03, 0.11, 0.1, at(sx * 0.105, y, z - 0.02), bevel=0.0)), M["steel"])
        p.add(flat(box(0.03, 0.12, 0.09, at(sx * 0.1, y - BLADE + 0.05, z - 0.015), bevel=0.0)), M["copper"])
    p.add(flat(box(0.24, 0.07, 0.03, at(0, y - BLADE + 0.05, FRONT + 0.085), bevel=0.0)), M["copper"])
    for sx, y0, y1 in ((-1, y - BLADE - 0.02, 1.0), (1, y + 0.02, 1.74)):  # bus bars off to the cabinet
        p.add(box(0.05, abs(y1 - y0), 0.02, at(sx * 0.19, (y0 + y1) / 2, FRONT + 0.04), bevel=0.0, segs=1), M["copper"])
        p.add(box(0.1, 0.05, 0.02, at(sx * 0.14, y0, FRONT + 0.04), bevel=0.0, segs=1), M["copper"])
    for k, m in enumerate((M["cyan"], M["amber"])):  # I / O marks
        p.add(box(0.05, 0.05, 0.012, at(-0.2, 1.62 - k * 0.12, FRONT + 0.03), bevel=0.0, segs=1), m)


def roof(p):
    for (x, top, z) in (PORT, POST):
        h = top - 0.26 - ROOF
        p.add(flat(box(0.24, 0.04, 0.24, at(x, ROOF + 0.02, z), bevel=0.0)), M["steel"])
        p.add(cyl(0.05, 0.04, h, at(x, ROOF + h / 2, z), segs=8), M["steel"])
        for k in range(int(h / 0.085)):  # the longer string of sheds
            p.add(cyl(0.1, 0.075, 0.04, at(x, ROOF + 0.1 + k * 0.085, z), segs=10, bevel=0.0), M["ceramic"])
        insulator(p, x, top, z)
    rod(p, (POST[0], POST[1] - 0.04, POST[2]), (POST[0], POST[1] - 0.04, POST[2] - 0.2), 0.02, M["copper"], 6)  # drop lead
    rod(p, (POST[0], POST[1] - 0.04, POST[2] - 0.2), (POST[0], ROOF, POST[2] - 0.2), 0.02, M["copper"], 6)
    p.add(cyl(0.085, 0.085, 0.04, at(LAMP[0], LAMP[1] + 0.02, LAMP[2]), segs=8, bevel=0.0), M["gunmetal"])


def body():
    p = Part()
    cabinet(p)
    switch(p)
    roof(p)
    return p.build("power_switch_body", 0.25, rays=12, scale=SCALE)


def lever():
    """Around its own origin (the hinge pin, along X): two copper blades hanging down to a crossbar and a T handle."""
    p = Part()
    p.add(cyl(0.035, 0.035, 0.26, at(rz=math.pi / 2), segs=8, bevel=0.0), M["steel"])
    for sx in (-1, 1):
        p.add(flat(box(0.022, BLADE + 0.04, 0.06, at(sx * 0.055, -BLADE / 2 + 0.02, 0), bevel=0.0)), M["copper"])
    p.add(flat(box(0.16, 0.05, 0.07, at(0, -BLADE + 0.14, 0), bevel=0.0)), M["gunmetal"])
    p.add(flat(box(0.045, 0.045, 0.2, at(0, -BLADE + 0.14, 0.12), bevel=0.0)), M["rubber"])
    p.add(cyl(0.04, 0.04, 0.26, at(0, -BLADE + 0.14, 0.24, rz=math.pi / 2), segs=8, bevel=0.0), GRIP)
    return p.build("power_switch_lever", 0.05, rays=8, scale=SCALE)


def lamp():
    p = Part()
    p.add(lathe([(0.07, 0.04), (0.07, 0.075), (0.052, 0.125), (0.0, 0.15)], at(*LAMP), 12, cap=True), M["white"])
    return p.build("power_switch_lamp", 0, scale=SCALE)


def build_all():
    return [body(), lever(), lamp()]
