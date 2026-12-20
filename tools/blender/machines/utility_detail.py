"""Utility equipment detailing. Geometry is authored in each machine's own frame."""

from math import pi, tau
from kit import M, at, box, cyl, flat, surf, mat
from extractor import beam, rod
from splitter import Cell, bolt, plate, vent, steel, graphite, iron, ivory, gold, ice, black
from mathutils import Vector


def b(p, pos, size, c, f=at(), bevel=0, **angles):
    obj = box(*size, f @ at(*pos, **angles), bevel=bevel, segs=1)
    p.add(obj if bevel else flat(obj), c)


def marks(p, x, y, z, w=0.06):
    for i in [-1, 0, 1]:
        b(p, (x + i * w * 1.35, y, z), (w * 0.75, w * 1.72, 0.012), gold, rz=-0.56)


def sign(p):
    for s in [-1, 1]:
        x = s * 0.95
        b(p, (x, 0.78, 0.024), (0.184, 1.256, 0.048), graphite, bevel=0.014)
        b(p, (x, 0.961, 0.052), (0.056, 0.809, 0.014), black)
        b(p, (x, 0.411, 0), (0.239, 0.124, 0.197), gold, bevel=0.013)
        b(p, (x, 0.259, -0.023), (0.266, 0.132, 0.231), iron, bevel=0.014)
        marks(p, x, 0.085, 0.282, 0.043)
        b(p,(x,.405,.102),(.195,.096,.008),iron)
        marks(p, x, 0.409, 0.111, 0.042)
        for t in [-1, 1]:
            bolt(p, at(), x, 0.987 + t * 0.441, 0.056, 0.023)
            p.add(cyl(0.023, 0.023, 0.052, at(x + t * 0.158, 0.188, 0.196), segs=6, bevel=0), steel)
            plate(p, at(), s * 1.251, 2.3 + t * 0.65, 0.132, 0.231, 0.237, 0.061, 0.052, ivory)
            bolt(p, at(), s * 1.271, 2.3 + t * 0.656, 0.165, 0.029)
            if s==1: b(p, (0, 2.3 + t * 0.667, 0.117), (0.34, 0.026, 0.014), steel)
            marks(p, s * 0.889, 2.3 + t * 0.668, 0.129, 0.033)
            b(p, (s * 1.34, 2.3 + t * 0.489, 0.089), (0.065, 0.259, 0.138), ivory, bevel=0.016)
        for k in range(13):
            b(p, (s * 1.325, 1.823 + 0.079 * k, -0.015), (0.074, 0.029, 0.16), graphite)
        beam(p, (x, 0.52, 0.009), (-x, 1.439, 0.009), 0.045, 0.061, steel, 0.004)
    plate(p, at(), 0, 0.981, 0.041, 0.19, 0.115, 0.062, 0.025, iron)
    bolt(p, at(), 0, 0.981, 0.077, 0.022)
    vent(p, at(), 0.947, 0.999, 0.211, 0.201, 0.19, 4)
    b(p, (0.95, 1.14, 0.216), (0.154, 0.024, 0.021), ice)
    marks(p, 0.931, 0.849, 0.22, 0.031)
    rod(p, (0.96, 0.773, 0.129), (0.96, 0.642, 0.129), 0.021, iron, 8)
    rod(p, (0.96, 0.642, 0.129), (0.96, 0.642, 0.023), 0.021, iron, 8)


def lighting(p, heads, tilt, lenses):
    for i in range(4):
        f = at(ry=i * pi / 2)
        for y in [1.62, 3.98, 6.49, 8.94]:
            w = 0.404 - y * 0.019
            z = w * 0.49
            b(p, (0, y + 1.07, z), (0.78 * w, 2.157, 0.054), ivory, f, 0.013, rx=-0.009)
            b(p, (0, y + 1.13, z + 0.031), (0.08, 1.676, 0.023), graphite, f, rx=-0.009)
            b(p, (0, y + 0.444, z + 0.055), (0.048, 0.151, 0.023), gold, f)
        for y in [1.73, 4, 6.54, 8.95, 10.177]:
            r = 0.246 - y * 0.008
            b(p, (0, y, r - 0.015), (r * 1.96, 0.209, 0.081), graphite, f, 0.018)
            for s in [-1, 1]:
                bolt(p, f, s * r * 0.61, y, r + 0.027, 0.022)
    for s in [-1, 1]:
        b(p, (s * 0.75, 0.957, 0.642), (0.051, 1.238, 0.057), graphite)
        marks(p, s * 0.516, 0.549, 0.656)
        beam(p, (s * 0.646, 0.343, -0.12), (s * 0.202, 1.21, -0.12), 0.101, 0.119, graphite, 0.014)
    f = at(*heads, rx=tilt)
    for x in lenses:
        for s in [-1, 1]:
            b(p, (x + s * 0.23, 0, 0.002), (0.034, 0.359, 0.048), steel, f)
            b(p, (x, s * 0.168, 0.01), (0.455, 0.036, 0.049), graphite, f)
            b(p, (x + s * 0.204, 0.201, 0.029), (0.043, 0.056, 0.093), gold, f)
            p.add(cyl(0.069, 0.069, 0.056, f @ at(x + s * 0.241, 0, -0.153, rz=pi / 2), segs=10), gold)
        b(p, (x, 0.103, -0.301), (0.101, 0.291, 0.097), graphite, f, 0.012)
    b(p, (0, 10.4, 0.046), (2.138, 0.102, 0.107), steel, bevel=0.016)


def radar(p, levels, corners, deck, half):
    for x, _, z in corners(0.3):
        b(p, (x, 0.49, z), (0.509, 0.361, 0.509), ivory, bevel=0.043)
        b(p, (x, 0.708, z), (0.349, 0.081, 0.349), steel, bevel=0.015)
        marks(p, x, 0.527, z + 0.257, 0.071)
    for i, y in enumerate(levels):
        for x, _, z in corners(y):
            b(p, (x, y + 0.12, z), (0.295, 0.32, 0.295), graphite, bevel=0.023)
            b(p, (x, y + 0.102, z), (0.302, 0.112, 0.302), gold)
            marks(p, x, y + 0.095, z + 0.155, 0.049)
        if i:
            lower = levels[i - 1]
            for a, c in zip(corners(lower + 0.259), corners(y - 0.064)):
                beam(p, a, c, 0.215, 0.215, ivory, 0.015)
                for s in [-1, 1]:
                    offset = Vector((0, 0, s * 0.109))
                    beam(p, Vector(a) + offset, Vector(c) + offset, 0.053, 0.019, iron, 0.002)
    for s in [-1, 1]:
        beam(p, (s * 0.198, 2.39, 1.217), (s * 0.198, deck + 0.71, 1.008), 0.053, 0.053, gold, 0.006)
        for y in (deck + 0.546, deck + 0.988):
            for side in [-1, 1] if y == deck + 0.546 else []:
                b(p, (s * 0.919, deck + 0.5, side * 0.341), (0.036, 0.966, 0.036), gold)
                b(p, (side * 0.341, deck + 0.5, s * 0.919), (0.036, 0.966, 0.036), gold)
            b(p, (s * 0.93, y, 0), (0.049, 0.04, 1.908), gold)
            b(p, (0, y, s * 0.93), (1.908, 0.04, 0.049), gold)
        b(p, (s * 0.791, 1.379, 1.881), (0.069, 1.883, 0.08), iron)
        marks(p, s * 0.48, 0.724, 1.88)
        b(p, (s * 0.591, deck - 0.153, 0.433), (0.331, 0.151, 0.276), M["lamp"], bevel=0.026)
        for y in (3.9, 6.2, 8.5, 10.747):
            beam(
                p,
                (s * 0.198, y, 1.217 - (y - 2.39) * 0.023),
                (s * half(y), y, half(y)),
                0.059,
                0.063,
                graphite,
                0.005,
            )
    for k in range(29):
        y = 2.491 + 0.309 * k
        b(p, (0, y, 1.217 - (y - 2.39) * 0.023), (0.416, 0.036, 0.049), gold)
    p.add(cyl(0.033, 0.033, 0.927, at(0.91, deck + 0.644, -0.922), segs=8), steel)
    p.add(cyl(0.055, 0.055, 0.134, at(0.91, deck + 1.124, -0.922), segs=8), mat("#ff2f0b", glow=1.6))


def receiver(p, f):
    for i in range(12):
        g = f @ at(ry=i * tau / 12)
        b(p, (0, 0.419, 1.376), (0.143, 0.064, 0.073), gold if i % 3 == 0 else steel, g)
        for k in range(3):
            r1, r2 = 0.15 + 0.392 * k, 0.15 + 0.392 * (k + 1)

            def point(r):
                return g @ at(0, 0.42 * (r / 1.35) ** 2 + 0.006, r).translation

            rod(p, point(r1), point(r2), 0.007, graphite, 6)
    for y, r, c in [(0.043, 0.239, graphite), (0.078, 0.173, gold), (0.119, 0.138, steel), (1.131, 0.108, gold)]:
        p.add(cyl(r, r, 0.044, f @ at(y=y), segs=16), c)
    for s in [-1, 1]:
        b(p, (s * 0.337, 0.487, -0.112), (0.218, 0.395, 0.427), graphite, bevel=0.045)
        p.add(cyl(0.142, 0.142, 0.091, at(s * 0.456, 0.527, -0.112, rz=pi / 2), segs=12), gold)
