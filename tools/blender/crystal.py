"""Núcleo Estrático (overclock core): a floating faceted violet crystal ringed by glowing gold bands.

Shared geometry (Blender space, Z up, the crystal axis along Z, about 1.0 m tall) used by the world model
(`overclock_core_crystal` + `overclock_core_rings`, built here) and by the item model (items/overclock.py).
Per-vertex `_glow` drives emission in the game, like the mushrooms.
"""

import math
import random

import bmesh
from mathutils import Matrix, Vector

from common import hex_linear, make_mesh

DEEP = hex_linear("#5a22c8")
PALE = hex_linear("#d6b8ff")
GOLD = hex_linear("#ffcc55")
SIDES = 7
RING_MINOR = 0.025


def _lerp(a, b, t):
    return tuple(a[i] + (b[i] - a[i]) * t for i in range(3))


def pieces(split=False):
    """Convex pieces as dicts(role, pts, ts): ts is each point's paleness (0 deep core .. 1 tip).

    split=False gives the crystal as one hull; split=True cuts it into the prism body and the two tip caps
    (the item gives the caps their own, brighter material). Satellite shards hug the waist.
    """
    rng = random.Random(11)
    ang = [(i + rng.uniform(-0.22, 0.22)) / SIDES * math.tau for i in range(SIDES)]
    jit = [1 + rng.uniform(-0.1, 0.1) for _ in range(SIDES)]
    jit2 = [1 + rng.uniform(-0.12, 0.12) for _ in range(SIDES)]

    def ring(r, z, jits, t):
        pts = [Vector((math.cos(a) * r * j, math.sin(a) * r * j, z)) for a, j in zip(ang, jits)]
        return pts, [t + (0.14 if i % 2 else 0.0) for i in range(SIDES)]

    lo, lo_t = ring(0.165, -0.21, jit2, 0.3)
    mid, mid_t = ring(0.225, 0.0, jit, 0.08)
    hi, hi_t = ring(0.15, 0.2, jit2, 0.3)
    tip_hi, tip_lo = Vector((0.02, -0.015, 0.5)), Vector((-0.03, 0.02, -0.5))
    out = []
    if split:
        out.append(dict(role="body", pts=lo + mid + hi, ts=lo_t + mid_t + hi_t))
        out.append(dict(role="cap", pts=hi + [tip_hi], ts=hi_t + [1.0]))
        out.append(dict(role="cap", pts=lo + [tip_lo], ts=lo_t + [1.0]))
    else:
        out.append(dict(role="body", pts=lo + mid + hi + [tip_hi, tip_lo], ts=lo_t + mid_t + hi_t + [1.0, 1.0]))
    start = rng.uniform(0, 1)
    for k in range(4):  # satellite shards, leaning outward
        a = start + k * math.pi / 2 + rng.uniform(-0.25, 0.25)
        r = 0.045
        base = [Vector((math.cos(b) * r * rng.uniform(0.85, 1.15), math.sin(b) * r * rng.uniform(0.85, 1.15), rng.uniform(-0.01, 0.01))) for b in (j / 5 * math.tau for j in range(5))]
        length = rng.uniform(0.09, 0.13)
        m = Matrix.Translation((math.cos(a) * 0.2, math.sin(a) * 0.2, rng.uniform(-0.05, 0.08))) @ Matrix.Rotation(a, 4, "Z") @ Matrix.Rotation(math.radians(rng.uniform(18, 28)), 4, "Y")
        pts = [m @ p for p in base] + [m @ Vector((0, 0, length)), m @ Vector((0, 0, -length * 0.8))]
        out.append(dict(role="body", pts=pts, ts=[0.35] * 5 + [1.0, 0.9]))
    return out


def ring_specs():
    """Gold rings as (major radius, matrix) around the crystal, plus bead positions on the outer ring."""
    outer = Matrix.Rotation(math.radians(20), 4, "X")
    inner = Matrix.Rotation(math.radians(-35), 4, "Y")
    beads = [outer @ Vector((math.cos(a) * 0.42, math.sin(a) * 0.42, 0)) for a in (math.radians(40), math.radians(160), math.radians(280))]
    return [(0.42, outer), (0.34, inner)], beads


def torus(R, r, m, u=24, v=8):
    """(vertices, faces) of a torus around local Z, placed by m."""
    co, faces = [], []
    for i in range(u):
        a = i / u * math.tau
        radial = Vector((math.cos(a), math.sin(a), 0))
        for j in range(v):
            b = j / v * math.tau
            co.append(m @ (radial * (R + math.cos(b) * r) + Vector((0, 0, math.sin(b) * r))))
    for i in range(u):
        for j in range(v):
            i2, j2 = (i + 1) % u, (j + 1) % v
            faces.append((i * v + j, i2 * v + j, i2 * v + j2, i * v + j2))
    # outward check on the first face (its centre vs the tube centre)
    f = faces[0]
    n = (co[f[1]] - co[f[0]]).cross(co[f[3]] - co[f[0]])
    centre = sum((co[k] for k in f), Vector()) / 4
    tube_c = m @ (Vector((math.cos(0.5 / u * math.tau), math.sin(0.5 / u * math.tau), 0)) * R)
    if n.dot(centre - tube_c) < 0:
        faces = [tuple(reversed(f)) for f in faces]
    return co, faces


def bead(center, r):
    bm = bmesh.new()
    bmesh.ops.create_icosphere(bm, subdivisions=1, radius=r)
    co = [Vector(v.co) + center for v in bm.verts]
    faces = [tuple(v.index for v in f.verts) for f in bm.faces]
    bm.free()
    return co, faces


def ring_geometry(u=24, v=8, scale=1.0, bead_r=0.04):
    """All gold geometry as (co, faces) lists merged (scaled about the crystal center)."""
    specs, beads = ring_specs()
    co, faces = [], []
    for R, m in specs:
        c, f = torus(R * scale, RING_MINOR * scale, m, u, v)
        faces += [tuple(i + len(co) for i in fc) for fc in f]
        co += c
    for p in beads:
        c, f = bead(p * scale, bead_r * scale)
        faces += [tuple(i + len(co) for i in fc) for fc in f]
        co += c
    return co, faces


def hull_faces(pts, ts):
    """Flat convex-hull faces of the points, each a list of (position, paleness)."""
    bm = bmesh.new()
    layer = bm.verts.layers.float.new("t")
    for p, t in zip(pts, ts):
        bm.verts.new(p)[layer] = t
    res = bmesh.ops.convex_hull(bm, input=list(bm.verts))
    inner = list({g for g in res["geom_interior"] + res["geom_unused"] if isinstance(g, bmesh.types.BMVert)})
    if inner:
        bmesh.ops.delete(bm, geom=inner, context="VERTS")
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    out = [[(Vector(v.co), v[layer]) for v in f.verts] for f in bm.faces]
    bm.free()
    return out


def build():
    """The two world meshes, both centered on the origin."""
    co, col, glow, faces = [], [], [], []
    for piece in pieces():
        for face in hull_faces(piece["pts"], piece["ts"]):
            ids = []
            for p, t in face:
                t = min(1.0, t)
                ids.append(len(co))
                co.append(p)
                col.append(_lerp(DEEP, PALE, t ** 1.3))
                glow.append(0.45 + 0.35 * t ** 4)
            faces.append(tuple(ids))
    crystal = make_mesh("overclock_core_crystal", co, faces, col, attrs={"_glow": glow})
    rco, rfaces = ring_geometry()
    rings = make_mesh("overclock_core_rings", rco, rfaces, [GOLD] * len(rco), attrs={"_glow": [1.0] * len(rco)})
    return crystal, rings
