"""The R·I·G field tool held in first person: a kinetic pick-drill.

Local frame (three.js space, what src/client/player/viewmodel/rig/toolModel.ts expects): the shaft runs along +Y,
the drill blade points toward -Z and the counterweight toward +Z. The right hand holds the ergonomic grip (centered
at GRIP_R, its axis tilted GRIP_TILT about X with the guard on the knuckle side); the left hand holds the foregrip
around GRIP_L. Edges glow amber and cyan; the accent strips take the player's suit color.
"""

import math

from kit import M, Part, at, box, cyl, frame, hull, lathe, ribbed
from mathutils import Matrix, Vector

HEAD_Y = 0.64
GRIP_TILT = -0.12  # the grip leans back: pommel toward the wrist
GRIP_TOP = 0.19


def bar(p, a, b, w, t, material, x_axis=(1, 0, 0)):
    """A flat strip from point a to b (width along `x_axis`, thickness `t`)."""
    a, b = Vector(a), Vector(b)
    p.add(box(w, (b - a).length, t, frame((a + b) / 2, x_axis, b - a), bevel=min(w, t) * 0.3, segs=1), material)


def _grip(p):
    g = at(0, GRIP_TOP, 0) @ at(rx=GRIP_TILT) @ at(0, -GRIP_TOP, 0)
    prof = [(0.0205 + 0.0035 * math.sin(math.pi * k / 20) ** 2, 0.004 + 0.18 * k / 20) for k in range(21)]
    p.add(lathe(prof, g, 22), M["rubber"])
    p.add(lathe(ribbed(0.03, 0.17, 0.0222, 0.0218, pitch=0.012, depth=0.0016), g, 22), M["rubber"])
    p.add(cyl(0.025, 0.027, 0.024, g @ at(0, -0.006, 0), segs=8, bevel=0.003), M["gunmetal"])  # pommel
    p.add(cyl(0.0255, 0.0255, 0.004, g @ at(0, -0.014, 0), segs=8, bevel=0.0008), M["amber"])
    p.add(cyl(0.017, 0.0, 0.008, g @ at(0, -0.022, 0, rx=math.pi), segs=8, bevel=0.001), M["dark"])
    # Knuckle guard on the -Z side, clear of the curled fingers.
    pts = [(0, -0.012, -0.022), (0, 0.004, -0.06), (0, 0.06, -0.064), (0, 0.13, -0.064), (0, 0.178, -0.055), (0, 0.2, -0.026)]
    pts = [g @ Vector(q) for q in pts]
    for a, b in zip(pts, pts[1:]):
        bar(p, a, b, 0.016, 0.007, M["gunmetal"])
    for a, b in zip(pts[1:4], pts[2:5]):
        bar(p, a + Vector((0, 0, -0.0038)), b + Vector((0, 0, -0.0038)), 0.004, 0.0012, M["accent"])


def _shaft(p):
    p.add(cyl(0.027, 0.025, 0.04, at(0, 0.205, 0), segs=8, bevel=0.003), M["gunmetal"])  # collar
    p.add(cyl(0.0275, 0.0275, 0.006, at(0, 0.225, 0), segs=24, bevel=0.001), M["steel"])
    p.add(cyl(0.0175, 0.0175, 0.4, at(0, 0.43, 0), segs=8, bevel=0.002), M["gunmetal"])
    p.add(lathe(ribbed(0.3, 0.44, 0.0212, 0.0212, pitch=0.01, depth=0.0018), at(), 20), M["rubber"])  # foregrip
    for y in (0.296, 0.444):
        p.add(cyl(0.024, 0.024, 0.008, at(0, y, 0), segs=8, bevel=0.0015), M["steel"])
    # Kinetic coil: copper windings over a cyan core, between two steel rings.
    p.add(cyl(0.0205, 0.0205, 0.07, at(0, 0.49, 0), segs=20, bevel=0.0), M["cyan"])
    p.add(lathe(ribbed(0.458, 0.522, 0.0245, 0.0245, pitch=0.0065, depth=0.0035), at(), 22), M["copper"])
    for y in (0.454, 0.527):
        p.add(cyl(0.0275, 0.0275, 0.007, at(0, y, 0), segs=8, bevel=0.0015), M["gunmetal"])
    # Hydraulic piston up the back into the head.
    p.add(cyl(0.0105, 0.0105, 0.1, at(0, 0.5, 0.041), segs=14, bevel=0.0015), M["housing"])
    p.add(cyl(0.006, 0.006, 0.07, at(0, 0.575, 0.041), segs=12, bevel=0.0008), M["steel"])
    for y in (0.452, 0.548):
        p.add(cyl(0.0125, 0.0125, 0.006, at(0, y, 0.041), segs=14, bevel=0.001), M["steel"])
        bar(p, (0, y, 0.016), (0, y, 0.032), 0.01, 0.005, M["gunmetal"], (1, 0, 0))


def _head(p):
    h = HEAD_Y
    prof = [(-0.062, -0.03), (-0.072, 0.0), (-0.06, 0.036), (0.058, 0.04), (0.07, 0.004), (0.06, -0.034)]
    p.add(hull([Vector((x, h + y, z)) for z, y in prof for x in (-0.029, 0.029)], at(), bevel=0.004), M["housing"])
    for s in (-1, 1):
        p.add(box(0.005, 0.05, 0.086, at(s * 0.0305, h + 0.004, 0.0), bevel=0.0018, taper=(1.0, 0.85)), M["plate"])
        p.add(box(0.0015, 0.0045, 0.07, at(s * 0.0335, h + 0.02, 0.0), bevel=0.0005, segs=1), M["accent"])
        for k in range(3):
            p.add(box(0.0012, 0.022, 0.0035, at(s * 0.0335, h - 0.006, -0.018 + k * 0.012), bevel=0.0004, segs=1), M["dark"])
        for z in (-0.034, 0.034):
            p.add(cyl(0.0042, 0.0042, 0.004, at(s * 0.0335, h - 0.016, z, rz=math.pi / 2), segs=10, bevel=0.0008), M["steel"])
    p.add(box(0.03, 0.006, 0.09, at(0, h + 0.041, -0.004), bevel=0.002), M["gunmetal"])  # top spine
    p.add(box(0.004, 0.0015, 0.07, at(0, h + 0.0445, -0.004), bevel=0.0004, segs=1), M["cyan"])


def _section(z, c, w, top, bottom):
    """Blade cross-section at depth z: a sharp ridge on top, creases at the sides, a narrow keel below."""
    return [Vector((0, c + top, z)), Vector((w, c + top * 0.18, z)), Vector((-w, c + top * 0.18, z)),
            Vector((w * 0.55, c - bottom, z)), Vector((-w * 0.55, c - bottom, z))]


def _blade(p):
    h = HEAD_Y
    sections = [  # (z, center y, half width, ridge height, keel depth)
        (-0.058, h + 0.004, 0.024, 0.032, 0.03),
        (-0.15, h - 0.008, 0.016, 0.022, 0.02),
        (-0.235, h - 0.03, 0.008, 0.012, 0.01),
        (-0.292, h - 0.05, 0.0015, 0.002, 0.002),
    ]
    rings = [_section(*s) for s in sections]
    for a, b in zip(rings, rings[1:]):
        p.add(hull(a + b, at(), bevel=0.0012), M["steel"])
    p.add(cyl(0.03, 0.026, 0.02, at(0, h + 0.003, -0.066, rx=math.pi / 2), segs=8, bevel=0.002), M["gunmetal"])  # socket
    ridge = [r[0] + Vector((0, 0.0012, 0)) for r in rings]
    for a, b in zip(ridge, ridge[1:]):
        bar(p, a, b, 0.0032, 0.0022, M["amber"])
    for s, i in ((1, 1), (-1, 2)):
        crease = [r[i] + Vector((s * 0.0012, 0, 0)) for r in rings[:3]]
        for a, b in zip(crease, crease[1:]):
            bar(p, a, b, 0.0022, 0.0028, M["cyan"], (0, 1, 0))


def _counterweight(p):
    h = HEAD_Y
    pts = [Vector((x, h + y, z)) for x in (-0.026, 0.026) for z, y in ((0.06, -0.03), (0.06, 0.036), (0.112, 0.026), (0.118, -0.002), (0.108, -0.026))]
    p.add(hull(pts, at(), bevel=0.003), M["gunmetal"])
    for k in range(3):
        p.add(box(0.054, 0.004, 0.0035, at(0, h - 0.014 + k * 0.014, 0.1145 - k * 0.0006), bevel=0.001, segs=1), M["dark"])
    p.add(box(0.034, 0.005, 0.003, at(0, h + 0.02, 0.112, rx=-0.35), bevel=0.0008, segs=1), M["amber"])
    for s in (-1, 1):
        p.add(box(0.004, 0.05, 0.04, at(s * 0.0275, h + 0.002, 0.086), bevel=0.0015), M["plate"])


def fp_tool():
    p = Part()
    _grip(p)
    _shaft(p)
    _head(p)
    _blade(p)
    _counterweight(p)
    return p.build("fp_tool", 0.03)


def build_all():
    return [fp_tool()]
