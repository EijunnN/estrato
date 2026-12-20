"""Builds the hero models of Proyecto Horizonte de Sucesos (G8) with Blender, in their own file.

    blender -b -P tools/blender/horizon/build.py -- [--preview <dir>]

Writes assets/horizon/horizon.glb: the ship ESTRATO UMBRA (umbra.py), its shipyard (yard.py), the deep base's gravity
anchor (anchor.py), the segments of the Corona de Horizonte (corona.py), the ground beam receiver (receiver.py) and
the small props (props.py). Heavy bodies get a <name>_lod1 and the file is packed like machines.glb (compact.py).
HORIZON_ONLY=<module,module> builds just those families for previews and writes nothing.
"""

import importlib
import os
import sys
import time

sys.dont_write_bytecode = True

import bpy

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path[:0] = [HERE, os.path.join(os.path.dirname(HERE), "machines"), os.path.dirname(HERE)]

import hz  # noqa: E402
from common import decimate_to, tris  # noqa: E402,F401
from compact import pack_surface  # noqa: E402
from kit import export_glb  # noqa: E402

OUT = os.path.normpath(os.path.join(HERE, "..", "..", "..", "assets", "horizon"))
MODULES = ("umbra", "yard", "anchor", "corona", "receiver", "props")
# smallest part and thinnest member kept in each far model
LOD_RULES = {"umbra_body": (1.3, .24), "yard_keel": (2.8, .32), "yard_arms": (3.0, .34), "yard_dock": (1.3, .2),
             "spine_seg": (1.25, .2), "arc_seg": (1.6, .25)}
LOD_MODULES = ("umbra", "yard", "corona")
for _rule in filter(None, os.environ.get("HORIZON_LOD", "").split(",")):  # tuning: mesh:size:thickness
    LOD_RULES[_rule.split(":")[0]] = tuple(float(x) for x in _rule.split(":")[1:])
LOD_SHARE = .25
LOD_COLLAPSE = ("umbra_body",)  # a decimate pass tears lattices, so only the solid hull gets one


def bounds(obj):
    """Bounding box in exported glTF space (Blender x, y, z -> x, z, -y)."""
    pts = [(v.co.x, v.co.z, -v.co.y) for v in obj.data.vertices]
    return [round(min(q[i] for q in pts), 2) for i in range(3)], [round(max(q[i] for q in pts), 2) for i in range(3)]


def build_lods(module, name, parts):
    """Far models: the family built again without its small parts (hz.Part.LOD), then collapsed to a quarter."""
    hz.Part.LOD = LOD_RULES
    try:
        again = module.build_all()
    finally:
        hz.Part.LOD = None
    for obj in again:
        base = obj.name.split(".")[0]
        if base in LOD_RULES:
            obj.name = obj.data.name = base + "_lod1"
            print(f"LOD {base}: {tris(obj)} of {tris(parts[base])} ({tris(obj) / tris(parts[base]):.0%})")
            if base in LOD_COLLAPSE and tris(obj) > tris(parts[base]) * LOD_SHARE:
                obj = decimate_to(obj, int(tris(parts[base]) * LOD_SHARE), base + "_lod1")
            parts[obj.name] = obj
        else:
            me = obj.data
            bpy.data.objects.remove(obj)
            bpy.data.meshes.remove(me)


def main():
    args = sys.argv[sys.argv.index("--") + 1 :] if "--" in sys.argv else []
    only = os.environ.get("HORIZON_ONLY", "").split(",") if os.environ.get("HORIZON_ONLY") else None
    t0 = time.time()
    bpy.ops.wm.read_factory_settings(use_empty=True)
    os.makedirs(OUT, exist_ok=True)
    parts = {}
    for name in MODULES:
        if only is None or name in only:
            t1 = time.time()
            module = importlib.import_module(name)
            parts.update({o.name: o for o in module.build_all()})
            if name == "receiver":
                for key in ("beam_receiver_base","beam_receiver_dish"):
                    obj=parts[key]
                    low=obj.copy()
                    low.name=key+"_lod1"
                    low.data=obj.data.copy()
                    bpy.context.collection.objects.link(low)
                    decimate_to(low,int(tris(obj)*.24),low.name)
                    # Edge collapse can move thin rim members past the hinge housing.
                    for axis in range(3):
                        positions=[v.co[axis] for v in obj.data.vertices]
                        lo,hi=min(positions),max(positions)
                        for v in low.data.vertices:
                            v.co[axis]=min(hi,max(lo,v.co[axis]))
                    low.data.update()
                    parts[low.name]=low
            if name in LOD_MODULES:
                build_lods(module, name, parts)
            print(f"{name}: {time.time() - t1:.1f}s")
    total = 0
    for name, obj in parts.items():
        lo, hi = bounds(obj)
        total += tris(obj)
        print(f"  {name:<24} {tris(obj):>6} tris {len(obj.data.vertices):>6} verts  min {lo} max {hi}")
    print(f"  total {total} tris")
    if only is None:
        path = os.path.join(OUT, "horizon.glb")
        export_glb(path)
        pack_surface(path)
        print(f"wrote {path} ({os.path.getsize(path)} bytes) in {time.time() - t0:.1f}s")
    if "--preview" in args:
        import preview_horizon

        preview_horizon.render(args[args.index("--preview") + 1], parts)


main()
