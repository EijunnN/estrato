"""Boulders: sculpted from a dense sphere, colored (stone, strata, moss, lichen, AO), then decimated.

Every rock fits the old procedural footprint: horizontal radius ~1, sitting on
z = 0 with a buried skirt below, so the shared spawn data (scale, sink depth)
still works. `ROCK_SHAPES` in src/client/world/rock/RockPools.ts mirrors the
collider proportions of each variant.
"""

import math
import random

import bmesh
import bpy
from mathutils import Vector, noise

from common import bake_ao, decimate_to, hex_linear, link, make_mesh, rand_unit

# Albedo values are linear; the game material multiplies them by a light base.
VARIANTS = [
    dict(  # mossy granite boulder: round, cracked, green cap
        seed=11, squash=(1.0, 0.92, 0.78), cuts=5, flat=0.55, lump=0.16, cracks=1.3, crack_depth=0.05, radius=1.0,
        strata=0.0, grooves=0.0, top=0.82, stone=("#6d6a66", "#8a8379"), moss=0.75, lichen=0.35, sharp=False,
    ),
    dict(  # fractured rock: many planar breaks, crisp edges, sparse lichen
        seed=29, squash=(1.0, 0.8, 0.86), cuts=16, flat=1.0, lump=0.05, cracks=1.6, crack_depth=0.06, radius=1.0,
        strata=0.0, grooves=0.0, top=0.9, stone=("#7d7b78", "#9a958d"), moss=0.25, lichen=0.6, sharp=True,
    ),
    dict(  # sandstone slab: layered ledges, warm bands, moss on every shelf
        seed=47, squash=(1.0, 0.85, 0.5), cuts=6, flat=0.75, lump=0.1, cracks=1.2, crack_depth=0.04, radius=1.0,
        strata=1.0, grooves=0.0, top=0.5, stone=("#8f6e52", "#b8936c"), moss=0.6, lichen=0.25, sharp=False,
    ),
    dict(  # weathered menhir: tall, rain-carved grooves, dark basalt
        seed=83, squash=(0.62, 0.55, 1.5), cuts=5, flat=0.6, lump=0.12, cracks=1.4, crack_depth=0.05, radius=0.6,
        strata=0.0, grooves=1.0, top=1.75, stone=("#4f4f53", "#6c6a6a"), moss=0.45, lichen=0.5, sharp=False,
    ),
]

MOSS = hex_linear("#3d6a1a")
MOSS_DRY = hex_linear("#7d8a2e")
LICHEN = (hex_linear("#c98a2e"), hex_linear("#c9c8a0"))
LOD_TRIS = (2600, 300)


def smoothstep(a, b, x):
    t = min(1.0, max(0.0, (x - a) / (b - a)))
    return t * t * (3 - 2 * t)


def sculpt(v, rng):
    """Dense displaced icosphere for one variant (object space, Z up)."""
    bm = bmesh.new()
    bmesh.ops.create_icosphere(bm, subdivisions=6, radius=1.0)
    off = Vector((v["seed"] * 1.37, v["seed"] * 0.71, v["seed"] * 2.11))
    planes = []
    for _ in range(v["cuts"]):
        n = rand_unit(rng)
        n.z = n.z * 0.7 + (0.35 if n.z > 0 else -0.1)  # more breaks on the top and sides than below
        planes.append((n.normalized(), rng.uniform(0.5, 0.82)))
    sx, sy, sz = v["squash"]
    for vert in bm.verts:
        d = vert.co.normalized()
        p = Vector((d.x * sx, d.y * sy, d.z * sz))
        p += d * noise.fractal(p * 0.9 + off, 0.6, 2.0, 3) * v["lump"]
        for n, dist in planes:  # planar fractures, softened so edges read as chipped not cut
            k = p.dot(n) - dist
            if k > 0:
                p -= n * k * v["flat"]
        if v["strata"]:  # sedimentary ledges: each layer slightly recessed at its base
            t = (p.z + 0.4) * 7.0 + noise.noise(p * 1.5 + off) * 0.6
            f = t - math.floor(t)
            recess = (1 - smoothstep(0.0, 0.35, f)) * 0.09 * v["strata"]
            p.x *= 1 - recess
            p.y *= 1 - recess
        if v["grooves"]:  # vertical rain channels
            a = math.atan2(p.y, p.x)
            g = abs(math.sin(a * 4.5 + noise.noise(Vector((0, 0, p.z * 1.1)) + off) * 1.6))
            depth = (1 - smoothstep(0.0, 0.5, g)) * 0.16 * v["grooves"] * smoothstep(-0.3, 0.3, p.z)
            p.x *= 1 - depth
            p.y *= 1 - depth
        # Fissures: only some Voronoi cell borders crack open, and they are thin and deep.
        dists, pts = noise.voronoi(p * v["cracks"] + off, distance_metric="DISTANCE", exponent=2.5)
        edge = dists[1] - dists[0]
        opened = smoothstep(0.1, 0.35, noise.noise(pts[0] * 3.1 + pts[1] * 1.7))
        p -= d * (1 - smoothstep(0.0, 0.035, edge)) * v["crack_depth"] * opened
        p += d * noise.fractal(p * 6 + off, 0.7, 2.1, 3) * (0.012 if v["flat"] < 1 else 0.006)
        vert.co = p
    # Normalize: horizontal radius 1, top at v["top"], skirt flattened below ground.
    radius = max(math.hypot(q.co.x, q.co.y) for q in bm.verts)
    zmax = max(q.co.z for q in bm.verts)
    zmin = min(q.co.z for q in bm.verts)
    for q in bm.verts:
        z = (q.co.z - zmin) / (zmax - zmin)  # 0..1
        z = -0.35 + z * (v["top"] + 0.35)
        if z < -0.12:
            z = -0.12 + (z + 0.12) * 0.35
        q.co = Vector((q.co.x / radius * v["radius"], q.co.y / radius * v["radius"], z))
    bm.normal_update()
    return bm


def paint(v, bm, rng):
    """Per-vertex albedo: stone tones and speckle, strata bands, moss on upward faces, lichen, AO."""
    off = Vector((v["seed"] * 0.37, v["seed"] * 1.91, 5.0))
    lo, hi = hex_linear(v["stone"][0]), hex_linear(v["stone"][1])
    co = [q.co.copy() for q in bm.verts]
    normals = [q.normal.copy() for q in bm.verts]
    faces = [[q.index for q in f.verts] for f in bm.faces]
    ground = len(co)
    co += [Vector((-4, -4, -0.05)), Vector((4, -4, -0.05)), Vector((4, 4, -0.05)), Vector((-4, 4, -0.05))]
    ao = bake_ao(co, normals + [Vector((0, 0, 1))] * 4, faces + [[ground, ground + 1, ground + 2, ground + 3]], rays=20, reach=0.7)
    colors = []
    for p, n, occ in zip(co, normals, ao):
        t = noise.fractal(p * 1.6 + off, 0.5, 2.0, 3) * 0.5 + 0.5
        if v["strata"]:
            band = math.sin((p.z + noise.noise(p * 0.8 + off) * 0.15) * 44) * 0.5 + 0.5
            t = t * 0.5 + band * 0.5
        c = [lo[i] + (hi[i] - lo[i]) * t for i in range(3)]
        speck = 0.86 + 0.28 * (noise.noise(p * 24 + off) * 0.5 + 0.5)
        c = [x * speck for x in c]
        if v["grooves"]:  # dark water streaks running down the channels
            streak = smoothstep(0.35, 0.8, noise.noise(Vector((p.x * 9, p.y * 9, p.z * 0.6)) + off) * 0.5 + 0.5)
            c = [x * (1 - 0.35 * streak) for x in c]
        up = n.z
        moss_mask = smoothstep(0.25, 0.75, up) * smoothstep(0.35, 0.6, noise.fractal(p * 2.2 + off, 0.5, 2.0, 3) * 0.5 + 0.5 + 0.25 * up)
        moss_mask *= v["moss"] * smoothstep(-0.1, 0.25, p.z)
        moss = [MOSS[i] + (MOSS_DRY[i] - MOSS[i]) * (noise.noise(p * 5 + off) * 0.5 + 0.5) for i in range(3)]
        c = [c[i] + (moss[i] - c[i]) * moss_mask for i in range(3)]
        dists, _ = noise.voronoi(p * 5.5 + off * 2, distance_metric="DISTANCE", exponent=2.5)
        spot = (1 - smoothstep(0.08, 0.2, dists[0])) * smoothstep(-0.3, 0.6, n.z + 0.2) * v["lichen"]
        spot *= smoothstep(0.55, 0.7, noise.noise(p * 1.1 + off) * 0.5 + 0.5)
        lichen = LICHEN[int((noise.noise(p * 0.7 + off) + 1) * 1.5) % 2]
        c = [c[i] + (lichen[i] - c[i]) * spot * (1 - moss_mask) for i in range(3)]
        k = 0.35 + 0.65 * occ
        colors.append(tuple(x * k for x in c))
    return co[:ground], faces, colors


def rock(index, lods=(0, 1)):
    """Return {lod: object} for one variant."""
    v = VARIANTS[index]
    rng = random.Random(v["seed"])
    bm = sculpt(v, rng)
    co, faces, colors = paint(v, bm, rng)
    bm.free()
    hi = make_mesh(f"rock_{index}_hi", co, faces, colors)
    out = {}
    for lod in lods:
        obj = link(bpy.data.objects.new(f"rock_{index}_lod{lod}", hi.data.copy()))
        decimate_to(obj, LOD_TRIS[lod], f"rock_{index}_lod{lod}")
        me = obj.data
        me.polygons.foreach_set("use_smooth", [True] * len(me.polygons))
        if v["sharp"] and hasattr(me, "set_sharpness_by_angle"):
            me.set_sharpness_by_angle(angle=math.radians(38 if lod == 0 else 50))
        out[lod] = obj
    bpy.data.objects.remove(hi)
    return out
