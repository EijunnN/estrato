"""Shared millimetre-scale hard surfaces for the operator. +Z is the face of a local panel."""

from math import pi, sqrt
from kit import M, Part, at, box, cyl, hull, lathe, mat, shell, rad, surf

S = (-1, 1)
Q = pi / 2
bone = mat("#e6daca", metal=0.19, rough=0.39)
trim = mat("#b9ae9d", metal=0.46, rough=0.44)
stripe = mat("#a6bac0", tint=1, metal=0.31, rough=0.36)
ink = mat("#10141a", rough=0.62)
graph = mat("#363641", metal=0.45, rough=0.47)
cloth = mat("#23232c", rough=0.86)
gold = mat("#f3a229", metal=0.47, rough=0.36)
steel = M["steel"]
ice = M["cyan"]
rubber = M["rubber"]


def pose(x=0, y=0, z=0, **kw):
    return at(x * 0.001, y * 0.001, z * 0.001, **kw)


def dome(radius, center):
    return lambda y: sqrt(max(0.000001, (radius * 0.001) ** 2 - (y - center * 0.001) ** 2))


class Gear(Part):
    def b(self, m, x, y, z, w, h, d, v=1, f=None, taper=(1, 1), **kw):
        t = pose(x, y, z, **kw)
        self.add(
            box(
                w * 0.001,
                h * 0.001,
                d * 0.001,
                f @ t if f else t,
                bevel=v * 0.001,
                segs=2 if v > 3 else 1,
                taper=taper,
            ),
            m,
        )

    def c(self, m, x, y, z, r, h, t=None, n=18, f=None, **kw):
        tr = pose(x, y, z, **kw)
        self.add(
            cyl(
                r * 0.001,
                (r if t is None else t) * 0.001,
                h * 0.001,
                f @ tr if f else tr,
                segs=n,
                bevel=min(0.001, h * 0.0001),
            ),
            m,
        )

    def panel(self, m, f, points, d, v=1):
        self.add(
            hull([(x * 0.001, y * 0.001, z * 0.001) for x, y in points for z in (0, -d)], f, bevel=v * 0.001), m
        )

    def face(self, m, f, w, h, d, k=5, v=1):
        a, b = w / 2, h / 2
        self.panel(m, f, [(s * x, t * y) for s in S for t in S for x, y in [(a - k, b), (a, b - k)]], d, v)

    def bolt(self, f, x, y, r=2):
        self.c(ink, x, y, 0, r, 1.3, n=10, f=f, rx=Q)
        self.c(steel, x, y, 0.6, r * 0.57, 0.62, n=6, f=f, rx=Q)

    def ticks(self, f, x, y, k=1):
        for s in S:
            self.b(gold, x + s * 3 * k, y, 0.35, 4 * k, 9 * k, 0.65, 0, f, rz=-0.57)

    def wrap(self, m, r, y, h, start, end, t=3, v=0.6, f=None, n=24):
        self.add(
            shell(
                r if callable(r) else r * 0.001,
                y * 0.001,
                (y + h) * 0.001,
                rad(start),
                rad(end),
                t * 0.001,
                f if f else at(),
                n,
                4,
                v * 0.001,
            ),
            m,
        )

    def spin(self, m, profile, f=None, n=24):
        self.add(lathe([(r * 0.001, y * 0.001) for r, y in profile], f if f else at(), n, True), m)

    def disk(self, f, r):
        for m, z, k, h in [(ink, 0, 1, 6), (steel, 3, 0.91, 3), (graph, 5, 0.79, 3), (rubber, 7, 0.63, 2)]:
            self.c(m, 0, 0, z, r * k, h, n=24, f=f, rx=Q)

    def band(self, a, y, r, w, h, m):
        self.b(m, 0, 0, 0, w, h, 2, 0.5, surf(rad(a), y * 0.001, r * 0.001))
