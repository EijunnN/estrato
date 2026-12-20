"""Builds the player character (first-person rig + third-person body) with Blender.

    blender -b -P tools/blender/character/build.py -- [--preview <dir>]

Writes assets/character/character.glb. Mesh names (fp_* first person, tp_* third
person) and their local frames are what src/client/character/ expects.
"""

import os
import sys
import time

import bpy

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path[:0] = [HERE, os.path.dirname(HERE)]

import arms  # noqa: E402
import body  # noqa: E402
import limbs  # noqa: E402
import tool  # noqa: E402
from common import tris  # noqa: E402
import kit  # noqa: E402
from kit import export_glb  # noqa: E402

OUT = os.path.normpath(os.path.join(HERE, "..", "..", "..", "assets", "character"))


def main():
    args = sys.argv[sys.argv.index("--") + 1 :] if "--" in sys.argv else []
    t0 = time.time()
    bpy.ops.wm.read_factory_settings(use_empty=True)
    os.makedirs(OUT, exist_ok=True)
    # Operator details are measured in mm, below the industrial LOD thresholds.
    kit.LOD = False
    parts = {o.name: o for o in arms.build_all() + tool.build_all() + body.build_all() + limbs.build_all()}
    for name, obj in parts.items():
        print(f"  {name:<14} {tris(obj):>6} tris")
    export_glb(os.path.join(OUT, "character.glb"))
    print(f"wrote {OUT} in {time.time() - t0:.1f}s")
    if "--preview" in args:
        import preview_character

        preview_character.render(args[args.index("--preview") + 1], parts)


main()
