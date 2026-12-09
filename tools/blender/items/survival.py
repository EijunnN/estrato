"""Titanium ore and ingot, the R-7 respirator (the toxic-zones milestone), the power cell, the J-4 jetpack, the magnetic zipline and the cargo drone (drone_model.py), in the same format
and conventions as models.py (origin at the bottom center, a few hundred triangles each). The
respirator faces +Z, the way the wrist computer's camera looks at it."""

import math
import random

import drone_model

from kit import Part, at, box, cyl, hull, mat, sphere
from models import blob

SLATE = mat("#34323e", rough=0.75, metal=0.15)
TITANIUM = mat("#c9c6dc", glow=0.12, rough=0.14, metal=1.0)
TITANIUM_GLOW = mat("#a58cff", glow=0.9, rough=0.2, metal=0.6)
INGOT = mat("#d4d8f0", rough=0.2, metal=1.0)
INGOT_DARK = mat("#8f93ad", rough=0.3, metal=0.95)
ANODIZED = mat("#8a6cff", glow=0.25, rough=0.22, metal=1.0)
RUBBER = mat("#1d1f22", rough=0.8)
SHELL = mat("#3a3f45", rough=0.4, metal=0.5)
FILTER = mat("#5a5f3c", rough=0.6, metal=0.2)
FILTER_GLOW = mat("#6dffb0", glow=1.2, rough=0.25)
VISOR = mat("#2fe08a", glow=0.35, rough=0.05, metal=0.5)
STRAP = mat("#2b2e33", rough=0.92)


def titanium_ore():
    """A lump of dark slate split by long, thin three-sided blades of silver-violet metal."""
    rng = random.Random(73)
    p = Part().add(hull(blob(rng, 0.17, 0.09, 0.15, 18), at()), SLATE)
    blades = ((0.03, 0.02, 0.35, 0.4, 0.22), (-0.06, -0.03, 0.55, 2.2, 0.18), (0.08, -0.06, 0.6, 4.1, 0.15), (-0.02, 0.07, 0.5, 5.4, 0.16), (-0.1, 0.04, 0.7, 3.2, 0.12))
    for x, z, tilt, yaw, h in blades:
        p.add(cyl(0.028, 0.0, h, at(x, 0.15 + h / 2 - 0.03, z, rx=tilt, ry=yaw), segs=3, bevel=0.0), TITANIUM)
    for x, y, z in ((0.12, 0.07, 0.03), (-0.11, 0.08, -0.06)):
        p.add(box(0.03, 0.012, 0.03, at(x, y, z, rx=0.5, ry=x * 8), bevel=0.003), TITANIUM_GLOW)
    return p.build("item_titanium_ore", 0.06, rays=12)


def titanium_ingot():
    """A pale, hexagonal titanium bar with chamfered ends and a violet anodized band."""
    p = Part()
    r, length = 0.085, 0.38
    p.add(cyl(r, r, length, at(0, r * 0.87, 0, rx=math.pi / 2, ry=0.0), segs=6, bevel=0.01), INGOT)
    for z in (-length / 2 - 0.006, length / 2 + 0.006):
        p.add(cyl(r * 0.8, r * 0.8, 0.014, at(0, r * 0.87, z, rx=math.pi / 2), segs=6, bevel=0.003), INGOT_DARK)
    p.add(cyl(r + 0.003, r + 0.003, 0.05, at(0, r * 0.87, 0.06, rx=math.pi / 2), segs=6, bevel=0.0), ANODIZED)
    return p.build("item_titanium_ingot", 0.04, rays=12)


def respirator():
    """An industrial half-face mask: rubber seal, a shell with an exhale valve, twin filter
    cartridges with green rings, a green visor above and the head straps going back."""
    p = Part()
    cy = 0.13
    p.add(sphere(0.12, at(0, cy, 0.0, s=(1.0, 1.05, 0.8)), u=16, v=10), RUBBER)  # seal and face piece
    p.add(sphere(0.1, at(0, cy - 0.03, 0.04, s=(0.9, 0.8, 0.85)), u=14, v=8), SHELL)
    p.add(cyl(0.035, 0.04, 0.05, at(0, cy - 0.04, 0.12, rx=math.pi / 2), segs=14), SHELL)  # exhale valve
    for k in range(3):
        p.add(box(0.05, 0.004, 0.006, at(0, cy - 0.055 + k * 0.014, 0.147), bevel=0.0, segs=1), RUBBER)
    for s in (-1, 1):  # filter cartridges, angled out and forward
        ax = at(s * 0.12, cy - 0.04, 0.06, rz=s * math.pi / 2, ry=s * 0.55)
        p.add(cyl(0.05, 0.05, 0.09, ax, segs=16, bevel=0.004), FILTER)
        cap = at(s * (0.12 + 0.046 * math.cos(0.55)), cy - 0.04, 0.06 + 0.046 * math.sin(0.55), rz=s * math.pi / 2, ry=s * 0.55)
        p.add(cyl(0.052, 0.052, 0.012, cap, segs=16, bevel=0.002), FILTER_GLOW)
        p.add(box(0.012, 0.012, 0.16, at(s * 0.11, cy + 0.03, -0.1), bevel=0.003), STRAP)
    p.add(sphere(0.11, at(0, cy + 0.07, 0.045, s=(1.0, 0.36, 0.5)), u=16, v=8), VISOR)  # visor
    p.add(box(0.2, 0.014, 0.012, at(0, cy + 0.03, -0.18), bevel=0.003), STRAP)
    return p.build("item_respirator", 0.04, rays=12)


CELL_SHELL = mat("#2b3138", rough=0.35, metal=0.8)
CELL_GLOW = mat("#5cf0d0", glow=1.3, rough=0.2)
JET_PLATE = mat("#d8d3c6", rough=0.45, metal=0.2)
JET_ORANGE = mat("#ff9a4a", glow=0.15, rough=0.4, metal=0.3)
EMBER = mat("#ffb054", glow=1.2, rough=0.4)


def power_cell():
    """A sealed power cell lying along Z: a dark hexagonal canister, a glowing teal core seen through three
    windows, titanium end caps with contacts."""
    p = Part()
    r, length = 0.07, 0.3
    y = r * 0.87
    p.add(cyl(r, r, length, at(0, y, 0, rx=math.pi / 2), segs=6, bevel=0.008), CELL_SHELL)
    for z in (-0.08, 0.0, 0.08):
        p.add(cyl(r + 0.002, r + 0.002, 0.035, at(0, y, z, rx=math.pi / 2), segs=6, bevel=0.0), CELL_GLOW)
    for s in (-1, 1):
        p.add(cyl(r * 0.92, r * 0.92, 0.03, at(0, y, s * (length / 2 + 0.012), rx=math.pi / 2), segs=12, bevel=0.004), INGOT)
        p.add(cyl(0.02, 0.02, 0.02, at(0, y, s * (length / 2 + 0.03), rx=math.pi / 2), segs=10, bevel=0.003), TITANIUM)
    return p.build("item_power_cell", 0.04, rays=12)


def jetpack():
    """The J-4 jetpack standing up, its back plate toward -Z: carrier plate, twin thrusters with flared nozzles
    and orange bands, shoulder straps."""
    p = Part()
    p.add(box(0.2, 0.36, 0.05, at(0, 0.22, -0.04), bevel=0.015), SHELL)
    p.add(box(0.15, 0.2, 0.03, at(0, 0.25, -0.005), bevel=0.01), JET_PLATE)
    for x in (-0.11, 0.11):
        p.add(cyl(0.055, 0.055, 0.3, at(x, 0.24, 0.03), segs=18, bevel=0.012), JET_PLATE)
        p.add(sphere(0.055, at(x, 0.39, 0.03, s=(1, 0.6, 1)), u=16, v=8), JET_PLATE)
        for yy in (0.14, 0.3):
            p.add(cyl(0.058, 0.058, 0.02, at(x, yy, 0.03), segs=18, bevel=0.002), JET_ORANGE)
        p.add(cyl(0.05, 0.034, 0.07, at(x, 0.055, 0.03), segs=16, bevel=0.003), TITANIUM)
        p.add(cyl(0.04, 0.04, 0.008, at(x, 0.02, 0.03), segs=16, bevel=0.0), EMBER)
    for s in (-1, 1):
        p.add(box(0.035, 0.012, 0.16, at(s * 0.08, 0.4, -0.12), bevel=0.003), STRAP)
        p.add(box(0.035, 0.22, 0.012, at(s * 0.08, 0.26, -0.2), bevel=0.003), STRAP)
    return p.build("item_jetpack", 0.04, rays=12)


ZIP_COIL = mat("#5fe4ff", glow=1.3, rough=0.2)


def zipline():
    """The magnetic zipline standing up: a T handlebar with rubber grips, a stem up to a steel yoke that holds two
    grooved titanium pulleys (the cable runs over them, along Z) and the glowing magnet coil between them."""
    p = Part()
    p.add(cyl(0.016, 0.016, 0.34, at(0, 0.05, 0, rz=math.pi / 2), segs=12, bevel=0.003), SHELL)
    for s in (-1, 1):
        p.add(cyl(0.023, 0.023, 0.11, at(s * 0.12, 0.05, 0, rz=math.pi / 2), segs=14, bevel=0.005), RUBBER)
    p.add(box(0.05, 0.17, 0.04, at(0, 0.145, 0), bevel=0.01), SHELL)
    p.add(box(0.27, 0.05, 0.075, at(0, 0.245, 0), bevel=0.012), JET_PLATE)
    p.add(box(0.2, 0.012, 0.078, at(0, 0.262, 0), bevel=0.002), JET_ORANGE)
    for s in (-1, 1):
        p.add(box(0.03, 0.12, 0.08, at(s * 0.125, 0.31, 0), bevel=0.008), SHELL)
    for x in (-0.07, 0.07):
        p.add(cyl(0.03, 0.03, 0.05, at(x, 0.335, 0, rx=math.pi / 2), segs=16, bevel=0.0), INGOT_DARK)
        for z in (-0.02, 0.02):
            p.add(cyl(0.05, 0.05, 0.012, at(x, 0.335, z, rx=math.pi / 2), segs=20, bevel=0.003), TITANIUM)
    p.add(cyl(0.032, 0.032, 0.07, at(0, 0.315, 0, rz=math.pi / 2), segs=16, bevel=0.004), ZIP_COIL)
    return p.build("item_zipline", 0.04, rays=12)


def build_all():
    items = [titanium_ore(), titanium_ingot(), respirator(), power_cell(), jetpack(), zipline()]
    return items + [drone_model.build_item()]
