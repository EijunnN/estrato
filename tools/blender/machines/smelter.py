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

from kit import M, at, box, cyl, flat_screen

SCALE = (1.65, 1.65, 1.65)
IN_PORT = (-2.56, 0.9, 0.0)  # ore mouth, faces -X (game space, ports in src/shared/data/machines.ts)
OUT_PORT = (2.56, 0.9, 0.0)  # ingot chute, faces +X
SKIRT = 0.8  # meters buried below the ground line (game space): no corner floats on a slope
PORT = (0.35, 2.52, 0.32)  # cable attachment (top of the insulator)
FAN = (-0.2, 2.2, 0.1)
SCREEN_W, SCREEN_H = 1.4, 0.7  # every machine's status display (game meters; a 256 x 128 canvas in the game)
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


def build_all():
    from workshop.classic import furnace
    return furnace(IN_PORT,OUT_PORT,tuple(a*b for a,b in zip(PORT,SCALE)))
