"""Belt support: a short roller bed on two legs that carries a conveyor between spans.

Origin on the ground under the bed (Y up). Items come in at IN_PORT (the -Z end,
amber) and leave at OUT_PORT (+Z, cyan), both at belt height. The legs go SKIRT
meters into the ground so the stand never floats on a slope. Authored at game
size (SCALE 1); ports in game space as in src/shared/data/machines.ts.
"""

import math

from extractor import beam
from kit import M, Part, at, box, cyl
from smelter import SKIRT

SCALE = (1.0, 1.0, 1.0)
IN_PORT = (0.0, 0.9, -0.25)  # faces -Z (game space, ports in src/shared/data/machines.ts)
OUT_PORT = (0.0, 0.9, 0.25)  # faces +Z
BED = 0.84  # roller axis height


def body():
    p = Part()
    # roller bed: side rails, rollers just under belt height, end bars colored by port
    for s in (-1, 1):
        p.add(box(0.05, 0.14, 0.58, at(s * 0.33, 0.9, 0), bevel=0.01), M["gunmetal"])
        p.add(box(0.012, 0.04, 0.5, at(s * 0.358, 0.92, 0), bevel=0.0, segs=1), M["accent"])
    for z in (-0.19, 0.0, 0.19):
        p.add(cyl(0.05, 0.05, 0.6, at(0, BED, z, rz=math.pi / 2), segs=14, bevel=0.006), M["steel"])
    p.add(box(0.62, 0.022, 0.022, at(0, 0.975, IN_PORT[2] - 0.01), bevel=0.0, segs=1), M["amber"])
    p.add(box(0.62, 0.022, 0.022, at(0, 0.975, OUT_PORT[2] + 0.01), bevel=0.0, segs=1), M["cyan"])
    for z in (-0.22, 0.22):
        p.add(box(0.72, 0.06, 0.06, at(0, 0.76, z), bevel=0.01), M["gunmetal"])
    # two legs into the ground, cross-braced, on small concrete pads
    for s in (-1, 1):
        x = s * 0.3
        h = 0.76 + SKIRT
        p.add(box(0.08, h, 0.08, at(x, 0.76 - h / 2, 0), bevel=0.012), M["paint"])
        p.add(box(0.24, 0.1, 0.34, at(x, 0.02, 0), bevel=0.015), M["concrete"])
        p.add(box(0.24, SKIRT, 0.34, at(x, -SKIRT / 2, 0), bevel=0.01), M["concrete"])
    beam(p, (-0.3, 0.14, 0.0), (0.3, 0.66, 0.0), 0.04, 0.04, M["gunmetal"], 0.006)
    beam(p, (0.3, 0.14, 0.0), (-0.3, 0.66, 0.0), 0.04, 0.04, M["gunmetal"], 0.006)
    return p.build("support_body", 0.15, rays=12, scale=SCALE)


def build_all():
    return [body()]
