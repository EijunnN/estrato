"""Branch piles (collectible) and ground cover: ferns, tall grass, flowers and glowing mushrooms.

Ground plants are leaf cards on the foliage atlas (one material with the trees);
mushrooms are lathed solids whose `_glow` attribute drives emission in the game.
"""

import math
import random

from mathutils import Matrix, Vector, noise

from common import UP, Foliage, MeshBuilder, Skeleton, Solid, bake_ao, hex_linear, rand_unit

# ----------------------------------------------------------------------------- branch piles

BARK = [hex_linear(h) for h in ("#5d4a37", "#6f5c48", "#4b3a2b", "#7a6650")]
WOOD = hex_linear("#d2b183")
WOOD_DARK = hex_linear("#a27b4f")
MOSS = hex_linear("#5a8a2a")

PILES = [dict(seed=4711, sticks=7, log=False), dict(seed=1213, sticks=6, log=True)]


def lay_flat(sk, base_z, rise=0.0):
    """Drop every node onto the pile: sticks rest on the ground (or on each other)."""
    for i, p in enumerate(sk.co):
        p.z = base_z + sk.rad[i] + rise * sk.level[i]


def stick(rng, origin, heading, length, r, base_z):
    sk = Skeleton()
    root = sk.node(origin, r)
    tip, d = sk.chain(root, heading, length, r * 0.92, r * 0.45, 5, rng, 0, 0.07)
    trunk = list(range(len(sk.co)))
    for _ in range(rng.choice((1, 1, 2))):  # forks
        at = rng.choice(trunk[2:-1])
        side = Vector((-d.y, d.x, 0)) * rng.choice((-1, 1))
        sk.chain(at, d * 0.8 + side * 0.65, length * rng.uniform(0.25, 0.42), sk.rad[at] * 0.7, r * 0.2, 3, rng, 1, 0.12)
    lay_flat(sk, base_z, 0.02)
    for _ in range(rng.randint(2, 4)):  # snapped twig stubs poking up from the bark
        at = rng.choice(trunk[1:-1])
        side = Vector((-d.y, d.x, 0)) * rng.choice((-1, 1))
        sk.chain(at, side * 0.6 + d * 0.4 + UP * 0.8, rng.uniform(0.05, 0.12), sk.rad[at] * 0.45, sk.rad[at] * 0.3, 1, rng, 2, 0.1)
    return sk, Vector(sk.co[root]), Vector(sk.co[tip]), d


def wood_color(rng, start, end, axis, r, moss):
    bark = BARK[rng.randrange(len(BARK))]
    tone = rng.uniform(0.85, 1.12)
    off = Vector((rng.random() * 50, rng.random() * 50, 0))

    def color(p, n):
        for cap, out in ((start, -axis), (end, axis)):  # fresh cut ends show pale wood with rings
            if (p - cap).length < r * 1.6 and n.dot(out) > 0.55:
                ring = math.sin((p - cap).length / r * 9) * 0.5 + 0.5
                return tuple(WOOD_DARK[i] + (WOOD[i] - WOOD_DARK[i]) * ring for i in range(3))
        k = tone * (0.8 + 0.4 * (noise.noise(p * 14 + off) * 0.5 + 0.5))
        c = [x * k for x in bark]
        m = moss * max(0.0, n.z) * (noise.noise(p * 6 + off) > 0.15)
        return tuple(c[i] + (MOSS[i] - c[i]) * m for i in range(3))

    return color


def log_piece(rng, out, base_z):
    """Short split log lying across the pile."""
    sk = Skeleton()
    a = sk.node((-0.22, -0.1, 0), 0.1)
    sk.chain(a, Vector((1, 0.25, 0)), 0.46, 0.098, 0.09, 3, rng, 0, 0.02)
    lay_flat(sk, base_z)
    obj = sk.build("log", 0, False, 260)
    axis = (sk.co[-1] - sk.co[0]).normalized()
    out.absorb(obj, wood_color(rng, sk.co[0], sk.co[-1], axis, 0.1, 0.8))


def branch_pile(index):
    v = PILES[index]
    rng = random.Random(v["seed"])
    out = MeshBuilder()
    if v["log"]:
        log_piece(rng, out, 0.0)
    for i in range(v["sticks"]):
        crossing = i >= v["sticks"] - 2
        yaw = rng.uniform(-0.25, 0.25) + (rng.uniform(0.7, 1.3) * rng.choice((-1, 1)) if crossing else 0)
        heading = Vector((math.cos(yaw), math.sin(yaw), 0))
        length = rng.uniform(0.85, 1.35)
        lateral = (i - v["sticks"] / 2) * 0.075 + rng.uniform(-0.03, 0.03)
        origin = -heading * length * 0.5 + Vector((-heading.y, heading.x, 0)) * lateral
        base_z = 0.0 if not crossing else 0.055 + (0.09 if v["log"] else 0)
        r = rng.uniform(0.024, 0.04)
        sk, start, end, d = stick(rng, origin, heading, length, r, base_z)
        obj = sk.build(f"stick{i}", 2, False, 190)
        out.absorb(obj, wood_color(rng, start, end, d, r, 0.55 if rng.random() < 0.4 else 0.0))
    ground = len(out.co)
    co = out.co + [Vector((-3, -3, -0.002)), Vector((3, -3, -0.002)), Vector((3, 3, -0.002)), Vector((-3, 3, -0.002))]
    ao = bake_ao(co, out.no + [UP] * 4, out.faces + [(ground, ground + 1, ground + 2, ground + 3)], rays=18, reach=0.25)
    out.shade(lambda i: 0.4 + 0.6 * ao[i])
    return out.build(f"branches_{index}_lod0")


# ----------------------------------------------------------------------------- ground cover

FERN = hex_linear("#6aa13a")
GRASS = (0.64, 0.66, 0.5)
FLOWER = (0.95, 0.95, 0.92)

FERNS = [dict(seed=61, fronds=11, size=1.05, curls=3), dict(seed=67, fronds=8, size=0.75, curls=2)]
GRASSES = [dict(seed=71, cards=5, height=0.95), dict(seed=73, cards=7, height=0.75)]
FLOWERS = [dict(seed=79, tile="flowersA", height=0.78), dict(seed=89, tile="flowersB", height=1.0)]


def plant_shading(height):
    def normal(p):
        radial = Vector((p.x, p.y, 0))
        return UP * 0.9 + (radial.normalized() * 0.45 if radial.length > 1e-4 else Vector())

    def shade(p, t):
        return 0.42 + 0.58 * min(1.0, max(0.0, p.z / height)) ** 0.8

    return normal, shade


def fern(index):
    v = FERNS[index]
    rng = random.Random(v["seed"])
    fol = Foliage(FERN)
    normal, shade = plant_shading(v["size"] * 0.6)
    for i in range(v["fronds"]):
        a = (i + rng.uniform(-0.3, 0.3)) / v["fronds"] * math.tau
        elev = math.radians(rng.uniform(42, 70))
        out = Vector((math.cos(a), math.sin(a), 0))
        d = out * math.cos(elev) + UP * math.sin(elev)
        roll = rng.uniform(-0.25, 0.25)
        w = Vector((-math.sin(a), math.cos(a), 0)) * math.cos(roll) + UP * math.sin(roll)
        n = d.cross(w).normalized()
        length = v["size"] * rng.uniform(0.72, 1.08)
        k = rng.uniform(0.85, 1.12)
        fol.ribbon(
            "fern", Vector((0, 0, 0.02)) + out * 0.03, d, w, n, length, -length * 0.48, length * 0.48, 0.0, 1.0,
            normal, lambda p, t, k=k: shade(p, t) * k, 5, 0.0, -0.75 + elev * 0.3,
        )
    for i in range(v["curls"]):  # fiddleheads: young fronds still rolled up
        a = rng.uniform(0, math.tau)
        lean = Vector((math.cos(a), math.sin(a), 0))
        height = rng.uniform(0.22, 0.38) * v["size"]
        base = lean * 0.04
        pts = [base + lean * (height * 0.25 * t * t) + UP * (height * t) for t in (i / 5 for i in range(6))]
        top = pts[-1]
        r = 0.055 * v["size"]
        for s in range(1, 14):
            ang = s * 0.55
            rad = r * (1 - s / 16)
            pts.append(top + lean * (math.sin(ang) * rad) + UP * ((1 - math.cos(ang)) * -rad + rad * 0.2))
        fol.tube(pts, 0.011, 0.004, 5, normal, lambda p, t: 0.7 + 0.3 * t)
    return fol.build(f"fern_{index}_lod0")


def crossed_cards(fol, rng, tile, cards, height, tint, normal, shade, spread=0.12, tilt=12):
    for i in range(cards):
        yaw = (i + rng.uniform(-0.3, 0.3)) / cards * math.pi
        out = Vector((math.cos(yaw + math.pi / 2), math.sin(yaw + math.pi / 2), 0)) * rng.choice((-1, 1))
        w = Vector((math.cos(yaw), math.sin(yaw), 0))
        t = math.radians(rng.uniform(tilt * 0.4, tilt))
        d = (UP * math.cos(t) + out * math.sin(t)).normalized()
        n = d.cross(w).normalized()
        h = height * rng.uniform(0.82, 1.12)
        base = out * rng.uniform(0.0, spread)
        k = rng.uniform(0.85, 1.1)
        fol.tint = tint
        fol.ribbon(tile, base, d, w, n, h, -h * 0.5, h * 0.5, 0.0, 1.0, normal, lambda p, tt, k=k: shade(p, tt) * k, 3, 0.04, 0.1)


def tall_grass(index):
    v = GRASSES[index]
    rng = random.Random(v["seed"])
    fol = Foliage(GRASS)
    normal, shade = plant_shading(v["height"])
    crossed_cards(fol, rng, "tallgrass", v["cards"], v["height"], GRASS, normal, shade, 0.16, 16)
    return fol.build(f"tallgrass_{index}_lod0")


def flowers(index):
    v = FLOWERS[index]
    rng = random.Random(v["seed"])
    fol = Foliage(FLOWER)
    normal, shade = plant_shading(v["height"])
    crossed_cards(fol, rng, "tallgrass", 3, v["height"] * 0.8, GRASS, normal, shade, 0.18, 14)
    crossed_cards(fol, rng, v["tile"], 3, v["height"], FLOWER, normal, lambda p, t: 0.55 + 0.45 * min(1.0, p.z / v["height"]), 0.1, 8)
    return fol.build(f"flowers_{index}_lod0")


# ----------------------------------------------------------------------------- glowing mushrooms

SHROOMS = [
    dict(seed=97, count=8, cap=hex_linear("#0f4d57"), glow=(0.25, 1.0, 0.95), gills=(0.1, 0.55, 0.6), big=1.0),
    dict(seed=101, count=6, cap=hex_linear("#3b1559"), glow=(1.0, 0.35, 0.95), gills=(0.55, 0.15, 0.6), big=1.6),
]
STEM = hex_linear("#d9d2c1")


def mushroom(solid, rng, v, pos, size, tilt, seed):
    h = rng.uniform(0.28, 0.46) * size
    R = rng.uniform(0.12, 0.17) * size
    m = Matrix.Translation(pos) @ Matrix.Rotation(tilt[0], 4, "X") @ Matrix.Rotation(tilt[1], 4, "Y")
    sr = 0.03 * size
    stem = [(sr * 1.5, -0.01), (sr * 1.25, h * 0.15), (sr, h * 0.6), (sr * 0.9, h * 0.98)]
    solid.lathe(
        stem, m, 8, lambda a, k, p: tuple(STEM[i] * (0.55 + 0.45 * k / 3) + v["glow"][i] * 0.25 * (k / 3) ** 2 for i in range(3)),
        lambda a, k, p: 0.3 * (k / 3) ** 3, 0.08, seed,
    )
    cap = [
        (sr * 0.9, h * 0.97), (R * 0.55, h - R * 0.06), (R * 0.97, h - R * 0.12),  # gills underneath
        (R * 1.02, h - R * 0.06), (R * 0.97, h + R * 0.22), (R * 0.78, h + R * 0.55), (R * 0.45, h + R * 0.78), (0.0, h + R * 0.86),
    ]
    off = Vector((seed * 3.1, seed * 1.7, 0))

    def spots(p):
        dists, _ = noise.voronoi(Vector((p.x, p.y, p.z)) / R * 2.4 + off, distance_metric="DISTANCE", exponent=2.5)
        return 1 - (min(1.0, max(0.0, (dists[0] - 0.2) / 0.08)))

    def color(a, k, p):
        if k < 3:
            return v["gills"]
        s = spots(p) if k > 3 else 0.0
        top = (k - 3) / 4
        base = tuple(c * (0.7 + 0.5 * top) for c in v["cap"])
        return tuple(base[i] + (v["glow"][i] - base[i]) * s for i in range(3))

    def glow(a, k, p):
        if k < 3:
            return 0.55
        return 0.25 * (k == 3) + (spots(p) if k > 3 else 0.0)

    solid.lathe(cap, m, 14, color, glow, 0.06, seed + 1)


def mushrooms(index):
    v = SHROOMS[index]
    rng = random.Random(v["seed"])
    solid = Solid()
    for i in range(v["count"]):
        a = rng.uniform(0, math.tau)
        d = 0.0 if i == 0 else rng.uniform(0.16, 0.55)
        size = (v["big"] if i == 0 else rng.uniform(0.45, 0.95)) * rng.uniform(0.9, 1.1)
        lean = Vector((math.cos(a), math.sin(a), 0)) * (d * 0.9)
        tilt = (-lean.y * 0.9 + rng.uniform(-0.1, 0.1), lean.x * 0.9 + rng.uniform(-0.1, 0.1))
        mushroom(solid, rng, v, Vector((math.cos(a) * d, math.sin(a) * d, 0)), size, tilt, v["seed"] + i * 7)
    return solid.build(f"mushrooms_{index}_lod0")


def ground_cover():
    """All ground plants as {name: object}."""
    out = {}
    for builders, count in ((fern, len(FERNS)), (tall_grass, len(GRASSES)), (flowers, len(FLOWERS)), (mushrooms, len(SHROOMS))):
        for i in range(count):
            obj = builders(i)
            out[obj.name] = obj
    return out
