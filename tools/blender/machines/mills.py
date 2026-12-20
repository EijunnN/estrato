"""G10 workshops. Blender -b -P tools/blender/machines/mills.py [-- preview.png]."""

import bpy, sys, os

here = os.path.dirname(__file__)
sys.path[:0] = [here, os.path.dirname(here)]
from kit import at, export_glb
from common import tris, decimate_to
from compact import pack_surface
from extraction.line import mill

bpy.ops.wm.read_factory_settings(use_empty=True)
names = [
    "excavator",
    "extractor2",
    "extractor3",
    "crusher",
    "rolling_mill",
    "wire_mill",
    "foundry",
    "mixer",
    "concrete_plant",
    "press",
    "chip_fab",
]

for name in names:
    body = mill(name, __import__(name).OUT_PORT)[0]
    low = body.copy()
    low.name = body.name + "_lod1"
    low.data = body.data.copy()
    bpy.context.collection.objects.link(low)
    decimate_to(low, int(tris(body) * 0.24), low.name)
path = os.path.normpath(os.path.join(here, "../../../assets/machines/mills.glb"))
export_glb(path)
pack_surface(path)
if "--" in sys.argv:
    from preview import setup_scene, place, shoot, suit_material

    parts = list(bpy.context.scene.objects)
    for o in parts:
        o.hide_render = True
    scene, cam = setup_scene()
    scene.render.engine = "CYCLES"
    scene.cycles.samples = 7
    scene.cycles.use_denoising = True
    bpy.data.objects["ground"].hide_render = True
    scene.render.film_transparent = True
    cam.data.type = "ORTHO"
    cam.data.ortho_scale = 44
    material = suit_material()
    scene.world.node_tree.nodes["Background"].inputs[1].default_value = 0.67
    for i, name in enumerate(names):
        for o in parts:
            if o.name not in [name + "_body", name + "_lamp", name + "_rotor", name + "_lower"]:
                continue
            y, z = (
                {0: (4.76, 0.86), 3: (2.33, 0), 4: (2.21, 0), 5: (2.54, 0), 8: (1.72, 1.42)}.get(i, (0, 0))
                if o.name.endswith("_rotor")
                else (1.514 if o.name.endswith("_lower") else 0, 0)
            )
            f = (
                at((i % 4 - 1.5) * 11, (1 - i // 4) * 11 - 3.45, 0)
                @ at(rx=0.35)
                @ at(ry=0.63 if i == 0 else -0.63)
            )
            place(o, f @ at(y=y, z=z, ry=0.79 if i == 0 and o.name.endswith("_rotor") else 0), material)
    shoot(scene, cam, sys.argv[-1], (0, 0, 66), (0, 0, 0), 46, (2400, 1800))
