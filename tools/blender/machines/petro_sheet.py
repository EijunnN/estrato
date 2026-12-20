"""Renders of the G11 machines: one shot each while modeling (`shots`), and the labelled presentation sheet (`sheet`)."""
import math
import os

import bpy
from mathutils import Vector

from kit import TO_BLENDER, at
from preview import place, setup_scene, shoot, suit_material

LABELS = {
    "oil_pump": "Extractor petrolifero Mk.1", "oil_derrick": "Torre de perforacion Mk.2",
    "oil_platform": "Plataforma petrolera marina", "distiller": "Torre de destilacion", "cracker": "Planta de craqueo",
    "fuel_refinery": "Refineria de combustible", "polymer_plant": "Planta de polimeros", "chem_plant": "Planta quimica",
    "electrolyzer": "Electrolizador", "treatment": "Planta de tratamiento", "packager": "Envasadora",
    "unpackager": "Desenvasadora", "fuel_gen": "Generador de combustible", "gas_turbine": "Turbina de gas",
    "combined": "Ciclo combinado", "tank2": "Deposito industrial", "tank3": "Gran deposito", "tank4": "Terminal petroquimica",
    "booster": "Bomba de presion Mk.1", "booster2": "Bomba de presion Mk.2", "check_valve": "Valvula antirretorno",
    "flow_valve": "Valvula reguladora", "fluid_splitter": "Distribuidor", "pipe_cross": "Cruce de tuberias",
    "flow_meter": "Medidor de caudal", "pipe_rack": "Soporte multiple", "fluid_dock": "Estacion de liquidos",
    "fuel_station": "Estacion de repostaje",
}


def _scene(samples=12):
    for o in list(bpy.context.scene.objects):
        o.hide_render = True
    scene, cam = setup_scene()
    scene.render.engine = "CYCLES"
    scene.cycles.samples = samples
    scene.cycles.use_denoising = True
    scene.world.node_tree.nodes["Background"].inputs[1].default_value = 0.75
    return scene, cam, suit_material()


def _put(name, parts, frame_m, material):
    """Instance a machine's parts at a three.js transform: the rotor at its pivot, a gauge two thirds full."""
    mod = __import__(name)
    made = []
    for o in parts:
        m = frame_m
        if o.name.endswith("_rotor"):
            m = frame_m @ at(*mod.PIVOT)
        if o.name.endswith("_level") and mod.GAUGE:
            m = frame_m @ at(0, mod.GAUGE[0], 0, s=(1, mod.GAUGE[1] * 0.66, 1))
        made.append(place(o, m, material))
    return made


def _person(material, frame_m):
    """A 1.8 m figure for scale."""
    me = bpy.data.meshes.new("person")
    import bmesh

    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=True, segments=10, radius1=0.24, radius2=0.2, depth=1.5, matrix=at(0, 0, 0.75))
    bmesh.ops.create_uvsphere(bm, u_segments=10, v_segments=6, radius=0.17, matrix=at(0, 0, 1.65))
    bm.to_mesh(me)
    bm.free()
    o = bpy.data.objects.new("person", me)
    mat = bpy.data.materials.new("person")
    mat.use_nodes = True
    b = mat.node_tree.nodes["Principled BSDF"]
    b.inputs["Base Color"].default_value = (1, 0.25, 0.05, 1)
    b.inputs["Emission Color"].default_value = (1, 0.3, 0.05, 1)
    b.inputs["Emission Strength"].default_value = 1.5
    me.materials.append(mat)
    o.matrix_world = TO_BLENDER @ frame_m @ TO_BLENDER.inverted() @ at()
    bpy.context.scene.collection.objects.link(o)
    return o


def shots(directory, names, built):
    os.makedirs(directory, exist_ok=True)
    scene, cam, material = _scene(10)
    bpy.data.objects["ground"].data.materials[0].node_tree.nodes["Principled BSDF"].inputs["Base Color"].default_value = (0.22, 0.21, 0.19, 1)
    for name in names:
        mod = __import__(name)
        if mod.ON_WATER:
            bpy.data.objects["ground"].location.z = -9.5
        made = _put(name, built[name], at(), material)
        made.append(_person(material, at(mod.R + 0.6, 0, mod.R * 0.5)))
        size = max(mod.R * 2.2, mod.H * 1.15)
        lo = -9 if mod.ON_WATER else 0
        for tag, yaw in (("a", 0.6), ("b", 0.6 + math.pi)):
            eye = (math.sin(yaw) * size * 1.9, mod.H * 0.62 + size * 0.5, math.cos(yaw) * size * 1.9)
            shoot(scene, cam, os.path.join(directory, f"{name}_{tag}.png"), eye, (0, (mod.H + lo) * 0.45, 0), 50, (1000, 1000))
        for o in made:
            bpy.data.objects.remove(o)
        bpy.data.objects["ground"].location.z = 0


def _label(text, x, y, size, color=(1, 1, 1, 1)):
    cu = bpy.data.curves.new("label", "FONT")
    cu.body = text
    cu.size = size
    cu.align_x = "CENTER"
    o = bpy.data.objects.new("label", cu)
    mat = bpy.data.materials.new("label")
    mat.use_nodes = True
    b = mat.node_tree.nodes["Principled BSDF"]
    b.inputs["Base Color"].default_value = color
    b.inputs["Emission Color"].default_value = color
    b.inputs["Emission Strength"].default_value = 2.0
    cu.materials.append(mat)
    o.location = (x, 0, y)  # Blender XZ plane faces the camera on -Y
    o.rotation_euler = (math.pi / 2, 0, 0)
    bpy.context.scene.collection.objects.link(o)
    return o


def sheet(path, names, built):
    """Every machine in a 7 x 4 grid seen from the same three-quarter angle, each scaled to its cell with a 1.8 m
    figure beside it and its real height written under its name."""
    scene, cam, material = _scene(24)
    bpy.data.objects["ground"].hide_render = True
    scene.render.film_transparent = False
    scene.world.node_tree.nodes["Background"].inputs[0].default_value = (0.035, 0.05, 0.075, 1)
    scene.world.node_tree.nodes["Background"].inputs[1].default_value = 1.0
    sun = bpy.data.objects["sun"]
    sun.data.energy = 5.2
    sun.rotation_euler = (0.9, 0.0, -0.5)
    fill = bpy.data.objects.new("fill", bpy.data.lights.new("fill", "SUN"))
    fill.data.energy = 2.4
    fill.data.color = (0.6, 0.75, 1.0)
    fill.rotation_euler = (1.2, 0, 2.4)
    scene.collection.objects.link(fill)
    cols, cell_w, cell_h = 7, 12.0, 13.8
    rows = math.ceil(len(names) / cols)
    cam.data.type = "ORTHO"
    cam.data.ortho_scale = cols * cell_w + 2
    tilt = at(rx=0.42) @ at(ry=-0.62)
    for i, name in enumerate(names):
        mod = __import__(name)
        cx = (i % cols - (cols - 1) / 2) * cell_w
        cy = ((rows - 1) / 2 - i // cols) * cell_h
        lo = -9 if mod.ON_WATER else 0
        span = max(mod.H - lo, mod.R * 2.6)
        s = min(9.4 / span, 3.2)
        base = at(cx, cy - 3.5 - lo * s, 0) @ tilt @ at(s=(s, s, s))
        _put(name, built[name], base, material)
        _person(material, base @ at(-(mod.R + 0.5), 0, -mod.R * 0.2))
        _label(LABELS[name], cx, cy - 6.05, 0.62)
        _label(f"{mod.H:g} m  ·  R {mod.R:g} m", cx, cy - 6.7, 0.44, (0.45, 0.85, 1, 1))
    _label("ESTRATO  ·  G11  ·  REVOLUCION PETROQUIMICA E INGENIERIA DE FLUIDOS", 0, rows * cell_h / 2 + 0.6, 1.05, (1, 0.7, 0.25, 1))
    eye = Vector((0, 0.35, 120))
    shoot(scene, cam, path, tuple(eye), (0, 0.35, 0), 50, (3360, int(3360 * (rows * cell_h + 3.2) / (cols * cell_w + 2))))
