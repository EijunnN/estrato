"""The refining and nuclear items: uranium ore, polymer and the fuel rod, in the same format and conventions as
models.py (origin at the bottom center, long side along +Z, a few hundred triangles each)."""

import math
import random

from kit import Part, at, box, cyl, hull, mat
from models import blob

PITCH = mat("#2a2d2b", rough=0.8, metal=0.15)  # pitchblende
URANIUM = mat("#5cff6a", glow=1.0, rough=0.18)
URANIUM_DIM = mat("#2f9e3c", glow=0.5, rough=0.3, metal=0.2)
POLY = mat("#e3f7f2", glow=0.12, rough=0.12)
POLY_TEAL = mat("#86e6d4", glow=0.22, rough=0.1)
POLY_STRAP = mat("#24363a", rough=0.6, metal=0.1)
CLAD = mat("#b8c0c8", rough=0.24, metal=1.0)
CAP = mat("#3d4249", rough=0.36, metal=0.8)
ROD_GLOW = mat("#5cff6a", glow=0.9, rough=0.2)


def uranium_ore():
    """A lump of near-black pitchblende with glowing green hexagonal crystals bursting out of it."""
    rng = random.Random(41)
    p = Part().add(hull(blob(rng, 0.16, 0.09, 0.15, 18), at()), PITCH)
    crystals = ((0.02, 0.01, 0.25, 0.5, 0.15, 0.034), (-0.07, -0.03, 0.6, 2.4, 0.12, 0.028), (0.08, -0.05, 0.55, 4.0, 0.1, 0.026),
                (-0.03, 0.07, 0.5, 5.3, 0.11, 0.026), (0.07, 0.06, 0.75, 1.2, 0.08, 0.022))
    for x, z, tilt, yaw, h, r in crystals:
        f = at(x, 0.1, z, ry=yaw) @ at(rx=tilt)
        p.add(cyl(r, r, h, f @ at(0, h / 2, 0), segs=6, bevel=0.0), URANIUM)
        p.add(cyl(r, 0.0, r * 1.6, f @ at(0, h + r * 0.8, 0), segs=6, bevel=0.0), URANIUM)
    for x, y, z in ((0.12, 0.06, 0.04), (-0.11, 0.07, -0.07), (0.02, 0.05, -0.13)):
        p.add(box(0.03, 0.014, 0.03, at(x, y, z, rx=0.5, ry=x * 8), bevel=0.003), URANIUM_DIM)
    return p.build("item_uranium_ore", 0.06, rays=12)


def polymer():
    """A stack of five pale white-teal polymer sheets, a little askew, strapped twice across."""
    rng = random.Random(5)
    p = Part()
    for i in range(5):
        y = 0.013 + i * 0.027
        p.add(box(0.3, 0.024, 0.38, at(rng.uniform(-0.01, 0.01), y, rng.uniform(-0.01, 0.01), ry=rng.uniform(-0.06, 0.06)), bevel=0.007),
              POLY if i % 2 == 0 else POLY_TEAL)
    for z in (-0.1, 0.1):
        p.add(box(0.316, 0.142, 0.028, at(0, 0.069, z), bevel=0.004), POLY_STRAP)
    p.add(box(0.08, 0.004, 0.05, at(0.06, 0.1405, 0.0), bevel=0.0, segs=1), POLY_TEAL)  # label
    return p.build("item_polymer", 0.04, rays=12)


def fuel_rod():
    """A nuclear fuel rod lying along Z: steel cladding, dark end caps with a nub, glowing green bands."""
    p = Part()
    r, length, y = 0.052, 0.4, 0.064
    p.add(cyl(r, r, length, at(0, y, 0, rx=math.pi / 2), segs=16, bevel=0.004), CLAD)
    for z in (-0.12, -0.04, 0.04, 0.12):
        p.add(cyl(r + 0.004, r + 0.004, 0.026, at(0, y, z, rx=math.pi / 2), segs=16, bevel=0.0), ROD_GLOW)
    for s in (-1, 1):
        p.add(cyl(0.064, 0.064, 0.045, at(0, y, s * (length / 2 + 0.012), rx=math.pi / 2), segs=16, bevel=0.008), CAP)
        p.add(cyl(0.03, 0.022, 0.03, at(0, y, s * (length / 2 + 0.048), rx=s * math.pi / 2), segs=12, bevel=0.003), CLAD)
    return p.build("item_fuel_rod", 0.04, rays=12)


def build_all():
    return [uranium_ore(), polymer(), fuel_rod()]
