"""Foliage atlas: model leaves, fronds and flowers as flat meshes and render them with Workbench.

4x2 tiles of 512 px (see common.TILES): two broadleaf sprays, a conifer bough, an
opaque leafy fill, a fern frond, a tall-grass tuft and two flower clumps. Green
parts are light and fairly neutral (the game multiplies them by per-vertex tints);
petals keep their own colors because flower models use a near-white tint.
"""

import math
import os
import random

import bpy
import numpy as np

from common import GRID, TILES, make_mesh, srgb_to_linear

TILE = 512


class Painter:
    """Flat geometry on the XY plane; z only decides what overlaps what."""

    def __init__(self):
        self.co, self.faces, self.col = [], [], []
        self.ox = self.oy = 0.0

    def _v(self, x, y, z, c, k):
        self.co.append((self.ox + x, self.oy + y, z))
        self.col.append(tuple(srgb_to_linear(min(1.0, ch * k)) for ch in c))
        return len(self.co) - 1

    def leaf(self, x, y, ang, length, width, z, color, steps=6):
        """Pointed leaf growing from (x, y); `ang` is measured from +Y, clockwise."""
        dx, dy = math.sin(ang), math.cos(ang)
        px, py = dy, -dx
        prev = None
        for i in range(steps + 1):
            s = i / steps
            hw = width * math.sin(math.pi * s**0.75) * 0.5
            cx, cy = x + dx * length * s, y + dy * length * s
            shade = 0.82 + 0.18 * s
            row = (
                self._v(cx - px * hw, cy - py * hw, z, color, shade),
                self._v(cx, cy, z, color, shade * 0.78),
                self._v(cx + px * hw, cy + py * hw, z, color, shade * 0.94),
            )
            if prev:
                self.faces.append((prev[0], prev[1], row[1], row[0]))
                self.faces.append((prev[1], prev[2], row[2], row[1]))
            prev = row

    def strip(self, pts, width, z, color):
        for (x0, y0), (x1, y1) in zip(pts, pts[1:]):
            dx, dy = x1 - x0, y1 - y0
            ln = math.hypot(dx, dy) or 1.0
            px, py = -dy / ln * width / 2, dx / ln * width / 2
            a = self._v(x0 - px, y0 - py, z, color, 1)
            b = self._v(x0 + px, y0 + py, z, color, 1)
            c = self._v(x1 + px, y1 + py, z, color, 1)
            d = self._v(x1 - px, y1 - py, z, color, 1)
            self.faces.append((a, b, c, d))

    def disc(self, x, y, r, z, color, steps=10, squash=1.0, rim=0.8):
        """Filled ellipse (flower centres, petals seen head-on, seed beads)."""
        c = self._v(x, y, z, color, 1.0)
        ring = [self._v(x + math.cos(a) * r, y + math.sin(a) * r * squash, z, color, rim) for a in (i / steps * math.tau for i in range(steps))]
        for i in range(steps):
            self.faces.append((c, ring[i], ring[(i + 1) % steps]))

    def blade(self, x, y, ang, length, width, z, color, bend, steps=7):
        """Tapering grass blade from (x, y) that curls by `bend` radians towards its tip."""
        prev = None
        for i in range(steps + 1):
            s = i / steps
            a = ang + bend * s * s
            if i:
                x, y = x + math.sin(a) * length / steps, y + math.cos(a) * length / steps
            hw = width * 0.5 * (1 - s) ** 0.8
            px, py = math.cos(a) * hw, -math.sin(a) * hw
            k = 0.62 + 0.38 * s
            row = (self._v(x - px, y - py, z, color, k), self._v(x + px, y + py, z, color, k * 0.9))
            if prev:
                self.faces.append((prev[0], prev[1], row[1], row[0]))
            prev = row
        return x, y


def leaf_color(rng, lo, hi, depth):
    t = rng.random()
    k = 0.72 + 0.28 * depth
    return tuple((lo[i] + (hi[i] - lo[i]) * t) * k for i in range(3))


LEAF_LO, LEAF_HI = (0.60, 0.76, 0.40), (0.95, 1.0, 0.70)
NEEDLE_LO, NEEDLE_HI = (0.58, 0.76, 0.60), (0.94, 1.0, 0.88)
TWIG = (0.42, 0.34, 0.24)


def spray(p, rng):
    """Leafy twig rising from the bottom centre of the tile."""
    n = 9
    phase = rng.uniform(0, 6)
    pts = [(0.5 + 0.04 * math.sin(i / (n - 1) * 2.6 + phase), 0.03 + 0.70 * i / (n - 1)) for i in range(n)]
    p.strip(pts, 0.014, 0.001, TWIG)
    for i, (x, y) in enumerate(pts[1:], 1):
        t = i / (n - 1)
        for side in (-1, 1):
            for j in range(2):
                ang = side * math.radians(78 - 40 * t - j * 26 + rng.uniform(-8, 8))
                ln = (0.36 - 0.12 * t) * (1 - 0.22 * j) * rng.uniform(0.9, 1.08)
                depth = rng.random()
                p.leaf(x, y - 0.03 * j, ang, ln, ln * 0.46, 0.01 + depth * 0.05, leaf_color(rng, LEAF_LO, LEAF_HI, depth))
    x, y = pts[-1]
    p.leaf(x, y, rng.uniform(-0.15, 0.15), 0.24, 0.11, 0.07, leaf_color(rng, LEAF_LO, LEAF_HI, 1))


def rosette(p, rng):
    """Round clump of leaves radiating from the tile centre."""
    for ring, (count, ln, z) in enumerate(((13, 0.43, 0.01), (10, 0.31, 0.03), (7, 0.19, 0.05))):
        for i in range(count):
            ang = (i + rng.uniform(-0.25, 0.25) + ring * 0.5) / count * math.tau
            length = ln * rng.uniform(0.88, 1.0)
            depth = (ring + rng.random()) / 3
            p.leaf(0.5, 0.5, ang, length, length * 0.5, z + rng.random() * 0.015, leaf_color(rng, LEAF_LO, LEAF_HI, depth))


def bough(p, rng):
    """Conifer bough: a central branch with forward-swept needle sprays."""
    p.strip([(0.5, 0.02), (0.5, 0.95)], 0.016, 0.02, TWIG)
    slope = math.radians(54)
    rows = 17
    for i in range(rows):
        y = 0.04 + 0.86 * i / (rows - 1)
        for side in (-1, 1):
            ang = side * (slope + math.radians(rng.uniform(-6, 6)))
            ln = min(0.5, (0.965 - y) / math.cos(slope)) * rng.uniform(0.9, 1.0)
            if ln < 0.04:
                continue
            ex, ey = 0.5 + math.sin(ang) * ln, y + math.cos(ang) * ln
            p.strip([(0.5, y), (ex, ey)], 0.007, 0.01, TWIG)
            k = max(2, int(ln / 0.02))
            for j in range(k + 1):
                s = j / k
                nx, ny = 0.5 + (ex - 0.5) * s, y + (ey - y) * s
                for ns in (-1, 1):
                    depth = rng.random()
                    na = ang + ns * math.radians(38 + rng.uniform(-10, 10))
                    nl = (0.062 - 0.02 * s) * rng.uniform(0.85, 1.15)
                    p.leaf(nx, ny, na, nl, 0.013, 0.03 + depth * 0.03, leaf_color(rng, NEEDLE_LO, NEEDLE_HI, depth), 2)


def fill(p, rng):
    """Opaque tile: a backplate buried under random leaves."""
    back = (0.50, 0.60, 0.40)
    p.faces.append(tuple(p._v(x, y, -0.05, back, 1) for x, y in ((0, 0), (1, 0), (1, 1), (0, 1))))
    for _ in range(260):
        while True:  # keep every leaf inside the tile so it cannot bleed into its neighbours
            ln, ang = rng.uniform(0.15, 0.24), rng.uniform(0, math.tau)
            x, y = rng.uniform(0.04, 0.96), rng.uniform(0.04, 0.96)
            if 0.04 < x + math.sin(ang) * ln < 0.96 and 0.04 < y + math.cos(ang) * ln < 0.96:
                break
        depth = rng.random()
        p.leaf(x, y, ang, ln, ln * 0.45, depth * 0.05, leaf_color(rng, LEAF_LO, LEAF_HI, depth * 0.9))


FERN_LO, FERN_HI = (0.62, 0.80, 0.45), (0.92, 1.0, 0.70)
GRASS_LO, GRASS_HI = (0.70, 0.84, 0.48), (0.96, 1.0, 0.68)
STRAW = (0.96, 0.90, 0.66)
STEM = (0.50, 0.66, 0.32)


def frond(p, rng):
    """Fern frond: a curved rachis with paired pinnae made of small rounded pinnules."""
    n = 24
    pts = [(0.5 + 0.035 * math.sin(i / n * 2.4), 0.03 + 0.93 * i / n) for i in range(n + 1)]
    p.strip(pts, 0.011, 0.04, STEM)
    for i in range(1, n):
        s = i / n
        x, y = pts[i]
        reach = 0.4 * (1 - s) ** 0.75 * min(1.0, 0.35 + s * 4)
        for side in (-1, 1):
            ang = side * math.radians(62 - 20 * s + rng.uniform(-5, 5))
            ex, ey = x + math.sin(ang) * reach, y + math.cos(ang) * reach
            ex = min(0.97, max(0.03, ex))
            p.strip([(x, y), (ex, ey)], 0.005, 0.03, STEM)
            k = max(2, int(reach / 0.02))
            for j in range(k):
                t = (j + 0.5) / k
                qx, qy = x + (ex - x) * t, y + (ey - y) * t
                ln = 0.046 * (1 - 0.6 * t) * rng.uniform(0.9, 1.1)
                for ps in (-1, 1):
                    depth = rng.random()
                    p.leaf(qx, qy, ang + ps * math.radians(68), ln, ln * 0.62, 0.01 + depth * 0.02, leaf_color(rng, FERN_LO, FERN_HI, depth), 3)
    p.leaf(*pts[-1], 0.1, 0.05, 0.03, 0.04, leaf_color(rng, FERN_LO, FERN_HI, 1), 3)


def tuft(p, rng):
    """Tall grass: arching blades fanning out of a narrow base, plus a few seed heads."""
    placed = 0
    while placed < 34:
        x = 0.5 + rng.uniform(-0.17, 0.17)
        lean = (x - 0.5) * 2.4 + rng.uniform(-0.25, 0.25)
        length = rng.uniform(0.55, 0.92) * (1 - abs(lean) * 0.25)
        bend = math.copysign(rng.uniform(0.2, 0.7), lean)
        tip = sum(math.sin(lean + bend * (i / 7) ** 2) for i in range(1, 8)) * length / 7
        if not 0.04 < x + tip < 0.96:  # the whole blade must stay inside the tile
            continue
        placed += 1
        depth = rng.random()
        p.blade(x, 0.02, lean, length, rng.uniform(0.032, 0.05), depth * 0.05, leaf_color(rng, GRASS_LO, GRASS_HI, depth), bend)
    for _ in range(5):
        x = 0.5 + rng.uniform(-0.12, 0.12)
        lean = (x - 0.5) * 1.6
        tx, ty = p.blade(x, 0.02, lean, rng.uniform(0.62, 0.8), 0.012, 0.06, STRAW, lean * 0.3, 5)
        for j in range(7):  # spikelets hanging off the top of the stem
            s = j / 6
            p.leaf(tx, ty - 0.17 * s, lean + rng.choice((-1, 1)) * math.radians(28), 0.06 * (1 - 0.3 * s), 0.022, 0.065, STRAW, 3)


def stem_to(p, rng, x, height, color=STEM):
    lean = rng.uniform(-0.18, 0.18)
    return p.blade(x, 0.02, lean, height, 0.016, 0.02, color, -lean * 0.6, 6)


def base_leaves(p, rng, count):
    for _ in range(count):
        x = 0.5 + rng.uniform(-0.25, 0.25)
        ang = rng.uniform(-1.1, 1.1)
        p.leaf(x, 0.03, ang, rng.uniform(0.16, 0.24), 0.07, 0.015 + rng.random() * 0.01, leaf_color(rng, GRASS_LO, GRASS_HI, rng.random()), 4)


def daisies(p, rng):
    """White daisies and a couple of yellow buttercups on thin stems."""
    base_leaves(p, rng, 9)
    for i in range(9):
        x = 0.14 + 0.72 * (i + rng.uniform(0.1, 0.9)) / 9
        tx, ty = stem_to(p, rng, x, rng.uniform(0.42, 0.82))
        ty = min(ty, 0.9)
        if i % 4 == 3:  # buttercup
            for k in range(5):
                p.disc(tx + math.cos(k * 1.257) * 0.028, ty + math.sin(k * 1.257) * 0.028, 0.03, 0.06, (1.0, 0.86, 0.25), 8)
            p.disc(tx, ty, 0.014, 0.07, (0.95, 0.70, 0.15), 8)
            continue
        r = rng.uniform(0.05, 0.065)
        for k in range(12):
            a = k / 12 * math.tau + rng.uniform(-0.1, 0.1)
            p.leaf(tx, ty, a, r, r * 0.42, 0.06 + rng.random() * 0.005, (0.98, 0.97, 0.93), 3)
        p.disc(tx, ty, r * 0.36, 0.075, (1.0, 0.78, 0.18), 10)


def spikes(p, rng):
    """Purple and blue flower spikes (lupin-like) over a few leaves."""
    base_leaves(p, rng, 8)
    for i in range(7):
        x = 0.16 + 0.68 * (i + rng.uniform(0.15, 0.85)) / 7
        tx, ty = stem_to(p, rng, x, rng.uniform(0.55, 0.9))
        ty = min(ty, 0.93)
        hue = rng.random()
        color = (0.55 + 0.2 * hue, 0.42 + 0.1 * hue, 0.95 - 0.1 * hue) if i % 3 else (0.45, 0.52, 0.98)
        height = rng.uniform(0.2, 0.3)
        for j in range(16):
            s = j / 15
            w = 0.042 * (1 - 0.7 * s)
            k = 0.75 + 0.25 * s
            for side in (-1, 1):
                p.disc(tx + side * w * 0.55, ty - height * (1 - s), w * 0.55, 0.05 + s * 0.01, tuple(c * k for c in color), 7, 0.8)
        p.disc(tx, ty + 0.01, 0.014, 0.07, tuple(c * 1.05 for c in color), 6)


def dilate(px):
    """Bleed leaf colors into transparent texels so mipmaps get no dark halos."""
    rgb, alpha = px[..., :3].copy(), px[..., 3]
    known = alpha > 0.02
    for _ in range(24):
        acc = np.zeros_like(rgb)
        cnt = np.zeros(alpha.shape, dtype=np.float32)
        for axis, shift in ((0, 1), (0, -1), (1, 1), (1, -1)):
            k = np.roll(known, shift, axis)
            acc += np.roll(rgb, shift, axis) * k[..., None]
            cnt += k
        grow = ~known & (cnt > 0)
        rgb[grow] = acc[grow] / cnt[grow][:, None]
        known |= grow
    rgb[~known] = rgb[known].mean(axis=0)
    px[..., :3] = rgb
    return px


PAINTERS = (
    ("leafA", spray),
    ("leafB", rosette),
    ("needle", bough),
    ("fill", fill),
    ("fern", frond),
    ("tallgrass", tuft),
    ("flowersA", daisies),
    ("flowersB", spikes),
)


def render_atlas(path):
    """Render the atlas to `path` (.webp) and return the image (for previews)."""
    rng = random.Random(20261207)
    painter = Painter()
    for name, fn in PAINTERS:
        painter.ox, painter.oy = TILES[name]
        fn(painter, rng)
    obj = make_mesh("atlas", painter.co, painter.faces, painter.col)
    width, height = GRID[0] * TILE, GRID[1] * TILE
    raw = os.path.join(bpy.app.tempdir, "atlas_raw.png")

    scene = bpy.context.scene
    cam = bpy.data.objects.new("atlas_cam", bpy.data.cameras.new("atlas_cam"))
    cam.data.type = "ORTHO"
    cam.data.ortho_scale = float(GRID[0])
    cam.location = (GRID[0] / 2, GRID[1] / 2, 5.0)
    scene.collection.objects.link(cam)
    scene.camera = cam
    scene.render.engine = "BLENDER_WORKBENCH"
    scene.display.shading.light = "FLAT"
    scene.display.shading.color_type = "VERTEX"
    scene.display.render_aa = "16"
    scene.render.film_transparent = True
    scene.view_settings.view_transform = "Standard"
    scene.render.resolution_x, scene.render.resolution_y = width, height
    scene.render.resolution_percentage = 100
    scene.render.image_settings.file_format = "PNG"
    scene.render.image_settings.color_mode = "RGBA"
    scene.render.filepath = raw
    bpy.ops.render.render(write_still=True)

    img = bpy.data.images.load(raw)
    px = np.empty(width * height * 4, dtype=np.float32)
    img.pixels.foreach_get(px)
    px = px.reshape(height, width, 4)
    img.pixels.foreach_set(dilate(px).ravel())
    img.filepath_raw = path
    img.file_format = "WEBP"
    try:
        img.save(quality=88)
    except TypeError:  # older Blender: no quality argument
        img.save()
    coverage = {name: round(float((px[r * TILE : (r + 1) * TILE, c * TILE : (c + 1) * TILE, 3] > 0.5).mean()), 2) for name, (c, r) in TILES.items()}
    print("atlas coverage", coverage)
    for o in (obj, cam):
        bpy.data.objects.remove(o)
    return img
