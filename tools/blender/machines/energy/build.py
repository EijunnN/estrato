"""Energy assets for machines/build.py and machines/grid.py."""

import os
import bpy

root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
from energy import grid, lines, works
from energy.hardware import Unit
from common import tris, decimate_to
from kit import export_glb
from compact import pack_surface

GRID = (
    grid.battery_bank,
    grid.geothermal,
    grid.transformer,
    grid.substation,
    grid.grid_socket,
    grid.breaker,
    grid.control_room,
)


def parts(recipes):
    for make in recipes:
        u = Unit(make.__name__)
        make(u)
        yield from u.build()


def write(bundle, recipes):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    for obj in parts(recipes):
        print(obj.name, tris(obj))
        if obj.name.endswith("_body") and tris(obj) > 2500:
            low = obj.copy()
            low.name = obj.name + "_lod1"
            low.data = obj.data.copy()
            bpy.context.collection.objects.link(low)
            decimate_to(low, int(tris(obj) * 0.237), low.name)
    path = os.path.join(root, "../../../assets/machines/" + bundle + ".glb")
    export_glb(path)
    pack_surface(path)


def primary():
    from energy import physics

    return (
        works.pump,
        works.generator,
        works.turbine,
        works.solar,
        works.battery,
        physics.reactor,
        physics.cooling_tower,
        physics.fusion,
        physics.annihilator,
        lines.pole,
        lines.power_tower,
        lines.power_switch,
        lines.logic_sensor,
    )
