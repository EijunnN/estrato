"""Manufacturer (Manufacturador): a heavy fabrication hall for the late tiers. Three parts come in side by side through
the mouths on -X, the finished assembly leaves by the chute on +X. The front-right corner of the hall is an open
inspection bay under a glazed transom, framed by a heavy steel portal: a robotic arm on a pedestal welds the
workpiece on a fixture under cyan work lights. The roof carries a glazed clerestory, two extraction fans ducted into
a stack ringed in violet, an air handler and the cable mast; an orbital emblem glows over the status display.

Origin at the pad center on the ground (Y up), authored at game size (SCALE 1). Animated / recolored parts:
`manufacturer_arm` (the robotic arm, authored around its own origin at the base pivot: the game puts that origin at ARM
and turns it around Y), `manufacturer_lamp` (status light) and `manufacturer_screen` (status display on the +Z front).
Ports in game space, as in src/shared/data/machines.ts; PORT is the cable attachment and STACK the stack's lip.
"""

import math

from mathutils import Vector

from extractor import beam, hazard_band, rod
from kit import M, Part, at, box, cyl, lathe, mat, sphere
from smelter import bezel, display, insulator, mouth, skirt

SCALE = (1.0, 1.0, 1.0)
IN_PORTS = [(-3.9, 0.9, -1.6), (-3.9, 0.9, 0.0), (-3.9, 0.9, 1.6)]  # face -X (game space, ports in src/shared/data/machines.ts)
OUT_PORTS = [(3.9, 0.9, 0.0)]  # faces +X
HALL = (-2.55, 2.55, -2.15, 2.0)  # walls: x0, x1, z0, z1
FLOOR = 0.38  # top of the steel deck
WALL = 4.0  # top of the walls
ROOF = 4.14  # top of the roof slab
BAY = (-0.2, 2.25, -0.6, 3.3)  # inspection bay: x0, x1, back wall z, ceiling (open to the front, z1)
ARM = (1.02, 0.63, 0.6)  # the arm's origin: top of its pedestal, on the axis it turns around (Y)
PORT = (-2.1, ROOF + 0.75, 1.5)  # cable attachment (top of the roof insulator)
LAMP = (-0.45, ROOF + 0.05, 1.62)
SCREEN = (-1.45, 1.78, HALL[3] + 0.07)  # front of the display frame, facing +Z
STACK = (1.85, 6.4, -1.45)  # center of the stack's lip
MONITOR = (-2.15, -0.75, -1.75, 1.0)  # clerestory on the roof: x0, x1, z0, z1
OCT = math.pi / 8

HEAVY = mat("#5a6068", rough=0.3, metal=0.9)  # the portal's structural steel
VIOLET = mat("#8f52ff", glow=1.0, rough=0.25)  # the tier's high-tech trim
GLASS = mat("#1d3c4f", glow=0.12, rough=0.06, metal=0.6)  # tinted glazing
WORK_LIGHT = mat("#c8f6ff", glow=1.4, rough=0.2)
ROBOT = mat("#e0901c", rough=0.42, metal=0.2)  # industrial robot orange
WELD = mat("#7ff0ff", glow=1.6, rough=0.1)


def pad(p):
    p.add(cyl(3.8, 3.8, 0.3, at(0, 0.15, 0, ry=OCT), segs=8, bevel=0.03), M["concrete"])
    skirt(p, lambda h, y: cyl(3.8, 3.8, h, at(0, y, 0, ry=OCT), segs=8), SCALE)
    hazard_band(p, 3.8 * math.cos(OCT), 0.15, 0.12, per_side=16, start=0)
    x0, x1, z0, z1 = HALL
    p.add(box(x1 - x0 + 0.3, 0.08, z1 - z0 + 0.3, at((x0 + x1) / 2, FLOOR - 0.04, (z0 + z1) / 2), bevel=0.015), M["gunmetal"])


def wall_box(p, x0, x1, z0, z1, y0, y1, material=None, bevel=0.05):
    p.add(box(x1 - x0, y1 - y0, z1 - z0, at((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2), bevel=bevel, segs=2), material or M["paint"])


def hall(p):
    """The walls as four blocks around the bay, corner pillars, the plinth band, the accent band and the roof slab."""
    x0, x1, z0, z1 = HALL
    bx0, bx1, bz0, by1 = BAY
    wall_box(p, x0, bx0, z0, z1, FLOOR, WALL)  # control block (left)
    wall_box(p, bx0, x1, z0, bz0, FLOOR, WALL)  # back block
    wall_box(p, bx1, x1, bz0, z1, FLOOR, WALL)  # right wall, through which the product leaves
    wall_box(p, bx0, bx1, bz0, z1, by1, WALL)  # header over the bay
    h = WALL - FLOOR
    for x in (x0, x1):
        for z in (z0, z1):
            p.add(box(0.24, h + 0.06, 0.24, at(x, FLOOR + h / 2, z), bevel=0.025), M["gunmetal"])
    p.add(box(bx0 - x0 + 0.06, 0.22, z1 - z0 + 0.06, at((x0 + bx0) / 2, FLOOR + 0.11, (z0 + z1) / 2), bevel=0.02), M["gunmetal"])
    p.add(box(x1 - bx0, 0.22, bz0 - z0 + 0.06, at((bx0 + x1) / 2, FLOOR + 0.11, (z0 + bz0) / 2 - 0.03), bevel=0.02), M["gunmetal"])
    p.add(box(x1 - bx1 + 0.06, 0.22, z1 - bz0, at((bx1 + x1) / 2, FLOOR + 0.11, (bz0 + z1) / 2), bevel=0.02), M["gunmetal"])
    # accent band (the builder's color) and a violet trim line under it, all round
    ya = WALL - 0.24
    for y, m, t in ((ya, M["accent"], 0.05), (ya - 0.1, VIOLET, 0.025)):
        for sz in (z0, z1):
            p.add(box(x1 - x0 - 0.3, t, 0.02, at(0, y, sz + (0.005 if sz > 0 else -0.005)), bevel=0.0, segs=1), m)
        for sx in (x0, x1):
            p.add(box(0.02, t, z1 - z0 - 0.3, at(sx + (0.005 if sx > 0 else -0.005), y, (z0 + z1) / 2), bevel=0.0, segs=1), m)
    # roof: steel trim, the slab, a low parapet
    cx, cz, w, d = (x0 + x1) / 2, (z0 + z1) / 2, x1 - x0, z1 - z0
    p.add(box(w + 0.14, 0.08, d + 0.14, at(cx, WALL + 0.04, cz), bevel=0.015), M["steel"])
    p.add(box(w - 0.1, 0.06, d - 0.1, at(cx, WALL + 0.11, cz), bevel=0.01), M["housing"])
    for sz in (z0, z1):
        p.add(box(w + 0.1, 0.14, 0.08, at(cx, WALL + 0.15, sz), bevel=0.012), M["gunmetal"])
    for sx in (x0, x1):
        p.add(box(0.08, 0.14, d + 0.1, at(sx, WALL + 0.15, cz), bevel=0.012), M["gunmetal"])


def portal(p):
    """The bay's heavy steel portal: two I-section columns, a striped header beam with knee braces, the glazed transom."""
    bx0, bx1, bz0, by1 = BAY
    z1 = HALL[3]
    xr = HALL[1] - 0.15  # the right column stands on the right wall's front edge
    for x in (bx0 - 0.05, xr):
        p.add(box(0.36, WALL - FLOOR, 0.08, at(x, (FLOOR + WALL) / 2, z1 + 0.06), bevel=0.012), HEAVY)  # flange
        p.add(box(0.1, WALL - FLOOR, 0.22, at(x, (FLOOR + WALL) / 2, z1 - 0.02), bevel=0.01), HEAVY)  # web
        p.add(box(0.42, 0.1, 0.3, at(x, FLOOR + 0.05, z1 + 0.04), bevel=0.012), M["gunmetal"])  # base plate
        for dx in (-0.14, 0.14):
            p.add(cyl(0.025, 0.025, 0.04, at(x + dx, FLOOR + 0.11, z1 + 0.14), segs=8, bevel=0.0), M["steel"])
        for k in range(5):  # hazard sleeve at the foot
            p.add(box(0.37, 0.09, 0.09, at(x, FLOOR + 0.2 + k * 0.09, z1 + 0.06), bevel=0.0, segs=1), M["hazard"] if k % 2 == 0 else M["dark"])
        side = 1 if x < 1 else -1
        p.add(box(0.03, 2.2, 0.04, at(x + side * 0.2, 2.15, z1 + 0.05), bevel=0.0, segs=1), VIOLET)  # glowing edge on the inner side
    # header beam over the opening, striped
    hx0, hx1 = bx0 - 0.25, xr + 0.2
    yb = by1 - 0.05
    p.add(box(hx1 - hx0, 0.42, 0.14, at((hx0 + hx1) / 2, yb + 0.21, z1 + 0.06), bevel=0.02), HEAVY)
    n = 16
    for k in range(n):
        w = (hx1 - hx0 - 0.2) / n
        x = hx0 + 0.1 + (k + 0.5) * w
        p.add(box(w * 0.98, 0.16, 0.02, at(x, yb + 0.21, z1 + 0.14, rz=0.0), bevel=0.0, segs=1), M["hazard"] if k % 2 == 0 else M["dark"])
    for x, s in ((bx0 + 0.13, 1), (xr - 0.18, -1)):  # knee braces
        beam(p, (x, yb - 0.55, z1 + 0.03), (x + s * 0.55, yb, z1 + 0.03), 0.1, 0.12, HEAVY, 0.01)
    # glazed transom between the braces, mullions
    gy0 = yb - 0.5
    p.add(box(bx1 - bx0 - 0.2, 0.5, 0.03, at((bx0 + bx1) / 2, gy0 + 0.25, z1 - 0.02), bevel=0.0, segs=1), GLASS)
    p.add(box(bx1 - bx0 - 0.1, 0.06, 0.08, at((bx0 + bx1) / 2, gy0, z1 - 0.02), bevel=0.01), M["gunmetal"])
    for k in range(5):
        x = bx0 + 0.15 + k * (bx1 - bx0 - 0.3) / 4
        p.add(box(0.05, 0.5, 0.07, at(x, gy0 + 0.25, z1 - 0.02), bevel=0.008), M["gunmetal"])
    # hazard kerb along the bay's front edge
    n = 14
    for k in range(n):
        w = (bx1 - bx0 - 0.2) / n
        p.add(box(w * 0.98, 0.07, 0.12, at(bx0 + 0.1 + (k + 0.5) * w, FLOOR + 0.035, z1 - 0.1), bevel=0.006), M["hazard"] if k % 2 == 0 else M["dark"])


def bay(p):
    """Inside the bay: dark lining, cyan work lights, the arm's pedestal in a striped ring, the welding fixture with its
    workpiece, a feed conveyor out of the left wall and two cabinets in the back corners."""
    bx0, bx1, bz0, by1 = BAY
    z1 = HALL[3]
    ax, ay, az = ARM
    lin = M["housing"]
    p.add(box(bx1 - bx0, by1 - FLOOR, 0.03, at((bx0 + bx1) / 2, (FLOOR + by1) / 2, bz0 + 0.015), bevel=0.0, segs=1), lin)
    for x, s in ((bx0, 1), (bx1, -1)):
        p.add(box(0.03, by1 - FLOOR, z1 - bz0, at(x + s * 0.015, (FLOOR + by1) / 2, (bz0 + z1) / 2), bevel=0.0, segs=1), lin)
    p.add(box(bx1 - bx0, 0.03, z1 - bz0, at((bx0 + bx1) / 2, by1 - 0.015, (bz0 + z1) / 2), bevel=0.0, segs=1), lin)
    for k in range(4):  # ribs on the back wall
        x = bx0 + 0.35 + k * (bx1 - bx0 - 0.7) / 3
        p.add(box(0.08, by1 - FLOOR, 0.05, at(x, (FLOOR + by1) / 2, bz0 + 0.04), bevel=0.008), M["gunmetal"])
    for y in (2.42, 2.5):  # a glowing line along the back wall, between the cabinets
        p.add(box(bx1 - bx0 - 1.1, 0.025, 0.02, at((bx0 + bx1) / 2, y, bz0 + 0.04), bevel=0.0, segs=1), M["cyan"] if y < 2.45 else VIOLET)
    for z in (-0.1, 0.65, 1.4):  # light bars under the ceiling
        p.add(box(bx1 - bx0 - 0.4, 0.06, 0.14, at((bx0 + bx1) / 2, by1 - 0.06, z), bevel=0.01), M["gunmetal"])
        p.add(box(bx1 - bx0 - 0.5, 0.02, 0.09, at((bx0 + bx1) / 2, by1 - 0.095, z), bevel=0.0, segs=1), WORK_LIGHT)
    p.add(box(bx1 - bx0 - 0.1, 0.012, z1 - bz0 - 0.1, at((bx0 + bx1) / 2, FLOOR + 0.006, (bz0 + z1) / 2), bevel=0.0, segs=1), M["dark"])
    # the pedestal (top at the arm's origin) in a striped ring
    p.add(cyl(0.46, 0.4, ay - FLOOR - 0.04, at(ax, (FLOOR + ay - 0.04) / 2, az), segs=28, bevel=0.02), M["gunmetal"])
    p.add(cyl(0.38, 0.38, 0.04, at(ax, ay - 0.02, az), segs=28, bevel=0.006), M["steel"])
    for k in range(8):
        a = k * math.tau / 8
        p.add(cyl(0.022, 0.022, 0.03, at(ax + math.sin(a) * 0.43, FLOOR + 0.06, az + math.cos(a) * 0.43), segs=8, bevel=0.0), M["steel"])
    n = 28
    for k in range(n):
        a = (k + 0.5) * math.tau / n
        r = 0.62
        p.add(box(math.tau * r / n * 0.95, 0.012, 0.07, at(ax + r * math.sin(a), FLOOR + 0.018, az + r * math.cos(a), ry=a), bevel=0.0, segs=1),
              M["hazard"] if k % 2 == 0 else M["dark"])
    # welding fixture in front of the arm and its workpiece: a frame with a glowing seam
    fz = az + 0.98
    p.add(box(0.8, 0.08, 0.56, at(ax, 1.0, fz), bevel=0.012), M["gunmetal"])
    for sx in (-1, 1):
        for sz in (-1, 1):
            p.add(box(0.07, 1.0 - 0.04 - FLOOR, 0.07, at(ax + sx * 0.33, (FLOOR + 0.96) / 2, fz + sz * 0.2), bevel=0.008), M["steel"])
    p.add(box(0.72, 0.03, 0.04, at(ax, 1.055, fz - 0.15), bevel=0.0, segs=1), M["hazard"])
    for dx in (-0.22, 0.22):
        p.add(box(0.07, 0.07, 0.42, at(ax + dx, 1.075, fz), bevel=0.008), HEAVY)
    for dz in (-0.14, 0.14):
        p.add(box(0.5, 0.06, 0.07, at(ax, 1.07, fz + dz), bevel=0.008), HEAVY)
    p.add(box(0.08, 0.02, 0.08, at(ax, 1.1, fz), bevel=0.0, segs=1), WELD)  # the seam under the torch
    p.add(box(0.2, 0.012, 0.02, at(ax - 0.07, 1.105, fz + 0.14), bevel=0.0, segs=1), M["ember"])  # a fresh weld cooling down
    # feed conveyor out of a slot in the left wall onto the fixture
    cz = fz
    cx0, cx1 = bx0 + 0.02, ax - 0.42
    p.add(box(0.06, 0.36, 0.62, at(bx0 + 0.03, 1.05, cz), bevel=0.01), M["gunmetal"])
    p.add(box(0.02, 0.26, 0.5, at(bx0 + 0.065, 1.07, cz), bevel=0.0, segs=1), M["glossy"])
    p.add(box(0.02, 0.03, 0.54, at(bx0 + 0.07, 1.22, cz), bevel=0.0, segs=1), M["amber"])
    p.add(box(cx1 - cx0, 0.1, 0.46, at((cx0 + cx1) / 2, 0.93, cz), bevel=0.012), M["gunmetal"])
    p.add(box(cx1 - cx0 - 0.04, 0.02, 0.38, at((cx0 + cx1) / 2, 0.985, cz), bevel=0.0, segs=1), M["rubber"])
    p.add(box(0.06, 0.92 - FLOOR, 0.3, at(cx0 + 0.25, (FLOOR + 0.88) / 2, cz), bevel=0.01), M["steel"])
    p.add(box(0.14, 0.1, 0.12, at((cx0 + cx1) / 2 + 0.05, 1.04, cz), bevel=0.01), M["copper"])  # a part riding in
    # cabinets in the back corners, out of the arm's reach
    for x, s in ((bx0 + 0.27, 1), (bx1 - 0.27, -1)):
        p.add(box(0.44, 1.7, 0.36, at(x, FLOOR + 0.85, bz0 + 0.21), bevel=0.02), M["housing"])
        p.add(box(0.36, 0.5, 0.02, at(x, 1.65, bz0 + 0.395), bevel=0.0, segs=1), M["glossy"])
        for k in range(4):
            p.add(box(0.05, 0.03, 0.02, at(x - 0.12 + k * 0.08, 1.98, bz0 + 0.4), bevel=0.0, segs=1), (M["cyan"], M["amber"], VIOLET, M["cyan"])[k])
        for k in range(3):
            p.add(box(0.3, 0.015, 0.02, at(x, 0.85 + k * 0.18, bz0 + 0.4), bevel=0.0, segs=1), M["gunmetal"])
    # cable tray across the back wall, hoses down to the pedestal
    p.add(box(bx1 - bx0 - 0.1, 0.06, 0.2, at((bx0 + bx1) / 2, 2.75, bz0 + 0.12), bevel=0.01), M["steel"])
    rod(p, (ax - 0.25, 2.72, bz0 + 0.15), (ax - 0.25, FLOOR + 0.03, bz0 + 0.15), 0.035, M["rubber"], segs=8)
    rod(p, (ax - 0.25, FLOOR + 0.03, bz0 + 0.15), (ax - 0.1, FLOOR + 0.03, az - 0.42), 0.035, M["rubber"], segs=8)


def emblem(p, f, r):
    """The orbital emblem: a dark disc, a violet ring, a planet in the middle and a tilted cyan orbit."""
    p.add(cyl(r, r, 0.04, f @ at(0, 0, 0.0, rx=math.pi / 2), segs=32, bevel=0.008), M["dark"])
    p.add(lathe([(r * 0.86, -0.01), (r * 0.94, -0.01), (r * 0.94, 0.01), (r * 0.86, 0.01), (r * 0.86, -0.01)], f @ at(0, 0, 0.03, rx=math.pi / 2), 32), VIOLET)
    p.add(sphere(r * 0.3, f @ at(0, 0, 0.02), u=16, v=8), M["steel"])
    o = f @ at(0, 0, 0.03, rz=0.5) @ at(rx=math.pi / 2) @ at(s=(1.0, 1.0, 0.38))
    p.add(lathe([(r * 0.62, -0.008), (r * 0.68, -0.008), (r * 0.68, 0.008), (r * 0.62, 0.008), (r * 0.62, -0.008)], o, 32), M["cyan"])


def faces(p):
    x0, x1, z0, z1 = HALL
    # front (+Z) of the control block: display, buttons, the emblem, a hatch and the foot stripe
    bezel(p, SCREEN, 0.0, SCALE)
    for k in range(3):
        p.add(cyl(0.03, 0.03, 0.04, at(SCREEN[0] - 0.5 + k * 0.12, 1.3, z1 + 0.02, rx=math.pi / 2), segs=10), (M["amber"], M["cyan"], M["rubber"])[k])
    p.add(box(0.5, 0.36, 0.05, at(SCREEN[0] + 0.45, 1.2, z1 + 0.02), bevel=0.01), M["gunmetal"])  # keypad
    for i in range(3):
        for j in range(3):
            p.add(box(0.09, 0.06, 0.02, at(SCREEN[0] + 0.33 + i * 0.12, 1.11 + j * 0.09, z1 + 0.05), bevel=0.0, segs=1), M["dark"] if (i + j) % 3 else VIOLET)
    emblem(p, at(SCREEN[0], 2.95, z1 + 0.02), 0.42)
    p.add(box(2.1, 0.05, 0.05, at((x0 + BAY[0]) / 2, 2.4, z1 + 0.02), bevel=0.008), M["gunmetal"])
    n = 12
    for k in range(n):
        w = (BAY[0] - x0 - 0.2) / n
        p.add(box(w * 0.98, 0.12, 0.012, at(x0 + 0.1 + (k + 0.5) * w, FLOOR + 0.3, z1 + 0.003), bevel=0.0, segs=1), M["hazard"] if k % 2 == 0 else M["dark"])
    # -X side: the three input mouths with amber lamps, pedestals under them, seams and high louvers
    for port in IN_PORTS:
        mouth(p, port, -math.pi / 2, -port[0] + x0 + 0.04, SCALE, "in", w=0.62, h=0.48)
        p.add(box(0.05, 0.08, 0.5, at(x0 - 0.02, 1.42, port[2]), bevel=0.01), M["amber"])
        p.add(box(0.3, 0.32, 0.5, at(-3.2, 0.46, port[2]), bevel=0.02), M["gunmetal"])
    for z in (-0.8, 0.8):
        p.add(box(0.05, 1.3, 0.05, at(x0 - 0.01, FLOOR + 0.25 + 0.65, z), bevel=0.008), M["gunmetal"])
    for sx, zc, length in ((-1, 0.0, 3.4), (1, -1.2, 1.4)):
        xf = (x0 if sx < 0 else x1) + sx * 0.01
        p.add(box(0.04, 0.9, length, at(xf, 2.75, zc), bevel=0.006), M["dark"])
        for j in range(6):
            p.add(box(0.1, 0.03, length - 0.06, at(xf + sx * 0.03, 2.38 + j * 0.15, zc, rz=sx * 0.6), bevel=0.0, segs=1), M["gunmetal"])
    # +X side: the product chute with its cyan lamp and lip, a pedestal under it
    mouth(p, OUT_PORTS[0], math.pi / 2, OUT_PORTS[0][0] - x1 + 0.04, SCALE, "out", w=0.6, h=0.44)
    p.add(box(0.05, 0.08, 0.5, at(x1 + 0.02, 1.42, 0), bevel=0.01), M["cyan"])
    p.add(box(0.3, 0.32, 0.5, at(3.2, 0.46, 0), bevel=0.02), M["gunmetal"])
    p.add(box(0.05, 2.2, 0.05, at(x1 + 0.01, FLOOR + 1.6, 1.0), bevel=0.008), M["gunmetal"])
    # back (-Z): a roll-up loading door in a striped frame, a vent and two pipes up to the roof
    dx, dw, dh = 0.7, 1.9, 2.5
    p.add(box(dw + 0.3, dh + 0.18, 0.08, at(dx, FLOOR + (dh + 0.18) / 2, z0 - 0.02), bevel=0.012), HEAVY)
    p.add(box(dw, dh, 0.04, at(dx, FLOOR + dh / 2, z0 - 0.06), bevel=0.0, segs=1), M["gunmetal"])
    for k in range(int(dh / 0.12)):
        p.add(box(dw - 0.04, 0.025, 0.03, at(dx, FLOOR + 0.08 + k * 0.12, z0 - 0.085), bevel=0.0, segs=1), M["dark"])
    for s in (-1, 1):
        for k in range(8):
            p.add(box(0.12, dh / 8 * 0.98, 0.02, at(dx + s * (dw / 2 + 0.08), FLOOR + (k + 0.5) * dh / 8, z0 - 0.07), bevel=0.0, segs=1),
                  M["hazard"] if k % 2 == 0 else M["dark"])
    p.add(box(dw + 0.4, 0.34, 0.3, at(dx, FLOOR + dh + 0.3, z0 - 0.15), bevel=0.03), M["housing"])  # the shutter's drum
    p.add(box(0.6, 0.05, 0.03, at(dx - 0.6, FLOOR + dh + 0.3, z0 - 0.305), bevel=0.0, segs=1), VIOLET)
    p.add(box(1.4, 1.0, 0.06, at(-1.65, 2.0, z0 - 0.01), bevel=0.015), M["gunmetal"])
    for k in range(6):
        p.add(box(1.25, 0.05, 0.08, at(-1.65, 1.62 + k * 0.15, z0 - 0.04, rx=-0.5), bevel=0.0, segs=1), M["dark"])
    for x in (-2.3, -2.05):
        p.add(cyl(0.07, 0.07, WALL - FLOOR + 0.1, at(x, (FLOOR + WALL) / 2 + 0.1, z0 - 0.13), segs=12), M["copper"])
        for y in (1.0, 2.6, 3.6):
            p.add(box(0.2, 0.06, 0.16, at(x, y, z0 - 0.06), bevel=0.01), M["steel"])
    n = 20
    for k in range(n):  # foot stripe along the back, either side of the door
        w = (x1 - x0 - 0.2) / n
        x = x0 + 0.1 + (k + 0.5) * w
        if abs(x - dx) > dw / 2 + 0.25:
            p.add(box(w * 0.98, 0.12, 0.012, at(x, FLOOR + 0.3, z0 - 0.003), bevel=0.0, segs=1), M["hazard"] if k % 2 == 0 else M["dark"])


def roof(p):
    """Glazed clerestory, two extraction fans ducted into the violet-ringed stack, an air handler, the mast and the lamp."""
    mx0, mx1, mz0, mz1 = MONITOR
    cx, cz, w, d = (mx0 + mx1) / 2, (mz0 + mz1) / 2, mx1 - mx0, mz1 - mz0
    hm = 0.7
    p.add(box(w, hm, d, at(cx, ROOF + hm / 2, cz), bevel=0.03), M["paint"])
    p.add(box(w + 0.18, 0.12, d + 0.18, at(cx, ROOF + hm + 0.04, cz), bevel=0.02, taper=(0.86, 0.94)), M["gunmetal"])
    for sx in (-1, 1):  # glazing along both long sides
        xf = cx + sx * (w / 2 + 0.005)
        p.add(box(0.02, 0.36, d - 0.3, at(xf, ROOF + 0.4, cz), bevel=0.0, segs=1), M["cell"])
        for k in range(7):
            p.add(box(0.04, 0.42, 0.05, at(xf + sx * 0.01, ROOF + 0.4, mz0 + 0.15 + k * (d - 0.3) / 6), bevel=0.006), M["gunmetal"])
    # fans and their ducts
    sx_, top, sz_ = STACK
    fans = ((0.35, -1.45), (0.35, 0.4))
    yd = ROOF + 0.42
    for fx, fz in fans:
        p.add(box(0.95, 0.34, 0.95, at(fx, ROOF + 0.17, fz), bevel=0.03), M["housing"])
        p.add(cyl(0.4, 0.4, 0.2, at(fx, ROOF + 0.44, fz), segs=28, bevel=0.015), M["gunmetal"])
        p.add(cyl(0.34, 0.34, 0.02, at(fx, ROOF + 0.545, fz), segs=28, bevel=0.0), M["dark"])
        for k in range(5):
            a = k * math.tau / 5
            p.add(box(0.28, 0.015, 0.09, at(fx + math.cos(a) * 0.17, ROOF + 0.56, fz - math.sin(a) * 0.17, ry=a, rx=0.4), bevel=0.0, segs=1), M["steel"])
        p.add(cyl(0.07, 0.07, 0.05, at(fx, ROOF + 0.575, fz), segs=14, bevel=0.0), M["steel"])
        for k in range(2):  # grille bars
            p.add(box(0.72, 0.02, 0.025, at(fx, ROOF + 0.59, fz, ry=k * math.pi / 2), bevel=0.0, segs=1), M["gunmetal"])
    duct = M["steel"]
    sr = 0.36
    beam(p, (0.82, yd, fans[0][1]), (sx_ - sr + 0.05, yd, fans[0][1]), 0.42, 0.42, duct, 0.02)
    beam(p, (0.82, yd, fans[1][1]), (sx_ + 0.21, yd, fans[1][1]), 0.42, 0.42, duct, 0.02)
    beam(p, (sx_, yd, fans[1][1] - 0.21), (sx_, yd, sz_ + sr - 0.05), 0.42, 0.42, duct, 0.02)
    for x in (1.05, 1.45):
        p.add(box(0.06, 0.5, 0.5, at(x, yd, fans[0][1]), bevel=0.008), M["gunmetal"])
        p.add(box(0.06, 0.5, 0.5, at(x, yd, fans[1][1]), bevel=0.008), M["gunmetal"])
    for z in (-0.35, 0.15):
        p.add(box(0.5, 0.5, 0.06, at(sx_, yd, z), bevel=0.008), M["gunmetal"])
    for x, z in ((1.3, fans[1][1]), (sx_, -0.4)):  # duct stands
        p.add(box(0.32, yd - 0.21 - ROOF, 0.08, at(x, ROOF + (yd - 0.21 - ROOF) / 2, z), bevel=0.008), M["gunmetal"])
    # the stack
    p.add(cyl(0.48, 0.5, 0.22, at(sx_, ROOF + 0.11, sz_), segs=24, bevel=0.02), M["gunmetal"])
    p.add(cyl(sr, 0.3, top - ROOF - 0.2, at(sx_, (ROOF + top - 0.2) / 2, sz_), segs=24, bevel=0.01), M["gunmetal"])
    for y in (4.95, 5.55):
        p.add(cyl(sr - 0.025, sr - 0.025, 0.07, at(sx_, y, sz_), segs=24, bevel=0.008), M["copper"])
    for y in (5.25, 5.85):
        r = sr - 0.012 - (y - ROOF) * 0.06 / (top - ROOF)
        p.add(cyl(r + 0.012, r + 0.012, 0.06, at(sx_, y, sz_), segs=24, bevel=0.0), VIOLET)
    p.add(lathe([(0.29, top - 0.24), (0.35, top - 0.08), (0.35, top), (0.27, top), (0.0, top - 0.25)], at(sx_, 0, sz_), 24), M["steel"])
    # air handler over the bay's front
    ax_, az_ = 1.25, 1.35
    p.add(box(1.4, 0.55, 0.85, at(ax_, ROOF + 0.275, az_), bevel=0.03), M["paint"])
    p.add(box(1.44, 0.06, 0.89, at(ax_, ROOF + 0.55, az_), bevel=0.012), M["gunmetal"])
    for k in range(6):
        p.add(box(0.03, 0.4, 0.02, at(ax_ - 0.55 + k * 0.22, ROOF + 0.27, az_ + 0.43), bevel=0.0, segs=1), M["gunmetal"])
    p.add(cyl(0.24, 0.24, 0.06, at(ax_ + 0.3, ROOF + 0.6, az_), segs=24, bevel=0.008), M["gunmetal"])
    p.add(cyl(0.2, 0.2, 0.02, at(ax_ + 0.3, ROOF + 0.635, az_), segs=24, bevel=0.0), M["dark"])
    p.add(box(0.5, 0.04, 0.03, at(ax_ - 0.3, ROOF + 0.4, az_ + 0.44), bevel=0.0, segs=1), M["cyan"])
    # cable mast and lamp
    h = PORT[1] - 0.26 - ROOF
    p.add(cyl(0.06, 0.07, h, at(PORT[0], ROOF + h / 2, PORT[2]), segs=10), M["gunmetal"])
    p.add(box(0.3, 0.06, 0.3, at(PORT[0], ROOF + 0.03, PORT[2]), bevel=0.01), M["steel"])
    insulator(p, PORT[0], PORT[1], PORT[2])
    p.add(cyl(0.085, 0.085, 0.05, at(LAMP[0], LAMP[1] - 0.025, LAMP[2]), segs=14, bevel=0.006), M["gunmetal"])


def body():
    p = Part()
    pad(p)
    hall(p)
    portal(p)
    bay(p)
    faces(p)
    roof(p)
    return p.build("manufacturer_body", 0.5, rays=16, scale=SCALE)


def arm():
    """The six-axis arm around its own origin (base pivot, turning about Y), reaching toward +Z at rest: turntable,
    waist, shoulder, upper arm, elbow, forearm and a welding torch with a glowing tip."""
    p = Part()
    p.add(cyl(0.34, 0.34, 0.08, at(0, 0.04, 0), segs=28, bevel=0.012), M["gunmetal"])
    n = 16
    for k in range(n):  # striped skirt on the turntable
        a = (k + 0.5) * math.tau / n
        p.add(box(math.tau * 0.345 / n * 0.95, 0.04, 0.012, at(math.sin(a) * 0.345, 0.04, math.cos(a) * 0.345, ry=a), bevel=0.0, segs=1),
              M["hazard"] if k % 2 == 0 else M["dark"])
    p.add(cyl(0.28, 0.24, 0.34, at(0, 0.25, 0), segs=24, bevel=0.02), ROBOT)
    p.add(cyl(0.285, 0.285, 0.03, at(0, 0.14, 0), segs=24, bevel=0.0), VIOLET)
    s, e, w = Vector((0, 0.56, -0.02)), Vector((0, 1.62, 0.3)), Vector((0, 1.32, 0.96))
    p.add(box(0.46, 0.3, 0.34, at(0, 0.5, -0.02), bevel=0.04), ROBOT)  # shoulder housing
    p.add(cyl(0.19, 0.19, 0.56, at(*s, rz=math.pi / 2), segs=22, bevel=0.015), M["gunmetal"])
    for sx in (-1, 1):
        p.add(cyl(0.12, 0.12, 0.02, at(s.x + sx * 0.285, s.y, s.z, rz=math.pi / 2), segs=18, bevel=0.0), M["cyan"])
    beam(p, s, e, 0.24, 0.26, ROBOT, 0.035)
    p.add(cyl(0.15, 0.15, 0.4, at(*e, rz=math.pi / 2), segs=20, bevel=0.012), M["gunmetal"])
    for sx in (-1, 1):
        p.add(cyl(0.09, 0.09, 0.02, at(e.x + sx * 0.205, e.y, e.z, rz=math.pi / 2), segs=16, bevel=0.0), M["cyan"])
    beam(p, e, w, 0.18, 0.2, ROBOT, 0.03)
    p.add(box(0.2, 0.22, 0.26, at(*(e.lerp(w, 0.22)), rx=-0.42), bevel=0.03), ROBOT)  # forearm motor
    # hoses along the arm
    rod(p, (0.15, 0.62, -0.1), (0.15, 1.58, 0.2), 0.03, M["rubber"], segs=8)
    rod(p, (0.15, 1.58, 0.2), (0.12, 1.42, 0.82), 0.03, M["rubber"], segs=8)
    # wrist and torch, pointing down onto the fixture
    p.add(cyl(0.1, 0.1, 0.26, at(*w, rz=math.pi / 2), segs=16, bevel=0.01), M["gunmetal"])
    p.add(cyl(0.075, 0.075, 0.2, at(w.x, w.y - 0.15, w.z), segs=16, bevel=0.01), M["steel"])
    p.add(cyl(0.08, 0.08, 0.03, at(w.x, w.y - 0.2, w.z), segs=16, bevel=0.0), M["cyan"])
    p.add(cyl(0.06, 0.02, 0.14, at(w.x, w.y - 0.32, w.z), segs=14, bevel=0.005), M["copper"])
    p.add(sphere(0.026, at(w.x, w.y - 0.4, w.z), u=10, v=6), WELD)
    return p.build("manufacturer_arm", 0.12, rays=10, scale=SCALE)


def lamp():
    p = Part()
    p.add(lathe([(0.075, 0.0), (0.075, 0.04), (0.06, 0.095), (0.0, 0.12)], at(*LAMP), 14, cap=True), M["white"])
    return p.build("manufacturer_lamp", 0, scale=SCALE)


def build_all():
    return [body(), arm(), lamp(), display("manufacturer_screen", SCREEN, 0.0, SCALE)]
