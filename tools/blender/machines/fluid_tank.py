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

from extractor import beam, hazard_band
from kit import M, Part, at, box, cyl, lathe, mat
from smelter import bezel, display, skirt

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
        p.add(cyl(0.026, 0.026, 0.04, f @ at(math.cos(a) * 0.245, math.sin(a) * 0.245, 0.0, rx=math.pi / 2), segs=6, bevel=0.0), M["gunmetal"])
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


def pad(p):
    p.add(cyl(2.25, 2.25, 0.25, at(0, 0.125, 0, ry=OCT), segs=8, bevel=0.03), M["concrete"])
    skirt(p, lambda h, y: cyl(2.25, 2.25, h, at(0, y, 0, ry=OCT), segs=8), SCALE)
    hazard_band(p, 2.25 * math.cos(OCT), 0.125, 0.1, start=0)


def support(p):
    """The steel skirt the shell stands on, gusset brackets between the flanges and their anchor plates."""
    p.add(cyl(1.84, 1.84, BASE - 0.25, at(0, (BASE + 0.25) / 2, 0), segs=40, bevel=0.01), M["gunmetal"])
    p.add(cyl(1.97, 1.97, 0.07, at(0, 0.285, 0), segs=40, bevel=0.012), M["steel"])
    for k in range(8):
        f = at(ry=k * math.pi / 4 + OCT)
        p.add(box(0.09, 0.78, 0.32, f @ at(0, 0.25 + 0.39, 1.93), bevel=0.012, taper=(1.0, 0.45)), M["gunmetal"])
        p.add(box(0.26, 0.04, 0.3, f @ at(0, 0.34, 1.98), bevel=0.008), M["steel"])
        for s in (-1, 1):
            p.add(cyl(0.025, 0.025, 0.06, f @ at(s * 0.08, 0.37, 2.04), segs=6, bevel=0.0), M["steel"])


def shell(p):
    p.add(cyl(R, R, TOP - BASE, at(0, (BASE + TOP) / 2, 0), segs=48, bevel=0.04), M["paint"])
    p.add(cyl(R + 0.008, R + 0.008, 0.42, at(0, BASE + 0.21, 0), segs=48, bevel=0.0), M["housing"])  # dark bottom course
    for y in (2.15, 3.05, 3.95):  # welded seams / hoops
        p.add(cyl(R + 0.022, R + 0.022, 0.06, at(0, y, 0), segs=48, bevel=0.008), M["steel"])
    p.add(cyl(R + 0.02, R + 0.02, 0.07, at(0, 4.42, 0), segs=48, bevel=0.0), M["accent"])
    p.add(cyl(R + 0.022, R + 0.022, 0.05, at(0, 4.3, 0), segs=48, bevel=0.0), M["gunmetal"])
    # the manifold collar at the pipe height, a blue clamp band and four flange stubs
    y = PIPE_PORT[1]
    collar = [(R - 0.01, y - 0.22), (R + 0.075, y - 0.21), (R + 0.095, y - 0.18), (R + 0.095, y + 0.18), (R + 0.075, y + 0.21), (R - 0.01, y + 0.22)]
    p.add(lathe(collar, at(), 48), M["gunmetal"])
    p.add(cyl(R + 0.1, R + 0.1, 0.08, at(0, y, 0), segs=48, bevel=0.0), M["water"])
    for k in range(24):  # clamp bolts, top and bottom
        a = (k + 0.5) * math.tau / 24
        for dy in (-0.15, 0.15):
            p.add(cyl(0.02, 0.02, 0.04, at(math.sin(a) * (R + 0.11), y + dy, math.cos(a) * (R + 0.11), ry=a, rx=math.pi / 2), segs=6, bevel=0.0), M["steel"])
    for k in range(4):
        a = k * math.pi / 2
        flange(p, (FLANGE_R * math.sin(a), y, FLANGE_R * math.cos(a)), a, FLANGE_R - 0.1 - (R + 0.05))
        p.add(cyl(0.2, 0.2, 0.06, at(math.sin(a) * (R + 0.12), y, math.cos(a) * (R + 0.12), ry=a, rx=math.pi / 2), segs=18, bevel=0.01), M["gunmetal"])


def roof(p):
    """Low cone roof with a hazard toe board, railing, manway hatch and a mushroom vent on top."""
    p.add(lathe([(R + 0.05, TOP - 0.06), (R + 0.05, TOP + 0.03), (R - 0.08, TOP + 0.08), (0.45, TOP + 0.3), (0.0, TOP + 0.33)], at(), 48), M["gunmetal"])
    rail_ring(p, (0, 0), 1.8, TOP + 0.12, M["hazard"], t=0.05)
    for k in range(12):
        a = k * math.tau / 12 + 0.1
        p.add(cyl(0.022, 0.022, 0.6, at(math.sin(a) * 1.8, TOP + 0.38, math.cos(a) * 1.8), segs=8), M["steel"])
    for y in (TOP + 0.4, TOP + 0.66):
        rail_ring(p, (0, 0), 1.8, y, M["steel"], t=0.02)
    hx, hz = -0.45, 0.9  # manway on the front of the roof
    p.add(cyl(0.3, 0.3, 0.24, at(hx, TOP + 0.3, hz), segs=20, bevel=0.012), M["gunmetal"])
    p.add(cyl(0.35, 0.35, 0.05, at(hx, TOP + 0.44, hz), segs=20, bevel=0.012), M["paint"])
    p.add(box(0.24, 0.04, 0.04, at(hx, TOP + 0.49, hz + 0.12), bevel=0.008), M["steel"])
    p.add(box(0.16, 0.06, 0.08, at(hx, TOP + 0.44, hz - 0.36), bevel=0.01), M["gunmetal"])  # hinge
    p.add(cyl(0.12, 0.12, 0.3, at(0, TOP + 0.45, 0), segs=14), M["steel"])
    p.add(lathe([(0.0, TOP + 0.54), (0.24, TOP + 0.55), (0.24, TOP + 0.6), (0.18, TOP + 0.66), (0.0, TOP + 0.69)], at(), 18, cap=True), M["gunmetal"])


def gauge(p):
    """The level window: a dark channel standing off the shell, steel rails, tick marks every quarter, end caps."""
    r = math.hypot(LEVEL[0], LEVEL[2])
    f = at(ry=LEVEL_YAW)
    y0, y1 = LEVEL[1] - 0.1, LEVEL[1] + LEVEL_H + 0.1
    ym = (y0 + y1) / 2
    p.add(box(0.42, y1 - y0, 0.17, f @ at(0, ym, r - 0.1), bevel=0.015), M["gunmetal"])
    p.add(box(LEVEL_W + 0.04, LEVEL_H + 0.04, 0.02, f @ at(0, LEVEL[1] + LEVEL_H / 2, r - 0.016), bevel=0.0, segs=1), M["glossy"])
    for s in (-1, 1):
        p.add(box(0.045, y1 - y0 + 0.08, 0.07, f @ at(s * 0.19, ym, r + 0.005), bevel=0.008), M["steel"])
    for k in range(5):
        p.add(box(0.08, 0.025, 0.02, f @ at(0.26, LEVEL[1] + k * LEVEL_H / 4, r - 0.01), bevel=0.0, segs=1), M["amber"])
    for y in (y0 - 0.06, y1 + 0.06):
        p.add(box(0.52, 0.12, 0.24, f @ at(0, y, r - 0.08), bevel=0.02), M["steel"])
        p.add(cyl(0.05, 0.05, 0.22, f @ at(0, y, r - 0.2, rx=math.pi / 2), segs=10), M["steel"])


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


def console(p):
    """The display on a cabinet strapped to the shell, the status lamp on top."""
    f = at(ry=SCREEN_YAW)
    p.add(box(1.36, 0.92, 0.28, f @ at(0, SCREEN[1], 1.86), bevel=0.02), M["housing"])
    p.add(box(1.4, 0.05, 0.3, f @ at(0, SCREEN[1] + 0.47, 1.86), bevel=0.01), M["gunmetal"])
    bezel(p, SCREEN, SCREEN_YAW, SCALE)
    for k in range(3):
        p.add(cyl(0.028, 0.028, 0.04, f @ at(0.42 + k * 0.1, SCREEN[1] - 0.42, 1.99, rx=math.pi / 2), segs=10), (M["amber"], M["cyan"], M["rubber"])[k])
    p.add(cyl(0.085, 0.085, 0.05, at(LAMP[0], LAMP[1] - 0.025, LAMP[2]), segs=14, bevel=0.006), M["gunmetal"])


def body():
    p = Part()
    pad(p)
    support(p)
    shell(p)
    roof(p)
    gauge(p)
    ladder(p)
    console(p)
    return p.build("fluid_tank_body", 0.4, rays=16, scale=SCALE)


def level():
    """The sight glass: LEVEL_H tall from its origin at the bottom center (the game places it at LEVEL)."""
    p = Part()
    p.add(box(LEVEL_W, LEVEL_H, 0.02, at(0, LEVEL_H / 2, 0, ry=LEVEL_YAW), bevel=0.0, segs=1), GLASS)
    return p.build("fluid_tank_level", 0, scale=SCALE)


def lamp():
    p = Part()
    p.add(lathe([(0.07, 0.0), (0.07, 0.035), (0.055, 0.085), (0.0, 0.105)], at(*LAMP), 14, cap=True), M["white"])
    return p.build("fluid_tank_lamp", 0, scale=SCALE)


def build_all():
    return [body(), level(), lamp(), display("fluid_tank_screen", SCREEN, SCREEN_YAW, SCALE)]
