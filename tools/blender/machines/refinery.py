"""Refinery: a compact chemical plant. Feedstock goes in by belt through the mouth on -X and fluid through the blue
flange at the back (-Z); a process block with the controls holds the reactors, a tall distillation column with two
catwalks and a side tank (depósito lateral) stand behind it, tied together by pipework, and a flue stack on the block's
roof vents the off-gas. The product leaves through the chute on +X.

Origin at the pad center on the ground (Y up), authored at game size (SCALE 1). Recolored parts: `refinery_lamp`
(status light) and `refinery_screen` (status display on the block's front, facing +Z). Ports in game space, as in
src/shared/data/machines.ts; PORT is the cable attachment and STACK the stack's lip (where the game emits the smoke).
"""

import math

from mathutils import Vector

from extractor import beam, hazard_band, rod
from fluid_tank import flange, rail_ring, stripe_ring
from kit import M, Part, at, box, cyl, lathe, mat, sphere
from smelter import bezel, display, insulator, mouth, skirt

SCALE = (1.0, 1.0, 1.0)
IN_PORT = (-3.5, 0.9, 0.0)  # feedstock mouth, faces -X (game space, ports in src/shared/data/machines.ts)
OUT_PORT = (3.5, 0.9, 0.0)  # product chute, faces +X
PIPE_PORT = (0.0, 1.2, -3.45)  # fluid inlet flange, faces -Z
PORT = (1.85, 3.12, 1.3)  # cable attachment (top of the roof insulator)
STACK = (1.7, 6.4, -0.05)  # center of the flue stack's lip
LAMP = (-1.95, 2.72, 1.45)
SCREEN = (-1.05, 1.75, 1.77)  # front of the display frame, facing +Z
BLOCK = (-2.2, 2.2, -0.6, 1.7)  # process block x0, x1, z0, z1
ROOF = 2.67  # top of the block's roof slab
COLUMN = (-1.45, -1.55)  # distillation column center (x, z)
TANK = (1.5, -1.6, 0.85)  # side tank center (x, z) and radius
OCT = math.pi / 8

COLUMN_SKIN = mat("#b9bfc6", rough=0.32, metal=0.9)
GRATING = mat("#2f3338", rough=0.6, metal=0.5)


def pad(p):
    p.add(cyl(3.35, 3.35, 0.3, at(0, 0.15, 0, ry=OCT), segs=8, bevel=0.03), M["concrete"])
    skirt(p, lambda h, y: cyl(3.35, 3.35, h, at(0, y, 0, ry=OCT), segs=8), SCALE)
    hazard_band(p, 3.35 * math.cos(OCT), 0.15, 0.12, per_side=14, start=0)


def railing(p, a, b, y, posts):
    """A straight railing from `a` to `b` (x, z) on a deck at `y`: posts, a knee and a top rail, a hazard toe board."""
    a, b = Vector((a[0], y, a[1])), Vector((b[0], y, b[1]))
    for k in range(posts):
        c = a.lerp(b, k / (posts - 1))
        p.add(cyl(0.022, 0.022, 0.95, at(c.x, y + 0.475, c.z), segs=8), M["steel"])
    for dy, w in ((0.5, 0.035), (0.95, 0.045)):
        beam(p, a + Vector((0, dy, 0)), b + Vector((0, dy, 0)), w, w, M["steel"], 0.006)
    beam(p, a + Vector((0, 0.06, 0)), b + Vector((0, 0.06, 0)), 0.02, 0.1, M["hazard"], 0.0)


def block(p):
    x0, x1, z0, z1 = BLOCK
    cx, cz, w, d = (x0 + x1) / 2, (z0 + z1) / 2, x1 - x0, z1 - z0
    p.add(box(w + 0.12, 0.12, d + 0.12, at(cx, 0.36, cz), bevel=0.015), M["gunmetal"])
    p.add(box(w, ROOF - 0.42 - 0.1, d, at(cx, (0.42 + ROOF - 0.1) / 2, cz), bevel=0.05, segs=2), M["paint"])
    p.add(box(w + 0.1, 0.1, d + 0.1, at(cx, ROOF - 0.05, cz), bevel=0.015), M["gunmetal"])
    p.add(box(w + 0.02, 0.06, d + 0.02, at(cx, 2.3, cz), bevel=0.0, segs=1), M["accent"])
    for sx in (-1, 1):
        for sz in (-1, 1):
            p.add(box(0.14, ROOF - 0.52, 0.14, at(cx + sx * (w / 2 - 0.02), (0.42 + ROOF - 0.1) / 2, cz + sz * (d / 2 - 0.02)), bevel=0.015), M["gunmetal"])
    # front (+Z): the display, three glowing sight glasses on the reactors, a valve panel
    bezel(p, SCREEN, 0.0, SCALE)
    for k in range(3):
        p.add(cyl(0.028, 0.028, 0.04, at(-1.55 + k * 0.1, SCREEN[1] - 0.48, z1 + 0.01, rx=math.pi / 2), segs=10), (M["amber"], M["cyan"], M["rubber"])[k])
    for k in range(3):
        x = 0.35 + k * 0.62
        p.add(cyl(0.25, 0.25, 0.1, at(x, 1.85, z1 + 0.03, rx=math.pi / 2), segs=24, bevel=0.015), M["gunmetal"])
        p.add(cyl(0.175, 0.175, 0.04, at(x, 1.85, z1 + 0.07, rx=math.pi / 2), segs=24, bevel=0.0), M["amber"])
        for j in range(6):
            a = j * math.pi / 3
            p.add(cyl(0.02, 0.02, 0.04, at(x + math.cos(a) * 0.215, 1.85 + math.sin(a) * 0.215, z1 + 0.09, rx=math.pi / 2), segs=6, bevel=0.0), M["steel"])
        p.add(cyl(0.05, 0.05, 0.3, at(x, 1.05, z1 + 0.05, rx=math.pi / 2), segs=10), M["steel"])  # valve stem
        p.add(lathe([(0.15, -0.015), (0.15, 0.015), (0.12, 0.015), (0.12, -0.015), (0.15, -0.015)], at(x, 1.05, z1 + 0.22, rx=math.pi / 2), 18), M["hazard"])
        wheel = at(x,1.05,z1+.22)
        for j in range(3):
            p.add(box(.26,.023,.026,wheel @ at(rz=j*math.pi/3),bevel=0), M["hazard"])
        dial = at(x,1.41,z1+.086)
        p.add(cyl(.122,.122,.18,dial @ at(rx=math.pi/2),segs=12,bevel=0), M["gunmetal"])
        p.add(cyl(.102,.102,.012,dial @ at(0,0,.093,rx=math.pi/2),segs=12,bevel=0), M["ceramic"])
        p.add(box(.014,.139,.014,dial @ at(0,.018,.105,rz=(k-1)*.83),bevel=0), M["dark"])
    # Perforated maintenance step along the operator side.
    p.add(box(3.9,.09,.52,at(0,.38,2.05),bevel=.01), GRATING)
    for j in range(21):
        p.add(box(.05,.023,.49,at(-1.84+j*.184,.434,2.05),bevel=0), M["steel"])
    p.add(box(3.9,.065,.04,at(0,.4,2.31),bevel=0), M["hazard"])
    p.add(box(2.0, 0.08, 0.1, at(0.97, 0.75, z1 + 0.03), bevel=0.01), M["steel"])
    for k in range(12):  # hazard stripe at the foot of the front
        m = M["hazard"] if k % 2 == 0 else M["dark"]
        p.add(box(0.36, 0.1, 0.012, at(x0 + 0.2 + k * 0.364, 0.5, z1 + 0.003), bevel=0.0, segs=1), m)
    # sides: the mouths, louvers above them, a duct pedestal near each lip
    mouth(p, IN_PORT, -math.pi / 2, -IN_PORT[0] + x0 + 0.04, SCALE, "in", w=0.66, h=0.48)
    mouth(p, OUT_PORT, math.pi / 2, OUT_PORT[0] - x1 + 0.04, SCALE, "out", w=0.6, h=0.44)
    for sx in (-1, 1):
        p.add(box(0.3, 0.36, 0.5, at(sx * 2.92, 0.48, 0), bevel=0.02), M["gunmetal"])
        xf = sx * (w / 2 + 0.01)
        p.add(box(0.04, 0.62, 1.1, at(xf, 1.85, 0.6), bevel=0.006), M["dark"])
        for j in range(5):
            p.add(box(0.1, 0.03, 1.04, at(xf + sx * 0.03, 1.62 + j * 0.12, 0.6, rz=sx * 0.6), bevel=0.0, segs=1), M["gunmetal"])
    # roof: a heat exchanger on saddles, a blower, the front railing, the cable mast and the lamp
    hx, hy, hz = -0.45, ROOF + 0.45, 0.75
    p.add(cyl(0.34, 0.34, 2.1, at(hx, hy, hz, rz=math.pi / 2), segs=24, bevel=0.02), M["steel"])
    for s in (-1, 1):
        p.add(lathe([(0.0, 0.0), (0.3, 0.02), (0.36, 0.08), (0.36, 0.14)], at(hx + s * 1.19, hy, hz, rz=s * math.pi / 2), 24), M["gunmetal"])
        p.add(box(0.2, 0.3, 0.6, at(hx + s * 0.65, ROOF + 0.15, hz), bevel=0.015), M["gunmetal"])
    for k in range(5):
        p.add(cyl(0.355, 0.355, 0.05, at(hx - 0.8 + k * 0.4, hy, hz, rz=math.pi / 2), segs=24, bevel=0.0), M["gunmetal"])
    p.add(cyl(0.1, 0.1, 0.5, at(hx - 0.6, hy + 0.4, hz), segs=12), M["steel"])
    p.add(box(0.7, 0.5, 0.6, at(0.95, ROOF + 0.25, -0.15), bevel=0.03), M["housing"])
    p.add(cyl(0.22, 0.22, 0.04, at(0.95, ROOF + 0.52, -0.15), segs=20, bevel=0.0), M["dark"])
    railing(p, (x0 + 0.1, z1 - 0.06), (x1 - 0.1, z1 - 0.06), ROOF, 7)
    h = PORT[1] - 0.26 - ROOF
    p.add(cyl(0.06, 0.07, h, at(PORT[0], ROOF + h / 2, PORT[2]), segs=10), M["gunmetal"])
    p.add(box(0.3, 0.06, 0.3, at(PORT[0], ROOF + 0.03, PORT[2]), bevel=0.01), M["steel"])
    insulator(p, PORT[0], PORT[1], PORT[2])
    p.add(cyl(0.085, 0.085, 0.05, at(LAMP[0], LAMP[1] - 0.025, LAMP[2]), segs=14, bevel=0.006), M["gunmetal"])


def stack(p):
    x, top, z = STACK
    p.add(cyl(0.34, 0.34, 0.1, at(x, ROOF + 0.05, z), segs=20, bevel=0.012), M["steel"])
    p.add(cyl(0.25, 0.2, top - ROOF - 0.1, at(x, (ROOF + top) / 2, z), segs=20, bevel=0.01), M["gunmetal"])
    for y in (3.6, 4.7):
        p.add(cyl(0.245, 0.245, 0.06, at(x, y, z), segs=20, bevel=0.008), M["copper"])
    p.add(lathe([(0.21, top - 0.6), (0.215, top - 0.6), (0.215, top - 0.04), (0.21, top - 0.04)], at(x, 0, z), 20), M["hazard"])
    for k in range(10):  # black diagonal bands on the yellow tip
        a = k * math.tau / 10
        p.add(box(0.07, 0.6, 0.02, at(x + math.sin(a) * 0.222, top - 0.32, z + math.cos(a) * 0.222, ry=a) @ at(rz=0.6), bevel=0.0, segs=1), M["dark"])
    p.add(lathe([(0.17, top - 0.2), (0.25, top - 0.06), (0.25, top), (0.17, top), (0.0, top - 0.25)], at(x, 0, z), 20), M["steel"])


def ladder(p, cx, cz, a, r, y0, y1):
    """A plain ladder on the column's side at angle `a`."""
    f = at(cx, 0, cz, ry=a)
    for s in (-1, 1):
        p.add(box(0.045, y1 - y0, 0.05, f @ at(s * 0.2, (y0 + y1) / 2, r), bevel=0.005), M["steel"])
    for k in range(int((y1 - y0 - 0.2) / 0.3) + 1):
        p.add(box(0.4, 0.028, 0.028, f @ at(0, y0 + 0.2 + k * 0.3, r), bevel=0.0, segs=1), M["steel"])


def column(p):
    """The distillation column: skirt, insulated shell with tray rings, two ringed catwalks, a ladder and a cap."""
    cx, cz = COLUMN
    at_c = lambda y, **kw: at(cx, y, cz, **kw)  # noqa: E731
    p.add(cyl(0.8, 0.84, 0.2, at_c(0.4), segs=24, bevel=0.02), M["concrete"])
    p.add(cyl(0.64, 0.66, 0.9, at_c(0.95), segs=28, bevel=0.015), M["gunmetal"])
    p.add(cyl(0.58, 0.58, 3.2, at_c(3.0), segs=28, bevel=0.02), COLUMN_SKIN)
    p.add(lathe([(0.58, 4.6), (0.48, 4.85)], at_c(0), 28), COLUMN_SKIN)
    p.add(cyl(0.48, 0.48, 2.2, at_c(5.95), segs=28, bevel=0.015), COLUMN_SKIN)
    p.add(lathe([(0.5, 7.05), (0.48, 7.1), (0.36, 7.22), (0.0, 7.28)], at_c(0), 28), M["gunmetal"])
    p.add(cyl(0.1, 0.1, 0.12, at_c(7.34), segs=12), M["steel"])
    p.add(cyl(0.14, 0.14, 0.04, at_c(7.38), segs=12, bevel=0.005), M["gunmetal"])  # top at 7.4
    for y in (1.75, 2.3, 3.4, 3.95, 4.5):
        p.add(cyl(0.6, 0.6, 0.05, at_c(y), segs=28, bevel=0.006), M["gunmetal"])
    for y in (5.2, 5.7, 6.2, 6.7):
        p.add(cyl(0.5, 0.5, 0.05, at_c(y), segs=28, bevel=0.006), M["gunmetal"])
    p.add(cyl(0.6, 0.6, 0.08, at_c(4.2), segs=28, bevel=0.0), M["accent"])
    stripe_ring(p, 0.665, 1.1, 0.22, n=16)
    for k in range(4):  # manways on the front of the shell
        y = 2.0 + k * 1.2 if k < 3 else 5.95
        rr = 0.58 if k < 3 else 0.48
        a = 0.45
        p.add(cyl(0.16, 0.16, 0.12, at_c(y) @ at(math.sin(a) * rr, 0, math.cos(a) * rr, ry=a, rx=math.pi / 2), segs=16, bevel=0.01), M["gunmetal"])
    # catwalks: the low one level with the block's roof, the high one near the top
    for y, r_in in ((ROOF, 0.58), (5.25, 0.48)):
        p.add(lathe([(r_in, y - 0.05), (1.05, y - 0.05), (1.05, y + 0.01), (r_in, y + 0.01)], at_c(0), 32), GRATING)
        rail_ring(p, (cx, cz), 1.03, y + 0.07, M["hazard"], t=0.04)
        for k in range(10):
            a = k * math.tau / 10 + 0.3
            p.add(cyl(0.022, 0.022, 0.95, at_c(y + 0.475) @ at(math.sin(a) * 1.02, 0, math.cos(a) * 1.02), segs=8), M["steel"])
        for dy in (0.5, 0.95):
            rail_ring(p, (cx, cz), 1.02, y + dy, M["steel"], t=0.02, segs=32)
        for k in range(4):
            a = k * math.pi / 2 + math.pi / 4
            beam(p, (cx + math.sin(a) * r_in, y - 0.75, cz + math.cos(a) * r_in), (cx + math.sin(a) * 0.98, y - 0.06, cz + math.cos(a) * 0.98), 0.06, 0.06, M["gunmetal"], 0.006)
    ladder(p, cx, cz, -2.2, 0.72, 0.5, ROOF + 1.0)
    ladder(p, cx, cz, -1.2, 0.64, ROOF, 6.25)


def side_tank(p):
    x, z, r = TANK
    p.add(cyl(r + 0.08, r + 0.1, 0.18, at(x, 0.39, z), segs=28, bevel=0.015), M["gunmetal"])
    p.add(cyl(r, r, 2.75, at(x, 0.48 + 1.375, z), segs=32, bevel=0.03), M["paint"])
    p.add(lathe([(r, 3.23), (r - 0.06, 3.38), (r - 0.3, 3.55), (0.2, 3.63), (0.0, 3.64)], at(x, 0, z), 32), M["paint"])
    stripe_ring(p, r + 0.01, 0.75, 0.22, n=20)
    for y in (1.3, 2.2, 3.05):
        p.add(cyl(r + 0.02, r + 0.02, 0.06, at(x, y, z), segs=32, bevel=0.008), M["steel"])
    p.add(cyl(r + 0.015, r + 0.015, 0.07, at(x, 2.65, z), segs=32, bevel=0.0), M["accent"])
    p.add(cyl(0.2, 0.2, 0.12, at(x + 0.3, 3.58, z + 0.25), segs=16, bevel=0.01), M["gunmetal"])  # manway
    # its sight glass, facing the front
    p.add(box(0.14, 1.5, 0.06, at(x + 0.32, 1.9, z + math.sqrt(r * r - 0.32 ** 2) + 0.03, ry=math.asin(0.32 / r)), bevel=0.01), M["gunmetal"])
    p.add(box(0.07, 1.0, 0.02, at(x + 0.33, 1.7, z + math.sqrt(r * r - 0.33 ** 2) + 0.065, ry=math.asin(0.33 / r)), bevel=0.0, segs=1), M["amber"])


def pipe(p, pts, r, material, elbow=True):
    """A pipe run through `pts`, a ball elbow at every bend."""
    for a, b in zip(pts, pts[1:]):
        rod(p, a, b, r, material, segs=14)
    if elbow:
        for c in pts[1:-1]:
            p.add(sphere(r * 1.12, at(*c), u=14, v=8), material)


def pipework(p):
    cx, cz = COLUMN
    tx, tz, tr = TANK
    # fluid inlet: the flange at the back, a valve, a pipe rack and a tee feeding the column and the tank
    fy = PIPE_PORT[1]
    flange(p, PIPE_PORT, math.pi, 0.0)
    pipe(p, [(0, fy, PIPE_PORT[2] + 0.1), (0, fy, BLOCK[2] + 0.05)], 0.17, M["steel"], elbow=False)
    p.add(sphere(0.22, at(0, fy, -1.6), u=16, v=8), M["steel"])
    pipe(p, [(cx + 0.6, fy, -1.6), (tx - tr + 0.05, fy, -1.6)], 0.13, M["steel"], elbow=False)
    p.add(box(0.36, 0.3, 0.3, at(0, fy + 0.05, -2.55), bevel=0.02), M["gunmetal"])  # gate valve
    p.add(cyl(0.06, 0.06, 0.3, at(0, fy + 0.3, -2.55), segs=10), M["steel"])
    p.add(lathe([(0.2, -0.015), (0.2, 0.015), (0.16, 0.015), (0.16, -0.015), (0.2, -0.015)], at(0, fy + 0.46, -2.55), 20), M["water"])
    for z in (-3.0, -2.1):
        p.add(box(0.12, fy - 0.17 - 0.3, 0.12, at(0, 0.3 + (fy - 0.47) / 2, z), bevel=0.01), M["gunmetal"])
        p.add(box(0.5, 0.06, 0.16, at(0, fy - 0.2, z), bevel=0.01), M["gunmetal"])
    # overhead vapor line: off the column's top, down through a finned condenser, into the side tank
    y_top, y_low = 6.55, 4.05
    pipe(p, [(cx + 0.4, y_top, cz), (0.35, y_top, cz), (0.35, y_low, cz), (tx, y_low, cz), (tx, 3.55, cz)], 0.11, M["copper"])
    p.add(cyl(0.26, 0.26, 0.9, at(0.35, 5.2, cz), segs=20, bevel=0.02), M["gunmetal"])
    for k in range(6):
        p.add(cyl(0.3, 0.3, 0.035, at(0.35, 4.85 + k * 0.14, cz), segs=20, bevel=0.0), M["steel"])
    beam(p, (0.35, 4.9, cz), (cx + 0.5, 4.9, cz), 0.08, 0.08, M["gunmetal"], 0.008)
    # bottoms: column to block, tank to block (into the back wall)
    pipe(p, [(cx + 0.3, 0.95, cz + 0.55), (cx + 0.3, 0.95, BLOCK[2] + 0.05)], 0.1, M["steel"], elbow=False)
    pipe(p, [(tx - 0.3, 1.9, tz + tr - 0.05), (tx - 0.3, 1.9, BLOCK[2] + 0.05)], 0.1, M["steel"], elbow=False)
    pipe(p, [(STACK[0], 3.0, -0.85), (STACK[0], 3.0, STACK[2] - 0.2)], 0.08, M["copper"], elbow=False)  # vent into the stack
    # transfer pump between the tank and the block
    px, pz = 2.55, -0.85
    p.add(box(0.7, 0.12, 0.45, at(px, 0.36, pz), bevel=0.012), M["gunmetal"])
    p.add(cyl(0.16, 0.16, 0.4, at(px - 0.12, 0.62, pz, rz=math.pi / 2), segs=16, bevel=0.01), M["paint"])
    p.add(cyl(0.2, 0.2, 0.18, at(px + 0.18, 0.62, pz, rz=math.pi / 2), segs=16, bevel=0.01), M["gunmetal"])
    pipe(p, [(px + 0.18, 0.62, pz - 0.15), (px + 0.18, 0.62, tz + 0.45), (tx + 0.62, 0.62, tz + 0.45)], 0.07, M["steel"])


def body():
    p = Part()
    pad(p)
    block(p)
    stack(p)
    column(p)
    side_tank(p)
    pipework(p)
    return p.build("refinery_body", 0.5, rays=16, scale=SCALE)


def lamp():
    p = Part()
    p.add(lathe([(0.07, 0.0), (0.07, 0.035), (0.055, 0.085), (0.0, 0.105)], at(*LAMP), 14, cap=True), M["white"])
    return p.build("refinery_lamp", 0, scale=SCALE)


def build_all():
    return [body(), lamp(), display("refinery_screen", SCREEN, 0.0, SCALE)]
