"""Copper ore and ingot, steel beam and circuit board (the items of the copper and
assembler milestone), the water pipe and the Mk2 belt roll, in the same format and conventions as models.py (origin at
the bottom center, long side along +Z, a few hundred triangles each)."""

import math
import random

from kit import Part, at, box, cyl, hull, mat
from models import blob

BASALT = mat("#25292a", rough=0.8, metal=0.1)
MALACHITE = mat("#2fd394", glow=0.35, rough=0.3)
MALACHITE_DEEP = mat("#138a5e", glow=0.08, rough=0.4)
NATIVE_CU = mat("#e0844a", glow=0.25, rough=0.25, metal=1.0)
COPPER = mat("#e37e4a", rough=0.26, metal=1.0)
COPPER_DARK = mat("#93492a", rough=0.4, metal=0.9)
BEAM = mat("#7d8ea3", rough=0.34, metal=0.95)
BEAM_DARK = mat("#4c5866", rough=0.45, metal=0.85)
BOARD = mat("#178a4e", rough=0.55, metal=0.05)
TRACE = mat("#e6b84a", glow=0.15, rough=0.3, metal=1.0)
CHIP = mat("#15171b", rough=0.3, metal=0.4)
LED = mat("#4ad98b", glow=1.4, rough=0.2)
PIPE = mat("#a3acb7", rough=0.3, metal=0.95)
WATER = mat("#4da6e8", glow=0.5, rough=0.3, metal=0.3)
TITANIUM = mat("#c9d3dc", rough=0.22, metal=1.0)
BAND = mat("#16191f", rough=0.6, metal=0.1)
NEON = mat("#6ce8ff", glow=1.2, rough=0.25)
VIOLET = mat("#b48cff", glow=1.0, rough=0.25)


def copper_ore():
    """A lump of near-black basalt with malachite crusts and squat green crystals, flecks of native copper."""
    rng = random.Random(41)
    p = Part().add(hull(blob(rng, 0.17, 0.1, 0.15, 18), at()), BASALT)
    for x, z, sx, sz in ((0.05, 0.03, 0.12, 0.1), (-0.07, -0.04, 0.09, 0.08)):  # botryoidal crusts
        crust = blob(rng, sx / 2, 0.04, sz / 2, 10, jitter=0.15, y0=0.15)
        p.add(hull([(px + x, py, pz + z) for px, py, pz in crust], at()), MALACHITE_DEEP)
    crystals = ((0.02, 0.04, 0.3, 0.8, 0.12), (-0.05, -0.02, 0.5, 2.6, 0.1), (0.08, -0.05, 0.55, 4.4, 0.09), (-0.01, 0.08, 0.45, 5.6, 0.08), (-0.09, 0.05, 0.6, 3.5, 0.07))
    for x, z, tilt, yaw, h in crystals:
        p.add(cyl(0.04, 0.012, h, at(x, 0.17 + h / 2 - 0.03, z, rx=tilt, ry=yaw), segs=5), MALACHITE)
    for x, y, z in ((0.12, 0.08, 0.02), (-0.1, 0.1, 0.07), (0.03, 0.05, -0.12)):
        p.add(box(0.03, 0.02, 0.026, at(x, y, z, rx=0.4, ry=x * 9), bevel=0.004), NATIVE_CU)
    return p.build("item_copper_ore", 0.06, rays=12)


def copper_ingot():
    """A beveled trapezoid bar of bright copper, a stamped recess and a darker oxidized skirt."""
    p = Part()
    p.add(box(0.17, 0.085, 0.36, at(0, 0.0425, 0), bevel=0.014, taper=(0.72, 0.86)), COPPER)
    p.add(box(0.08, 0.006, 0.18, at(0, 0.0855, 0), bevel=0.002), COPPER_DARK)
    p.add(box(0.03, 0.008, 0.03, at(0, 0.09, 0), bevel=0.003), COPPER)  # the stamp itself
    for s in (-1, 1):
        p.add(box(0.004, 0.022, 0.3, at(s * 0.081, 0.018, 0, rz=s * 0.18), bevel=0.0), COPPER_DARK)
    return p.build("item_copper_ingot", 0.04, rays=12)


def steel_beam():
    """A short H-section beam lying on a flange, with bolt holes and a stamped mark."""
    p = Part()
    w, t, length, web = 0.2, 0.022, 0.42, 0.16
    for y in (t / 2, web + t * 1.5):  # bottom and top flanges
        p.add(box(w, t, length, at(0, y, 0), bevel=0.004), BEAM)
    p.add(box(0.02, web, length, at(0, t + web / 2, 0), bevel=0.003), BEAM_DARK)
    for z in (-0.16, 0.16):  # bolt holes, end plates
        for x in (-0.06, 0.06):
            p.add(cyl(0.012, 0.012, 0.004, at(x, web + t * 2 + 0.001, z), segs=8, bevel=0.0), BEAM_DARK)
    p.add(box(0.06, 0.004, 0.1, at(0, web + t * 2 + 0.001, 0), bevel=0.0, segs=1), BEAM_DARK)
    return p.build("item_steel_beam", 0.04, rays=12)


def circuit():
    """A green board on four standoffs: gold traces, a dark chip, two small ones and a status LED."""
    p = Part()
    y = 0.03
    for x in (-0.11, 0.11):
        for z in (-0.15, 0.15):
            p.add(cyl(0.01, 0.01, y, at(x, y / 2, z), segs=6, bevel=0.0), TRACE)
    p.add(box(0.26, 0.012, 0.36, at(0, y + 0.006, 0), bevel=0.003), BOARD)
    top = y + 0.012
    for x, z, sx, sz in ((-0.075, 0, 0.012, 0.3), (0.075, 0, 0.012, 0.3), (0, 0.11, 0.17, 0.012), (0, -0.11, 0.17, 0.012), (0.03, 0.05, 0.08, 0.008)):
        p.add(box(sx, 0.002, sz, at(x, top + 0.001, z), bevel=0.0, segs=1), TRACE)
    p.add(box(0.1, 0.016, 0.1, at(0, top + 0.008, -0.01), bevel=0.003), CHIP)
    for k in range(5):  # chip pins
        for s in (-1, 1):
            p.add(box(0.008, 0.004, 0.014, at(-0.036 + k * 0.018, top + 0.002, -0.01 + s * 0.057), bevel=0.0, segs=1), TRACE)
    for x, z in ((0.07, 0.13), (-0.07, -0.13)):
        p.add(box(0.04, 0.012, 0.03, at(x, top + 0.006, z), bevel=0.002), CHIP)
    p.add(cyl(0.012, 0.012, 0.012, at(0.09, top + 0.006, -0.14), segs=10, bevel=0.002), LED)
    return p.build("item_circuit", 0.04, rays=12)


def pipe():
    """A length of steel pipe lying along +Z, a flange at each end and a blue band in the middle."""
    p = Part()
    r, length = 0.055, 0.42
    p.add(cyl(r, r, length, at(0, r + 0.02, 0, rx=math.pi / 2), segs=16, bevel=0.003), PIPE)
    for z in (-length / 2, length / 2):
        p.add(cyl(r + 0.02, r + 0.02, 0.03, at(0, r + 0.02, z, rx=math.pi / 2), segs=16, bevel=0.004), PIPE)
    p.add(cyl(r + 0.005, r + 0.005, 0.05, at(0, r + 0.02, 0, rx=math.pi / 2), segs=16, bevel=0.0), WATER)
    return p.build("item_pipe", 0.04, rays=12)


def belt2():
    """A roll of Mk2 belt: dark band between titanium flanges, its loose end run out flat with cyan and violet chevrons."""
    p = Part()
    r = 0.12
    p.add(cyl(r, r, 0.3, at(0, r, -0.06, rz=math.pi / 2), segs=20, bevel=0.006), BAND)
    for x in (-0.158, 0.158):
        p.add(cyl(r + 0.012, r + 0.012, 0.016, at(x, r, -0.06, rz=math.pi / 2), segs=20, bevel=0.003), TITANIUM)
        p.add(cyl(r * 0.5, r * 0.5, 0.02, at(x * 1.04, r, -0.06, rz=math.pi / 2), segs=14, bevel=0.0), NEON)
    p.add(box(0.3, 0.014, 0.3, at(0, 0.007, 0.08), bevel=0.003), BAND)
    for s in (-1, 1):  # titanium rails along the flat end
        p.add(box(0.02, 0.02, 0.3, at(s * 0.155, 0.01, 0.08), bevel=0.003), TITANIUM)
    for i in range(3):
        z = 0.08 + i * 0.07
        for s in (-1, 1):
            p.add(box(0.12, 0.004, 0.02, at(s * 0.05, 0.016, z, ry=s * 0.6), bevel=0.0), NEON if i % 2 == 0 else VIOLET)
    return p.build("item_belt2", 0.04, rays=12)


def build_all():
    return [copper_ore(), copper_ingot(), steel_beam(), circuit(), pipe(), belt2()]
