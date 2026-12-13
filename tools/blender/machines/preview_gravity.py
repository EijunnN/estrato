"""EEVEE previews of the gravity line at game size, by day and by night, with a 1.68 m eye-height marker.

PREVIEW_ONLY=<prefix,prefix> renders just those shots. Back faces are culled like in the game.
"""

import math
import os

import bpy

import hover_model
from kit import M, Part, at, cyl
from preview import place, setup_scene, shoot, suit_material

SPECS = (("graviton_synth", 2.95, 7.2, 8), ("field_forge", 3.6, 6.4, 30), ("gravity_field", 2.1, 5.4, 35), ("grav_coupler", 1.7, 4.6, 35),
         ("grav_anchor", 1.5, 6.0, 20), ("grav_lift", 1.7, 3.0, 25), ("hover_pad", 3.2, 1.2, 30))
GAP = 14.0


def marker():
    p = Part()
    p.add(cyl(.18, .18, 1.68, at(0, .84, 0), segs=12), M["hazard"])
    return p.build("eye_marker", 0)


def render(directory, parts):
    os.makedirs(directory, exist_ok=True)
    scene, cam = setup_scene()
    mat = suit_material()
    mat.use_backface_culling = True
    post = marker()
    for o in list(parts.values()) + [post]:
        o.hide_render = True
    shots = {}
    x = 0.0
    for name, r, h, deg in SPECS:
        if name + "_body" in parts:
            for part in ("body", "rotor", "screen"):
                if f"{name}_{part}" in parts:
                    place(parts[f"{name}_{part}"], at(x, 0, 0, ry=.35 if part == "rotor" else 0), mat)
            place(post, at(x + r * .8, 0, r + .5), mat)
            d = max(2 * r, h)
            k = (d * 1.55 + 1)
            shots[name] = ((x + k * math.sin(math.radians(deg)), h * .62 + 1.4, k * math.cos(math.radians(deg))), (x, h * .46, 0), 35, (1100, 1100))
            shots[name + "_back"] = ((x - d * .9, h * .9 + 1.5, -d * 1.2), (x, h * .42, 0), 35, (1000, 1000))
            shots[name + "_low"] = ((x - d * .5, 1.5, d * 1.25 + 1), (x, h * .5, 0), 30, (1000, 1100))
        x += GAP
    if "hover_body" in parts:
        fly = .45
        place(parts["hover_body"], at(x, fly, 0), mat)
        for k, (px, py, pz) in enumerate(hover_model.PODS):
            place(parts["hover_pod"], at(x + px, fly + py, pz, rx=.12 if pz > 0 else -.08), mat)
        place(post, at(x + 2.9, 0, 1.2), mat)
        shots["hover"] = ((x + 5.2, 3.2, 6.6), (x, 1.3, 0), 35, (1300, 1000))
        shots["hover_rear"] = ((x - 5.5, 3.0, -6.2), (x, 1.3, 0), 35, (1300, 1000))
        shots["hover_side"] = ((x + 9.0, 1.6, .3), (x, 1.4, 0), 35, (1300, 800))
        shots["hover_under"] = ((x + 3.2, .25, 4.6), (x, 1.2, 0), 28, (1300, 900))
        place(parts["hover_pod"], at(x, 1.0, 6.0, rx=.5), mat)
        shots["pod"] = ((x + 1.3, 1.9, 8.0), (x, 1.0, 6.0), 40, (900, 800))
        shots["pod_under"] = ((x + .9, .25, 7.8), (x, 1.0, 6.0), 40, (900, 800))
    x += GAP
    if "anomaly_rock" in parts:
        place(parts["anomaly_rock"], at(x, 3.2, 0), mat)
        place(parts["anomaly_crystal"], at(x + 4.5, 0, 1.0), mat)
        place(post, at(x + 2.6, 0, 2.2), mat)
        shots["anomaly"] = ((x + 5.0, 2.2, 9.5), (x + 1.8, 2.0, 0), 35, (1300, 1000))
        shots["anomaly_top"] = ((x - 4.5, 6.5, 6.0), (x, 3.0, 0), 35, (1000, 900))
    only = tuple(os.environ.get("PREVIEW_ONLY", "").split(","))
    wanted = {n: s for n, s in shots.items() if not any(only) or n.startswith(only)}
    for name, (eye, target, lens, size) in wanted.items():
        shoot(scene, cam, os.path.join(directory, f"{name}.png"), eye, target, lens, size)
    if os.environ.get("PREVIEW_NIGHT", "1") != "0":
        scene.world.node_tree.nodes["Background"].inputs[1].default_value = .025
        bpy.data.objects["sun"].data.energy = .08
        for name, (eye, target, lens, size) in wanted.items():
            if name.endswith(("_back", "_low", "_side", "_rear", "_top")):
                continue
            shoot(scene, cam, os.path.join(directory, f"{name}_night.png"), eye, target, lens, size)
