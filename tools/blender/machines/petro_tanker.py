"""The tank wagon (G11): a cistern on the cargo wagon's underframe, for the same bogies and couplers.

`train_tanker` (the car body without bogies) and `train_tanker_fill` (the level band on both sides: the game scales
it along z from its rear end by the load, like `train_wagon_fill`). y = 0 at the rail head, nose toward +Z.
"""
from math import pi

import train_model as tm
from kit import M, Part, at, box, cyl, mat, sphere

from petro_kit import ACCENT, HAZARD, INK, K, STEEL

SHELL = mat("#dfe3e6", rough=0.3, metal=0.75)
R, Y, HALF = 1.14, 2.56, 2.55


def build_parts():
    k = K()
    p = k.p
    tm.underframe(p, tm.B, 3.4, tm.WAGON_COUPLER)
    p.add(box(2.66, 0.06, 6.7, at(0, 1.35, 0), bevel=0.012), tm.TI_DARK)
    for sx in (-1, 1):
        p.add(box(0.04, 0.12, 6.4, at(sx * 1.335, 1.24, 0), bevel=0.006), tm.ORANGE)
    # The cistern: a barrel with dished heads on four saddles, strapped down.
    p.add(cyl(R, R, 2 * HALF, at(0, Y, 0, rx=pi / 2), segs=24, bevel=0), SHELL)
    for sz in (-1, 1):
        p.add(sphere(R, at(0, Y, sz * HALF, s=(1, 1, 0.45)), u=24, v=10), SHELL)
        p.add(cyl(R + 0.02, R + 0.02, 0.1, at(0, Y, sz * HALF, rx=pi / 2), segs=24, bevel=0), tm.TI_DARK)
    for z in (-1.9, -0.65, 0.65, 1.9):
        p.add(box(2.3, 0.75, 0.3, at(0, 1.72, z), bevel=0.04, taper=(0.75, 1)), M["gunmetal"])
        p.add(cyl(R + 0.025, R + 0.025, 0.09, at(0, Y, z, rx=pi / 2), segs=24, bevel=0), STEEL)
    p.add(cyl(R + 0.012, R + 0.012, 1.1, at(0, Y, 0, rx=pi / 2), segs=24, bevel=0), ACCENT)
    # Dome manholes, the top walkway with its rail, an end ladder and the bottom outlet with its valve.
    for z in (-1.3, 1.3):
        p.add(cyl(0.42, 0.42, 0.34, at(0, Y + R + 0.1, z), segs=14, bevel=0), tm.TI_DARK)
        p.add(cyl(0.46, 0.46, 0.06, at(0, Y + R + 0.28, z), segs=14, bevel=0), STEEL)
        k.bolts((0, Y + R + 0.32, z), 0.38, 8, (0, 1, 0), s=0.04)
    p.add(box(0.7, 0.04, 4.6, at(0.0, Y + R + 0.03, 0), bevel=0.0, segs=1), M["gunmetal"])
    k.rail([(0.36, Y + R + 0.05, -2.3), (0.36, Y + R + 0.05, 2.3)], h=0.7, step=1.15, r=0.022)
    k.ladder(0.0, -HALF - 0.52, 1.4, Y + R, pi, cage=False)
    p.add(cyl(0.16, 0.16, 0.5, at(0, Y - R - 0.2, 0), segs=10, bevel=0), STEEL)
    p.add(cyl(0.22, 0.22, 0.08, at(0, Y - R - 0.42, 0), segs=10, bevel=0), HAZARD)
    for sx in (-1, 1):
        k.R((0, Y - R - 0.3, 0), (sx * 1.1, 1.5, 0), 0.07, STEEL, 6)
        p.add(cyl(0.14, 0.14, 0.1, at(sx * 1.14, 1.5, 0, rz=pi / 2), segs=10, bevel=0), HAZARD)
        # the dark track the level band slides in, and hazard panels at the ends
        p.add(box(0.03, 0.2, tm.FILL_Z1 - tm.FILL_Z0 - 0.7, at(sx * (R + 0.008), Y, 0), bevel=0.0, segs=1), INK)
        for sz in (-1, 1):
            for j in range(4):
                p.add(box(0.02, 0.3, 0.14, at(sx * 1.2, 1.56, sz * (2.55 + j * 0.16), rx=0.5), bevel=0.0, segs=1), HAZARD if j % 2 == 0 else INK)
    body = p.build("train_tanker", 0.4, rays=6)
    fill = Part()
    for sx in (-1, 1):
        fill.add(box(0.02, 0.12, tm.FILL_Z1 - tm.FILL_Z0, at(sx * (R + 0.03), Y, (tm.FILL_Z0 + tm.FILL_Z1) / 2), bevel=0.0, segs=1), tm.CYAN)
    return [body, fill.build("train_tanker_fill", 0)]
