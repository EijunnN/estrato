"""Builds the placeable machines with Blender.

    blender -b -P tools/blender/machines/build.py -- [--preview <dir>]

Writes assets/machines/machines.glb (extractor_*, generator_*, pole_*, smelter_*,
storage_*, support_*, splitter_*, merger_*, assembler_*, pump_*, turbine_*, pipe_support_*, nexus_*, smart_splitter_*
lift_*, solar_*, battery_*, drone_port_*, power_tower_*, train_station_*, rail_pillar_*, fluid_tank_*, gas_collector_*, refinery_*, reactor_*, manufacturer_*, floodlight_*, radar_tower_*, roboport_*, logic_sensor_*, power_switch_*, sign_panel_*, the cargo drone's drone_* meshes, the
train's train_* meshes (train_model.py), the construction bot's constructor_bot_* meshes (bot_model.py) and the crashed
capsule's capsule_* meshes (capsule_model.py); each module documents its origin, animated parts and item ports).
"""

import os
import sys
import time

import bpy

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path[:0] = [HERE, os.path.dirname(HERE)]

import fusion, annihilator
import assembler  # noqa: E402
import battery  # noqa: E402
import bot_model  # noqa: E402
import capsule_model  # noqa: E402
import drone_model  # noqa: E402
import drone_port  # noqa: E402
import extractor  # noqa: E402
import floodlight  # noqa: E402
import fluid_tank  # noqa: E402
import gas_collector  # noqa: E402
import generator  # noqa: E402
import lift  # noqa: E402
import logic_sensor  # noqa: E402
from compact import pack_surface
import manufacturer  # noqa: E402
import merger  # noqa: E402
import nexus  # noqa: E402
import pipe_support  # noqa: E402
import pole  # noqa: E402
import power_switch  # noqa: E402
import power_tower  # noqa: E402
import rail_pillar  # noqa: E402
import reactor  # noqa: E402
import refinery  # noqa: E402
import roboport  # noqa: E402
import deep_drill, cryostat, cooling_tower, accelerator, containment, quantum_fab
import pump  # noqa: E402
import radar_tower  # noqa: E402
import sign_panel  # noqa: E402
import smart_splitter  # noqa: E402
import smelter  # noqa: E402
import solar  # noqa: E402
import splitter  # noqa: E402
import storage  # noqa: E402
import support  # noqa: E402
import train_model  # noqa: E402
import train_station  # noqa: E402
import turbine  # noqa: E402
from common import decimate_to, tris  # noqa: E402
import rover_model
from kit import export_glb  # noqa: E402

OUT = os.path.normpath(os.path.join(HERE, "..", "..", "..", "assets", "machines"))


def reactor_lod(name, budget):
    # Thin, high-contrast markings would otherwise disappear during edge collapse.
    bands = reactor.Part()
    reactor.tower_bands(bands, distant=True)
    trim = bands.build("tower_trim", 0)
    low = reactor.body(trim=False)
    low.name = name
    decimate_to(low, budget - tris(trim), name)
    bpy.ops.object.select_all(action="DESELECT")
    low.select_set(True)
    trim.select_set(True)
    bpy.context.view_layer.objects.active = low
    bpy.ops.object.join()
    return low


def main():
    args = sys.argv[sys.argv.index("--") + 1 :] if "--" in sys.argv else []
    t0 = time.time()
    bpy.ops.wm.read_factory_settings(use_empty=True)
    os.makedirs(OUT, exist_ok=True)
    modules = (extractor, generator, pole, smelter, storage, support, splitter, merger, assembler, pump, turbine, pipe_support, nexus, smart_splitter, lift, solar, battery, drone_port, power_tower, train_station, rail_pillar, fluid_tank, gas_collector, refinery, reactor, manufacturer, floodlight, radar_tower, roboport, logic_sensor, power_switch, sign_panel, deep_drill, cryostat, cooling_tower, accelerator, containment, quantum_fab, fusion, annihilator)
    parts = {o.name: o for m in modules for o in m.build_all()}
    for obj in list(parts.values()):
        if obj.name.endswith(("_base", "_body")) and tris(obj) > 2500:
            name = obj.name + "_lod1"
            if obj.name == "reactor_body":
                low = reactor_lod(name, int(tris(obj) * .29))
            else:
                low = obj.copy()
                low.name = name
                low.data = obj.data.copy()
                bpy.context.collection.objects.link(low)
                decimate_to(low, int(tris(obj) * .24), name)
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
        import preview_machines

        preview_machines.render(args[args.index("--preview") + 1], parts)


main()
