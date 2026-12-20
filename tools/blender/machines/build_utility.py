"""Build the three Construction utilities and their distant meshes."""

import os
import sys
import bpy

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path[:0] = [HERE, os.path.dirname(HERE)]
from common import tris, decimate_to
from compact import pack_surface
from kit import export_glb
import floodlight, radar_tower, sign_panel


def parts():
    return floodlight.build_all() + radar_tower.build_all() + sign_panel.build_all()


def export_utilities():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    for obj in parts():
        print(obj.name, tris(obj))
        if tris(obj) <= 2500:
            continue
        low = obj.copy()
        low.name = obj.name + "_lod1"
        low.data = obj.data.copy()
        bpy.context.collection.objects.link(low)
        decimate_to(low, int(tris(obj) * 0.23), low.name)
    path = os.path.join(HERE, "../../../assets/machines/utility.glb")
    export_glb(path)
    pack_surface(path)


if __name__ == "__main__":
    export_utilities()
