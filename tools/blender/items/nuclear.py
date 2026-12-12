"""The reactor's by-products: nuclear waste, the plutonium rod and slag, in the same format and conventions as
models.py (origin at the bottom center, long side along +Z, a few hundred triangles each)."""

import math
import random

from kit import Part, at, box, cyl, flat, hull, mat
from mathutils import Vector
from models import blob

DRUM = mat("#e2b019", rough=0.5, metal=0.2)
BLACK = mat("#15161a", rough=0.55, metal=0.2)
CLAMP = mat("#a9afb8", rough=0.28, metal=1.0)
SEEP = mat("#a6ff3a", glow=1.2, rough=0.25)  # what seeps out at the lid's seam
GUN = mat("#2c3036", rough=0.32, metal=0.85)
CAP = mat("#1b1d21", rough=0.4, metal=0.8)
VIOLET = mat("#7d6bff", glow=1.2, rough=0.2)
CLINKER = mat("#1d1a1c", rough=0.8)
CLINKER_PALE = mat("#35302f", rough=0.9)
SPECK = mat("#c4622a", glow=0.22, rough=0.7)


def trefoil(p, f, r):
    """A small radiation sign in frame `f` (local +Z out of it): yellow disc, three black blades and a hub."""
    p.add(cyl(r, r, 0.006, f @ at(rx=math.pi / 2), segs=10, bevel=0.0), DRUM)
    p.add(cyl(r * 0.2, r * 0.2, 0.006, f @ at(0, 0, 0.003, rx=math.pi / 2), segs=6, bevel=0.0), BLACK)
    for c in (30, 150, 270):
        pts = [Vector((rr * math.cos(math.radians(c + d)), rr * math.sin(math.radians(c + d)), z)) for d in (-28, 0, 28) for rr in (0.3 * r, 0.88 * r) for z in (0.002, 0.006)]
        p.add(hull(pts, f), BLACK)


def nuclear_waste():
    """A squat yellow hazmat cask: two rolling hoops, a black band with trefoils, a steel clamp ring under the lid and
    a sickly green glow seeping out at the seam."""
    p = Part()
    r, h = 0.135, 0.27
    p.add(cyl(r, r, h, at(0, h / 2, 0), segs=14, bevel=0.0), DRUM)
    for y in (0.045, 0.215):
        p.add(cyl(r + 0.008, r + 0.008, 0.016, at(0, y, 0), segs=14, bevel=0.0), DRUM)
    p.add(cyl(r + 0.004, r + 0.004, 0.1, at(0, 0.13, 0), segs=14, bevel=0.0), BLACK)
    for a in (0.0, math.pi):
        trefoil(p, at(ry=a) @ at(0, 0.13, (r + 0.004) * math.cos(math.pi / 14) + 0.004), 0.043)
    p.add(cyl(r + 0.003, r + 0.003, 0.012, at(0, h + 0.004, 0), segs=14, bevel=0.0), SEEP)
    p.add(cyl(r + 0.012, r + 0.012, 0.022, at(0, h + 0.02, 0), segs=14, bevel=0.0), CLAMP)
    p.add(flat(box(0.03, 0.03, 0.05, at(0, h + 0.02, r + 0.02), bevel=0.0)), CLAMP)  # the clamp's bolt
    p.add(cyl(r - 0.012, r - 0.02, 0.03, at(0, h + 0.045, 0), segs=14, bevel=0.0), BLACK)  # lid
    p.add(cyl(0.03, 0.03, 0.014, at(0.05, h + 0.066, -0.02), segs=6, bevel=0.0), CLAMP)  # bung
    for a, d in ((0.5, 0.07), (2.4, 0.045), (4.3, 0.06)):  # drips below the seam
        p.add(flat(box(0.014, d, 0.006, at(ry=a) @ at(0, h - d / 2, r + 0.002), bevel=0.0)), SEEP)
    return p.build("item_nuclear_waste", 0.04, rays=12)


def plutonium_rod():
    """A plutonium rod lying along Z: dark gunmetal cladding, violet-blue glowing bands, heavy hexagonal end caps."""
    p = Part()
    r, length, y = 0.05, 0.36, 0.074
    p.add(cyl(r, r, length, at(0, y, 0, rx=math.pi / 2), segs=14, bevel=0.0), GUN)
    for z in (-0.13, -0.078, -0.026, 0.026, 0.078, 0.13):
        p.add(cyl(r + 0.004, r + 0.004, 0.018, at(0, y, z, rx=math.pi / 2), segs=14, bevel=0.0), VIOLET)
    for s in (-1, 1):
        p.add(flat(cyl(0.074, 0.074, 0.07, at(0, y, s * (length / 2 + 0.02), rx=math.pi / 2) @ at(ry=math.pi / 6), segs=6, bevel=0.0)), CAP)
        p.add(cyl(0.056, 0.056, 0.014, at(0, y, s * (length / 2 - 0.022), rx=math.pi / 2), segs=14, bevel=0.0), CLAMP)
        p.add(cyl(0.034, 0.024, 0.03, at(0, y, s * (length / 2 + 0.07), rx=s * math.pi / 2), segs=8, bevel=0.0), GUN)
        p.add(cyl(0.016, 0.016, 0.008, at(0, y, s * (length / 2 + 0.087), rx=math.pi / 2), segs=6, bevel=0.0), VIOLET)
    return p.build("item_plutonium_rod", 0.04, rays=12)


def slag():
    """A few fused lumps of dark glassy clinker, dull orange specks still showing in them."""
    rng = random.Random(77)
    p = Part()
    lumps = ((0.0, 0.0, 0.0, 0.13, 0.085, 0.16, CLINKER), (0.09, 0.0, 0.08, 0.09, 0.06, 0.1, CLINKER_PALE), (-0.08, 0.0, -0.1, 0.085, 0.05, 0.09, CLINKER),
             (-0.02, 0.1, 0.02, 0.075, 0.05, 0.085, CLINKER_PALE))
    for x, y, z, rx, ry, rz, m in lumps:
        pts = blob(rng, rx, ry, rz, 14, jitter=0.3)
        f = at(x, y, z, ry=rng.uniform(0, 3))
        p.add(hull(pts, f), m)
        for pt in rng.sample([q for q in pts if q[1] > ry * 0.8], 3):  # specks bedded in the lump's upper facets
            c = f @ (Vector(pt) * 0.93 + Vector((0, ry * 0.07, 0)))
            p.add(flat(box(0.017, 0.017, 0.017, at(c.x, c.y, c.z, rx=rng.uniform(0, 1), ry=rng.uniform(0, 3)), bevel=0.0)), SPECK)
    return p.build("item_slag", 0.05, rays=12)


def build_all():
    return [nuclear_waste(), plutonium_rod(), slag()]
