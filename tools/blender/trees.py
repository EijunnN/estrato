"""Tree recipes. Each returns (trunk object or None, foliage object) for one LOD.

Heights match the old procedural trees (broadleaf ~6.5 m, spire ~9 m at scale 1)
and trunk radii match the collision radii in src/shared/world/vegetation.ts.
"""

import math
import random

from mathutils import Vector

from common import UP, Foliage, Skeleton, hex_linear, rand_unit, tile_uv

BROADLEAF = hex_linear("#86b84c")
SPIRE = hex_linear("#4d9478")
BUSH = hex_linear("#8fbd4e")

# (seed, trunk radius, trunk height, limbs, limb length, limb rise, blob radius, leader height)
BROADLEAF_VARIANTS = [
    dict(seed=911, r=0.30, trunk=2.9, limbs=4, reach=1.9, rise=0.55, blob=1.3, leader=1.5),
    dict(seed=412, r=0.27, trunk=3.6, limbs=3, reach=1.45, rise=0.85, blob=1.2, leader=2.0),
    dict(seed=77, r=0.33, trunk=2.3, limbs=5, reach=2.35, rise=0.38, blob=1.38, leader=1.2),
]
# (seed, height, base bough length, tiers)
SPIRE_VARIANTS = [
    dict(seed=5, height=8.6, reach=2.25, tiers=11),
    dict(seed=23, height=9.6, reach=1.75, tiers=13),
]
BUSH_VARIANTS = [dict(seed=313, lobes=3, size=0.8), dict(seed=808, lobes=4, size=0.66)]


def canopy_shading(clusters):
    """Normals bulge from the whole canopy; AO darkens undersides and the core."""
    cc = sum((c for c, _ in clusters), Vector()) / len(clusters)
    reach = max((c - cc).length + r for c, r in clusters)

    def make(c):
        def normal(p):
            return (p - cc).normalized() * 0.6 + (p - c).normalized() * 0.4 + UP * 0.25

        def shade(p, _t):
            up = (p - c).normalized().z * 0.5 + 0.5
            return 0.5 + 0.3 * up + 0.32 * min(1.0, (p - cc).length / reach)

        return normal, shade

    return make


def leaf_shell(fol, rng, c, radius, count, size, normal, shade, segs=2):
    """Scatter leaf cards like shingles over an ellipsoid shell around `c`."""
    for i in range(count):
        out = rand_unit(rng)
        if out.z < -0.55:
            out.z = -out.z
        p = c + Vector((out.x, out.y, out.z * 0.85)) * radius * rng.uniform(0.62, 1.0)
        n = (out + rand_unit(rng) * 0.5).normalized()
        d = rand_unit(rng).cross(n).normalized() - UP * 0.4
        d = (d - n * d.dot(n)).normalized()
        length = size * rng.uniform(0.85, 1.25)
        jitter = rng.uniform(0.9, 1.1)
        fol.card(
            "leafA" if i % 3 else "leafB",
            p,
            d,
            n.cross(d),
            n,
            length,
            length * rng.uniform(0.8, 1.0),
            normal,
            lambda q, t, j=jitter: shade(q, t) * j,
            segs,
        )


def broadleaf(v, lod, name):
    rng = random.Random(v["seed"])
    r = v["r"]
    sk = Skeleton()
    base = sk.node((0, 0, -0.4), r * 1.5)
    collar = sk.node((0.02, 0.0, 0.3), r * 1.08, base)
    for i in range(4):  # root flare
        a = (i + rng.uniform(-0.3, 0.3)) / 4 * math.tau
        knee = sk.node((math.cos(a) * 0.42, math.sin(a) * 0.42, 0.0), r * 0.4, collar, 2)
        sk.node((math.cos(a) * 0.85, math.sin(a) * 0.85, -0.35), r * 0.16, knee, 2)
    lean = Vector((rng.uniform(-0.12, 0.12), rng.uniform(-0.12, 0.12), 1))
    top, d = sk.chain(collar, lean, v["trunk"] - 0.3, r, r * 0.66, 3, rng, 0, 0.1)
    fork = sk.edges[-1][0]  # node below the top: lower limbs leave from here

    groups = []  # one list of leaf clusters per limb (merged for the far LOD)
    for i in range(v["limbs"]):
        a = (i + rng.uniform(-0.25, 0.25)) / v["limbs"] * math.tau
        out = Vector((math.cos(a), math.sin(a), v["rise"] * rng.uniform(0.8, 1.2)))
        reach = v["reach"] * rng.uniform(0.85, 1.15)
        end, ld = sk.chain(top if i % 2 else fork, out, reach, r * 0.42, r * 0.22, 2, rng, 1, 0.12, 0.18)
        group = []
        for s in (-1, 1):
            side = Vector((-ld.y, ld.x, 0)).normalized() * s
            tip, td = sk.chain(end, ld * 0.7 + side * 0.75 + UP * 0.35, reach * 0.55, r * 0.2, r * 0.07, 2, rng, 2, 0.15, 0.1)
            group.append((sk.co[tip] + td * 0.3 + UP * 0.15, v["blob"] * rng.uniform(0.85, 1.12)))
        groups.append(group)
    crown, cd = sk.chain(top, d + rand_unit(rng) * 0.15, v["leader"], r * 0.45, r * 0.1, 2, rng, 1, 0.12)
    groups.append([(sk.co[crown] + cd * 0.25, v["blob"] * 1.15)])
    groups.append([(sk.co[top] + UP * 0.9, v["blob"] * 1.25)])  # heart of the crown

    if lod == 1:  # one merged cluster per limb keeps the silhouette with far fewer triangles
        groups = [[(sum((c for c, _ in g), Vector()) / len(g), max(rad for _, rad in g) * (1.3 if len(g) > 1 else 1.0))] for g in groups]
    clusters = [c for g in groups for c in g]
    shading = canopy_shading(clusters)
    fol = Foliage(BROADLEAF)
    for i, (c, rad) in enumerate(clusters):
        normal, shade = shading(c)
        if lod == 0:
            fol.hull(c, rad * 0.58, 2, v["seed"] + i, normal, lambda p, t, s=shade: s(p, t) * 0.5)
            leaf_shell(fol, rng, c, rad, 26, 1.1, normal, shade)
        else:
            fol.hull(c, rad * 0.9, 2, v["seed"] + i, normal, shade)
            leaf_shell(fol, rng, c, rad * 1.02, 7, 1.5, normal, shade, 1)
    return sk.build(f"{name}_trunk", 2 if lod == 0 else 1, lod == 0, 1100 if lod == 0 else 150), fol.build(f"{name}_foliage")


def spire(v, lod, name):
    rng = random.Random(v["seed"])
    height = v["height"]
    sk = Skeleton()
    base = sk.node((0, 0, -0.4), 0.38)
    collar = sk.node((0, 0, 0.35), 0.27, base)
    for i in range(3):
        a = (i + rng.uniform(-0.3, 0.3)) / 3 * math.tau
        sk.node((math.cos(a) * 0.6, math.sin(a) * 0.6, -0.25), 0.07, collar, 2)
    sk.chain(collar, UP, height - 0.6, 0.25, 0.035, 5, rng, 0, 0.025)

    fol = Foliage(SPIRE)
    tiers = v["tiers"] if lod == 0 else round(v["tiers"] * 0.65)
    z0, z1 = 1.5, height - 0.9
    reach_at = lambda t: v["reach"] * (1 - t) ** 0.85 + 0.42
    radial = lambda p: Vector((p.x, p.y, 0)).normalized() if p.x or p.y else Vector((1, 0, 0))
    for i in range(tiers):
        t = i / (tiers - 1)
        z = z0 + (z1 - z0) * t
        count = round((7 - 2.5 * t) * (1 if lod == 0 else 0.85))
        turn = rng.uniform(0, math.tau)
        for j in range(count):
            a = turn + (j + rng.uniform(-0.2, 0.2)) / count * math.tau
            droop = math.radians((30 - 22 * t) * rng.uniform(0.8, 1.2))
            reach = reach_at(t) * rng.uniform(0.85, 1.12) * (1.0 if lod == 0 else 1.12)
            out = Vector((math.cos(a) * math.cos(droop), math.sin(a) * math.cos(droop), -math.sin(droop)))
            side = Vector((-math.sin(a), math.cos(a), 0))
            up = out.cross(side)
            start = Vector((math.cos(a) * 0.08, math.sin(a) * 0.08, z + rng.uniform(-0.12, 0.12)))
            k = (0.8 + 0.32 * t) * rng.uniform(0.9, 1.1)
            normal = lambda p: radial(p) * 0.7 + UP * 0.65
            shade = lambda p, s, k=k: (0.5 + 0.5 * s) * k
            roll = math.radians(34)
            for sgn, u_edge in ((1, 0.0), (-1, 1.0)):  # two halves folded like a roof ridge
                w = side * (sgn * math.cos(roll)) - up * math.sin(roll)
                fol.ribbon("needle", start, out, w, up, reach, 0.0, reach * 0.4, 0.5, u_edge, normal, shade, 3 if lod == 0 else 1, 0.0, 0.13)
    # Opaque core so the trunk side of the boughs never shows sky.
    sides = 7 if lod == 0 else 5
    rings = 5 if lod == 0 else 3
    prev = None
    for i in range(rings + 1):
        t = i / rings
        z = z0 - 0.5 + (z1 + 0.5 - z0) * t
        rad = reach_at(t) * (0.3 if lod == 0 else 0.46) * (1 - 0.6 * t * t)
        row = []
        for j in range(sides + 1):
            a = j / sides * math.tau + i * 0.4
            p = Vector((math.cos(a) * rad, math.sin(a) * rad, z))
            uv_u, uv_v = j / sides * 2 % 1.0, (z * 0.35) % 1.0
            row.append(fol.vert(p, radial(p) * 0.8 + UP * 0.5, tile_uv("fill", uv_u, uv_v), (0.42 if lod == 0 else 0.6) + 0.2 * t))
        if prev:
            for j in range(sides):
                fol.faces.append((prev[j], prev[j + 1], row[j + 1], row[j]))
        prev = row
    for a in (0.3, 0.3 + math.pi / 2):  # crossed cards for the leader tip
        w = Vector((math.cos(a), math.sin(a), 0))
        n = Vector((-w.y, w.x, 0))
        fol.ribbon("needle", Vector((0, 0, z1 - 0.35)), UP, w, n, 1.45, -0.3, 0.3, 0.0, 1.0, lambda p: radial(p) * 0.6 + UP, lambda p, s: 0.95 + 0.1 * s, 1)
    return sk.build(f"{name}_trunk", 2 if lod == 0 else 1, lod == 0, 320 if lod == 0 else 60), fol.build(f"{name}_foliage")


def bush(v, lod, name):
    rng = random.Random(v["seed"])
    lobes = []
    for i in range(v["lobes"]):
        a = rng.uniform(0, math.tau)
        d = 0.0 if i == 0 else rng.uniform(0.4, 0.65)
        lobes.append((Vector((math.cos(a) * d, math.sin(a) * d, rng.uniform(0.45, 0.7))), v["size"] * rng.uniform(0.9, 1.2)))
    if lod == 1:
        lobes = [(Vector((0, 0, 0.55)), v["size"] * 1.45)]
    shading = canopy_shading(lobes)
    fol = Foliage(BUSH)
    for i, (c, rad) in enumerate(lobes):
        normal, shade = shading(c)
        fol.hull(c, rad * (0.62 if lod == 0 else 0.9), 1 if lod == 0 else 2, v["seed"] + i, normal, lambda p, t, s=shade: s(p, t) * (0.65 if lod == 0 else 1.0))
        leaf_shell(fol, rng, c, rad, 14 if lod == 0 else 6, 0.8 if lod == 0 else 1.2, normal, shade, 2 if lod == 0 else 1)
    return None, fol.build(f"{name}_foliage")


RECIPES = (("broadleaf", broadleaf, BROADLEAF_VARIANTS), ("spire", spire, SPIRE_VARIANTS), ("bush", bush, BUSH_VARIANTS))
