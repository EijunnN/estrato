"""Hard-surface kit (character and machines), authored in three.js space (Y up, -Z forward, meters).

Every primitive returns a temporary Blender object; `Part.add` bakes its modifier
stack, assigns one of the suit materials `M` and merges it. `Part.build` bakes
ambient occlusion, rotates into Blender space and writes one mesh with per-vertex
color plus `_tint` (share of the player's suit color), `_glow`, `_rough` and
`_metal`, which the game's suit shader reads.
"""

import math

import bmesh
import bpy
from mathutils import Euler, Matrix, Vector

from common import bake_ao, evaluated_mesh, hex_linear, link, make_mesh

TO_BLENDER = Matrix.Rotation(math.pi / 2, 4, "X")  # three (x, y, z) -> Blender (x, -z, y)


def rad(d):
    return math.radians(d)


def at(x=0.0, y=0.0, z=0.0, rx=0.0, ry=0.0, rz=0.0, s=(1.0, 1.0, 1.0)):
    rot = Euler((rx, ry, rz), "XYZ").to_matrix().to_4x4()
    return Matrix.Translation((x, y, z)) @ rot @ Matrix.Diagonal((*s, 1.0))


def frame(origin, x_axis, y_axis):
    """Matrix whose local X/Y follow the given directions (Z completes the basis)."""
    x = Vector(x_axis).normalized()
    z = x.cross(Vector(y_axis)).normalized()
    y = z.cross(x)
    m = Matrix((x, y, z)).transposed().to_4x4()
    m.translation = Vector(origin)
    return m


def surf(a, y, r, tilt=0.0):
    """Frame on a cylinder around Y: local Z points out at angle `a` (0 = +Z, 90 = +X)."""
    return at(r * math.sin(a), y, r * math.cos(a), 0.0, a, 0.0) @ at(rx=tilt)


def mat(hex_, tint=0.0, glow=0.0, rough=0.6, metal=0.0):
    return {"color": hex_linear(hex_), "tint": tint, "glow": glow, "rough": rough, "metal": metal}


M = {
    "plate": mat("#e4e1da", tint=1.0, rough=0.42, metal=0.12),  # armor in the player's color
    "fabric": mat("#2b2e33", rough=0.92),
    "olive": mat("#45463b", rough=0.9),
    "rubber": mat("#17181a", rough=0.82),
    "glove": mat("#2a2c30", rough=0.7, metal=0.05),
    "gunmetal": mat("#3d4249", rough=0.36, metal=0.8),
    "housing": mat("#24272c", rough=0.4, metal=0.45),
    "dark": mat("#141518", rough=0.5, metal=0.3),
    "steel": mat("#a9afb8", rough=0.26, metal=1.0),
    "glossy": mat("#07090b", rough=0.12, metal=0.3),
    "visor": mat("#0b1218", glow=0.06, rough=0.06, metal=0.7),
    "accent": mat("#ffffff", tint=1.0, glow=1.0, rough=0.4),  # light in the player's color
    "cyan": mat("#37d8ff", glow=1.0, rough=0.25),
    "cell": mat("#2fd0ff", glow=0.7, rough=0.15, metal=0.2),
    "lens": mat("#9ff0ff", glow=1.6, rough=0.05),
    "amber": mat("#ffae34", glow=1.0, rough=0.3),
    "lamp": mat("#fff2d2", glow=1.4, rough=0.2),
    # machines
    "paint": mat("#d8d3c6", rough=0.5, metal=0.15),  # industrial off-white
    "hazard": mat("#e8b21e", rough=0.45, metal=0.1),
    "concrete": mat("#77736b", rough=0.92),
    "copper": mat("#c8743c", rough=0.3, metal=1.0),
    "ceramic": mat("#e9e4d8", rough=0.25, metal=0.0),
    "white": mat("#ffffff", rough=0.4),  # recolored in game (beacons, fill gauges)
    "ember": mat("#ff7a26", glow=1.0, rough=0.6),
    "water": mat("#3d9ae6", glow=0.6, rough=0.3, metal=0.3),  # water flanges and bands
}


def _finish(bm, m, bevel=0.0, segs=2, angle=0.6, smooth=True):
    for f in bm.faces:
        f.smooth = smooth
    me = bpy.data.meshes.new("kit")
    bm.to_mesh(me)
    bm.free()
    obj = link(bpy.data.objects.new("kit", me))
    obj.matrix_world = m
    if bevel > 0:
        b = obj.modifiers.new("Bevel", "BEVEL")
        b.width, b.segments, b.limit_method, b.angle_limit = bevel, segs, "ANGLE", angle
        b.harden_normals = True
    return obj


LOD = True  # cap segment counts by size (see _lod_segs); set False to build at the authored detail


def _lod_segs(segs, r):
    """Segments a round part of radius `r` needs: tiny bolts read as hexagons, big silhouettes keep 24-32 sides."""
    if not LOD:
        return segs
    cap = 8 if r < 0.04 else 10 if r < 0.1 else 14 if r < 0.25 else 20 if r < 0.6 else 28
    return max(min(segs, cap), min(segs, 6))


def flat(obj):
    """Flat-shade a primitive: an unbeveled box or prism keeps its hard edges at 12 triangles."""
    for f in obj.data.polygons:
        f.use_smooth = False
    return obj


def box(sx, sy, sz, m, bevel=0.004, segs=2, taper=(1.0, 1.0)):
    """Beveled box; `taper` scales X/Z at the +Y end."""
    if LOD and segs > 1 and bevel < 0.04:
        segs = 1  # a rounded edge this small reads the same as a chamfer, at less than half the vertices
    if LOD and bevel > 0 and max(sx, sy, sz) < 0.08:
        bevel = 0.0  # a chamfer on a part this small is invisible; the smooth cube is 8 vertices instead of 24
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    for v in bm.verts:
        k = v.co.y + 0.5
        fx, fz = 1 + (taper[0] - 1) * k, 1 + (taper[1] - 1) * k
        v.co = Vector((v.co.x * sx * fx, v.co.y * sy, v.co.z * sz * fz))
    return _finish(bm, m, bevel, segs)


def cyl(r0, r1, h, m, segs=16, bevel=0.002, bsegs=1):
    """Capped cylinder/cone along Y, centered (r0 at -Y)."""
    segs = _lod_segs(segs, max(r0, r1))
    if LOD and (max(r0, r1) < 0.05 or bevel < 0.015):
        bevel = 0.0  # too small for a cap bevel to show
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=True, cap_tris=False, segments=segs, radius1=r0, radius2=r1, depth=h)
    bmesh.ops.rotate(bm, verts=bm.verts, cent=(0, 0, 0), matrix=Matrix.Rotation(-math.pi / 2, 3, "X"))
    return _finish(bm, m, bevel, bsegs)


def hull(points, m, bevel=0.0, smooth=False):
    """Convex hull of `points` (rocks, chunks): flat facets unless `smooth`."""
    bm = bmesh.new()
    for p in points:
        bm.verts.new(p)
    res = bmesh.ops.convex_hull(bm, input=list(bm.verts))
    inner = list({g for g in res["geom_interior"] + res["geom_unused"] if isinstance(g, bmesh.types.BMVert)})
    if inner:
        bmesh.ops.delete(bm, geom=inner, context="VERTS")
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return _finish(bm, m, bevel, 1, smooth=smooth)


def sphere(r, m, u=20, v=12):
    if LOD:
        u = _lod_segs(u, r)
        v = max(4, min(v, u // 2 + 1))
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=u, v_segments=v, radius=r)
    return _finish(bm, m)


def lathe(profile, m, segs=20, cap=False):
    """Revolve (radius, y) pairs (y increasing) around Y."""
    segs = _lod_segs(segs, max(r for r, _y in profile))
    bm = bmesh.new()
    rings = []
    for r, y in profile:
        rings.append([bm.verts.new((r * math.sin(j / segs * math.tau), y, r * math.cos(j / segs * math.tau))) for j in range(segs)])
    for a, b in zip(rings, rings[1:]):
        for j in range(segs):
            j2 = (j + 1) % segs
            bm.faces.new((a[j], a[j2], b[j2], b[j]))
    if cap:
        bm.faces.new(rings[0])
        bm.faces.new(rings[-1][::-1])
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return _finish(bm, m)


def ribbed(y0, y1, r0, r1, pitch=0.011, depth=0.0025):
    """Quilted sleeve profile for `lathe`."""
    n = max(2, int(abs(y1 - y0) / pitch * 4))
    pts = []
    for i in range(n + 1):
        t = i / n
        y = y0 + (y1 - y0) * t
        pts.append((r0 + (r1 - r0) * t - depth * (0.5 + 0.5 * math.cos((y - y0) / pitch * math.tau)), y))
    return pts


def shell(r, y0, y1, a0, a1, thick, m, segs_a=16, segs_y=4, bevel=0.0025):
    """Armor plate: part of a thick tube around Y (radius `r` may be a function of y)."""
    rf = r if callable(r) else (lambda _y: r)
    bm = bmesh.new()
    grids = []
    for off in (0.0, -thick):
        grid = []
        for i in range(segs_y + 1):
            y = y0 + (y1 - y0) * i / segs_y
            row = []
            for j in range(segs_a + 1):
                a = a0 + (a1 - a0) * j / segs_a
                rr = rf(y) + off
                row.append(bm.verts.new((rr * math.sin(a), y, rr * math.cos(a))))
            grid.append(row)
        grids.append(grid)
    o, n = grids
    for i in range(segs_y):
        for j in range(segs_a):
            bm.faces.new((o[i][j], o[i][j + 1], o[i + 1][j + 1], o[i + 1][j]))
            bm.faces.new((n[i][j], n[i + 1][j], n[i + 1][j + 1], n[i][j + 1]))
    for j in range(segs_a):
        bm.faces.new((o[0][j], n[0][j], n[0][j + 1], o[0][j + 1]))
        bm.faces.new((o[-1][j], o[-1][j + 1], n[-1][j + 1], n[-1][j]))
    for i in range(segs_y):
        bm.faces.new((o[i][0], o[i + 1][0], n[i + 1][0], n[i][0]))
        bm.faces.new((o[i][-1], n[i][-1], n[i + 1][-1], o[i + 1][-1]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return _finish(bm, m, bevel, 2)


def skin(points, radii, m=None, subsurf=2):
    """Organic tube through points (fingers, cables) with Skin + Subdivision."""
    bm = bmesh.new()
    layer = bm.verts.layers.skin.verify()
    prev = None
    for i, (p, r) in enumerate(zip(points, radii)):
        v = bm.verts.new(p)
        v[layer].radius = (r, r)
        v[layer].use_root = i == 0
        if prev:
            bm.edges.new((prev, v))
        prev = v
    obj = _finish(bm, m or Matrix())
    obj.modifiers.new("Skin", "SKIN").use_smooth_shade = True
    if subsurf:
        obj.modifiers.new("Subsurf", "SUBSURF").levels = subsurf
    return obj


class Part:
    """One game mesh merged from many primitives (hard edges kept, smooth areas welded)."""

    def __init__(self):
        self.co, self.no, self.faces = [], [], []
        self.mats = []
        self._index = {}

    def add(self, obj, material, mirror=False):
        me = evaluated_mesh(obj, "kit_eval")
        mw = obj.matrix_world.copy()
        if mirror:
            mw = Matrix.Diagonal((-1.0, 1.0, 1.0, 1.0)) @ mw
        nm = mw.to_3x3().inverted_safe().transposed()
        flip = mw.determinant() < 0
        normals = me.corner_normals
        tag = id(material)
        for poly in me.polygons:
            ids = []
            for li in poly.loop_indices:
                p = mw @ me.vertices[me.loops[li].vertex_index].co
                n = (nm @ normals[li].vector).normalized()
                key = (round(p.x, 5), round(p.y, 5), round(p.z, 5), round(n.x, 2), round(n.y, 2), round(n.z, 2), tag)
                i = self._index.get(key)
                if i is None:
                    i = self._index[key] = len(self.co)
                    self.co.append(p)
                    self.no.append(n)
                    self.mats.append(material)
                if i not in ids:  # welding can collapse tiny bevel faces
                    ids.append(i)
            if len(ids) >= 3:
                self.faces.append(tuple(reversed(ids)) if flip else tuple(ids))
        bpy.data.objects.remove(obj)
        bpy.data.meshes.remove(me)
        return self

    def build(self, name, ao_reach=0.05, rays=20, scale=(1.0, 1.0, 1.0)):
        """`scale` stretches the finished part: machines are authored at design size and exported larger."""
        sx, sy, sz = scale
        if scale != (1.0, 1.0, 1.0):
            self.co = [Vector((p.x * sx, p.y * sy, p.z * sz)) for p in self.co]
            self.no = [Vector((n.x / sx, n.y / sy, n.z / sz)).normalized() for n in self.no]
            ao_reach *= max(scale)
        ao = bake_ao(self.co, self.no, self.faces, rays=rays, reach=ao_reach) if ao_reach else [1.0] * len(self.co)
        cols = []
        for m, a in zip(self.mats, ao):
            k = 1.0 if m["glow"] > 0 else 0.3 + 0.7 * a
            cols.append(tuple(c * k for c in m["color"]))
        rot = TO_BLENDER.to_3x3()
        attrs = {key: [m[key[1:]] for m in self.mats] for key in ("_tint", "_glow", "_rough", "_metal")}
        return make_mesh(name, [TO_BLENDER @ p for p in self.co], self.faces, cols, None, [rot @ n for n in self.no], attrs)


def screen_mesh(name, width, length, center, curve=0.12, cols=6, rows=8):
    """Slightly curved display (UV 0..1, v toward +Y) for an in-game canvas texture."""
    co, uv, faces, no = [], [], [], []
    cx, cy, cz = center
    for i in range(rows + 1):
        for j in range(cols + 1):
            u, v = j / cols, i / rows
            x = (u - 0.5) * width
            co.append(TO_BLENDER @ Vector((cx + x, cy + (v - 0.5) * length, cz - x * x / (2 * curve))))
            no.append(TO_BLENDER.to_3x3() @ Vector((x / curve, 0, 1)).normalized())
            uv.append((u, v))
    for i in range(rows):
        for j in range(cols):
            a = i * (cols + 1) + j
            faces.append((a, a + 1, a + cols + 2, a + cols + 1))
    return make_mesh(name, co, faces, None, uv, no)


def flat_screen(name, width, height, center, yaw):
    """Flat display (UV 0..1, v up) facing `yaw` (0 = +Z, 90° = +X), its center at `center` (game space)."""
    cx, cy, cz = center
    s, c = math.sin(yaw), math.cos(yaw)
    co, uv, no = [], [], []
    for v in (0, 1):
        for u in (0, 1):
            x = (u - 0.5) * width  # along the viewer's right: (cos yaw, 0, -sin yaw)
            co.append(TO_BLENDER @ Vector((cx + x * c, cy + (v - 0.5) * height, cz - x * s)))
            no.append(TO_BLENDER.to_3x3() @ Vector((s, 0, c)))
            uv.append((u, v))
    return make_mesh(name, co, [(0, 1, 3, 2)], None, uv, no)


def export_glb(path):
    """Export every mesh in the scene with vertex colors and custom attributes, no materials."""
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
