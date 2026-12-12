"""Extractor: a drilling rig that anchors over an ore deposit.

Origin at the deposit center on the ground (Y up). Separate meshes so the game
can animate them: the auger (`extractor_drill`, spins around Y), the clamp
(`extractor_head`, bobs), the status lamp (`extractor_beacon`) and the ore level
behind the hopper window (`extractor_fill`, 1 m tall from y = 0, scaled in Y).
Ore leaves through the chute at the foot of the hopper (OUT_PORT). Authored at
design size and exported SCALE larger; OUT_PORT is in game space.
"""

import math

from kit import M, Part, at, box, cyl, frame, lathe, rad, skin
from mathutils import Vector

UP = Vector((0, 1, 0))
FILL_BASE = (1.86, 0.55, 0.0)  # where the game places extractor_fill
PORT = (-0.5, 3.62, 0.35)  # cable attachment (top of the insulator)
SCALE = (1.5, 1.8, 1.5)  # design size -> game: wider and much taller
OUT_PORT = (3.23, 0.9, -0.48)  # ore chute from the hopper, faces +X (game space, ports in machines.ts)
CONSOLE = (0.0, 0.22, -1.25)  # control console on the base, its display facing -Z
SCREEN = (CONSOLE[0], 1.0, CONSOLE[2] - 0.04)  # front of the display frame (design space: 1.8 m in game)


def beam(p, a, b, w, h, material, bevel=0.012):
    a, b = Vector(a), Vector(b)
    d = b - a
    side = d.cross(UP) if abs(d.normalized().dot(UP)) < 0.95 else Vector((1, 0, 0))
    p.add(box(d.length, h, w, frame((a + b) / 2, d, side.cross(d)), bevel=bevel), material)


def rod(p, a, b, r, material, segs=12):
    a, b = Vector(a), Vector(b)
    d = b - a
    perp = d.cross(UP) if abs(d.normalized().dot(UP)) < 0.95 else Vector((1, 0, 0))
    p.add(cyl(r, r, d.length, frame((a + b) / 2, perp, d), segs=segs, bevel=r * 0.15), material)


def hazard_band(p, apothem, y, h, sides=8, per_side=10, start=112.5):
    width = 2 * apothem * math.tan(math.pi / sides)
    for k in range(sides):
        a = rad(start + k * 360 / sides)
        normal = Vector((math.sin(a), 0, math.cos(a)))
        tangent = Vector((math.cos(a), 0, -math.sin(a)))
        for s in range(per_side):
            t = (s + 0.5) / per_side - 0.5
            c = normal * (apothem + 0.012) + tangent * (t * width) + UP * y
            if (s + k) % 2 == 0:  # yellow stripes stand 2 mm proud of one dark plate per side, below
                p.add(box(width / per_side * 0.98, h, 0.034, frame(c, tangent, UP), bevel=0.003, segs=1), M["hazard"])
        p.add(box(width, h, 0.03, frame(normal * (apothem + 0.012) + UP * y, tangent, UP), bevel=0.003, segs=1), M["dark"])


def base():
    p = Part()
    p.add(cyl(1.95, 1.85, 0.22, at(0, 0.11, 0), segs=8, bevel=0.03, bsegs=2), M["concrete"])
    hazard_band(p, 1.9 * math.cos(math.pi / 8), 0.11, 0.12)
    p.add(cyl(1.15, 1.15, 0.08, at(0, 0.26, 0), segs=24, bevel=0.012), M["gunmetal"])
    for k in range(4):  # hydraulic outriggers
        a = rad(45 + k * 90)
        d = Vector((math.sin(a), 0, math.cos(a)))
        foot = d * 1.6
        p.add(cyl(0.3, 0.34, 0.12, at(foot.x, 0.28, foot.z), segs=18, bevel=0.015), M["gunmetal"])
        beam(p, d * 0.66 + UP * 1.0, foot + UP * 0.4, 0.16, 0.2, M["paint"])
        rod(p, d * 0.7 + UP * 0.62, foot + UP * 0.36, 0.06, M["steel"])
        rod(p, d * 0.7 + UP * 0.62, d * 1.15 + UP * 0.5, 0.085, M["gunmetal"])
        # External shock absorber with a chrome piston and contrasting gland.
        slide = d * 1.46
        for y, radius, height, finish in ((.56,.106,.43,"housing"),(.76,.124,.072,"hazard"),
                                          (.945,.057,.34,"steel"),(1.12,.096,.085,"gunmetal")):
            p.add(cyl(radius, radius, height, at(slide.x,y,slide.z), segs=8, bevel=0), M[finish])
        beam(p, slide + UP*1.14, d*.78 + UP*1.42, .13, .105, M["gunmetal"], .008)
    for sx in (-1, 1):  # tower columns and bracing
        for sz in (-1, 1):
            p.add(box(0.16, 2.45, 0.16, at(sx * 0.56, 1.5, sz * 0.56), bevel=0.014), M["paint"])
    for k in range(4):
        a = rad(k * 90)
        n = Vector((math.sin(a), 0, math.cos(a))) * 0.56
        t = Vector((math.cos(a), 0, -math.sin(a))) * 0.56
        for y0, y1 in ((0.35, 1.45), (1.55, 2.6)):
            beam(p, n - t + UP * y0, n + t + UP * y1, 0.06, 0.07, M["gunmetal"], 0.008)
            beam(p, n + t + UP * y0, n - t + UP * y1, 0.06, 0.07, M["gunmetal"], 0.008)
        beam(p, n - t + UP * 0.95, n + t + UP * 0.95, 0.14, 0.14, M["hazard"])
    # motor housing
    p.add(box(1.56, 0.1, 1.31, at(0, 2.62, 0), bevel=0.02), M["gunmetal"])
    p.add(box(1.5, 0.75, 1.25, at(0, 2.99, 0), bevel=0.07, segs=3), M["paint"])
    for s in (-1, 1):
        for k in range(6):
            p.add(box(0.03, 0.42, 0.06, at(s * 0.755, 2.98, -0.38 + k * 0.15), bevel=0.008), M["dark"])
        p.add(box(1.2, 0.035, 0.02, at(0, 3.27, s * 0.628), bevel=0.006, segs=1), M["accent"])
    gear = at(0, 3.0, 0.68, rx=math.pi / 2)
    p.add(cyl(0.42, 0.4, 0.22, gear, segs=32, bevel=0.02), M["gunmetal"])
    p.add(cyl(0.2, 0.2, 0.26, gear, segs=24, bevel=0.015), M["steel"])
    for k in range(10):
        a = k / 10 * math.tau
        p.add(cyl(0.025, 0.025, 0.25, gear @ at(math.cos(a) * 0.33, 0, math.sin(a) * 0.33), segs=8, bevel=0.004), M["steel"])
    for k in range(7):  # cooling fins
        p.add(box(1.1, 0.12, 0.03, at(0, 3.42, -0.45 + k * 0.15), bevel=0.006), M["gunmetal"])
    p.add(cyl(0.07, 0.09, 0.18, at(0.5, 3.45, -0.4), segs=14, bevel=0.01), M["dark"])
    for k in range(4):  # beacon cage
        a = k / 4 * math.tau + 0.4
        rod(p, (0.5 + math.cos(a) * 0.1, 3.52, -0.4 + math.sin(a) * 0.1), (0.5 + math.cos(a) * 0.09, 3.72, -0.4 + math.sin(a) * 0.09), 0.008, M["steel"], 6)
    for k in range(3):  # cable insulator
        p.add(cyl(0.085, 0.085, 0.035, at(PORT[0], 3.4 + k * 0.065, PORT[2]), segs=16, bevel=0.008), M["ceramic"])
    p.add(cyl(0.035, 0.035, 0.22, at(PORT[0], 3.47, PORT[2]), segs=10), M["steel"])
    p.add(cyl(0.05, 0.03, 0.06, at(PORT[0], PORT[1] - 0.03, PORT[2]), segs=12), M["copper"])
    # ore hopper
    tank = (1.3, 0.0, 0.0)
    p.add(cyl(0.56, 0.56, 1.5, at(tank[0], 1.05, 0), segs=28, bevel=0.03), M["paint"])
    p.add(lathe([(0.56, 1.8), (0.5, 1.92), (0.3, 2.0), (0.12, 2.03), (0.0, 2.04)], at(tank[0], 0, 0), 28), M["paint"])
    for y in (0.4, 1.0, 1.7):
        p.add(cyl(0.585, 0.585, 0.06, at(tank[0], y, 0), segs=28, bevel=0.01), M["gunmetal"])
    p.add(box(0.06, 1.14, 0.24, at(FILL_BASE[0] - 0.02, 1.07, 0), bevel=0.015), M["gunmetal"])
    p.add(box(0.02, 1.06, 0.16, at(FILL_BASE[0] + 0.005, 1.07, 0), bevel=0.004, segs=1), M["glossy"])
    for k in range(5):
        p.add(box(0.012, 0.012, 0.2, at(FILL_BASE[0] + 0.02, 0.62 + k * 0.22, 0), bevel=0.0, segs=1), M["steel"])
    for k in range(3):
        a = rad(60 + k * 120)
        rod(p, (tank[0] + math.sin(a) * 0.4, 0.3, math.cos(a) * 0.4), (tank[0] + math.sin(a) * 0.5, 0.0, math.cos(a) * 0.5), 0.05, M["gunmetal"])
    beam(p, (0.62, 2.3, 0), (1.2, 1.95, 0), 0.24, 0.2, M["gunmetal"])
    from smelter import bezel, mouth, skirt  # noqa: PLC0415 (smelter imports this module)

    mouth(p, OUT_PORT, math.pi / 2, 0.5, SCALE, "out", w=0.3, h=0.24)
    skirt(p, lambda h, y: cyl(1.85, 1.85, h, at(0, y, 0), segs=8), SCALE)
    p.add(box(0.38, 0.04, 0.04, at(tank[0], 1.42, 0.57), bevel=0.008, segs=1), M["accent"])
    # control console: a post carrying the status display (faces -Z) and a button strip
    cx, cy, cz = CONSOLE
    p.add(box(0.16, 0.64, 0.12, at(cx, cy + 0.32, cz + 0.03), bevel=0.02), M["gunmetal"])
    p.add(box(0.4, 0.12, 0.1, at(cx, cy + 0.36, cz - 0.02, rx=0.5), bevel=0.02), M["paint"])
    for k in range(3):
        p.add(cyl(0.022, 0.022, 0.03, at(cx - 0.12 + k * 0.12, cy + 0.39, cz - 0.07, rx=0.5 - math.pi / 2), segs=12), (M["amber"], M["cyan"], M["rubber"])[k])
    bezel(p, SCREEN, math.pi, SCALE)
    for s in (-1, 1):  # hoses from motor to hopper
        pts = [Vector(v) for v in ((0.62, 2.75, s * 0.42), (0.95, 2.6, s * 0.48), (1.2, 2.2, s * 0.4), (1.25, 1.9, s * 0.3))]
        p.add(skin(pts, [0.045] * 4, subsurf=1), M["rubber"])
    return p.build("extractor_base", 0.5, rays=16, scale=SCALE)


def drill():
    p = Part()
    p.add(cyl(0.1, 0.1, 2.9, at(0, 1.05, 0), segs=16, bevel=0.01), M["steel"])
    for i in range(44):
        a = i * 0.55
        y = -0.3 + i * 0.05
        p.add(box(0.2, 0.02, 0.08, at(math.sin(a) * 0.17, y, math.cos(a) * 0.17, rx=0.35, ry=a), bevel=0.005, segs=1), M["gunmetal"])
    p.add(cyl(0.0, 0.22, 0.45, at(0, -0.6, 0), segs=12, bevel=0.0), M["steel"])
    for k in range(6):
        a = k / 6 * math.tau
        p.add(box(0.05, 0.12, 0.05, at(math.sin(a) * 0.17, -0.42, math.cos(a) * 0.17, ry=a, rx=0.4), bevel=0.008), M["dark"])
    p.add(cyl(0.2, 0.2, 0.16, at(0, 2.45, 0), segs=20, bevel=0.015), M["gunmetal"])
    p.add(box(0.06, 0.5, 0.025, at(0.105, 1.4, 0), bevel=0.004, segs=1), M["hazard"])
    return p.build("extractor_drill", 0.15, rays=12, scale=SCALE)


def head():
    p = Part()
    p.add(lathe([(0.15, 1.55), (0.38, 1.55), (0.42, 1.62), (0.42, 1.78), (0.38, 1.85), (0.15, 1.85), (0.15, 1.55)], at(), 28), M["paint"])
    for k in range(4):
        a = rad(45 + k * 90)
        d = Vector((math.sin(a), 0, math.cos(a)))
        p.add(box(0.36, 0.09, 0.09, frame(d * 0.58 + UP * 1.7, d, UP), bevel=0.012), M["gunmetal"])
        p.add(box(0.12, 0.05, 0.02, frame(d * 0.425 + UP * 1.7, d.cross(UP), UP), bevel=0.004, segs=1), M["accent"])
    return p.build("extractor_head", 0.2, rays=12, scale=SCALE)


def beacon():
    p = Part()
    p.add(lathe([(0.075, 3.53), (0.075, 3.6), (0.06, 3.66), (0.03, 3.69), (0.0, 3.7)], at(0.5, 0, -0.4), 18), M["white"])
    return p.build("extractor_beacon", 0, scale=SCALE)


def fill():
    p = Part()
    p.add(box(0.012, 1.0, 0.14, at(FILL_BASE[0] + 0.004, 0.5, 0), bevel=0.0, segs=1), M["white"])
    return p.build("extractor_fill", 0, scale=SCALE)


def build_all():
    from smelter import display  # noqa: PLC0415

    return [base(), drill(), head(), beacon(), fill(), display("extractor_screen", SCREEN, math.pi, SCALE)]

