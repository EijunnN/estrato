"""Builds the building pieces (foundations, ramps, walls) with Blender.

    blender -b -P tools/blender/structures/build.py -- [--preview <dir>]

Writes assets/structures/structures.glb, authored in game space (Y up, meters, SCALE 1):

- `structure_foundation`: the 8 x 8 m slab, top at y 0 (the piece's `y`), 1 m thick, beveled concrete with steel
  joints on a 2 m grid and a steel edge band.
- `structure_footing`: what hangs under a slab on the ground: an inset concrete skirt and corner columns from y -1
  to -4 (the game only draws it where the ground is close below, not under upper floors or over deep water).
- `structure_ramp`: 8 x 8 m, its foot at y 0 on local -Z rising 2 m to +Z (14 deg), solid down to y -0.5, with
  anti-slip bands and steel side rails.
- `structure_wall`: 8 m along X, 4 m tall from y 0, 0.4 m thick: ribbed panels in a steel frame.
"""

import math
import os
import sys
import time

import bpy

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path[:0] = [HERE, os.path.dirname(HERE)]

from common import tris  # noqa: E402
from kit import M, Part, at, box, export_glb, hull, mat  # noqa: E402

OUT = os.path.normpath(os.path.join(HERE, "..", "..", "..", "assets", "structures"))
G, SLAB, FOOT, RISE, WALL_H, WALL_T = 8.0, 1.0, 3.0, 2.0, 4.0, 0.4
H = G / 2
SLOPE = math.atan2(RISE, G)
DECK = mat("#aaa59b", rough=0.88)  # the walking surface: lighter, worn concrete
JOINT = mat("#4a4d52", rough=0.7, metal=0.3)
PANEL = mat("#7a8794", rough=0.45, metal=0.55)
TREAD = mat("#2a2c30", rough=0.95)


def foundation():
    p = Part()
    p.add(box(G, SLAB, G, at(0, -SLAB / 2, 0), bevel=0.06, segs=2), M["concrete"])
    p.add(box(G - 0.5, 0.02, G - 0.5, at(0, 0.005, 0), bevel=0.0, segs=1), DECK)
    for k in (-2, 0, 2):  # steel joints every 2 m, both ways
        p.add(box(0.06, 0.03, G - 0.5, at(k, 0.012, 0), bevel=0.0, segs=1), JOINT)
        p.add(box(G - 0.5, 0.03, 0.06, at(0, 0.012, k), bevel=0.0, segs=1), JOINT)
    for s in (-1, 1):  # steel edge band all round, hazard marks at the corners
        p.add(box(G + 0.04, 0.22, 0.05, at(0, -0.13, s * (H + 0.005)), bevel=0.01), M["steel"])
        p.add(box(0.05, 0.22, G + 0.04, at(s * (H + 0.005), -0.13, 0), bevel=0.01), M["steel"])
        p.add(box(G - 0.3, 0.025, 0.12, at(0, 0.008, s * (H - 0.12)), bevel=0.0, segs=1), JOINT)
        p.add(box(0.12, 0.025, G - 0.3, at(s * (H - 0.12), 0.008, 0), bevel=0.0, segs=1), JOINT)
    for sx in (-1, 1):  # small anchor plates near the corners
        for sz in (-1, 1):
            p.add(box(0.32, 0.03, 0.32, at(sx * (H - 0.6), 0.012, sz * (H - 0.6)), bevel=0.006), M["hazard"])
            p.add(box(0.1, 0.04, 0.1, at(sx * (H - 0.6), 0.02, sz * (H - 0.6)), bevel=0.006), M["dark"])
    return p.build("structure_foundation", 0.5, rays=14)


def footing():
    p = Part()
    y = -SLAB - FOOT / 2
    p.add(box(G - 0.6, FOOT, G - 0.6, at(0, y, 0), bevel=0.04), M["concrete"])
    for sx in (-1, 1):
        for sz in (-1, 1):
            p.add(box(0.9, FOOT, 0.9, at(sx * (H - 0.45), y, sz * (H - 0.45)), bevel=0.05), M["concrete"])
    for s in (-1, 1):  # a darker band where the footing meets the slab
        p.add(box(G - 0.7, 0.12, 0.04, at(0, -SLAB - 0.1, s * (H - 0.29)), bevel=0.0, segs=1), M["dark"])
        p.add(box(0.04, 0.12, G - 0.7, at(s * (H - 0.29), -SLAB - 0.1, 0), bevel=0.0, segs=1), M["dark"])
    return p.build("structure_footing", 0.6, rays=10)


def ramp():
    p = Part()
    pts = [(x, -0.5, z) for x in (-H, H) for z in (-H, H)] + [(x, 0.0, -H) for x in (-H, H)] + [(x, RISE, H) for x in (-H, H)]
    p.add(hull(pts, at()), M["concrete"])
    length = math.hypot(G, RISE)
    mid = RISE / 2
    p.add(box(G - 0.9, 0.02, length - 0.3, at(0, mid + 0.012, 0, rx=-SLOPE), bevel=0.0, segs=1), DECK)
    for k in range(9):  # anti-slip treads across the slope
        t = -H + 0.6 + k * (G - 1.2) / 8
        y = (t + H) / G * RISE
        p.add(box(G - 1.1, 0.04, 0.22, at(0, y + 0.03, t, rx=-SLOPE), bevel=0.005), TREAD)
    for s in (-1, 1):  # steel side rails along the slope and a hazard edge at the foot
        p.add(box(0.22, 0.26, length, at(s * (H - 0.11), mid + 0.1, 0, rx=-SLOPE), bevel=0.02), M["steel"])
        p.add(box(0.06, 0.4, length, at(s * (H + 0.02), mid - 0.15, 0, rx=-SLOPE), bevel=0.01), M["gunmetal"])
    p.add(box(G - 0.5, 0.03, 0.3, at(0, 0.03, -H + 0.18, rx=-SLOPE), bevel=0.0, segs=1), M["hazard"])
    p.add(box(G - 0.5, 0.03, 0.3, at(0, RISE + 0.03, H - 0.18, rx=-SLOPE), bevel=0.0, segs=1), M["hazard"])
    return p.build("structure_ramp", 0.5, rays=14)


def wall():
    p = Part()
    p.add(box(G - 0.3, WALL_H - 0.3, WALL_T - 0.1, at(0, WALL_H / 2, 0), bevel=0.02), PANEL)
    for k in range(19):  # vertical ribs on both faces
        x = -H + 0.4 + k * 0.4
        for s in (-1, 1):
            p.add(box(0.14, WALL_H - 0.5, 0.06, at(x, WALL_H / 2, s * (WALL_T / 2 - 0.02)), bevel=0.0, segs=1), PANEL)
    for y in (0.12, WALL_H - 0.12):  # steel frame
        p.add(box(G, 0.24, WALL_T, at(0, y, 0), bevel=0.02), M["gunmetal"])
    for s in (-1, 1):
        p.add(box(0.26, WALL_H, WALL_T + 0.04, at(s * (H - 0.13), WALL_H / 2, 0), bevel=0.02), M["gunmetal"])
        p.add(box(G - 0.6, 0.06, 0.02, at(0, 0.4, s * (WALL_T / 2 + 0.03)), bevel=0.0, segs=1), M["hazard"])
    p.add(box(0.26, WALL_H - 0.4, WALL_T + 0.02, at(0, WALL_H / 2, 0), bevel=0.02), M["steel"])
    return p.build("structure_wall", 0.4, rays=12)


def render(directory, parts):
    """A small slope with two foundations, a ramp up to a second floor on walls, for a quick look."""
    from preview import place, setup_scene, shoot, suit_material

    os.makedirs(directory, exist_ok=True)
    scene, cam = setup_scene()
    m = suit_material()
    for o in parts.values():
        o.hide_render = True
    for x in (0.0, G):
        place(parts["structure_foundation"], at(x, 0.3, 0), m)
        place(parts["structure_footing"], at(x, 0.3, 0), m)
    place(parts["structure_ramp"], at(0, 0.3, G, ry=math.pi), m)
    place(parts["structure_ramp"], at(G, 0.3, G), m)
    for x, z, ry in ((-H, 0, math.pi / 2), (0, -H, 0), (G, -H, 0), (G + H, 0, math.pi / 2)):
        place(parts["structure_wall"], at(x, 0.3, z, ry=ry), m)
    place(parts["structure_foundation"], at(G, 4.3, 0), m)
    shoot(scene, cam, os.path.join(directory, "structures.png"), (-14.0, 11.0, 22.0), (4.0, 1.5, 2.0), 40, (1400, 1000))
    shoot(scene, cam, os.path.join(directory, "structures_back.png"), (18.0, 7.0, -16.0), (4.0, 1.5, 2.0), 40, (1400, 1000))


def main():
    args = sys.argv[sys.argv.index("--") + 1 :] if "--" in sys.argv else []
    t0 = time.time()
    bpy.ops.wm.read_factory_settings(use_empty=True)
    os.makedirs(OUT, exist_ok=True)
    parts = {o.name: o for o in (foundation(), footing(), ramp(), wall())}
    for name, obj in parts.items():
        print(f"  {name:<22} {tris(obj):>6} tris")
    export_glb(os.path.join(OUT, "structures.glb"))
    print(f"wrote {OUT} in {time.time() - t0:.1f}s")
    if "--preview" in args:
        render(args[args.index("--preview") + 1], parts)


main()
