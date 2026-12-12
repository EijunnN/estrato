"""Smelter: an electric furnace on a concrete plinth. Ore goes in through the
mouth on -X and ingots come out of the chute on +X.

Origin at the plinth center on the ground (Y up). Animated / recolored parts:
`smelter_core` (the melt seen through the side vents and under the fan, glows
while smelting), `smelter_lamp` (status light) and `smelter_fan` (exhaust fan,
authored around the origin, spins around Y; the game places it at FAN).
`mouth` and `skirt` are shared with the other machines.

Authored at design size (meters below) and exported SCALE times larger. Port
constants are in game space (as in src/shared/data/machines.ts); the rest is design space.
"""

import math

from extractor import hazard_band
from kit import M, Part, at, box, cyl, flat_screen, lathe

SCALE = (1.65, 1.65, 1.65)
IN_PORT = (-2.56, 0.9, 0.0)  # ore mouth, faces -X (game space, ports in src/shared/data/machines.ts)
OUT_PORT = (2.56, 0.9, 0.0)  # ingot chute, faces +X
SKIRT = 0.8  # meters buried below the ground line (game space): no corner floats on a slope
PORT = (0.35, 2.52, 0.32)  # cable attachment (top of the insulator)
FAN = (-0.2, 2.2, 0.1)
LAMP = (-0.42, 2.195, -0.36)
TOP = 2.17
SCREEN_W, SCREEN_H = 1.4, 0.7  # every machine's status display (game meters; a 256 x 128 canvas in the game)
SCREEN = (-0.97, 1.091, 0.0)  # front of the display frame, above the ore mouth, facing -X (design space)


def mouth(p, port, yaw, depth, scale, kind, w=0.62, h=0.46):
    """A duct ending in a framed dark opening, its lip center at `port` (game space), facing `yaw`
    (0 = +Z, 90° = +X); a glowing stripe tells inputs (amber) from outputs (cyan)."""
    lip = tuple(c / k for c, k in zip(port, scale))
    f = at(*lip, ry=yaw - math.pi / 2)  # local +X points out of the mouth
    p.add(box(depth, h, w, f @ at(-depth / 2 - 0.02, 0, 0), bevel=0.02), M["gunmetal"])
    p.add(box(0.06, h + 0.1, w + 0.1, f @ at(-0.03, 0, 0), bevel=0.012), M["steel"])
    p.add(box(0.02, h - 0.08, w - 0.08, f @ at(0.004, 0, 0), bevel=0.0, segs=1), M["glossy"])
    stripe = M["amber"] if kind == "in" else M["cyan"]
    p.add(box(0.03, 0.03, w + 0.04, f @ at(0.005, h / 2 + 0.025, 0), bevel=0.0, segs=1), stripe)
    for s in (-1, 1):
        p.add(box(0.03, h + 0.04, 0.03, f @ at(0.005, 0, s * (w / 2 + 0.025)), bevel=0.0, segs=1), stripe)
    for k in range(4):  # hazard chevrons on the duct
        x = -0.12 - k * min(0.12, depth / 5)
        mat = M["hazard"] if k % 2 == 0 else M["dark"]
        p.add(box(0.05, 0.012, w * 0.9, f @ at(x, h / 2 + 0.003, 0), bevel=0.0, segs=1), mat)


def bezel(p, front, yaw, scale, depth=0.07):
    """Frame, sun visor and trim for a status display whose glass sits at `front` (design space),
    facing `yaw` (0 = +Z, 90° = +X). Machines scale X and Z alike, so the glass is SCREEN_W x SCREEN_H in game."""
    w, h = SCREEN_W / scale[0], SCREEN_H / scale[1]
    f = at(*front, ry=yaw)  # local +Z points out of the glass
    p.add(box(w + 0.06, h + 0.06, depth, f @ at(0, 0, -depth / 2), bevel=0.012), M["gunmetal"])
    p.add(box(w + 0.1, 0.018, 0.09, f @ at(0, h / 2 + 0.04, 0.035, rx=0.2), bevel=0.004), M["gunmetal"])
    p.add(box(w * 0.5, 0.012, 0.008, f @ at(-w * 0.2, -h / 2 - 0.018, 0.002), bevel=0.0, segs=1), M["accent"])


def display(name, front, yaw, scale):
    """The glass itself: a separate textured mesh just in front of the frame (game space)."""
    out = (math.sin(yaw), 0.0, math.cos(yaw))
    center = tuple(c * k + o * 0.006 for c, k, o in zip(front, scale, out))
    return flat_screen(name, SCREEN_W, SCREEN_H, center, yaw)


def skirt(p, shape, scale):
    """Footing continued SKIRT meters below y = 0 (a buried apron); `shape(h, y)` returns the primitive."""
    h = SKIRT / scale[1]
    p.add(shape(h, -h / 2), M["concrete"])


def insulator(p, x, y_top, z):
    for k in range(3):
        p.add(cyl(0.085, 0.085, 0.035, at(x, y_top - 0.22 + k * 0.065, z), segs=16, bevel=0.008), M["ceramic"])
    p.add(cyl(0.035, 0.035, 0.26, at(x, y_top - 0.17, z), segs=10), M["steel"])
    p.add(cyl(0.05, 0.03, 0.06, at(x, y_top - 0.03, z), segs=12), M["copper"])


def body():
    p = Part()
    p.add(cyl(1.45, 1.5, 0.25, at(0, 0.125, 0), segs=8, bevel=0.03, bsegs=2), M["concrete"])
    skirt(p, lambda h, y: cyl(1.5, 1.5, h, at(0, y, 0), segs=8), SCALE)
    hazard_band(p, 1.475 * math.cos(math.pi / 8), 0.125, 0.12)
    p.add(box(1.96, 0.08, 1.76, at(0, 0.29, 0), bevel=0.015), M["gunmetal"])
    # furnace: lower body, corner pillars, hood
    p.add(box(1.8, 1.22, 1.6, at(0, 0.94, 0), bevel=0.06, segs=3), M["paint"])
    for sx in (-1, 1):
        for sz in (-1, 1):
            p.add(box(0.14, 1.26, 0.14, at(sx * 0.88, 0.94, sz * 0.78), bevel=0.02), M["gunmetal"])
    p.add(box(1.66, 0.06, 1.46, at(0, 1.58, 0), bevel=0.015), M["steel"])
    p.add(box(1.6, 0.56, 1.4, at(0, 1.86, 0), bevel=0.04, segs=2, taper=(0.72, 0.72)), M["housing"])
    p.add(box(1.16, 0.05, 1.02, at(0, TOP - 0.025, 0), bevel=0.012), M["gunmetal"])
    for s in (-1, 1):
        # side vents: a frame and bars in front of the glowing melt (smelter_core)
        z = s * 0.835
        for y in (0.74, 1.26):
            p.add(box(1.18, 0.06, 0.05, at(0, y, z), bevel=0.01), M["gunmetal"])
        for x in (-0.58, 0.58):
            p.add(box(0.06, 0.58, 0.05, at(x, 1.0, z), bevel=0.01), M["gunmetal"])
        for k in range(6):
            p.add(box(1.1, 0.03, 0.03, at(0, 0.8 + k * 0.08, s * 0.845), bevel=0.004, segs=1), M["dark"])
        p.add(box(1.4, 0.035, 0.02, at(0, 1.42, s * 0.81), bevel=0.006, segs=1), M["accent"])
        # Refractory tap below the grate, edged with a folding slag trough.
        face = at(0,.52,s*.83,ry=0 if s>0 else math.pi)
        p.add(box(.72,.31,.10,face,bevel=.022), M["housing"])
        p.add(box(.58,.21,.07,face @ at(0,0,.069),bevel=.012), M["dark"])
        p.add(box(.57,.034,.27,face @ at(0,-.10,.20,rx=.22),bevel=.006), M["steel"])
        for side in (-1,1):
            p.add(box(.045,.11,.27,face @ at(side*.282,-.06,.20,rx=.22),bevel=.005), M["copper"])
            p.add(box(.055,.32,.06,face @ at(side*.33,0,.08),bevel=0), M["hazard"])
    # status display above the ore mouth, buttons beside the mouth
    bezel(p, SCREEN, -math.pi / 2, SCALE)
    for k in range(3):
        p.add(cyl(0.024, 0.024, 0.03, at(-0.915, 0.62 + k * 0.1, 0.52, rz=math.pi / 2), segs=10), (M["amber"], M["cyan"], M["rubber"])[k])
    mouth(p, IN_PORT, -math.pi / 2, 0.68, SCALE, "in", w=0.66, h=0.48)
    mouth(p, OUT_PORT, math.pi / 2, 0.68, SCALE, "out", w=0.5, h=0.36)
    p.add(box(0.36, 0.03, 0.5, at(OUT_PORT[0] / SCALE[0] - 0.12, 0.79, 0, rz=-0.35), bevel=0.006), M["steel"])  # flap
    # exhaust stack
    stack = (0.3, -0.2)
    p.add(cyl(0.18, 0.15, 1.25, at(stack[0], TOP + 0.62, stack[1]), segs=20, bevel=0.01), M["gunmetal"])
    for y in (2.5, 2.95):
        p.add(cyl(0.2, 0.2, 0.05, at(stack[0], y, stack[1]), segs=20, bevel=0.008), M["copper"])
    p.add(lathe([(0.24, 3.38), (0.18, 3.44), (0.0, 3.48)], at(stack[0], 0, stack[1]), 20, cap=True), M["gunmetal"])
    p.add(lathe([(.163,3.17),(.185,3.32),(.245,3.38),(.245,3.407),(.186,3.445)],
                at(stack[0],0,stack[1]),20), M["rubber"])
    # fan housing and guard (blades are smelter_fan)
    p.add(lathe([(0.22, TOP), (0.27, TOP), (0.27, TOP + 0.14), (0.22, TOP + 0.14), (0.22, TOP)], at(FAN[0], 0, FAN[2]), 28), M["gunmetal"])
    for a in (0.0, math.pi / 2):
        p.add(box(0.5, 0.015, 0.02, at(FAN[0], TOP + 0.15, FAN[2], ry=a), bevel=0.0, segs=1), M["steel"])
    insulator(p, PORT[0], PORT[1], PORT[2])
    p.add(cyl(0.05, 0.05, 0.08, at(PORT[0], TOP + 0.04, PORT[2]), segs=12), M["gunmetal"])
    p.add(cyl(0.07, 0.07, 0.04, at(LAMP[0], TOP + 0.02, LAMP[2]), segs=14, bevel=0.006), M["gunmetal"])
    return p.build("smelter_body", 0.4, rays=16, scale=SCALE)


def core():
    p = Part()
    for s in (-1, 1):
        p.add(box(1.1, 0.48, 0.02, at(0, 1.0, s * 0.815), bevel=0.0, segs=1), M["white"])
        p.add(box(.44,.046,.012,at(0,.477,s*.943),bevel=0), M["white"])
    p.add(cyl(0.22, 0.22, 0.01, at(FAN[0], TOP + 0.005, FAN[2]), segs=24, bevel=0.0), M["white"])
    return p.build("smelter_core", 0, scale=SCALE)


def fan():
    p = Part()
    p.add(cyl(0.05, 0.05, 0.06, at(), segs=12, bevel=0.008), M["steel"])
    for k in range(5):
        a = k / 5 * math.tau
        p.add(box(0.17, 0.01, 0.07, at(math.cos(a) * 0.12, 0, -math.sin(a) * 0.12, rx=0.45, ry=a), bevel=0.003, segs=1), M["gunmetal"])
    return p.build("smelter_fan", 0.05, rays=8, scale=SCALE)


def lamp():
    p = Part()
    p.add(lathe([(0.055, 0.0), (0.055, 0.03), (0.04, 0.07), (0.0, 0.085)], at(LAMP[0], LAMP[1] + 0.02, LAMP[2]), 14, cap=True), M["white"])
    return p.build("smelter_lamp", 0, scale=SCALE)


def build_all():
    return [body(), core(), fan(), lamp(), display("smelter_screen", SCREEN, -math.pi / 2, SCALE)]
