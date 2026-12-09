"""Belt lift: a 5.5 m steel tower that carries items one floor (4 m) between its two mouths, the bottom one at
belt height facing -Z and the top one 4 m higher facing +Z (in at the bottom and out at the top; a reversed lift
the other way round). A window on the +X side shows the bucket chain inside, `lift_belt`, which the game slides
up or down the way the items go; `lift_lamp` on the roof is the status light. A ladder runs up the -X side.

Origin at the pad center on the ground (Y up), authored at game size (SCALE 1). The footing goes SKIRT below y = 0.
Ports in game space, as in src/shared/data/machines.ts; BELT_* as in src/client/machines/machineLibrary.ts.
"""

import math

from kit import M, Part, at, box, cyl
from smelter import mouth, skirt

SCALE = (1.0, 1.0, 1.0)
IN_PORTS = [(0.0, 0.9, -0.95)]  # faces -Z (the bottom mouth)
OUT_PORTS = [(0.0, 4.9, 0.95)]  # faces +Z (the top mouth)
W = 1.5  # tower width (X and Z)
TOP = 5.3  # roof of the shaft (the lamp and cap reach 5.5)
WIN = (1.35, 4.35)  # window, bottom and top, on the +X face
BELT_X = 0.6  # the bucket chain's plane, behind the window
BELT_PITCH = 0.3  # spacing of its buckets: the game slides it by up to one pitch, then wraps
LAMP = (0.0, TOP + 0.12, 0.0)
RECESS = 0.5  # the shaft's back wall behind the window (x); the chain runs in the open recess in front of it


def tower(p):
    p.add(box(2.0, 0.2, 2.0, at(0, 0.1, 0), bevel=0.03), M["concrete"])
    skirt(p, lambda h, y: box(2.0, h, 2.0, at(0, y, 0), bevel=0.01), SCALE)
    core = W / 2 + RECESS  # the shaft up to the recess; the +X face is built round the window
    p.add(box(core, TOP - 0.2, W, at(-W / 2 + core / 2, 0.2 + (TOP - 0.2) / 2, 0), bevel=0.04, segs=2), M["paint"])
    lo, hi = WIN
    skin = W / 2 - RECESS
    for y0, y1 in ((0.2, lo), (hi, TOP)):  # +X face below and above the window
        p.add(box(skin, y1 - y0, W, at(RECESS + skin / 2, (y0 + y1) / 2, 0), bevel=0.02), M["paint"])
    for s in (-1, 1):  # and beside it
        p.add(box(skin, hi - lo, 0.3, at(RECESS + skin / 2, (lo + hi) / 2, s * 0.6), bevel=0.02), M["paint"])
    for sx in (-1, 1):  # corner columns and floor bands
        for sz in (-1, 1):
            p.add(box(0.14, TOP - 0.1, 0.14, at(sx * W / 2, 0.15 + (TOP - 0.1) / 2, sz * W / 2), bevel=0.02), M["gunmetal"])
    for y in (0.3, 2.3, 4.3, TOP - 0.05):
        p.add(box(W + 0.06, 0.1, W + 0.06, at(0, y, 0), bevel=0.015), M["gunmetal"])
    for k in range(8):  # hazard stripes round the foot
        for side in range(4):
            f = at(0, 0.42, 0, ry=side * math.pi / 2)
            mat_ = M["hazard"] if k % 2 == 0 else M["dark"]
            p.add(box(0.18, 0.1, 0.02, f @ at(-0.63 + k * 0.18, 0, W / 2 + 0.01), bevel=0.0, segs=1), mat_)
    # roof cap
    p.add(box(W + 0.1, 0.12, W + 0.1, at(0, TOP + 0.04, 0), bevel=0.02), M["gunmetal"])
    p.add(cyl(0.16, 0.18, 0.08, at(0, TOP + 0.13, 0), segs=16, bevel=0.01), M["dark"])


def window(p):
    lo, hi = WIN
    h = hi - lo
    x = W / 2 + 0.005
    p.add(box(0.03, h, 0.9, at(RECESS + 0.015, lo + h / 2, 0), bevel=0.0, segs=1), M["dark"])  # back of the shaft
    for y in (lo - 0.05, hi + 0.05):  # frame
        p.add(box(0.08, 0.1, 0.86, at(x, y, 0), bevel=0.012), M["steel"])  # between the uprights
    for z in (-0.48, 0.48):
        p.add(box(0.08, h + 0.2, 0.1, at(x, lo + h / 2, z), bevel=0.012), M["steel"])
    for z in (-0.3, 0.3):  # guide rails of the chain
        p.add(box(0.03, h, 0.03, at(BELT_X, lo + h / 2, z), bevel=0.0, segs=1), M["steel"])
    for y in (lo + 0.4, hi - 0.4):  # cyan arrows up the frame (out is up unless reversed)
        p.add(box(0.012, 0.18, 0.04, at(x + 0.04, y, 0.52), bevel=0.0, segs=1), M["cyan"])


def ladder(p):
    x = -W / 2 - 0.12
    for z in (-0.22, 0.22):
        p.add(box(0.04, TOP - 0.6, 0.04, at(x, 0.6 + (TOP - 0.6) / 2, z), bevel=0.0, segs=1), M["steel"])
    for k in range(15):
        p.add(cyl(0.015, 0.015, 0.44, at(x, 0.8 + k * 0.3, 0, rx=math.pi / 2), segs=6, bevel=0.0), M["steel"])


def body():
    p = Part()
    tower(p)
    window(p)
    ladder(p)
    mouth(p, IN_PORTS[0], math.pi, 0.3, SCALE, "in")
    mouth(p, OUT_PORTS[0], 0.0, 0.3, SCALE, "out")
    return p.build("lift_body", 0.25, rays=12, scale=SCALE)


def chain():
    """Buckets on the chain behind the window, authored centered on its height; slid by up to BELT_PITCH."""
    p = Part()
    lo, hi = WIN
    n = int((hi - lo - BELT_PITCH) / BELT_PITCH)
    for k in range(n):
        y = lo + BELT_PITCH / 2 + k * BELT_PITCH
        p.add(box(0.06, 0.05, 0.56, at(BELT_X, y, 0), bevel=0.0, segs=1), M["amber"] if k % 3 == 0 else M["gunmetal"])
        p.add(box(0.12, 0.02, 0.5, at(BELT_X + 0.05, y + 0.03, 0), bevel=0.0, segs=1), M["steel"])
    return p.build("lift_belt", 0.0, scale=SCALE)


def lamp():
    p = Part()
    p.add(cyl(0.1, 0.1, 0.1, at(*LAMP), segs=16, bevel=0.01), M["white"])
    return p.build("lift_lamp", 0, scale=SCALE)


def build_all():
    return [body(), chain(), lamp()]
