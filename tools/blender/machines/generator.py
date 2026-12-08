"""Combustion generator: a riveted firebox on a skid, chimney, alternator and flywheel.

Origin at the skid center on the ground (Y up), firebox door facing -X, fuel
intake on +Z (IN_PORT; game space, the rest is design size, exported SCALE larger). Animated
pieces: `generator_flywheel` (authored around the origin, spins around Z; the game
places it at FLYWHEEL), `generator_fire` (the door window, glows with the burn) and
`generator_coils` (glow with the power drawn).
"""

import math

from extractor import beam, rod
from kit import M, Part, at, box, cyl, lathe, skin, sphere
from mathutils import Vector

FLYWHEEL = (0.95, 0.78, 0.6)
PORT = (0.95, 1.62, -0.28)
CHIMNEY = (0.3, 2.95, -0.28)  # smoke comes out here
SCALE = (1.65, 1.65, 1.65)
IN_PORT = (-0.83, 0.9, 1.57)  # fuel intake feeding the hopper, faces +Z (game space, ports in machines.ts)
SCREEN = (0.15, 1.091, 0.71)  # front of the status display, on a post by the intake, facing +Z (design space)


def body():
    p = Part()
    for sz in (-1, 1):
        p.add(box(2.5, 0.16, 0.18, at(0, 0.08, sz * 0.64), bevel=0.02), M["gunmetal"])
        for k in range(8):
            p.add(box(0.1, 0.12, 0.02, at(-1.2 + k * 0.1 + (0.0 if sz > 0 else 2.0), 0.08, sz * 0.735), bevel=0.003, segs=1), M["hazard"] if k % 2 == 0 else M["dark"])
    for x in (-1.05, 0.0, 1.05):
        p.add(box(0.14, 0.12, 1.42, at(x, 0.12, 0), bevel=0.015), M["gunmetal"])
    p.add(box(2.36, 0.05, 1.3, at(0, 0.2, 0), bevel=0.01), M["dark"])
    # firebox / boiler
    boiler = at(-0.2, 0.86, 0, rz=math.pi / 2)  # local +Y points to -X
    p.add(cyl(0.58, 0.58, 1.5, boiler, segs=32, bevel=0.03, bsegs=2), M["paint"])
    for t in (-0.62, -0.2, 0.22, 0.62):
        p.add(cyl(0.605, 0.605, 0.07, boiler @ at(0, t, 0), segs=32, bevel=0.012), M["steel"])
        for k in range(16):
            a = k / 16 * math.tau
            p.add(sphere(0.014, boiler @ at(math.cos(a) * 0.607, t, math.sin(a) * 0.607), 8, 5), M["steel"])
    for x in (-0.75, 0.35):
        p.add(box(0.22, 0.42, 1.0, at(x, 0.42, 0), bevel=0.03, taper=(1.0, 0.85)), M["gunmetal"])
    door = at(-0.97, 0.86, 0, rz=math.pi / 2)
    p.add(cyl(0.47, 0.47, 0.08, door, segs=32, bevel=0.015), M["gunmetal"])
    p.add(cyl(0.36, 0.36, 0.1, door @ at(0, 0.01, 0), segs=28, bevel=0.01), M["steel"])
    for k in range(5):
        p.add(box(0.025, 0.04, 0.6, at(-1.03, 0.66 + k * 0.1, 0), bevel=0.004, segs=1), M["dark"])
    p.add(box(0.06, 0.04, 0.26, at(-1.06, 0.86, 0.3), bevel=0.01), M["steel"])
    for s in (-1, 1):
        p.add(cyl(0.04, 0.04, 0.12, at(-0.98, 0.86 + s * 0.3, -0.45), segs=10), M["steel"])
    # fuel hopper
    p.add(box(0.55, 0.42, 0.55, at(-0.5, 1.58, 0), bevel=0.03, taper=(1.35, 1.35)), M["paint"])
    p.add(box(0.8, 0.06, 0.8, at(-0.5, 1.82, 0), bevel=0.02), M["gunmetal"])
    p.add(box(0.3, 0.04, 0.05, at(-0.5, 1.86, -0.25), bevel=0.01), M["steel"])
    # chimney
    p.add(cyl(0.17, 0.16, 1.55, at(CHIMNEY[0], 2.12, CHIMNEY[2]), segs=20, bevel=0.01), M["gunmetal"])
    for y in (1.6, 2.1, 2.6):
        p.add(cyl(0.19, 0.19, 0.05, at(CHIMNEY[0], y, CHIMNEY[2]), segs=20, bevel=0.008), M["copper"])
    p.add(cyl(0.2, 0.2, 0.05, at(CHIMNEY[0], 2.88, CHIMNEY[2]), segs=20, bevel=0.01), M["steel"])
    for k in range(3):
        a = k / 3 * math.tau
        rod(p, (CHIMNEY[0] + math.cos(a) * 0.15, 2.9, CHIMNEY[2] + math.sin(a) * 0.15), (CHIMNEY[0] + math.cos(a) * 0.15, 3.05, CHIMNEY[2] + math.sin(a) * 0.15), 0.01, M["steel"], 6)
    p.add(lathe([(0.3, 3.05), (0.22, 3.12), (0.0, 3.18)], at(CHIMNEY[0], 0, CHIMNEY[2]), 20, cap=True), M["gunmetal"])
    # alternator
    p.add(box(0.75, 0.85, 0.95, at(0.95, 0.75, 0), bevel=0.06, segs=3), M["paint"])
    for k in range(7):
        p.add(box(0.6, 0.035, 0.02, at(0.95, 0.45 + k * 0.08, -0.48), bevel=0.006), M["dark"])
    p.add(box(0.035, 0.6, 0.02, at(1.33, 0.75, -0.35), bevel=0.006, segs=1), M["accent"])
    p.add(box(0.035, 0.6, 0.02, at(1.33, 0.75, 0.35), bevel=0.006, segs=1), M["accent"])
    p.add(cyl(0.09, 0.09, 0.2, at(FLYWHEEL[0], FLYWHEEL[1], 0.5, rx=math.pi / 2), segs=16, bevel=0.01), M["steel"])
    for k in range(3):
        p.add(cyl(0.09, 0.09, 0.04, at(PORT[0], 1.22 + k * 0.08, PORT[2]), segs=16, bevel=0.008), M["ceramic"])
    p.add(cyl(0.035, 0.035, 0.32, at(PORT[0], 1.38, PORT[2]), segs=10), M["steel"])
    p.add(cyl(0.05, 0.03, 0.06, at(PORT[0], PORT[1] - 0.03, PORT[2]), segs=12), M["copper"])
    p.add(cyl(0.12, 0.12, 0.06, at(0.95, 1.21, 0.18), segs=20, bevel=0.01), M["gunmetal"])
    for s in (-1, 1):  # steam pipes boiler -> alternator
        pts = [Vector(v) for v in ((0.1, 1.42, s * 0.25), (0.35, 1.55, s * 0.3), (0.62, 1.4, s * 0.32), (0.62, 1.1, s * 0.34))]
        p.add(skin(pts, [0.05] * 4, subsurf=1), M["copper"])
    for z, x in ((-0.6, -0.55), (-0.6, -0.15)):  # pressure gauges
        g = at(x, 1.1, z - 0.02, rx=math.pi / 2)
        p.add(cyl(0.09, 0.09, 0.04, g, segs=20, bevel=0.008), M["steel"])
        p.add(cyl(0.075, 0.075, 0.045, g, segs=20, bevel=0.0), M["ceramic"])
        p.add(box(0.008, 0.06, 0.006, at(x + 0.02, 1.12, z - 0.045, rz=-0.7), bevel=0.0, segs=1), M["dark"])
    beam(p, (-1.25, 0.24, -0.66), (-1.25, 0.24, 0.66), 0.08, 0.06, M["hazard"])
    # fuel intake: a low mouth on +Z and a duct up into the hopper
    from smelter import bezel, mouth, skirt  # noqa: PLC0415 (smelter imports extractor)

    # status display on a post standing on the skid, braced to the boiler
    bezel(p, SCREEN, 0.0, SCALE, depth=0.06)
    p.add(box(0.07, 0.76, 0.05, at(SCREEN[0], 0.58, SCREEN[2] - 0.03), bevel=0.01), M["gunmetal"])
    for x in (SCREEN[0] - 0.22, SCREEN[0] + 0.22):
        p.add(box(0.04, 0.04, 0.12, at(x, SCREEN[1], SCREEN[2] - 0.11), bevel=0.006), M["steel"])

    mouth(p, IN_PORT, 0.0, 0.3, SCALE, "in", w=0.42, h=0.3)
    skirt(p, lambda h, y: box(2.6, h, 1.56, at(0, y, 0), bevel=0.01), SCALE)
    pts = [Vector(v) for v in ((-0.5, 0.56, 0.7), (-0.5, 0.95, 0.72), (-0.5, 1.3, 0.55), (-0.5, 1.45, 0.3))]
    p.add(skin(pts, [0.1] * 4, subsurf=1), M["gunmetal"])
    p.add(box(0.08, 0.38, 0.08, at(-0.5, 0.2, 0.86), bevel=0.01), M["gunmetal"])
    return p.build("generator_body", 0.4, rays=16, scale=SCALE)


def flywheel():
    p = Part()
    axis = at(rx=math.pi / 2)  # wheel axis along Z
    p.add(lathe([(0.36, -0.06), (0.42, -0.06), (0.42, 0.06), (0.36, 0.06), (0.36, -0.06)], axis, 36), M["gunmetal"])
    p.add(cyl(0.09, 0.09, 0.14, axis, segs=16, bevel=0.01), M["steel"])
    for k in range(6):
        a = k / 6 * math.tau
        p.add(box(0.05, 0.3, 0.03, at(math.cos(a) * 0.22, math.sin(a) * 0.22, 0, rz=a - math.pi / 2), bevel=0.006), M["gunmetal"])
    p.add(box(0.06, 0.04, 0.125, at(0.39, 0, 0), bevel=0.005, segs=1), M["hazard"])
    return p.build("generator_flywheel", 0.1, rays=12, scale=SCALE)


def fire():
    p = Part()
    p.add(cyl(0.33, 0.33, 0.02, at(-1.005, 0.86, 0, rz=math.pi / 2), segs=28, bevel=0.0), M["white"])
    return p.build("generator_fire", 0, scale=SCALE)


def coils():
    p = Part()
    for k in range(3):
        z = -0.25 + k * 0.25
        p.add(lathe([(0.08, -0.03), (0.12, -0.03), (0.12, 0.03), (0.08, 0.03), (0.08, -0.03)], at(0.95, 1.24, z, rx=math.pi / 2), 20), M["white"])
    return p.build("generator_coils", 0, scale=SCALE)


def build_all():
    from smelter import display  # noqa: PLC0415

    return [body(), flywheel(), fire(), coils(), display("generator_screen", SCREEN, 0.0, SCALE)]

