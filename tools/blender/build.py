"""Builds every Estrato world asset with Blender.

    blender -b -P tools/blender/build.py -- [--preview <dir>]

Writes assets/world/world.glb (trees, rocks, branch piles and ground plants, each
mesh named `<kind>_<variant>_lod<n>[_<part>]`) and assets/world/foliage.webp (the
leaf/flower atlas). The game looks meshes up by name; see
src/client/world/models/modelLibrary.ts.
"""

import os
import sys
import time

import bpy

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)

import crystal  # noqa: E402
import life
import props  # noqa: E402
import rocks  # noqa: E402
from atlas import render_atlas  # noqa: E402
from common import tris  # noqa: E402
from trees import RECIPES  # noqa: E402

OUT = os.path.normpath(os.path.join(HERE, "..", "..", "assets", "world"))


def export_glb(path):
    wanted = dict(
        filepath=path,
        export_format="GLB",
        export_yup=True,
        export_apply=False,
        export_texcoords=True,
        export_normals=True,
        export_attributes=True,
        export_materials="NONE",
        export_vertex_color="ACTIVE",
        export_active_vertex_color_when_no_material=True,
        export_animations=False,
        export_skins=False,
        export_morph=False,
        export_cameras=False,
        export_lights=False,
    )
    known = bpy.ops.export_scene.gltf.get_rna_type().properties.keys()
    bpy.ops.export_scene.gltf(**{k: v for k, v in wanted.items() if k in known})


def report(name, *objs):
    print(f"  {name:<22} " + ", ".join(f"{o.name.split('_')[-1]} {tris(o)} tris" for o in objs if o))


def main():
    args = sys.argv[sys.argv.index("--") + 1 :] if "--" in sys.argv else []
    t0 = time.time()
    bpy.ops.wm.read_factory_settings(use_empty=True)
    os.makedirs(OUT, exist_ok=True)
    atlas = render_atlas(os.path.join(OUT, "foliage.webp"))

    trees, others = [], []
    print("trees:")
    for species, recipe, variants in RECIPES:
        for i, variant in enumerate(variants):
            for lod in (0, 1):
                trunk, foliage = recipe(variant, lod, f"{species}_{i}_lod{lod}")
                report(f"{species}_{i} lod{lod}", trunk, foliage)
                trees.append([o for o in (trunk, foliage) if o])
    print("rocks:")
    for i in range(len(rocks.VARIANTS)):
        lods = rocks.rock(i)
        report(f"rock_{i}", *lods.values())
        others.append([lods[0]])
        lods[1].hide_render = True
    print("props:")
    for i in range(len(props.PILES)):
        pile = props.branch_pile(i)
        report(f"branches_{i}", pile)
        others.append([pile])
    for name, obj in props.ground_cover().items():
        report(name, obj)
        others.append([obj])

    for obj in life.build():
        report(obj.name, obj)
        others.append([obj])

    print("crystal:")
    for obj in crystal.build():
        report(obj.name, obj)
        others.append([obj])

    export_glb(os.path.join(OUT, "world.glb"))
    print(f"wrote {OUT} in {time.time() - t0:.1f}s")
    if "--preview" in args:
        import preview

        preview.render(args[args.index("--preview") + 1], atlas, trees, others)


main()
