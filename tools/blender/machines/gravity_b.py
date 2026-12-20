"""Gravity line (G6): charging pad, in game metres (+Z is the front)."""

from math import atan2, pi, radians, tau

from gravity import (
    ARMOR,
    BLUE,
    COPPER,
    GOLD,
    GRAPHITE,
    HAZARD,
    ORANGE,
    S,
    SLATE,
    TITAN,
    VIOLET,
    blk,
    power_post,
    pt,
    ring,
)

from kit import Part, at, box, cyl, flat, surf
from smelter import skirt
from train_model import rod


COILS = [(sx * 1.55, sz * 1.75) for sx in (-1, 1) for sz in (-1, 1)]  # under the Hover Explorer's four pods


def hover_pad(name, port):
    """A low octagonal landing pad: an induction coil under each pod, beacons on the side corners."""
    p, rotor = Part(), Part()
    turn = at(ry=pi / 8)
    skirt(p, lambda h, y: cyl(3.05, 3.05, h, at(0, y, 0) @ turn, segs=8, bevel=0), S)
    p.add(flat(cyl(3.15, 3.15, 0.05, at(0, 0.025, 0) @ turn, segs=8, bevel=0)), SLATE)
    p.add(flat(cyl(3.15, 2.92, 0.19, at(0, 0.145, 0) @ turn, segs=8, bevel=0)), SLATE)
    p.add(flat(cyl(2.8, 2.8, 0.012, at(0, 0.244, 0) @ turn, segs=8, bevel=0)), GRAPHITE)
    ring(p, 2.55, 0.07, 0.006, at(0, 0.256, 0), ARMOR, 28, hard=False)
    for k in range(8):  # hazard stripes on every ramp
        a = k * pi / 4
        pose = surf(a, 0.145, 2.805, atan2(-0.2125, 0.19))
        for t in (-0.75, -0.25, 0.25, 0.75):
            blk(p, (0.22, 0.285, 0.02), pose @ at(t, 0, 0.006), HAZARD)
    for x, z in COILS:
        ring(p, 0.6, 0.12, 0.012, at(x, 0.262, z), COPPER, 20)
        ring(p, 0.42, 0.1, 0.012, at(x, 0.262, z), COPPER, 16)
        ring(p, 0.27, 0.035, 0.012, at(x, 0.262, z), BLUE, 14)
        p.add(cyl(0.1, 0.1, 0.02, at(x, 0.262, z), segs=10, bevel=0), TITAN)
        a = atan2(x, z)
        for i in range(4):
            blk(p, (0.05, 0.016, 0.2), at(x, 0.262, z, ry=a + i * pi / 2) @ at(0, 0, 0.72), GOLD)
        rod(p, (x, 0.262, z), (x * 0.55, 0.262, z * 0.55), 0.025, COPPER, 6)
    p.add(cyl(0.5, 0.5, 0.03, at(0, 0.265, 0), segs=16, bevel=0), TITAN)
    p.add(cyl(0.18, 0.18, 0.012, at(0, 0.286, 0), segs=12, bevel=0), BLUE)
    for k in range(3):  # approach chevrons toward the front
        for s in (-1, 1):
            p.add(box(0.5, 0.012, 0.09, at(s * 0.2, 0.257, 2.05 + k * 0.2, ry=s * 0.6), bevel=0), ORANGE)
    blk(p, (1.2, 0.012, 0.09), at(0, 0.257, -2.2), ARMOR)
    for deg in (67.5, 112.5, 247.5, 292.5):
        a = radians(deg)
        blk(p, (0.34, 0.1, 0.34), at(*pt(a, 2.86, 0.29), ry=a), GRAPHITE)
        p.add(cyl(0.07, 0.055, 0.72, at(*pt(a, 2.86, 0.7)), segs=8, bevel=0), TITAN)
        p.add(cyl(0.085, 0.085, 0.08, at(*pt(a, 2.86, 0.5)), segs=8, bevel=0), HAZARD)
        p.add(cyl(0.09, 0.09, 0.12, at(*pt(a, 2.86, 1.115)), segs=10, bevel=0), BLUE)
        p.add(cyl(0.1, 0.1, 0.03, at(*pt(a, 2.86, 1.185)), segs=10, bevel=0), GRAPHITE)
    # power conditioner behind the parking spot
    blk(p, (1.5, 0.6, 0.34), at(0, 0.54, -2.62), GRAPHITE, 0.05)
    blk(p, (1.54, 0.05, 0.38), at(0, 0.85, -2.62), TITAN)
    for j in range(9):
        blk(p, (0.05, 0.44, 0.38), at(-0.6 + j * 0.15, 0.54, -2.62), ARMOR)
    blk(p, (0.9, 0.04, 0.02), at(0, 0.76, -2.445), BLUE)
    for s in (-1, 1):
        rod(p, (s * 0.5, 0.3, -2.5), (s * 1.3, 0.262, -2.1), 0.04, COPPER, 6)
    power_post(p, port, foot=0.36)
    # rotor: a flush ring of charging emitters around the hub
    ring(rotor, 1.25, 0.32, 0.012, at(0, 0.268, 0), GRAPHITE)
    ring(rotor, 1.28, 0.03, 0.016, at(0, 0.272, 0), TITAN)
    ring(rotor, 0.93, 0.03, 0.016, at(0, 0.272, 0), TITAN, 24)
    for i in range(8):
        blk(rotor, (0.2, 0.018, 0.24), surf(i * tau / 8, 0.289, 1.09), BLUE if i % 2 else VIOLET)
    return [p.build(name + "_body", 0.2, rays=8), rotor.build(name + "_rotor", 0)]
