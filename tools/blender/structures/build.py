"""Builds the building pieces (foundations, ramps, walls, doors, windows, walkways) with Blender.

    blender -b -P tools/blender/structures/build.py -- [--preview <dir>]

Writes assets/structures/structures.glb, authored in game space (Y up, meters, SCALE 1):

- `structure_foundation`: the 8 x 8 m slab, top at y 0 (the piece's `y`), 1 m thick, beveled concrete with steel
  joints on a 2 m grid and a steel edge band.
- `structure_footing`: what hangs under a slab on the ground: an inset concrete skirt and corner columns from y -1
  to -4 (the game only draws it where the ground is close below, not under upper floors or over deep water).
- `structure_ramp`: 8 x 8 m, its foot at y 0 on local -Z rising 2 m to +Z (14 deg), solid down to y -0.5, with
  anti-slip bands and steel side rails.
- `structure_wall`: 8 m along X, 4 m tall from y 0, 0.4 m thick: armoured panels in a steel frame.
- `structure_door_wall`: the same wall with a walk-through opening in the middle, 2.8 m wide and 3 m tall,
  framed in hazard-striped jambs under a lit sign; sliding leaves parked open inside the panels.
- `structure_window_wall`: the same wall with a 5.6 x 2.2 m window from 1 m up, in a steel frame with mullions; the
  glass is `structure_window_glass` (a mesh of its own: the game draws it see-through, tinted cyan).
- `structure_walkway`: a catwalk 2.5 m wide (X) and 8 m long (Z), its grating's top at y 0 on steel stringers 0.3 m
  deep, with railings 1.1 m tall along both sides and open ends.
- `structure_grav_foundation` and `structure_energy_rail`: the floating deck and its energy railing (gravity_structures.py).
"""

import math
import os
import sys
import time

import bpy

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path[:0] = [HERE, os.path.dirname(HERE)]

from common import tris  # noqa: E402
import gravity_structures  # noqa: E402
import hall  # noqa: E402
from kit import Part, at, box, export_glb, mat  # noqa: E402

OUT = os.path.normpath(os.path.join(HERE, "..", "..", "..", "assets", "structures"))
G = 8.0
H = G / 2
GLASS = mat("#7fd8ee", glow=0.08, rough=0.05, metal=0.2)
WIN_W, WIN_Y0, WIN_Y1 = 5.6, 1.0, 3.2



from architecture import foundation,footing,ramp,wall,walkway

def window_glass():
    p = Part()
    p.add(box(WIN_W, WIN_Y1 - WIN_Y0, 0.04, at(0, (WIN_Y0 + WIN_Y1) / 2, 0), bevel=0.0, segs=1), GLASS)
    return p.build("structure_window_glass", 0)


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
    place(parts["structure_foundation"], at(-G, 0.3, 0), m)
    place(parts["structure_door_wall"], at(-G, 0.3, H), m)
    place(parts["structure_window_wall"], at(-G - H, 0.3, 0, ry=math.pi / 2), m)
    place(parts["structure_window_glass"], at(-G - H, 0.3, 0, ry=math.pi / 2), m)
    place(parts["structure_walkway"], at(-H, 4.3, 0, ry=0), m)
    shoot(scene, cam, os.path.join(directory, "structures.png"), (-14.0, 11.0, 22.0), (4.0, 1.5, 2.0), 40, (1400, 1000))
    shoot(scene, cam, os.path.join(directory, "structures_back.png"), (18.0, 7.0, -16.0), (4.0, 1.5, 2.0), 40, (1400, 1000))


def main():
    args = sys.argv[sys.argv.index("--") + 1 :] if "--" in sys.argv else []
    t0 = time.time()
    bpy.ops.wm.read_factory_settings(use_empty=True)
    os.makedirs(OUT, exist_ok=True)
    glass = window_glass()
    pieces = (foundation(), footing(), ramp(), wall("wall"), wall("door_wall"), wall("window_wall"), glass, walkway())
    pieces += (hall.portal(False), hall.portal(True), hall.roof(False), hall.roof(True),
               hall.skylight_glass(glass), hall.stairs(), hall.pillar())
    pieces += (gravity_structures.grav_foundation(), gravity_structures.energy_rail())
    parts = {o.name: o for o in pieces}
    for name, obj in parts.items():
        print(f"  {name:<22} {tris(obj):>6} tris")
    export_glb(os.path.join(OUT, "structures.glb"))
    print(f"wrote {OUT} in {time.time() - t0:.1f}s")
    if "--preview" in args:
        render(args[args.index("--preview") + 1], parts)


main()
