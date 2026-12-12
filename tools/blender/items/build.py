"""Builds the item models with Blender.

    blender -b -P tools/blender/items/build.py -- [--preview <dir>]

Writes assets/items/items.glb (item_* meshes, see models.py, metals.py, survival.py, trains.py, refining.py and manufacturing.py): what rides the
belts and turns in the wrist computer's hologram.
"""

import os
import sys
import time

import bpy

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path[:0] = [HERE, os.path.dirname(HERE)]

import manufacturing  # noqa: E402
import metals  # noqa: E402
import models  # noqa: E402
import overclock  # noqa: E402
import refining  # noqa: E402
import survival  # noqa: E402
import trains  # noqa: E402
from common import tris  # noqa: E402
import rover_model
from kit import at, export_glb  # noqa: E402

OUT = os.path.normpath(os.path.join(HERE, "..", "..", "..", "assets", "items"))


def preview(directory, parts):
    from preview import place, setup_scene, shoot, suit_material

    os.makedirs(directory, exist_ok=True)
    scene, cam = setup_scene()
    mat = suit_material()
    for i, obj in enumerate(parts):
        obj.hide_render = True
        place(obj, at(-1.5 + (i % 6) * 0.6, 0, (i // 6) * 0.6), mat)
    shoot(scene, cam, os.path.join(directory, "items.png"), (0.0, 1.5, 3.4), (0.0, 0.05, 0.3), lens=40, res=(1600, 900))
    shoot(scene, cam, os.path.join(directory, "items_last.png"), (0.0, 0.9, 3.4), (0.0, 0.05, 1.6), lens=45, res=(1600, 900))  # the last rows


def main():
    args = sys.argv[sys.argv.index("--") + 1 :] if "--" in sys.argv else []
    t0 = time.time()
    bpy.ops.wm.read_factory_settings(use_empty=True)
    os.makedirs(OUT, exist_ok=True)
    parts = models.build_all() + metals.build_all() + survival.build_all() + trains.build_all() + refining.build_all() + manufacturing.build_all() + overclock.build_all() + [rover_model.build_item()]
    for obj in parts:
        print(f"  {obj.name:<20} {tris(obj):>6} tris")
    export_glb(os.path.join(OUT, "items.glb"))
    print(f"wrote {OUT} in {time.time() - t0:.1f}s")
    if "--preview" in args:
        preview(args[args.index("--preview") + 1], parts)


main()
