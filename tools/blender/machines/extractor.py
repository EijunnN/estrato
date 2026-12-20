"""Extractor: a drilling rig that anchors over an ore deposit.

Origin at the deposit center on the ground (Y up). Separate meshes so the game
can animate them: the auger (`extractor_drill`, spins around Y), the clamp
(`extractor_head`, bobs), the status lamp (`extractor_beacon`) and the ore level
behind the hopper window (`extractor_fill`, 1 m tall from y = 0, scaled in Y).
New geometry uses game metres. The legacy design scale still sets the cable and fill anchors.
"""

import math

from kit import M, box, cyl, frame, rad
from mathutils import Vector

UP = Vector((0, 1, 0))
PORT = (-0.5, 3.62, 0.35)  # cable attachment (top of the insulator)
SCALE = (1.5, 1.8, 1.5)  # design size -> game: wider and much taller
OUT_PORT = (3.23, 0.9, -0.48)  # ore chute from the hopper, faces +X (game space, ports in machines.ts)


def beam(p, a, b, w, h, material, bevel=0.012):
    a, b = Vector(a), Vector(b)
    d = b - a
    side = d.cross(UP) if abs(d.normalized().dot(UP)) < 0.95 else Vector((1, 0, 0))
    p.add(box(d.length, h, w, frame((a + b) / 2, d, side.cross(d)), bevel=bevel), material)


def rod(p, a, b, r, material, segs=12):
    a, b = Vector(a), Vector(b)
    d = b - a
    perp = d.cross(UP) if abs(d.normalized().dot(UP)) < 0.95 else Vector((1, 0, 0))
    p.add(cyl(r, r, d.length, frame((a + b) / 2, perp, d), segs=segs, bevel=r * 0.15), material)


def hazard_band(p, apothem, y, h, sides=8, per_side=10, start=112.5):
    width = 2 * apothem * math.tan(math.pi / sides)
    for k in range(sides):
        a = rad(start + k * 360 / sides)
        normal = Vector((math.sin(a), 0, math.cos(a)))
        tangent = Vector((math.cos(a), 0, -math.sin(a)))
        for s in range(per_side):
            t = (s + 0.5) / per_side - 0.5
            c = normal * (apothem + 0.012) + tangent * (t * width) + UP * y
            if (s + k) % 2 == 0:  # yellow stripes stand 2 mm proud of one dark plate per side, below
                p.add(
                    box(width / per_side * 0.98, h, 0.034, frame(c, tangent, UP), bevel=0.003, segs=1), M["hazard"]
                )
        p.add(
            box(width, h, 0.03, frame(normal * (apothem + 0.012) + UP * y, tangent, UP), bevel=0.003, segs=1),
            M["dark"],
        )


def build_all():
    from extraction.drills import tripod

    return tripod(tuple(a * b for a, b in zip(PORT, SCALE)), OUT_PORT)
