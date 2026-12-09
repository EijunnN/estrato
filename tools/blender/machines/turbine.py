"""Steam turbine: a boiler under a wide steam tower, fed with fuel through the
belt mouth at the +Z front and with water through the blue flange on -X; its
steam drives a turbine coupled to an alternator lying along +X.

Origin at the pad center on the ground (Y up), authored at game size (SCALE 1).
Animated / recolored parts: `turbine_rotor` (the coupling between turbine and
alternator, authored around the origin, spins around X; the game places it at
ROTOR), `turbine_lamp` (status light) and `turbine_screen` (status display
facing +Z). Ports in game space, as in src/shared/data/machines.ts.
"""

import math

from kit import M, Part, at, box, cyl, lathe, sphere
from smelter import bezel, display, insulator, mouth, skirt

SCALE = (1.0, 1.0, 1.0)
IN_PORT = (-1.6, 0.9, 3.2)  # fuel mouth, faces +Z (game space, ports in src/shared/data/machines.ts)
PIPE_PORT = (-3.35, 1.2, -1.2)  # water inlet flange, faces -X
PORT = (2.6, 3.62, 1.8)  # cable attachment (top of the insulator)
ROTOR = (1.25, 1.55, 0.6)
STEAM = (-1.2, 7.15, -1.55)  # lip of the steam tower
LAMP = (2.05, 1.85, 2.0)
BOILER = (-1.2, -1.55, 1.2)  # center x, z and radius
SCREEN = (1.1, 1.35, 2.32)  # front of the display frame, facing +Z
AXIS = (1.55, 0.6)  # shaft height and z


def pad(p):
    p.add(box(6.6, 0.3, 6.6, at(0, 0.15, 0), bevel=0.04), M["concrete"])
    skirt(p, lambda h, y: box(6.6, h, 6.6, at(0, y, 0), bevel=0.01), SCALE)
    for k in range(16):  # hazard stripe along the front edge
        mat = M["hazard"] if k % 2 == 0 else M["dark"]
        p.add(box(0.32, 0.012, 0.1, at(-3.05 + k * 0.405, 0.305, 3.2), bevel=0.0, segs=1), mat)


def boiler(p):
    x, z, r = BOILER
    p.add(cyl(r, r, 3.2, at(x, 1.9, z), segs=32, bevel=0.05), M["paint"])
    for y in (0.6, 1.5, 2.4, 3.3):  # steel hoops
        p.add(cyl(r + 0.03, r + 0.03, 0.08, at(x, y, z), segs=32, bevel=0.01), M["steel"])
    p.add(cyl(r + 0.02, r + 0.02, 0.05, at(x, 2.85, z), segs=32, bevel=0.0), M["accent"])
    p.add(lathe([(r + 0.04, 3.5), (r - 0.1, 3.62), (r - 0.4, 3.66)], at(x, 0, z), 32), M["gunmetal"])
    # the wide steam tower: a waisted shell, dark inside, with a steel rim at the lip
    outer = [(1.3, 3.6), (1.06, 4.6), (0.9, 5.6), (0.96, 6.5), (1.08, STEAM[1])]
    inner = [(0.98, STEAM[1]), (0.86, 6.5), (0.8, 5.6), (0.0, 5.4)]
    p.add(lathe(outer, at(x, 0, z), 32), M["concrete"])
    p.add(lathe(inner, at(x, 0, z), 32), M["dark"])
    p.add(lathe([(1.1, STEAM[1] - 0.12), (1.12, STEAM[1]), (0.96, STEAM[1] + 0.02)], at(x, 0, z), 32), M["steel"])
    for y in (4.4, 5.9):
        p.add(cyl(1.05 if y < 5 else 0.95, 1.0 if y < 5 else 0.97, 0.08, at(x, y, z), segs=32, bevel=0.0), M["gunmetal"])
    # ladder up the back of the boiler
    for s in (-1, 1):
        p.add(box(0.05, 3.3, 0.05, at(x - 0.9 + s * 0.2, 1.95, z - r * 0.72), bevel=0.006), M["steel"])
    for k in range(10):
        p.add(box(0.4, 0.03, 0.03, at(x - 0.9, 0.55 + k * 0.32, z - r * 0.72), bevel=0.0, segs=1), M["steel"])
    # water feed: the flange on -X, a feed line into the boiler and a small feed pump
    fx, fy, fz = PIPE_PORT
    start = x - math.sqrt(r * r - (fz - z) ** 2) + 0.05
    p.add(cyl(0.17, 0.17, start - fx - 0.1, at((start + fx + 0.1) / 2, fy, fz, rz=math.pi / 2), segs=18), M["steel"])
    p.add(cyl(0.3, 0.3, 0.12, at(fx + 0.06, fy, fz, rz=math.pi / 2), segs=22, bevel=0.01), M["steel"])
    p.add(cyl(0.31, 0.31, 0.05, at(fx + 0.15, fy, fz, rz=math.pi / 2), segs=22, bevel=0.0), M["water"])
    p.add(box(0.5, 0.5, 0.5, at(fx + 0.7, 0.55, fz), bevel=0.03), M["gunmetal"])
    p.add(cyl(0.12, 0.12, 0.6, at(fx + 0.7, 0.9, fz), segs=12), M["water"])


def firebox(p):
    """The firebox at the boiler's foot, a glowing window, and the duct back from the fuel mouth."""
    p.add(box(1.7, 1.4, 1.9, at(-1.45, 1.0, 1.25), bevel=0.04), M["gunmetal"])
    p.add(box(1.74, 0.08, 1.94, at(-1.45, 1.72, 1.25), bevel=0.01), M["steel"])
    p.add(box(0.6, 0.3, 0.02, at(-0.85, 1.3, 2.21), bevel=0.0, segs=1), M["ember"])
    p.add(box(0.7, 0.4, 0.04, at(-0.85, 1.3, 2.2), bevel=0.01), M["dark"])
    mouth(p, IN_PORT, 0.0, 1.0, SCALE, "in")
    p.add(cyl(0.18, 0.15, 1.2, at(-2.1, 2.3, 1.5), segs=16, bevel=0.01), M["gunmetal"])  # flue into the boiler
    p.add(box(0.05, 0.08, 0.5, at(IN_PORT[0], 1.42, 2.24), bevel=0.01), M["amber"])


def drive(p):
    """Steam line from the boiler to the turbine, the turbine casing and the alternator on a skid."""
    y, z = AXIS
    p.add(box(3.6, 0.5, 1.7, at(1.15, 0.55, z), bevel=0.03), M["gunmetal"])
    p.add(lathe([(0.0, -0.1), (0.85, -0.1), (0.85, 0.2), (0.6, 1.0), (0.0, 1.0)], at(0, y, z, rz=-math.pi / 2), 28, cap=True), M["steel"])
    for k in range(4):
        p.add(cyl(0.88 - k * 0.07, 0.88 - k * 0.07, 0.05, at(0.05 + k * 0.25, y, z, rz=math.pi / 2), segs=28, bevel=0.0), M["gunmetal"])
    p.add(cyl(0.72, 0.72, 1.3, at(2.15, y, z, rz=math.pi / 2), segs=28, bevel=0.04), M["paint"])
    for k in range(9):
        a = k * 2 * math.pi / 9
        p.add(box(1.1, 0.06, 0.08, at(2.15, y + math.cos(a) * 0.72, z + math.sin(a) * 0.72, rx=a), bevel=0.006), M["gunmetal"])
    p.add(cyl(0.735, 0.735, 0.06, at(2.15, y, z, rz=math.pi / 2), segs=28, bevel=0.0), M["accent"])
    for x in (1.0, 1.5):  # bearing pedestals either side of the coupling
        p.add(box(0.18, 0.75, 0.5, at(x, 1.15, z), bevel=0.02), M["gunmetal"])
    # steam line: out of the boiler, round to the top of the casing
    p.add(cyl(0.16, 0.16, 0.6, at(0.1, 2.5, -1.55, rz=math.pi / 2), segs=16), M["steel"])
    p.add(sphere(0.19, at(0.4, 2.5, -1.55), u=14, v=8), M["steel"])
    p.add(cyl(0.16, 0.16, 2.15, at(0.4, 2.5, (z - 1.55) / 2, rx=math.pi / 2), segs=16), M["steel"])
    p.add(sphere(0.19, at(0.4, 2.5, z), u=14, v=8), M["steel"])
    p.add(cyl(0.16, 0.16, 0.5, at(0.4, 2.25, z), segs=16), M["steel"])
    p.add(cyl(0.24, 0.24, 0.1, at(0.4, 2.05, z), segs=16, bevel=0.01), M["copper"])


def console(p):
    p.add(box(1.8, 1.5, 0.5, at(1.2, 1.05, 2.07), bevel=0.03), M["paint"])
    p.add(box(1.84, 0.08, 0.54, at(1.2, 1.82, 2.07), bevel=0.01), M["gunmetal"])
    bezel(p, SCREEN, 0.0, SCALE)
    p.add(cyl(0.08, 0.08, 0.05, at(LAMP[0], LAMP[1] - 0.02, LAMP[2]), segs=14, bevel=0.006), M["gunmetal"])
    # cable mast with its insulator, and the line down to the alternator
    h = PORT[1] - 0.26 - 0.3
    p.add(cyl(0.07, 0.08, h, at(PORT[0], 0.3 + h / 2, PORT[2]), segs=10), M["gunmetal"])
    p.add(box(0.32, 0.08, 0.32, at(PORT[0], 0.34, PORT[2]), bevel=0.01), M["steel"])
    insulator(p, PORT[0], PORT[1], PORT[2])
    p.add(box(0.05, 0.05, 0.75, at(PORT[0] - 0.12, 2.0, (PORT[2] + AXIS[1]) / 2 + 0.2), bevel=0.01), M["rubber"])


def body():
    p = Part()
    pad(p)
    boiler(p)
    firebox(p)
    drive(p)
    console(p)
    return p.build("turbine_body", 0.45, rays=16, scale=SCALE)


def rotor():
    """Shaft and flanged coupling with bolt heads (around the origin, spins around X)."""
    p = Part()
    p.add(cyl(0.12, 0.12, 0.52, at(0, 0, 0, rz=math.pi / 2), segs=16), M["steel"])
    for x in (-0.07, 0.07):
        p.add(cyl(0.3, 0.3, 0.08, at(x, 0, 0, rz=math.pi / 2), segs=24, bevel=0.01), M["gunmetal"])
    for k in range(6):
        a = k * math.pi / 3
        p.add(cyl(0.035, 0.035, 0.26, at(0, math.cos(a) * 0.22, math.sin(a) * 0.22, rz=math.pi / 2), segs=8), M["hazard"])
    return p.build("turbine_rotor", 0.0, scale=SCALE)


def lamp():
    p = Part()
    p.add(lathe([(0.065, 0.0), (0.065, 0.035), (0.05, 0.08), (0.0, 0.1)], at(LAMP[0], LAMP[1], LAMP[2]), 14, cap=True), M["white"])
    return p.build("turbine_lamp", 0, scale=SCALE)


def build_all():
    return [body(), rotor(), lamp(), display("turbine_screen", SCREEN, 0.0, SCALE)]
