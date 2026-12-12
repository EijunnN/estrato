"""State sensor (Sensor de estado): a small instrument post. A square concrete foot, a steel post and a sensor head
with a hooded lens facing +Z, a whip aerial and two thin signal conduits (green and red) down the post to their
junction boxes on the foot. A small insulator on the head's -X side takes the one cable.

Origin at the foot's center on the ground (Y up), authored at game size (SCALE 1). Recolored part:
`logic_sensor_lamp` (the signal lamp on top of the head, white: the game turns it green or red). PORT is the
cable attachment (top of the insulator). No item ports, no display.
"""

import math

from extractor import rod
from kit import M, Part, at, box, cyl, flat, lathe, mat
from smelter import insulator, skirt

SCALE = (1.0, 1.0, 1.0)
PORT = (-0.36, 2.2, 0.0)  # cable attachment (top of the insulator)
HEAD = (1.7, 2.1)  # bottom and top of the sensor head
LAMP = (0.0, 2.14, 0.0)  # the signal lamp's base, on the head's cap
FOOT = 0.8  # the foot's side

GREEN = mat("#3dff6a", glow=1.2, rough=0.3)
RED = mat("#ff3a30", glow=1.2, rough=0.3)


def foot(p):
    p.add(box(FOOT, 0.2, FOOT, at(0, 0.1, 0), bevel=0.025), M["concrete"])
    skirt(p, lambda h, y: flat(box(FOOT, h, FOOT, at(0, y, 0), bevel=0.0)), SCALE)
    for k in range(4):  # hazard stripe round the foot
        f = at(ry=k * math.pi / 2)
        p.add(box(FOOT - 0.06, 0.09, 0.012, f @ at(0, 0.1, FOOT / 2 + 0.004), bevel=0.0, segs=1), M["dark"])
        for j in (-1.5, 0.5):
            p.add(box(0.18, 0.09, 0.016, f @ at((j + 0.5 * (k % 2)) * 0.185, 0.1, FOOT / 2 + 0.004), bevel=0.0, segs=1), M["hazard"])
    p.add(flat(box(0.3, 0.05, 0.3, at(0, 0.225, 0), bevel=0.0)), M["gunmetal"])
    p.add(cyl(0.07, 0.055, HEAD[0] - 0.25, at(0, (HEAD[0] + 0.25) / 2, 0), segs=10), M["steel"])
    p.add(cyl(0.1, 0.1, 0.07, at(0, HEAD[0] - 0.035, 0), segs=10), M["gunmetal"])
    # the signal conduits: down the post's front, out to a junction box each
    for sx, m in ((1, GREEN), (-1, RED)):
        x = sx * 0.045
        rod(p, (x, HEAD[0], 0.075), (x, 0.3, 0.085), 0.014, m, 6)
        rod(p, (x, 0.3, 0.085), (sx * 0.26, 0.3, 0.085), 0.014, m, 6)
        p.add(flat(box(0.12, 0.13, 0.14, at(sx * 0.28, 0.265, 0.085), bevel=0.0)), M["housing"])
        p.add(box(0.06, 0.02, 0.06, at(sx * 0.28, 0.335, 0.085), bevel=0.0, segs=1), m)
    for y in (0.7, 1.25):  # clips
        p.add(flat(box(0.16, 0.035, 0.05, at(0, y, 0.07), bevel=0.0)), M["gunmetal"])


def head(p):
    y0, y1 = HEAD
    ym = (y0 + y1) / 2
    p.add(box(0.46, y1 - y0, 0.34, at(0, ym, 0), bevel=0.03), M["paint"])
    p.add(flat(box(0.5, 0.04, 0.38, at(0, y1 + 0.02, 0), bevel=0.0)), M["gunmetal"])
    p.add(box(0.465, 0.05, 0.345, at(0, y0 + 0.07, 0), bevel=0.0, segs=1), M["accent"])
    # the lens under its hood
    p.add(cyl(0.11, 0.11, 0.1, at(0, ym + 0.03, 0.2, rx=math.pi / 2), segs=12, bevel=0.0), M["housing"])
    p.add(cyl(0.08, 0.08, 0.02, at(0, ym + 0.03, 0.252, rx=math.pi / 2), segs=10, bevel=0.0), M["lens"])
    p.add(box(0.3, 0.02, 0.16, at(0, ym + 0.16, 0.24, rx=0.15), bevel=0.0, segs=1), M["gunmetal"])
    for k, m in enumerate((GREEN, RED)):  # tell-tales beside the lens
        p.add(box(0.04, 0.04, 0.012, at(0.17, ym + 0.08 - k * 0.1, 0.172), bevel=0.0, segs=1), m)
    # the whip aerial on +X, the insulator on its bracket on -X
    rod(p, (0.19, y1 + 0.04, -0.12), (0.19, y1 + 0.22, -0.12), 0.012, M["steel"], 6)
    p.add(box(0.035, 0.035, 0.035, at(0.19, y1 + 0.22, -0.12), bevel=0.0, segs=1), M["amber"])
    p.add(flat(box(0.2, 0.05, 0.1, at(PORT[0] + 0.06, PORT[1] - 0.285, 0), bevel=0.0)), M["gunmetal"])
    insulator(p, PORT[0], PORT[1], PORT[2])
    p.add(cyl(0.1, 0.1, 0.02, at(LAMP[0], LAMP[1] + 0.01, LAMP[2]), segs=10, bevel=0.0), M["dark"])


def body():
    p = Part()
    foot(p)
    head(p)
    return p.build("logic_sensor_body", 0.15, rays=12, scale=SCALE)


def lamp():
    p = Part()
    p.add(lathe([(0.085, 0.02), (0.085, 0.07), (0.065, 0.13), (0.0, 0.165)], at(*LAMP), 12, cap=True), M["white"])
    return p.build("logic_sensor_lamp", 0, scale=SCALE)


def build_all():
    return [body(), lamp()]
