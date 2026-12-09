"""Pipe support: a hub on three splayed legs where water pipes meet. Up to four
pipes plug into the hub from any direction (it has no front), so a line can bend
or branch here.

Origin on the ground under the hub (Y up), authored at game size (SCALE 1). The
legs go SKIRT meters into the ground so it never floats on a slope. No item
ports; PIPE_PORT (the hub's center) is in game space as in src/shared/data/machines.ts.
"""

import math

from extractor import beam
from kit import M, Part, at, cyl, lathe, sphere
from smelter import SKIRT

SCALE = (1.0, 1.0, 1.0)
PIPE_PORT = (0.0, 1.2, 0.0)  # hub center, pipes from any direction


def body():
    p = Part()
    y = PIPE_PORT[1]
    # the hub: a steel drum with a blue clamp ring, domed caps and bolts
    p.add(cyl(0.26, 0.26, 0.42, at(0, y, 0), segs=24, bevel=0.02), M["steel"])
    p.add(cyl(0.275, 0.275, 0.08, at(0, y, 0), segs=24, bevel=0.01), M["water"])
    for s in (-1, 1):
        p.add(cyl(0.29, 0.29, 0.05, at(0, y + s * 0.2, 0), segs=24, bevel=0.008), M["gunmetal"])
        for k in range(8):
            a = k * math.pi / 4
            p.add(cyl(0.022, 0.022, 0.07, at(math.cos(a) * 0.25, y + s * 0.23, math.sin(a) * 0.25), segs=6), M["steel"])
    p.add(sphere(0.2, at(0, y + 0.22, 0, s=(1, 0.45, 1)), u=16, v=8), M["gunmetal"])
    p.add(lathe([(0.04, y + 0.3), (0.04, y + 0.38), (0.0, y + 0.4)], at(), 10, cap=True), M["steel"])
    # three legs from under the hub out to the ground and SKIRT below it, on concrete pads
    for k in range(3):
        a = k * 2 * math.pi / 3 + math.pi / 6
        foot = (math.cos(a) * 0.4, -SKIRT, math.sin(a) * 0.4)
        top = (math.cos(a) * 0.12, y - 0.2, math.sin(a) * 0.12)
        beam(p, top, foot, 0.06, 0.06, M["paint"], 0.01)
        p.add(cyl(0.11, 0.13, 0.12, at(math.cos(a) * 0.36, 0.03, math.sin(a) * 0.36), segs=12, bevel=0.01), M["concrete"])
    p.add(lathe([(0.12, y - 0.22), (0.18, y - 0.36), (0.0, y - 0.42)], at(), 16, cap=True), M["gunmetal"])
    return p.build("pipe_support_body", 0.15, rays=12, scale=SCALE)


def build_all():
    return [body()]
