"""Power pole: a tapered steel mast on a concrete footing, with a crossarm of
ceramic insulators where cables land, a junction box and a status lamp.

Origin at the footing center on the ground (Y up). `pole_lamp` (the dome on top)
is recolored in game: lit while the line carries power. Cables attach at PORT.
"""

import math

from extractor import beam, hazard_band, rod
from kit import M, Part, at, box, cyl, lathe, sphere

SCALE = (1.45, 1.45, 1.45)  # design size -> game (~7.5 m tall)
PORT = (0.0, 4.92, 0.0)  # top of the central insulator (design space)
MAST_TOP = 4.55


def insulator(p, x, y, z):
    """Stack of ceramic sheds on a steel pin."""
    p.add(cyl(0.022, 0.022, 0.12, at(x, y + 0.02, z), segs=8), M["steel"])
    prof = [(0.03, 0.0)]
    for k in range(4):
        y0 = 0.05 + k * 0.075
        prof += [(0.03, y0), (0.085 - k * 0.008, y0 + 0.012), (0.085 - k * 0.008, y0 + 0.026), (0.034, y0 + 0.05)]
    prof += [(0.03, 0.36), (0.0, 0.37)]
    p.add(lathe(prof, at(x, y, z), 20, cap=True), M["ceramic"])
    p.add(cyl(0.032, 0.022, 0.05, at(x, y + 0.385, z), segs=10), M["copper"])


def body():
    p = Part()
    # footing: octagonal concrete block with an anchor plate and bolts
    p.add(cyl(0.42, 0.48, 0.34, at(0, 0.1, 0), segs=8, bevel=0.03), M["concrete"])
    from smelter import skirt  # noqa: PLC0415

    skirt(p, lambda h, y: cyl(0.48, 0.48, h, at(0, y, 0), segs=8), SCALE)
    p.add(box(0.5, 0.05, 0.5, at(0, 0.29, 0), bevel=0.012), M["gunmetal"])
    for sx in (-1, 1):
        for sz in (-1, 1):
            p.add(cyl(0.028, 0.028, 0.06, at(sx * 0.19, 0.33, sz * 0.19), segs=6, bevel=0.004), M["steel"])
    for k in range(4):  # gussets
        a = k * math.pi / 2
        p.add(box(0.03, 0.28, 0.16, at(math.cos(a) * 0.17, 0.44, math.sin(a) * 0.17, ry=-a), bevel=0.004, taper=(1.0, 0.2)), M["gunmetal"])
    # mast: tapered tube with collars
    p.add(cyl(0.13, 0.075, MAST_TOP - 0.3, at(0, (MAST_TOP + 0.3) / 2, 0), segs=16, bevel=0.01), M["gunmetal"])
    for y in (0.55, 1.9, 3.3):
        r = 0.13 - (y - 0.3) / (MAST_TOP - 0.3) * 0.055
        p.add(cyl(r + 0.018, r + 0.018, 0.06, at(0, y, 0), segs=16, bevel=0.008), M["steel"])
    hazard_band(p, 0.15, 0.78, 0.18, sides=12, per_side=2)
    # climbing rungs on one side
    for k in range(9):
        y = 1.15 + k * 0.32
        r = 0.13 - (y - 0.3) / (MAST_TOP - 0.3) * 0.055
        rod(p, (-0.1, y, r + 0.03), (0.1, y, r + 0.03), 0.012, M["steel"], 6)
        for sx in (-0.1, 0.1):
            rod(p, (sx, y, r - 0.01), (sx, y, r + 0.03), 0.01, M["steel"], 6)
    # junction box with the owner's color stripe
    p.add(box(0.26, 0.38, 0.16, at(0, 1.45, -0.18), bevel=0.02, segs=2), M["paint"])
    p.add(box(0.22, 0.03, 0.02, at(0, 1.56, -0.265), bevel=0.004, segs=1), M["accent"])
    for k in range(3):
        p.add(box(0.16, 0.012, 0.012, at(0, 1.36 + k * 0.04, -0.262), bevel=0.0, segs=1), M["dark"])
    p.add(cyl(0.02, 0.02, 2.95, at(0.06, 2.95, -0.12), segs=8), M["dark"])  # conduit up the mast
    # crossarm with braces
    beam(p, (-0.62, MAST_TOP - 0.1, 0), (0.62, MAST_TOP - 0.1, 0), 0.09, 0.09, M["gunmetal"])
    for s in (-1, 1):
        beam(p, (0, MAST_TOP - 0.62, 0), (s * 0.48, MAST_TOP - 0.15, 0), 0.05, 0.04, M["steel"], bevel=0.006)
        p.add(box(0.06, 0.03, 0.12, at(s * 0.64, MAST_TOP - 0.1, 0), bevel=0.006), M["hazard"])
    p.add(box(0.2, 0.14, 0.2, at(0, MAST_TOP - 0.1, 0), bevel=0.015), M["steel"])
    for x in (-0.48, 0.48):
        insulator(p, x, MAST_TOP - 0.05, 0)
    insulator(p, PORT[0], PORT[1] - 0.42, PORT[2])
    # lamp housing (the dome itself is pole_lamp)
    p.add(cyl(0.07, 0.07, 0.05, at(0.2, MAST_TOP + 0.02, 0.0), segs=14, bevel=0.006), M["gunmetal"])
    p.add(cyl(0.012, 0.012, 0.5, at(0.0, MAST_TOP - 0.38, 0.14), segs=6), M["steel"])
    p.add(sphere(0.02, at(0.0, MAST_TOP - 0.12, 0.14), 8, 6), M["steel"])
    return p.build("pole_body", 0.3, rays=12, scale=SCALE)


def lamp():
    p = Part()
    p.add(lathe([(0.055, 0.0), (0.055, 0.03), (0.04, 0.07), (0.0, 0.085)], at(0.2, MAST_TOP + 0.045, 0.0), 14, cap=True), M["white"])
    return p.build("pole_lamp", 0, scale=SCALE)


def build_all():
    return [body(), lamp()]
