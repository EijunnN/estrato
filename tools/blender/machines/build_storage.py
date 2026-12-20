"""Blender -b -P tools/blender/machines/build_storage.py -- [preview directory]"""

import os
import sys
import bpy

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path[:0] = [HERE, os.path.dirname(HERE)]
import storage2, storage3, storage4
from common import decimate_to, tris
from compact import pack_surface
from kit import at, export_glb
from logistics.depots import warehouse

bpy.ops.wm.read_factory_settings(use_empty=True)
groups = [warehouse(n, mod) for n, mod in enumerate((storage2, storage3, storage4), 2)]
for group in groups:
    obj = group[0]
    low = obj.copy()
    low.name = obj.name + "_lod1"
    low.data = obj.data.copy()
    bpy.context.collection.objects.link(low)
    decimate_to(low, int(tris(obj) * 0.23), low.name)
    print(obj.name, tris(obj), tris(low))
path = os.path.normpath(os.path.join(HERE, "../../../assets/machines/storage.glb"))
export_glb(path)
pack_surface(path)
if "--" in sys.argv:
    from preview import setup_scene, place, shoot, suit_material

    scene, cam = setup_scene()
    material = suit_material()
    for obj in bpy.context.scene.objects:
        if obj.name.startswith("storage"):
            obj.hide_render = True
    for i, group in enumerate(groups):
        for obj in group:
            y = 0.38 if obj.name.endswith("_fill") else 0
            place(obj, at(i * 32, y, 0, ry=0.35 if obj.name.endswith("_rotor") else 0), material)
        d = [10, 13, 16][i]
        shoot(
            scene,
            cam,
            os.path.join(sys.argv[-1], obj.name + ".png"),
            (i * 32 + d * 0.64, d * 0.63, d),
            (i * 32, d * 0.27, 0),
            40,
            (720, 720),
        )
