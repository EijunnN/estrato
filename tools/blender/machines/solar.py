"""Solar panel: a photovoltaic array on a steel rack. The array tilts around X on the hinge at PIVOT (the game
leans it toward the sun: steep at dawn and dusk, flatter at noon, flat at night); an inverter cabinet in front holds
the status display, and the cable mast stands behind the array.

Origin at the pad center on the ground (Y up), authored at game size (SCALE 1). Animated / recolored parts:
`solar_panel` (the array, authored around the hinge, lying flat; its +Z edge dips when it tilts), `solar_lamp`
(status light) and `solar_screen` (status display facing +Z). No item ports; PIVOT and PORT are in game space as in
src/client/machines/machineLibrary.ts.
"""

import math

from kit import M, Part, at, box, cyl, lathe, mat
from smelter import bezel, display, insulator, skirt

SCALE = (1.0, 1.0, 1.0)
PIVOT = (0.0, 1.75, 0.0)  # hinge of the array (X axis)
PORT = (-1.0, 2.6, -1.15)  # cable attachment (top of the insulator on the mast behind the array)
LAMP = (0.55, 1.42, 1.32)
SCREEN = (0.0, 0.92, 1.47)  # front of the inverter's display frame, facing +Z
ARRAY_W, ARRAY_D = 2.8, 1.9  # array size along X and Z

PV = mat("#1a2f72", glow=0.04, rough=0.1, metal=0.55)
PV_LINE = mat("#9fb4d8", rough=0.3, metal=0.9)
ALU = mat("#c4c9d0", rough=0.3, metal=1.0)


def rack(p):
    """Concrete pad, a central post up to the hinge with two raked legs, the hinge axle and its bearings."""
    p.add(box(2.6, 0.2, 2.3, at(0, 0.1, 0.1), bevel=0.03), M["concrete"])
    skirt(p, lambda h, y: box(2.6, h, 2.3, at(0, y, 0.1), bevel=0.01), SCALE)
    p.add(box(0.42, 0.08, 0.42, at(0, 0.24, 0), bevel=0.01), M["steel"])
    p.add(box(0.2, PIVOT[1] - 0.3, 0.2, at(0, (PIVOT[1] + 0.2) / 2, 0), bevel=0.02), M["gunmetal"])
    for s in (-1, 1):  # raked legs from the pad corners to the post
        length = math.hypot(0.9, PIVOT[1] - 0.35)
        tilt = math.atan2(0.9, PIVOT[1] - 0.35)
        p.add(box(0.1, length, 0.1, at(s * 0.45, 0.2 + (PIVOT[1] - 0.35) / 2, 0, rz=s * tilt), bevel=0.01), M["gunmetal"])
        p.add(box(0.24, 0.06, 0.24, at(s * 0.9, 0.23, 0), bevel=0.01), M["steel"])
    # hinge axle along X with two bearing blocks
    p.add(cyl(0.07, 0.07, 1.9, at(0, PIVOT[1] - 0.12, 0, rz=math.pi / 2), segs=14), M["steel"])
    for x in (-0.7, 0.7):
        p.add(box(0.18, 0.2, 0.2, at(x, PIVOT[1] - 0.16, 0), bevel=0.02), M["housing"])
    p.add(box(0.36, 0.26, 0.26, at(0, PIVOT[1] - 0.2, 0), bevel=0.02), M["paint"])  # tilt actuator
    p.add(cyl(0.04, 0.04, 0.5, at(0, PIVOT[1] - 0.45, 0.16, rx=0.5), segs=8), M["steel"])
    # hazard corners on the pad
    for sx in (-1, 1):
        for sz in (-1, 1):
            p.add(box(0.3, 0.012, 0.06, at(sx * 1.12, 0.206, 0.1 + sz * 1.0), bevel=0.0, segs=1), M["hazard"])


def inverter(p):
    """The inverter cabinet in front of the array, with the display, vents and a lamp on its roof."""
    z = SCREEN[2] - 0.17
    p.add(box(1.6, 1.25, 0.32, at(0, 0.2 + 0.625, z), bevel=0.03), M["paint"])
    p.add(box(1.66, 0.06, 0.38, at(0, 1.46, z), bevel=0.01), M["gunmetal"])
    bezel(p, SCREEN, 0.0, SCALE)
    for k in range(5):  # vents under the display
        p.add(box(1.1, 0.02, 0.012, at(0, 0.32 + k * 0.045, SCREEN[2] - 0.004), bevel=0.0, segs=1), M["dark"])
    p.add(cyl(0.08, 0.08, 0.05, at(LAMP[0], LAMP[1] - 0.02, LAMP[2]), segs=14, bevel=0.006), M["gunmetal"])
    # conduit from the cabinet to the post
    p.add(box(0.06, 0.06, z - 0.1, at(-0.4, 0.3, (z + 0.1) / 2 - 0.05), bevel=0.01), M["rubber"])
    p.add(box(0.06, 1.1, 0.06, at(-0.12, 0.85, 0.12), bevel=0.01), M["rubber"])


def mast(p):
    """Cable mast behind the array: footing, pole, insulator and the lead down to the post."""
    x, y, z = PORT
    p.add(box(0.3, 0.06, 0.3, at(x, 0.23, z), bevel=0.01), M["steel"])
    p.add(cyl(0.06, 0.07, y - 0.26 - 0.2, at(x, 0.2 + (y - 0.46) / 2, z), segs=10), M["gunmetal"])
    insulator(p, x, y, z)
    p.add(box(0.05, 0.05, abs(z) - 0.1, at(x * 0.5, 1.2, z / 2), bevel=0.01), M["rubber"])


def body():
    p = Part()
    rack(p)
    inverter(p)
    mast(p)
    return p.build("solar_body", 0.3, rays=14, scale=SCALE)


def panel():
    """The array, flat around the hinge: aluminum frame, 6 x 4 dark blue modules with bright bus lines, and the
    rails under it that grip the axle."""
    p = Part()
    w, d, t = ARRAY_W, ARRAY_D, 0.06
    p.add(box(w, t, d, at(0, 0.0, 0), bevel=0.01), ALU)
    cols, rows = 6, 4
    cw, cd = (w - 0.1) / cols, (d - 0.1) / rows
    for i in range(cols):
        for j in range(rows):
            x = -w / 2 + 0.05 + cw * (i + 0.5)
            z = -d / 2 + 0.05 + cd * (j + 0.5)
            p.add(box(cw - 0.03, 0.012, cd - 0.03, at(x, t / 2 + 0.004, z), bevel=0.0, segs=1), PV)
            p.add(box(cw - 0.05, 0.004, 0.008, at(x, t / 2 + 0.012, z), bevel=0.0, segs=1), PV_LINE)
    for x in (-0.7, 0.7):  # rails under the array, clamped to the axle
        p.add(box(0.08, 0.1, d - 0.1, at(x, -0.08, 0), bevel=0.01), M["gunmetal"])
    p.add(box(w - 0.2, 0.08, 0.1, at(0, -0.08, 0), bevel=0.01), M["gunmetal"])
    return p.build("solar_panel", 0.2, rays=10, scale=SCALE)


def lamp():
    p = Part()
    p.add(lathe([(0.065, 0.0), (0.065, 0.035), (0.05, 0.08), (0.0, 0.1)], at(*LAMP), 14, cap=True), M["white"])
    return p.build("solar_lamp", 0, scale=SCALE)


def build_all():
    return [body(), panel(), lamp(), display("solar_screen", SCREEN, 0.0, SCALE)]
