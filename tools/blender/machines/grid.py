"""G14 switchyard, geothermal works and dispatch centre. Run with Blender -b -P."""

import bpy, sys, os
from math import pi, cos, sin

here = os.path.dirname(__file__)
sys.path[:0] = [here, os.path.dirname(here)]
from energy.build import GRID, write
from kit import at

write("grid", GRID)

if "--" in sys.argv:
    from preview import setup_scene, place, shoot, suit_material

    originals = list(bpy.context.scene.objects)
    for o in originals:
        o.hide_render = True
    scene, cam = setup_scene()
    scene.render.engine = "CYCLES"
    scene.cycles.samples = 6
    scene.cycles.use_denoising = True
    cam.data.type = "ORTHO"
    cam.data.ortho_scale = 31
    material = suit_material()
    layout = {
        "geothermal": (-10, 0),
        "substation": (-2.8, -5),
        "transformer": (5, -5),
        "control_room": (10, 4),
        "battery_bank": (-1, 5),
        "breaker": (4, 4),
        "grid_socket": (4, 6),
    }
    for o in originals:
        if o.name.endswith("_lod1"):
            continue
        name = o.name.rsplit("_", 1)[0]
        if name in layout:
            x, z = layout[name]
            place(o, at(x, 0, z, ry=0.35 if x <= 0 else -0.35), material)
    shoot(scene, cam, sys.argv[-1], (0, 14, 34), (0, 2.7, 0), 46, (1440, 810))
