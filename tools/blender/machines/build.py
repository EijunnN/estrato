"""Builds the placeable machines with Blender.

    blender -b -P tools/blender/machines/build.py -- [--preview <dir>]

Writes assets/machines/machines.glb (extractor_*, generator_* and pole_* meshes, see
extractor.py / generator.py / pole.py for origins and animated parts).
"""

import os
import sys
import time

import bpy

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path[:0] = [HERE, os.path.dirname(HERE)]

import extractor  # noqa: E402
import generator  # noqa: E402
import pole  # noqa: E402
from common import tris  # noqa: E402
from kit import export_glb  # noqa: E402

OUT = os.path.normpath(os.path.join(HERE, "..", "..", "..", "assets", "machines"))


def main():
    args = sys.argv[sys.argv.index("--") + 1 :] if "--" in sys.argv else []
    t0 = time.time()
    bpy.ops.wm.read_factory_settings(use_empty=True)
    os.makedirs(OUT, exist_ok=True)
    parts = {o.name: o for o in extractor.build_all() + generator.build_all() + pole.build_all()}
    for name, obj in parts.items():
        print(f"  {name:<20} {tris(obj):>6} tris")
    export_glb(os.path.join(OUT, "machines.glb"))
    print(f"wrote {OUT} in {time.time() - t0:.1f}s")
    if "--preview" in args:
        import preview_machines

        preview_machines.render(args[args.index("--preview") + 1], parts)


main()
