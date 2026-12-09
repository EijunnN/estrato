"""Shared helpers for the Estrato world-asset generator (runs inside Blender, Z up)."""

import math
import random

import bmesh
import bpy
from mathutils import Vector, noise
from mathutils.bvhtree import BVHTree

UP = Vector((0.0, 0.0, 1.0))

# 4x2 atlas layout: (column, row), row 0 at the bottom of the image.
GRID = (4, 2)
TILES = {
    "leafA": (0, 0),
    "leafB": (1, 0),
    "fern": (2, 0),
    "flowersA": (3, 0),
    "needle": (0, 1),
    "fill": (1, 1),
    "tallgrass": (2, 1),
    "flowersB": (3, 1),
}


def srgb_to_linear(c):
    return c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4


def hex_linear(h):
    h = h.lstrip("#")
    return tuple(srgb_to_linear(int(h[i : i + 2], 16) / 255) for i in (0, 2, 4))


def tile_uv(tile, u, v, inset=0.015):
    cx, cy = TILES[tile]
    u = inset + min(1.0, max(0.0, u)) * (1 - 2 * inset)
    v = inset + min(1.0, max(0.0, v)) * (1 - 2 * inset)
    return ((cx + u) / GRID[0], (cy + v) / GRID[1])


def tris(obj):
    return sum(len(p.vertices) - 2 for p in obj.data.polygons) if obj else 0


def evaluated_mesh(obj, name):
    """Copy of `obj`'s mesh with its modifier stack applied."""
    me = bpy.data.meshes.new_from_object(obj.evaluated_get(bpy.context.evaluated_depsgraph_get()))
    me.name = name
    return me


def decimate_to(obj, target_tris, name):
    """Apply the modifier stack, collapsing to about `target_tris` triangles if denser."""
    old = obj.data
    old.name = name + ".src"  # free the name for the baked mesh (else it is exported as "<name>.001")
    baked = evaluated_mesh(obj, name)
    count = sum(len(p.vertices) - 2 for p in baked.polygons)
    if count > target_tris:
        bpy.data.meshes.remove(baked)
        obj.modifiers.new("Decimate", "DECIMATE").ratio = target_tris / count
        baked = evaluated_mesh(obj, name)
        baked.validate()  # collapsing leaves duplicate faces behind, which Blender flags as "not valid"
    obj.modifiers.clear()
    obj.data = baked
    if old.users == 0:
        bpy.data.meshes.remove(old)
    return obj


def bake_ao(co, normals, faces, rays=28, reach=0.9, seed=3):
    """Per-vertex ambient occlusion by ray casting a cosine-ish hemisphere."""
    tree = BVHTree.FromPolygons([tuple(p) for p in co], faces)
    rng = random.Random(seed)
    dirs = [rand_unit(rng) for _ in range(rays)]
    out = []
    for p, n in zip(co, normals):
        n = Vector(n).normalized()
        hit = 0.0
        total = 0.0
        origin = Vector(p) + n * 0.004
        for d in dirs:
            if d.dot(n) < 0:
                d = -d
            w = d.dot(n)
            total += w
            loc, _no, _i, dist = tree.ray_cast(origin, d, reach)
            if loc is not None:
                hit += w * (1 - dist / reach) ** 0.5
        out.append(1 - hit / total if total else 1.0)
    return out


class MeshBuilder:
    """Merges baked objects into one vertex-colored mesh (one draw per model)."""

    def __init__(self):
        self.co, self.no, self.col, self.faces = [], [], [], []

    def absorb(self, obj, color_fn):
        """Append `obj` (then delete it); color_fn(position, normal) -> linear rgb."""
        me = obj.data
        base = len(self.co)
        for v in me.vertices:
            p, n = obj.matrix_world @ v.co, (obj.matrix_world.to_3x3() @ v.normal).normalized()
            self.co.append(p)
            self.no.append(n)
            self.col.append(color_fn(p, n))
        self.faces.extend(tuple(base + i for i in poly.vertices) for poly in me.polygons)
        bpy.data.objects.remove(obj)
        if me.users == 0:
            bpy.data.meshes.remove(me)

    def shade(self, fn):
        """Multiply colors by fn(index) (e.g. baked AO)."""
        self.col = [tuple(c * fn(i) for c in col) for i, col in enumerate(self.col)]

    def build(self, name):
        return make_mesh(name, self.co, self.faces, self.col, None, self.no)


def pingpong(x):
    x = x % 2.0
    return 2.0 - x if x > 1.0 else x


def rand_unit(rng):
    while True:
        v = Vector((rng.uniform(-1, 1), rng.uniform(-1, 1), rng.uniform(-1, 1)))
        if 0.05 < v.length < 1.0:
            return v.normalized()


def link(obj):
    bpy.context.scene.collection.objects.link(obj)
    return obj


def make_mesh(name, co, faces, colors=None, uvs=None, normals=None, attrs=None):
    """Mesh from per-vertex arrays (linear float colors, UVs, custom normals).

    `attrs` maps names to per-vertex floats; names starting with "_" are exported
    to glTF as custom attributes (e.g. "_glow" for bioluminescent parts).
    """
    me = bpy.data.meshes.new(name)
    me.from_pydata([tuple(p) for p in co], [], faces)
    me.update()
    for attr_name, values in (attrs or {}).items():
        me.attributes.new(attr_name, "FLOAT", "POINT").data.foreach_set("value", list(values))
    if uvs is not None:
        layer = me.uv_layers.new(name="UVMap")
        for loop in me.loops:
            layer.data[loop.index].uv = uvs[loop.vertex_index]
    if colors is not None:
        attr = me.color_attributes.new("Color", "FLOAT_COLOR", "CORNER")
        for loop in me.loops:
            c = colors[loop.vertex_index]
            attr.data[loop.index].color = (c[0], c[1], c[2], 1.0)
        me.color_attributes.active_color = attr
        me.color_attributes.render_color_index = 0
    me.polygons.foreach_set("use_smooth", [True] * len(me.polygons))
    if normals is not None:
        me.normals_split_custom_set_from_vertices([tuple(n) for n in normals])
    return link(bpy.data.objects.new(name, me))


class Foliage:
    """Accumulates leaf cards and opaque hulls sharing one atlas material."""

    def __init__(self, tint):
        self.tint = tint
        self.co, self.no, self.uv, self.col, self.faces = [], [], [], [], []

    def vert(self, p, n, uv, k):
        self.co.append(Vector(p))
        self.no.append(Vector(n).normalized())
        self.uv.append(uv)
        self.col.append(tuple(c * k for c in self.tint))
        return len(self.co) - 1

    def ribbon(self, tile, base, d, w, n, length, a0, a1, u0, u1, normal_fn, shade_fn, segs=2, bow=0.0, curl=0.0):
        """Strip from `base` along `d`; spans a0..a1 along `w` (u0..u1); bent along `n`."""
        prev = None
        flip = (w * (a1 - a0)).cross(d).dot(n) < 0  # wind faces so they look along +n
        for i in range(segs + 1):
            t = i / segs
            c = base + d * (length * t) + n * (length * (bow * math.sin(math.pi * t) + curl * t * t))
            row = []
            for a, u in ((a0, u0), (a1, u1)):
                p = c + w * a
                row.append(self.vert(p, normal_fn(p), tile_uv(tile, u, t), shade_fn(p, t)))
            if prev:
                quad = (prev[0], prev[1], row[1], row[0])
                self.faces.append(quad[::-1] if flip else quad)
            prev = row

    def card(self, tile, center, d, w, n, length, width, normal_fn, shade_fn, segs=2, bow=0.1):
        base = center - d * (length * 0.5)
        self.ribbon(tile, base, d, w, n, length, -width / 2, width / 2, 0.0, 1.0, normal_fn, shade_fn, segs, bow)

    def hull(self, center, radius, subdiv, seed, normal_fn, shade_fn, squash=0.82, lump=0.28):
        """Opaque lumpy blob mapped onto the solid `fill` tile (blocks see-through)."""
        bm = bmesh.new()
        bmesh.ops.create_icosphere(bm, subdivisions=subdiv, radius=1.0)
        bm.verts.ensure_lookup_table()
        ids = {}
        off = Vector((seed * 3.17, seed * 1.31, seed * 0.77))
        for v in bm.verts:
            dr = v.co.normalized()
            r = radius * (1 + noise.noise(dr * 1.4 + off) * lump)
            p = Vector(center) + Vector((dr.x * r, dr.y * r, dr.z * r * squash))
            uv = tile_uv("fill", pingpong((p.x + p.z * 0.7) * 0.45), pingpong((p.y * 0.8 + p.z) * 0.45))
            ids[v.index] = self.vert(p, normal_fn(p), uv, shade_fn(p, 0.5))
        for f in bm.faces:
            self.faces.append(tuple(ids[v.index] for v in f.verts))
        bm.free()

    def tube(self, pts, r0, r1, sides, normal_fn, shade_fn):
        """Thin stalk (fern stems, fiddleheads) textured with the opaque `fill` tile."""
        prev = None
        for i, p in enumerate(pts):
            t = i / (len(pts) - 1)
            ahead = pts[min(i + 1, len(pts) - 1)] - pts[max(i - 1, 0)]
            ahead.normalize()
            side = ahead.cross(UP if abs(ahead.z) < 0.9 else Vector((1, 0, 0))).normalized()
            up = side.cross(ahead)
            r = r0 + (r1 - r0) * t
            row = []
            for j in range(sides + 1):
                a = j / sides * math.tau
                q = p + (side * math.cos(a) + up * math.sin(a)) * r
                row.append(self.vert(q, normal_fn(q), tile_uv("fill", j / sides, pingpong(t * 2)), shade_fn(q, t)))
            if prev:
                for j in range(sides):
                    self.faces.append((prev[j], prev[j + 1], row[j + 1], row[j]))
            prev = row

    def build(self, name):
        return make_mesh(name, self.co, self.faces, self.col, self.uv, self.no)


class Solid:
    """Opaque vertex-colored geometry built from lathed profiles (mushrooms and friends)."""

    def __init__(self):
        self.co, self.col, self.glow, self.faces = [], [], [], []

    def lathe(self, profile, matrix, segments, color_fn, glow_fn, wobble=0.0, seed=0):
        """Revolve (radius, height) pairs around local Z; matrix places the result.

        color_fn / glow_fn receive (angle, profile index, local point) -> rgb / float.
        """
        off = Vector((seed * 1.7, seed * 2.9, seed * 0.3))
        rings = []
        for k, (r, z) in enumerate(profile):
            ring = []
            for j in range(segments):
                a = j / segments * math.tau
                rr = r * (1 + wobble * noise.noise(Vector((math.cos(a) * 1.5, math.sin(a) * 1.5, z * 2)) + off))
                local = Vector((math.cos(a) * rr, math.sin(a) * rr, z))
                self.co.append(matrix @ local)
                self.col.append(color_fn(a, k, local))
                self.glow.append(glow_fn(a, k, local))
                ring.append(len(self.co) - 1)
            rings.append(ring)
        for a, b in zip(rings, rings[1:]):
            for j in range(segments):
                j2 = (j + 1) % segments
                self.faces.append((a[j], a[j2], b[j2], b[j]))
        return rings

    def build(self, name):
        obj = make_mesh(name, self.co, self.faces, self.col, attrs={"_glow": self.glow})
        return obj


class Skeleton:
    """Branch graph meshed with Blender's Skin modifier (organic forks)."""

    def __init__(self):
        self.co, self.rad, self.level, self.edges = [], [], [], []

    def node(self, p, r, parent=None, level=0):
        self.co.append(Vector(p))
        self.rad.append(r)
        self.level.append(level)
        i = len(self.co) - 1
        if parent is not None:
            self.edges.append((parent, i))
        return i

    def chain(self, start, direction, length, r0, r1, segs, rng, level=0, wobble=0.1, lift=0.0):
        d = Vector(direction).normalized()
        cur = start
        for i in range(1, segs + 1):
            d = (d + rand_unit(rng) * wobble + UP * lift).normalized()
            p = self.co[cur] + d * (length / segs)
            cur = self.node(p, r0 + (r1 - r0) * i / segs, cur, level)
        return cur, d

    def build(self, name, max_level, subsurf, target_tris):
        keep = [i for i in range(len(self.co)) if self.level[i] <= max_level]
        remap = {old: new for new, old in enumerate(keep)}
        bm = bmesh.new()
        layer = bm.verts.layers.skin.verify()
        verts = []
        for old in keep:
            v = bm.verts.new(self.co[old])
            v[layer].radius = (self.rad[old], self.rad[old])
            v[layer].use_root = old == 0
            verts.append(v)
        for a, b in self.edges:
            if a in remap and b in remap:
                bm.edges.new((verts[remap[a]], verts[remap[b]]))
        me = bpy.data.meshes.new(name + "_skel")
        bm.to_mesh(me)
        bm.free()
        obj = link(bpy.data.objects.new(name, me))
        skin = obj.modifiers.new("Skin", "SKIN")
        skin.use_smooth_shade = True
        if subsurf:
            obj.modifiers.new("Subsurf", "SUBSURF").levels = 1
        decimate_to(obj, target_tris, name)  # the skin is far denser than a game trunk needs
        obj.data.polygons.foreach_set("use_smooth", [True] * len(obj.data.polygons))
        return obj
