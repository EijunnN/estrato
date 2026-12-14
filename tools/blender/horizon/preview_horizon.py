"""EEVEE previews of the Horizonte models: a lit three-quarter view, a second angle and a dark shot with a warm rim
light that shows only the silhouette. PREVIEW_ONLY=<prefix,prefix> renders just those groups."""

import math
import os

import bpy
from mathutils import Vector

from kit import TO_BLENDER, at
from preview import place, setup_scene, shoot, suit_material

PI = math.pi
# group: (parts with their pose, azimuth and elevation in degrees, distance factor, on the ground)
GROUPS = {
    "umbra": ([("umbra_body", at()), ("umbra_ring", at(rz=.3)), ("umbra_fins", at()), ("umbra_glow", at())], 38, 18, 1.0, False),
    "umbra_nose": ([("umbra_body", at()), ("umbra_ring", at(rz=.3)), ("umbra_fins", at())], 50, 16, 1.0, False, ((0, .3, 12.5), 8.5)),
    "umbra_tail": ([("umbra_body", at()), ("umbra_ring", at(rz=.3)), ("umbra_fins", at()), ("umbra_glow", at())], 150, 20, 1.0, False, ((0, .3, -12.0), 9.0)),
    "yard_cabin": ([("yard_keel", at()), ("yard_arms", at()), ("yard_dock", at()), ("yard_lights", at())], 40, 14, 1.0, False, ((6, 0, 10), 11.0)),
    "umbra_lod": ([("umbra_body_lod1", at()), ("umbra_ring", at()), ("umbra_fins", at())], 140, 25, 1.0, False),
    "yard": ([("yard_keel", at()), ("yard_arms", at()), ("yard_dock", at()), ("yard_lights", at()), ("umbra_body", at()), ("umbra_ring", at()), ("umbra_fins", at())], 55, 22, 1.0, False),
    "yard_front": ([("yard_keel", at()), ("yard_arms", at()), ("yard_dock", at()), ("yard_lights", at()), ("umbra_body", at()), ("umbra_ring", at()), ("umbra_fins", at())], 3, 4, .8, False),
    "yard_keel": ([("yard_keel", at())], 50, 20, 1.0, False),
    "yard_arms": ([("yard_keel", at()), ("yard_arms", at())], 50, 20, 1.0, False),
    "yard_lod": ([("yard_keel_lod1", at()), ("yard_arms_lod1", at()), ("yard_dock_lod1", at()), ("yard_lights", at())], 125, 15, 1.0, False),
    "anchor": ([("anchor_body", at()), ("anchor_core", at(ry=.4))], 30, 12, 1.05, True),
    "spine": ([("spine_seg", at())], 35, 22, .95, False),
    "corona_lod": ([("spine_seg_lod1", at()), ("arc_seg_lod1", at(0, 0, -9)), ("arc_glow", at(0, 0, -9))], 200, 25, .9, False),
    "arc": ([("arc_seg", at()), ("arc_glow", at())], 205, 20, .95, False),
    "lens": ([("lens_unit", at()), ("lens_glow", at())], 215, 15, 1.0, False),
    "radiator": ([("radiator_unit", at()), ("radiator_glow", at())], 30, 30, .95, False),
    "converter": ([("converter_unit", at()), ("converter_glow", at())], 35, 22, 1.0, False),
    "transmitter": ([("transmitter_unit", at()), ("transmitter_glow", at())], 35, 15, 1.0, False),
    "receiver": ([("beam_receiver_base", at()), ("beam_receiver_dish", at()), ("beam_receiver_glow", at())], 35, 10, 1.05, True),
    "probe": ([("probe_body", at()), ("probe_glow", at())], 40, 20, 1.0, False),
    "beacon": ([("beacon_body", at()), ("beacon_glow", at())], 40, 15, 1.0, False),
    "depot": ([("depot_body", at())], 40, 20, 1.0, False),
    "bay": ([("bay_body", at())], 40, 20, 1.0, False),
    "forge": ([("forge_body", at()), ("forge_glow", at())], 40, 18, 1.0, False),
    "crown": ([], 0, 0, 1.0, False),  # filled in by render(): one sector laid on its arc
}


def crown(parts):
    """A stretch of the crown as the game lays it: segments on a 150 m arc, the hole toward -Z of each."""
    items = []
    r = 150.0
    step = 2 * math.asin(20 / r)
    for i in range(-1, 2):
        a = i * step
        pose = at(r * math.sin(a), 0, r * math.cos(a) - r, ry=a)
        items += [("spine_seg", pose), ("arc_seg", pose @ at(0, 0, -9)), ("arc_glow", pose @ at(0, 0, -9))]
        items += [("lens_unit", pose @ at(0, 0, -24)), ("lens_glow", pose @ at(0, 0, -24))]
        items += [("converter_unit", pose @ at(-11, 0, 7)), ("converter_glow", pose @ at(-11, 0, 7))]
        items += [("radiator_unit", pose @ at(8, 9, 4, rx=PI / 2)), ("radiator_glow", pose @ at(8, 9, 4, rx=PI / 2))]
    items += [("transmitter_unit", at(0, 0, 14)), ("transmitter_glow", at(0, 0, 14))]
    return [it for it in items if it[0] in parts]


def render(directory, parts):
    os.makedirs(directory, exist_ok=True)
    scene, cam = setup_scene()
    cam.data.clip_end = 3000
    mat = suit_material()
    mat.use_backface_culling = True
    world = scene.world.node_tree.nodes["Background"]
    sun = bpy.data.objects["sun"]
    ground = bpy.data.objects["ground"]
    for o in parts.values():
        o.hide_render = True
    only = tuple(n for n in os.environ.get("PREVIEW_ONLY", "").split(",") if n)
    groups = dict(GROUPS)
    groups["crown"] = (crown(parts), 200, 28, .8, False)
    made = {}
    for name, (items, az, el, k, on_ground, *focus) in groups.items():
        if only and not name.startswith(only):
            continue
        items = [it for it in items if it[0] in parts]
        if not items or (name != "crown" and items[0][0] not in parts):
            continue
        if name in ("umbra_lod", "yard_lod", "corona_lod", "yard_keel", "yard_arms", "yard_front", "yard") and not all(n in parts for n, _ in GROUPS[name][0]):
            continue
        made[name] = ([place(parts[n], pose, mat) for n, pose in items], az, el, k, on_ground, focus)
        for o in made[name][0]:
            o.hide_render = True
    for name, (objs, az, el, k, on_ground, focus) in made.items():
        for o in objs:
            o.hide_render = False
        inv = TO_BLENDER.inverted()
        pts = [inv @ (o.matrix_world @ Vector(c)) for o in objs for c in o.bound_box]
        lo = Vector([min(q[i] for q in pts) for i in range(3)])
        hi = Vector([max(q[i] for q in pts) for i in range(3)])
        c, rad = (lo + hi) / 2, (hi - lo).length / 2
        if focus:
            c, rad = Vector(focus[0][0]), focus[0][1]
        ground.hide_render = not on_ground

        def eye(a, e, f=1.0):
            a, e = math.radians(a), math.radians(e)
            return c + Vector((math.sin(a) * math.cos(e), math.sin(e), math.cos(a) * math.cos(e))) * rad * 2.85 * k * f

        def light(e, strength, color, back):
            view = (c - e).normalized()
            right = view.cross(Vector((0, 1, 0))).normalized()
            d = (-view * .9 + right * .45 - Vector((0, .3, 0))) if back else (view * .55 + right * .5 - Vector((0, .75, 0)))
            sun.rotation_euler = (TO_BLENDER.to_3x3() @ d.normalized()).to_track_quat("-Z", "Y").to_euler()
            sun.data.energy, sun.data.color = strength, color

        shots = [("", az, el, False), ("_b", az + 155, el + 12, False), ("_rim", az, max(el - 8, 4), True)]
        for suffix, a, e_, dark in shots:
            e = eye(a, e_)
            if dark:
                world.inputs[0].default_value, world.inputs[1].default_value = (.02, .025, .04, 1), .25
                light(e, 5.0, (1.0, .7, .42), True)
            else:
                world.inputs[0].default_value, world.inputs[1].default_value = (.3, .34, .42, 1), .9
                light(e, 3.6, (1.0, .96, .9), False)
            shoot(scene, cam, os.path.join(directory, f"{name}{suffix}.png"), tuple(e), tuple(c), 50, (1280, 900))
        for o in objs:
            o.hide_render = True
