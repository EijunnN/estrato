"""Fluid tank: a tall industrial storage tank on a steel skirt, with a ladder and cage up its side, a hatch, a vent and a
railing on the roof, and a level sight glass on the front. It is a pipe hub like pipe_support.py: up to four pipes join
it from any side at PIPE_PORT, each running from the tank's axis out through the wall; the manifold collar round the
foot of the shell carries the four flange stubs at ±X and ±Z.

Origin at the pad center on the ground (Y up), authored at game size (SCALE 1). Animated / recolored parts:
`fluid_tank_level` (the sight glass: LEVEL_W x LEVEL_H, its origin at its bottom center; the game places it at LEVEL,
scales it in Y by the fill 0..1 and tints it by the fluid), `fluid_tank_lamp` (status light) and
`fluid_tank_screen` (status display on the front, turned SCREEN_YAW toward -X). It draws no power: no cable PORT.
`flange`, `stripe_ring` and `rail_ring` are shared with the other fluid machines.
"""

import math

from mathutils import Vector

from extractor import beam
from kit import M, Part, at, box, cyl, lathe, mat

SCALE = (1.0, 1.0, 1.0)
PIPE_PORT = (0.0, 1.2, 0.0)  # hub center: pipes from any side (game space, as in src/shared/data/machines.ts)
R = 1.9  # shell radius
BASE, TOP = 0.75, 4.71  # bottom and top (roof edge) of the shell
FLANGE_R = 2.2  # the collar's flange faces, at ±X and ±Z
LEVEL = (0.83, 1.0, 1.87)  # bottom center of fluid_tank_level (game space)
LEVEL_W, LEVEL_H = 0.28, 3.6  # sight glass width and full height (fill 1)
LEVEL_YAW = math.atan2(LEVEL[0], LEVEL[2])  # the glass faces out of the shell
SCREEN_YAW = -0.5  # the display faces out of the shell, a little toward -X
SCREEN = (2.06 * math.sin(SCREEN_YAW), 1.78, 2.06 * math.cos(SCREEN_YAW))  # front of the display frame
LAMP = (1.87 * math.sin(SCREEN_YAW), 2.29, 1.87 * math.cos(SCREEN_YAW))
LADDER = 2.3  # angle of the ladder round the shell (0 = +Z, 90° = +X)
OCT = math.pi / 8  # turns an 8-sided cylinder so its flats face the axes

GLASS = mat("#ffffff", glow=1.0, rough=0.08)  # tinted in game


def flange(p, port, yaw, pipe=0.0):
    """A blue-ringed pipe flange (as pump.py and turbine.py) with its face at `port`, facing `yaw` (0 = +Z, 90° = +X),
    and `pipe` meters of pipe running back from it into the machine."""
    f = at(*port, ry=yaw)  # local +Z points out of the flange

    def axis(dz):
        return f @ at(0, 0, dz, rx=math.pi / 2)

    p.add(cyl(0.3, 0.3, 0.12, axis(-0.06), segs=22, bevel=0.01), M["steel"])
    p.add(cyl(0.31, 0.31, 0.05, axis(-0.15), segs=22, bevel=0.0), M["water"])
    for k in range(8):  # bolt heads round the face
        a = k * math.pi / 4 + math.pi / 8
        p.add(
            cyl(
                0.026,
                0.026,
                0.04,
                f @ at(math.cos(a) * 0.245, math.sin(a) * 0.245, 0.0, rx=math.pi / 2),
                segs=6,
                bevel=0.0,
            ),
            M["gunmetal"],
        )
    if pipe > 0:
        p.add(cyl(0.17, 0.17, pipe, axis(-0.1 - pipe / 2), segs=18), M["steel"])


def stripe_ring(p, r, y, h, n=24):
    """Yellow and black hazard blocks round a cylinder of radius `r` (just outside it)."""
    w = math.tau * r / n
    for k in range(n):
        a = (k + 0.5) * math.tau / n
        mat_ = M["hazard"] if k % 2 == 0 else M["dark"]
        p.add(box(w * 1.02, h, 0.03, at(r * math.sin(a), y, r * math.cos(a), ry=a), bevel=0.0, segs=1), mat_)


def rail_ring(p, center, r, y, material, t=0.022, segs=40):
    """A square tube bent into a ring (railings, toe boards): radius `r` round `center` (x, z) at height `y`."""
    profile = [(r - t, y - t), (r + t, y - t), (r + t, y + t), (r - t, y + t), (r - t, y - t)]
    p.add(lathe(profile, at(center[0], 0, center[1]), segs), material)


def level():
    """The sight glass: LEVEL_H tall from its origin at the bottom center (the game places it at LEVEL)."""
    p = Part()
    p.add(box(LEVEL_W, LEVEL_H, 0.02, at(0, LEVEL_H / 2, 0, ry=LEVEL_YAW), bevel=0.0, segs=1), GLASS)
    return p.build("fluid_tank_level", 0, scale=SCALE)


def lamp():
    p = Part()
    p.add(lathe([(0.07, 0.0), (0.07, 0.035), (0.055, 0.085), (0.0, 0.105)], at(*LAMP), 14, cap=True), M["white"])
    return p.build("fluid_tank_lamp", 0, scale=SCALE)


def ladder(p):
    """Ladder with a safety cage from the pad up past the roof railing."""
    f = at(ry=LADDER)
    top = TOP + 0.7
    for s in (-1, 1):
        p.add(box(0.05, top - 0.25, 0.06, f @ at(s * 0.22, (top + 0.25) / 2, 2.0), bevel=0.006), M["steel"])
    for k in range(int((top - 0.55) / 0.3) + 1):
        p.add(box(0.44, 0.03, 0.03, f @ at(0, 0.55 + k * 0.3, 2.0), bevel=0.0, segs=1), M["steel"])
    for y in (1.6, 3.1, TOP - 0.2):
        for s in (-1, 1):
            p.add(box(0.05, 0.05, 0.16, f @ at(s * 0.22, y, 1.93), bevel=0.008), M["gunmetal"])
    arc = [(0.28 * math.cos(t), 2.0 + 0.28 * math.sin(t)) for t in (k * math.pi / 6 for k in range(7))]
    y = 2.3
    while y < top + 0.01:  # hoops
        pts = [f @ Vector((x, y, z)) for x, z in arc]
        for a, b in zip(pts, pts[1:]):
            beam(p, a, b, 0.035, 0.035, M["hazard"], 0.004)
        y += 0.6
    for x, z in arc[1:-1]:  # straps
        beam(p, f @ Vector((x, 2.3, z)), f @ Vector((x, top, z)), 0.03, 0.03, M["steel"], 0.004)


def build_all():
    import sys
    from logistics.reservoir import reservoir

    return reservoir(sys.modules[__name__])
