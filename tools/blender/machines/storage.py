"""Storage: a reinforced container on a steel skid, shared by the whole team.
Items go in through the mouth on -X and come out of the one on +X.

Origin at the skid center on the ground (Y up). `storage_fill` is the level
gauge behind the window (1 m tall from y = 0; the game places it at FILL_Y and
scales it in Y). Authored at design size and exported SCALE times larger; port
constants are in game space.
"""

from extractor import rod
from kit import M, Part, at, box, cyl
from smelter import bezel, display, mouth, skirt

SCALE = (1.65, 1.65, 1.65)
IN_PORT = (-2.39, 0.9, 0.0)  # faces -X (game space, ports in src/shared/data/machines.ts)
OUT_PORT = (2.39, 0.9, 0.0)  # faces +X
GAUGE_X = 0.62
FILL_Y = 0.66
SCREEN = (-0.05, 1.091, 0.95)  # front of the status display, on +Z beside the level gauge (design space)


def body():
    p = Part()
    # skid
    for sz in (-1, 1):
        p.add(box(2.3, 0.14, 0.16, at(0, 0.07, sz * 0.8), bevel=0.015), M["gunmetal"])
        for k in range(10):
            mat = M["hazard"] if k % 2 == 0 else M["dark"]
            p.add(box(0.11, 0.1, 0.02, at(-0.5 + k * 0.11, 0.07, sz * 0.885), bevel=0.003, segs=1), mat)
    for x in (-0.95, 0.0, 0.95):
        p.add(box(0.14, 0.12, 1.76, at(x, 0.1, 0), bevel=0.012), M["gunmetal"])
    p.add(box(2.2, 0.05, 1.8, at(0, 0.18, 0), bevel=0.01), M["dark"])
    skirt(p, lambda h, y: box(2.3, h, 1.8, at(0, y, 0), bevel=0.01), SCALE)
    # container with corrugated sides
    p.add(box(2.1, 1.66, 1.76, at(0, 1.03, 0), bevel=0.04, segs=2), M["paint"])
    for s in (-1, 1):
        for k in range(12):
            x = -0.9 + k * 0.155
            if s > 0 and abs(x - GAUGE_X) < 0.2:
                continue
            p.add(box(0.07, 1.46, 0.04, at(x, 1.03, s * 0.89), bevel=0.01), M["paint"])
        p.add(box(1.7, 0.04, 0.02, at(-0.1, 1.68, s * 0.915), bevel=0.006, segs=1), M["accent"])
    for k in range(9):  # end walls: horizontal ribs above the mouths
        for sx in (-1, 1):
            p.add(box(0.04, 0.05, 1.5, at(sx * 1.065, 0.98 + k * 0.095, 0), bevel=0.008), M["paint"])
    for sx in (-1, 1):  # corner castings
        for sz in (-1, 1):
            for y in (0.29, 1.77):
                p.add(box(0.18, 0.18, 0.18, at(sx * 0.98, y, sz * 0.81), bevel=0.015), M["gunmetal"])
                p.add(box(0.1, 0.06, 0.012, at(sx * 0.98, y, sz * 0.9), bevel=0.0, segs=1), M["dark"])
            p.add(box(0.1, 1.3, 0.1, at(sx * 1.0, 1.03, sz * 0.83), bevel=0.012), M["gunmetal"])
    # roof, hatch and vents
    p.add(box(1.9, 0.06, 1.56, at(0, 1.89, 0), bevel=0.012), M["gunmetal"])
    p.add(cyl(0.32, 0.34, 0.07, at(-0.4, 1.955, 0), segs=24, bevel=0.012), M["steel"])
    p.add(cyl(0.22, 0.22, 0.03, at(-0.4, 2.0, 0), segs=24, bevel=0.006), M["gunmetal"])
    rod(p, (-0.52, 2.06, 0.0), (-0.28, 2.06, 0.0), 0.016, M["steel"])
    for x in (-0.52, -0.28):
        rod(p, (x, 2.0, 0.0), (x, 2.06, 0.0), 0.014, M["steel"])
    for k in range(4):
        p.add(box(0.5, 0.05, 0.06, at(0.45, 1.94, -0.36 + k * 0.12), bevel=0.01), M["dark"])
    # level gauge window (+Z)
    p.add(box(0.26, 1.2, 0.05, at(GAUGE_X, 1.16, 0.905), bevel=0.012), M["gunmetal"])
    p.add(box(0.17, 1.1, 0.02, at(GAUGE_X, 1.16, 0.925), bevel=0.004, segs=1), M["glossy"])
    for k in range(6):
        p.add(box(0.012, 0.012, 0.2, at(GAUGE_X + 0.11, FILL_Y + k * 0.2, 0.93, ry=1.5708), bevel=0.0, segs=1), M["steel"])
    bezel(p, SCREEN, 0.0, SCALE, depth=0.06)
    mouth(p, IN_PORT, -1.5708, 0.42, SCALE, "in", w=0.66, h=0.48)
    mouth(p, OUT_PORT, 1.5708, 0.42, SCALE, "out", w=0.66, h=0.48)
    return p.build("storage_body", 0.4, rays=16, scale=SCALE)


def fill():
    p = Part()
    p.add(box(0.14, 1.0, 0.012, at(GAUGE_X, 0.5, 0.929), bevel=0.0, segs=1), M["white"])
    return p.build("storage_fill", 0, scale=SCALE)


def build_all():
    return [body(), fill(), display("storage_screen", SCREEN, 0.0, SCALE)]
