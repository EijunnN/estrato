"""The items that ride belts and show in the wrist computer, at game size.

Each is one mesh in the suit/machine format (vertex color + _tint/_glow/_rough/_metal),
origin at the bottom center, long side along +Z (the way a belt carries it), a few
hundred triangles so a belt full of them stays cheap.
"""

import math
import random

from kit import Part, at, box, cyl, hull, lathe, mat

ROCK = mat("#3b2d29", rough=0.78, metal=0.15)
MOLTEN = mat("#ff7a26", glow=1.4, rough=0.4)
ANTHRACITE = mat("#16181c", rough=0.16, metal=0.35)
ANTHRACITE_EDGE = mat("#2b2f36", rough=0.12, metal=0.45)
FERRITE = mat("#c08a5e", rough=0.3, metal=1.0)
FERRITE_DARK = mat("#6e4a33", rough=0.45, metal=0.9)
BARK = mat("#5a3a22", rough=0.92)
HEARTWOOD = mat("#c99a62", rough=0.8)
TWINE = mat("#a8895a", rough=0.85)
COPPER = mat("#c8743c", rough=0.3, metal=1.0)
STEEL = mat("#3d4249", rough=0.36, metal=0.8)
RUBBER = mat("#1c1e23", rough=0.7)
AMBER = mat("#d9a441", glow=0.35, rough=0.4)


def blob(rng, rx, ry, rz, n, jitter=0.25, y0=0.0):
    """Points on a jittered ellipsoid resting on y = y0 (for hull)."""
    pts = []
    for _ in range(n):
        u, v = rng.uniform(-1, 1), rng.uniform(0, math.tau)
        k = 1 + rng.uniform(-jitter, jitter)
        s = math.sqrt(1 - u * u)
        pts.append((s * math.cos(v) * rx * k, y0 + ry + u * ry * k, s * math.sin(v) * rz * k))
    lo = min(p[1] for p in pts)
    return [(x, y - lo + y0, z) for x, y, z in pts]


def band(r, w, m):
    """A thin flat ring of twine, radius `r`, around the Z axis."""
    t = 0.006
    return lathe([(r, -w / 2), (r + t, -w / 2), (r + t, w / 2), (r, w / 2), (r, -w / 2)], m, segs=18)


def ferrite_ore():
    """A faceted lump of dark rock with orange crystals glowing out of it."""
    rng = random.Random(11)
    p = Part().add(hull(blob(rng, 0.17, 0.1, 0.15, 18), at()), ROCK)
    for x, z, tilt, yaw, h in ((0.03, 0.02, 0.35, 0.4, 0.12), (-0.06, -0.03, 0.55, 2.3, 0.09), (0.07, -0.06, 0.6, 4.1, 0.08), (-0.02, 0.07, 0.5, 5.2, 0.07)):
        p.add(cyl(0.028, 0.0, h, at(x, 0.15 + h / 2 - 0.02, z, rx=tilt, ry=yaw), segs=6), MOLTEN)
    p.add(cyl(0.02, 0.02, 0.04, at(0.1, 0.09, 0.05, rz=1.2), segs=6), MOLTEN)
    return p.build("item_ferrite_ore", 0.06, rays=12)


def coal():
    """A fractured block of glossy black anthracite with a couple of chips."""
    rng = random.Random(23)
    corners = [(sx * 0.15, sy, sz * 0.13) for sx in (-1, 1) for sy in (0.0, 0.2) for sz in (-1, 1)]
    pts = [(x + rng.uniform(-0.045, 0.045), max(0.0, y + rng.uniform(-0.05, 0.03)), z + rng.uniform(-0.045, 0.045)) for x, y, z in corners]
    pts += [(rng.uniform(-0.12, 0.12), 0.21 + rng.uniform(0, 0.04), rng.uniform(-0.1, 0.1)) for _ in range(4)]
    # extra points just inside the faces: smaller fracture facets
    pts += [(rng.choice((-1, 1)) * 0.17, rng.uniform(0.03, 0.17), rng.uniform(-0.1, 0.1)) for _ in range(4)]
    pts += [(rng.uniform(-0.12, 0.12), rng.uniform(0.03, 0.17), rng.choice((-1, 1)) * 0.15) for _ in range(4)]
    p = Part().add(hull(pts, at(), bevel=0.005), ANTHRACITE)
    for x, z, r in ((0.15, 0.1, 0.05), (-0.13, -0.11, 0.04)):
        chip = [(x + rng.uniform(-r, r), rng.uniform(0, r * 1.3), z + rng.uniform(-r, r)) for _ in range(8)]
        p.add(hull(chip, at(), bevel=0.003), ANTHRACITE_EDGE)
    return p.build("item_coal", 0.05, rays=12, scale=(0.8, 0.8, 0.8))


def ferrite_ingot():
    """A cast trapezoid bar with beveled edges, a stamped recess and two ribs."""
    p = Part()
    p.add(box(0.17, 0.085, 0.36, at(0, 0.0425, 0), bevel=0.012, taper=(0.72, 0.86)), FERRITE)
    p.add(box(0.07, 0.006, 0.17, at(0, 0.0855, 0), bevel=0.002), FERRITE_DARK)  # stamped recess
    for z in (-0.13, 0.13):
        p.add(box(0.1, 0.008, 0.012, at(0, 0.087, z), bevel=0.002), FERRITE)
    for s in (-1, 1):  # pour marks on the long faces
        p.add(box(0.004, 0.03, 0.22, at(s * 0.078, 0.04, 0, rz=s * 0.18), bevel=0.0), FERRITE_DARK)
    return p.build("item_ferrite_ingot", 0.04, rays=12)


def logs():
    """Three cut logs, two below and one on top, the cut ends showing light heartwood."""
    p = Part()
    for x, y, r in ((-0.07, 0.068, 0.068), (0.07, 0.068, 0.068), (0.0, 0.18, 0.062)):
        p.add(cyl(r, r, 0.42, at(x, y, 0, rx=math.pi / 2), segs=10, bevel=0.006), BARK)
        for z in (-0.211, 0.211):
            p.add(cyl(r * 0.86, r * 0.86, 0.006, at(x, y, z, rx=math.pi / 2), segs=10, bevel=0.0), HEARTWOOD)
    return p.build("item_logs", 0.05, rays=12)


def branches():
    """A bundle of thin crooked sticks with a few twigs, tied in the middle."""
    rng = random.Random(7)
    p = Part()
    for i in range(6):
        x = (i % 3 - 1) * 0.035 + rng.uniform(-0.01, 0.01)
        y = 0.02 + (i // 3) * 0.035
        p.add(cyl(0.016, 0.011, 0.46, at(x, y, 0, rx=math.pi / 2 + rng.uniform(-0.06, 0.06), ry=rng.uniform(-0.12, 0.12)), segs=6, bevel=0.0), BARK)
    for z, side in ((0.12, 1), (-0.15, -1), (0.04, -1)):
        p.add(cyl(0.008, 0.004, 0.12, at(side * 0.07, 0.06, z, rx=math.pi / 2, ry=side * 0.7), segs=5, bevel=0.0), BARK)
    p.add(band(0.062, 0.026, at(0, 0.035, 0, rx=math.pi / 2)), TWINE)
    return p.build("item_branches", 0.04, rays=12)


def cable():
    """A reel lying on its rim (axis across the belt): steel flanges, copper turns."""
    p = Part()
    r, y = 0.14, 0.14
    for x in (-0.1, 0.1):
        p.add(cyl(r, r, 0.016, at(x, y, 0, rz=math.pi / 2), segs=20, bevel=0.003), STEEL)
    p.add(cyl(0.035, 0.035, 0.24, at(0, y, 0, rz=math.pi / 2), segs=10), STEEL)
    p.add(cyl(0.105, 0.105, 0.18, at(0, y, 0, rz=math.pi / 2), segs=20, bevel=0.004), COPPER)
    for i in range(5):
        p.add(cyl(0.108, 0.108, 0.006, at(-0.072 + i * 0.036, y, 0, rz=math.pi / 2), segs=20, bevel=0.0), STEEL)
    return p.build("item_cable", 0.04, rays=12)


def belt():
    """A roll of conveyor belt with its loose end run out flat, chevrons on it."""
    p = Part()
    r = 0.12
    p.add(cyl(r, r, 0.3, at(0, r, -0.06, rz=math.pi / 2), segs=20, bevel=0.006), RUBBER)
    for x in (-0.151, 0.151):
        p.add(cyl(r * 0.55, r * 0.55, 0.004, at(x, r, -0.06, rz=math.pi / 2), segs=16, bevel=0.0), STEEL)
    p.add(box(0.3, 0.014, 0.3, at(0, 0.007, 0.08), bevel=0.003), RUBBER)
    for i in range(3):
        z = 0.08 + i * 0.07
        for s in (-1, 1):
            p.add(box(0.12, 0.004, 0.02, at(s * 0.05, 0.016, z, ry=s * 0.6), bevel=0.0), AMBER)
    return p.build("item_belt", 0.04, rays=12)


def build_all():
    return [ferrite_ore(), coal(), ferrite_ingot(), logs(), branches(), cable(), belt()]
