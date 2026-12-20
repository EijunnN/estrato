"""Builds the gravity line (G6) with Blender, in its own file so machines.glb does not grow.

    blender -b -P tools/blender/machines/build_gravity.py -- [--preview <dir>]

Writes assets/machines/gravity.glb: graviton_synth_*, field_forge_*, gravity_field_*, grav_coupler_*, grav_anchor_*,
grav_lift_*, hover_pad_* (gravity.py, gravity_b.py, logistics/fields.py; each <type>.py declares the ports the game reads), the Hover
Explorer's hover_body and hover_pod (hover_model.py) and the anomalies anomaly_rock and anomaly_crystal (anomaly.py).
Heavy bodies get a <name>_lod1 and the file is packed like machines.glb (compact.py).
"""

import os
import sys
import time

import bpy

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path[:0] = [HERE, os.path.dirname(HERE)]

import anomaly  # noqa: E402
import field_forge  # noqa: E402
import grav_anchor  # noqa: E402
import grav_coupler  # noqa: E402
import grav_lift  # noqa: E402
import gravity_field  # noqa: E402
import graviton_synth  # noqa: E402
import hover_model  # noqa: E402
import hover_pad  # noqa: E402
from common import decimate_to, tris  # noqa: E402
from compact import pack_surface  # noqa: E402
from kit import export_glb  # noqa: E402

OUT = os.path.normpath(os.path.join(HERE, "..", "..", "..", "assets", "machines"))
MODULES = (graviton_synth, field_forge, gravity_field, grav_coupler, grav_anchor, grav_lift, hover_pad)


def main():
    args = sys.argv[sys.argv.index("--") + 1 :] if "--" in sys.argv else []
    only = os.environ.get("GRAVITY_ONLY", "").split(",") if os.environ.get("GRAVITY_ONLY") else None  # previews only
    t0 = time.time()
    bpy.ops.wm.read_factory_settings(use_empty=True)
    os.makedirs(OUT, exist_ok=True)
    wanted = lambda m: only is None or m.__name__ in only  # noqa: E731
    parts = {o.name: o for m in MODULES if wanted(m) for o in m.build_all()}
    if wanted(hover_model):
        parts.update({o.name: o for o in hover_model.build_parts()})
    if wanted(anomaly):
        parts.update({o.name: o for o in anomaly.build_all()})
    for obj in list(parts.values()):
        if obj.name.endswith(("_base", "_body")) and tris(obj) > 2500:
            name = obj.name + "_lod1"
            low = obj.copy()
            low.name = name
            low.data = obj.data.copy()
            bpy.context.collection.objects.link(low)
            decimate_to(low, int(tris(obj) * .24), name)
            parts[name] = low
            print(f"LOD {name}: {tris(low)}/{tris(obj)}")
    for name, obj in parts.items():
        print(f"  {name:<24} {tris(obj):>6} tris {len(obj.data.vertices):>6} verts")
    if only is None:
        path = os.path.join(OUT, "gravity.glb")
        export_glb(path)
        pack_surface(path)
        print(f"wrote {path} ({os.path.getsize(path)} bytes) in {time.time() - t0:.1f}s")
    if "--preview" in args:
        import preview_gravity

        preview_gravity.render(args[args.index("--preview") + 1], parts)


main()
