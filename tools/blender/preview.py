"""EEVEE preview renders of the generated assets (approximating the game materials)."""

import math
import os

import bpy
from mathutils import Vector

from kit import TO_BLENDER


def node_material(name, build):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    nodes, links = mat.node_tree.nodes, mat.node_tree.links
    build(nodes, links, nodes["Principled BSDF"])
    return mat


def materials(atlas):
    def leaf(nodes, links, bsdf):
        tex = nodes.new("ShaderNodeTexImage")
        tex.image = atlas
        col = nodes.new("ShaderNodeVertexColor")
        mix = nodes.new("ShaderNodeMix")
        mix.data_type = "RGBA"
        mix.blend_type = "MULTIPLY"
        mix.inputs["Factor"].default_value = 1.0
        links.new(tex.outputs["Color"], mix.inputs["A"])
        links.new(col.outputs["Color"], mix.inputs["B"])
        links.new(mix.outputs["Result"], bsdf.inputs["Base Color"])
        links.new(tex.outputs["Alpha"], bsdf.inputs["Alpha"])
        bsdf.inputs["Roughness"].default_value = 0.85

    def vcol(nodes, links, bsdf):
        links.new(nodes.new("ShaderNodeVertexColor").outputs["Color"], bsdf.inputs["Base Color"])
        bsdf.inputs["Roughness"].default_value = 0.9

    def bark(nodes, links, bsdf):
        bsdf.inputs["Base Color"].default_value = (0.09, 0.055, 0.03, 1)

    def glow(nodes, links, bsdf):
        col = nodes.new("ShaderNodeVertexColor")
        attr = nodes.new("ShaderNodeAttribute")
        attr.attribute_name = "_glow"
        links.new(col.outputs["Color"], bsdf.inputs["Base Color"])
        links.new(col.outputs["Color"], bsdf.inputs["Emission Color"])
        mul = nodes.new("ShaderNodeMath")
        mul.operation = "MULTIPLY"
        mul.inputs[1].default_value = 6.0
        links.new(attr.outputs["Fac"], mul.inputs[0])
        links.new(mul.outputs["Value"], bsdf.inputs["Emission Strength"])

    return {
        "leaf": node_material("leaf", leaf),
        "vcol": node_material("vcol", vcol),
        "bark": node_material("bark", bark),
        "glow": node_material("glow", glow),
    }


def pick(obj, mats):
    name = obj.name
    if name.startswith("mushrooms"):
        return mats["glow"]
    if name.endswith("_trunk"):
        return mats["bark"]
    if name.startswith(("rock", "branches")):
        return mats["vcol"]
    return mats["leaf"]


def setup_scene():
    scene = bpy.context.scene
    for engine in ("BLENDER_EEVEE_NEXT", "BLENDER_EEVEE"):
        try:
            scene.render.engine = engine
            break
        except TypeError:
            continue
    scene.view_settings.view_transform = "AgX" if "AgX" in [i.identifier for i in scene.view_settings.bl_rna.properties["view_transform"].enum_items] else "Standard"
    world = bpy.data.worlds.new("sky")
    world.use_nodes = True
    world.node_tree.nodes["Background"].inputs[0].default_value = (0.45, 0.62, 0.85, 1)
    world.node_tree.nodes["Background"].inputs[1].default_value = 0.8
    scene.world = world
    sun = bpy.data.objects.new("sun", bpy.data.lights.new("sun", "SUN"))
    sun.data.energy = 3.5
    sun.rotation_euler = (0.85, 0.15, 0.7)
    scene.collection.objects.link(sun)
    ground = bpy.data.meshes.new("ground")
    ground.from_pydata([(-200, -200, 0), (200, -200, 0), (200, 200, 0), (-200, 200, 0)], [], [(0, 1, 2, 3)])
    g = bpy.data.objects.new("ground", ground)
    gm = node_material("groundmat", lambda n, l, b: b.inputs["Base Color"].default_value.__setitem__(slice(0, 3), (0.16, 0.2, 0.08)))
    ground.materials.append(gm)
    scene.collection.objects.link(g)
    cam = bpy.data.objects.new("cam", bpy.data.cameras.new("cam"))
    scene.collection.objects.link(cam)
    scene.camera = cam
    return scene, cam


def render(directory, atlas, trees, others):
    os.makedirs(directory, exist_ok=True)
    mats = materials(atlas)
    scene, cam = setup_scene()
    stony = [g for g in others if g[0].name.startswith(("rock", "branches"))]
    close = [g for g in others if g[0].name.startswith(("branches", "mushrooms", "fern_1", "flowers"))]
    groups = {"trees": trees, "stones": stony, "plants": [g for g in others if g not in stony], "closeup": close}
    for label, group in groups.items():
        everything = [o for objs in group for o in objs]
        for objs in groups.values():
            for o in (o for objs in objs for o in objs):
                o.hide_render = o not in everything
        x = 0.0
        tallest = 0.0
        for objs in group:
            width = max(max(o.dimensions.x, o.dimensions.y) for o in objs)
            for o in objs:
                if not o.data.materials:
                    o.data.materials.append(pick(o, mats))
                o.location = (x + width / 2, 0, 0)
                tallest = max(tallest, o.dimensions.z)
            x += width + (1.0 if label == "trees" else 0.3)
        cam.data.lens = 50
        fov = 2 * math.atan(18 / cam.data.lens)
        dist = (x / 2) / math.tan(fov / 2) * 1.02
        cam.location = Vector((x / 2, -dist, tallest * 0.55 + dist * 0.12))
        cam.rotation_euler = (math.radians(90 - math.degrees(math.atan2(dist * 0.12, dist))), 0, 0)
        scene.render.resolution_x, scene.render.resolution_y = 2000, 700 if label == "trees" else 520
        scene.render.filepath = os.path.join(directory, f"{label}.png")
        bpy.ops.render.render(write_still=True)


# ---- hard-surface previews (character, machines): the suit shader approximated in EEVEE ----

SUIT = (0.9, 0.38, 0.08)  # suit color used for the preview (linear)
GLOW = (1.0, 0.45, 0.1)


def suit_material():
    mat = bpy.data.materials.new("suit")
    mat.use_nodes = True
    nodes, links = mat.node_tree.nodes, mat.node_tree.links
    bsdf = nodes["Principled BSDF"]

    def attr(name):
        a = nodes.new("ShaderNodeAttribute")
        a.attribute_name = name
        return a.outputs["Fac"]

    vcol = nodes.new("ShaderNodeVertexColor").outputs["Color"]
    tint = attr("_tint")
    base = nodes.new("ShaderNodeMix")
    base.data_type, base.blend_type = "RGBA", "MULTIPLY"
    links.new(tint, base.inputs["Factor"])
    links.new(vcol, base.inputs["A"])
    base.inputs["B"].default_value = (*SUIT, 1)
    links.new(base.outputs["Result"], bsdf.inputs["Base Color"])
    emit = nodes.new("ShaderNodeMix")
    emit.data_type = "RGBA"
    links.new(tint, emit.inputs["Factor"])
    links.new(vcol, emit.inputs["A"])
    emit.inputs["B"].default_value = (*GLOW, 1)
    links.new(emit.outputs["Result"], bsdf.inputs["Emission Color"])
    strength = nodes.new("ShaderNodeMath")
    strength.operation = "MULTIPLY"
    strength.inputs[1].default_value = 4.0
    links.new(attr("_glow"), strength.inputs[0])
    links.new(strength.outputs["Value"], bsdf.inputs["Emission Strength"])
    links.new(attr("_rough"), bsdf.inputs["Roughness"])
    links.new(attr("_metal"), bsdf.inputs["Metallic"])
    return mat


def place(src, matrix_three, mat):
    """Instance `src` (stored in Blender space) at a three.js-space transform."""
    obj = bpy.data.objects.new(src.name + "_inst", src.data)
    obj.matrix_world = TO_BLENDER @ matrix_three @ TO_BLENDER.inverted()
    if not src.data.materials:
        src.data.materials.append(mat)
    bpy.context.scene.collection.objects.link(obj)
    return obj


def shoot(scene, cam, path, eye, target, lens=50, res=(1100, 1100)):
    eye_b, target_b = TO_BLENDER @ Vector(eye), TO_BLENDER @ Vector(target)
    cam.location = eye_b
    cam.rotation_euler = (target_b - eye_b).to_track_quat("-Z", "Y").to_euler()
    cam.data.lens = lens
    scene.render.resolution_x, scene.render.resolution_y = res
    scene.render.filepath = path
    bpy.ops.render.render(write_still=True)


