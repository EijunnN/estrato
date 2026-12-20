"""Builds the placeable machines with Blender.

    blender -b -P tools/blender/machines/build.py -- [--preview <dir>]

Builds machines.glb and the separate utility, assembler, splitter and nexus libraries.
"""

import os
import sys
import time

import bpy

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path[:0] = [HERE, os.path.dirname(HERE)]

from energy import build as energy_build
import assembler  # noqa: E402
import bot_model  # noqa: E402
import capsule_model  # noqa: E402
import drone_model  # noqa: E402
import drone_port  # noqa: E402
import extractor  # noqa: E402
import build_utility  # noqa: E402
import fluid_tank  # noqa: E402
import gas_collector  # noqa: E402
import lift  # noqa: E402
from compact import pack_surface
import manufacturer  # noqa: E402
import merger  # noqa: E402
import nexus  # noqa: E402
import pipe_support  # noqa: E402
import rail_pillar  # noqa: E402
import refinery  # noqa: E402
import roboport  # noqa: E402
import deep_drill, cryostat, accelerator, containment, quantum_fab
import smart_splitter  # noqa: E402
import smelter  # noqa: E402
import splitter  # noqa: E402
import storage  # noqa: E402
import support  # noqa: E402
import train_model  # noqa: E402
import train_station  # noqa: E402
from common import decimate_to, tris  # noqa: E402
import rover_model
from kit import export_glb  # noqa: E402

OUT = os.path.normpath(os.path.join(HERE, "..", "..", "..", "assets", "machines"))


def main():
    args = sys.argv[sys.argv.index("--") + 1 :] if "--" in sys.argv else []
    t0 = time.time()
    bpy.ops.wm.read_factory_settings(use_empty=True)
    os.makedirs(OUT, exist_ok=True)
    modules = (
        extractor,
        smelter,
        storage,
        support,
        merger,
        pipe_support,
        smart_splitter,
        lift,
        drone_port,
        train_station,
        rail_pillar,
        fluid_tank,
        gas_collector,
        refinery,
        manufacturer,
        roboport,
        deep_drill,
        cryostat,
        accelerator,
        containment,
        quantum_fab,
    )
    parts = {o.name: o for m in modules for o in m.build_all()}
    parts.update({o.name: o for o in energy_build.parts(energy_build.primary())})
    for obj in list(parts.values()):
        if obj.name.endswith(("_base", "_body")) and tris(obj) > 2500:
            name = obj.name + "_lod1"
            low = obj.copy()
            low.name = name
            low.data = obj.data.copy()
            bpy.context.collection.objects.link(low)
            decimate_to(low, int(tris(obj) * 0.24), name)
            print(f"LOD {name}: {tris(low)}/{tris(obj)}")
    parts.update({o.name: o for o in drone_model.build_parts()})
    parts.update({o.name: o for o in train_model.build_parts()})
    parts.update({o.name: o for o in rover_model.build_parts()})
    parts.update({o.name: o for o in bot_model.build_parts()})
    parts.update({o.name: o for o in capsule_model.build_parts()})
    for name, obj in parts.items():
        print(f"  {name:<20} {tris(obj):>6} tris")
    path = os.path.join(OUT, "machines.glb")
    export_glb(path)
    pack_surface(path)
    print(f"wrote {OUT} in {time.time() - t0:.1f}s")
    if "--preview" in args:
        parts.update(
            {
                o.name: o
                for o in assembler.build_all() + splitter.build_all() + nexus.build_all() + build_utility.parts()
            }
        )
        import preview_machines

        preview_machines.render(args[args.index("--preview") + 1], parts)


main()
if "--main-only" not in sys.argv:
    assembler.export_cell()
    splitter.export_splitter()
    nexus.export_nexus()
    build_utility.export_utilities()
