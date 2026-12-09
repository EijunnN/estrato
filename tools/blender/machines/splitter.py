"""Splitter: one belt in at the back (-Z), up to three out (front +Z, right +X,
left -X), served in turn. A compact armored box on a concrete pad; three cyan
arrows on the roof fan out from the hub so it reads as "splits" from afar.

Origin at the pad center on the ground (Y up), authored at game size (SCALE 1).
Ports in game space, as in src/shared/data/machines.ts (all at belt height).
`router()` is shared with merger.py.
"""

import math

from kit import M, Part, at, box, cyl
from smelter import mouth, skirt

SCALE = (1.0, 1.0, 1.0)
IN_PORTS = [(0.0, 0.9, -1.2)]  # faces -Z (game space, ports in src/shared/data/machines.ts)
OUT_PORTS = [(0.0, 0.9, 1.2), (1.2, 0.9, 0.0), (-1.2, 0.9, 0.0)]  # face +Z, +X, -X
ROOF = 1.6


def yaw_of(port):
    """The way a mouth at `port` faces: straight out from the center (0 = +Z, π/2 = +X)."""
    return math.atan2(port[0], port[2])


def arrow(p, yaw, start, end, mat, y=ROOF + 0.012):
    """A flat arrow on the roof from radius `start` to `end` along `yaw` (head at `end`)."""
    f = at(0, y, 0, ry=yaw - math.pi / 2)  # local +X points along yaw
    a, b = min(start, end), max(start, end)
    p.add(box(b - a, 0.02, 0.09, f @ at((a + b) / 2, 0, 0), bevel=0.0, segs=1), mat)
    tip, back = (end, -1) if end > start else (end, 1)
    for s in (-1, 1):  # head: two bars swept back from the tip
        p.add(box(0.3, 0.02, 0.08, f @ at(tip + back * 0.1, 0, s * 0.1, ry=-s * back * math.pi / 4), bevel=0.0, segs=1), mat)


def router(name, ins, outs, roof):
    """The shared splitter/merger body: pad, buried skirt, armored box, a mouth on each port, `roof(p)` on top."""
    p = Part()
    p.add(box(2.3, 0.2, 2.3, at(0, 0.1, 0), bevel=0.03), M["concrete"])
    skirt(p, lambda h, y: box(2.3, h, 2.3, at(0, y, 0), bevel=0.01), SCALE)
    for side in range(4):  # hazard stripes along the pad's top edge
        f = at(0, 0.2, 0, ry=side * math.pi / 2)
        for k in range(8):
            mat = M["hazard"] if k % 2 == 0 else M["dark"]
            p.add(box(0.27, 0.012, 0.1, f @ at(-0.945 + k * 0.27, 0, 1.08), bevel=0.0, segs=1), mat)
    p.add(box(1.9, 1.3, 1.9, at(0, 0.88, 0), bevel=0.06, segs=2), M["paint"])
    for sx in (-1, 1):  # corner posts
        for sz in (-1, 1):
            p.add(box(0.16, 1.36, 0.16, at(sx * 0.93, 0.88, sz * 0.93), bevel=0.02), M["gunmetal"])
    p.add(box(1.84, 0.08, 1.84, at(0, ROOF - 0.04, 0), bevel=0.015), M["gunmetal"])
    for port in ins:
        mouth(p, port, yaw_of(port), 0.3, SCALE, "in")
    for port in outs:
        mouth(p, port, yaw_of(port), 0.3, SCALE, "out")
    roof(p)
    return p.build(name, 0.2, rays=12, scale=SCALE)


def roof(p):
    # hub: a round turret with a cyan ring; arrows fan out to the three outputs, one comes in from the back
    p.add(cyl(0.34, 0.38, 0.22, at(0, ROOF + 0.11, 0), segs=24, bevel=0.02), M["steel"])
    p.add(cyl(0.39, 0.39, 0.035, at(0, ROOF + 0.12, 0), segs=24, bevel=0.0), M["cyan"])
    p.add(cyl(0.2, 0.22, 0.08, at(0, ROOF + 0.26, 0), segs=20, bevel=0.012), M["gunmetal"])
    for port in OUT_PORTS:
        arrow(p, yaw_of(port), 0.42, 0.86, M["cyan"])
    arrow(p, yaw_of(IN_PORTS[0]), 0.86, 0.42, M["amber"])


def body():
    return router("splitter_body", IN_PORTS, OUT_PORTS, roof)


def build_all():
    return [body()]
