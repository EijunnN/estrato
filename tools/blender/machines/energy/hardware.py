"""Energy line. Dimensions in game metres, Y up. Parts share geometry, not materials at runtime."""

from math import sin, cos, pi, tau
from mathutils import Vector
from kit import Part, at, box, cyl, lathe, mat, flat_screen

S = (-1, 1)
Q = pi / 2
iv, steel, iron, dark, gold, cu, blue = [
    mat("#" + v, metal=m, rough=r)
    for v, m, r in [
        ("e4dfd2", 0.26, 0.43),
        ("98a6b0", 0.7, 0.32),
        ("43515f", 0.68, 0.46),
        ("18202a", 0.48, 0.57),
        ("f8aa1c", 0.48, 0.35),
        ("d98145", 0.75, 0.28),
        ("1768af", 0.42, 0.3),
    ]
]
ice = mat("#65e9ff", glow=1.3)
amber = mat("#ffac31", glow=1.8)
concrete = mat("#535965", rough=0.92)


class Mesh(Part):
    def b(self, m, x, y, z, w, h, d, v=0, **rot):
        self.add(box(w, h, d, at(x, y, z, **rot), bevel=v, segs=1), m)

    def c(self, m, x, y, z, r, h, t=None, n=16, **rot):
        self.add(cyl(r, t if t != None else r, h, at(x, y, z, **rot), segs=n, bevel=0), m)

    def ring(self, m, x, y, z, r, h, w, n=24, **rot):
        a = h / 2
        self.add(lathe([(r - w, -a), (r, -a), (r, a), (r - w, a), (r - w, -a)], at(x, y, z, **rot), n), m)

    def line(self, m, r, *points, n=8):
        for a, b in zip(points, points[1:]):
            d = Vector(b) - Vector(a)
            rot = d.to_track_quat("Y", "Z").to_matrix().to_4x4()
            self.add(
                cyl(r, r, d.length + r * 0.32, at(*((Vector(a) + Vector(b)) * 0.5)) @ rot, segs=n, bevel=0), m
            )

    def radial(self, m, count, r, y, w, h, d, a0=0, v=0):
        for i in range(count):
            a = tau * i / count + a0
            self.b(m, sin(a) * r, y, cos(a) * r, w, h, d, v, ry=a)

    def plate(self, x, y, z, w, h, d=0.2, k=0.06):
        self.b(dark, x, y, z - d * 0.6, w * 1.03, h * 1.03, d, k)
        self.b(iv, x, y, z - d * 0.5, w, h, d, k)
        for s in S:
            self.b(gold, x + w * 0.35 + s * k * 0.62, y - h * 0.33, z + 0.006, k * 0.74, k * 1.42, 0.018, rz=-0.62)
            self.c(iron, x - s * w * 0.404, y + h * 0.32, z, k * 0.45, 0.023, n=6, rx=Q)

    def vent(self, x, y, z, w, h, n):
        self.b(dark, x, y, z, w, h, 0.04)
        for i in range(n):
            self.b(iron, x, y + h * ((i + 0.5) / n - 0.5), z + 0.025, w * 0.91, h * 0.42 / n, 0.045, rx=0.22)

    def skid(self, w, d, h=0.32, skirt=True):
        if skirt:
            self.b(concrete, 0, -0.39, 0, w * 0.95, 0.82, d * 0.95)
        self.b(iron, 0, h * 0.5, 0, w, h, d, h * 0.13)
        self.b(steel, 0, h * 0.95, 0, w * 0.988, h * 0.13, d * 0.989)
        for s in S:
            for t in S:
                x = s * (w / 2 - h * 0.56)
                z = t * (d / 2 - h * 0.56)
                self.b(steel, x, h * 0.55, z, h * 1.26, h * 1.1, h * 1.26, h * 0.16)
                self.ring(gold, x, h * 1.34, z, h * 0.39, h * 0.34, h * 0.18, 10, rx=Q)
                self.b(dark, s * w * 0.28, h * 0.48, t * d * 0.5, w * 0.19, h * 0.44, 0.02)
            self.b(ice, 0, h * 0.47, s * d * 0.503, w * 0.092, h * 0.12, 0.028)

    def pin(self, x, y, z, h, r=0.14, n=4, m=iv):
        self.c(dark, x, y + h * 0.4, z, r * 0.57, h * 0.8, n=10)
        for i in range(n):
            self.c(m, x, y + h * (0.12 + i * 0.62 / n), z, r, h * 0.4 / n, r * 0.69, n=10)
        self.c(gold, x, y + 0.05 * h, z, r * 1.08, h * 0.1, n=10)
        self.c(cu, x, y + h * 0.89, z, r * 0.41, h * 0.22, n=10)

    def post(self, x, y, z, r=0.13):
        self.c(iron, x, (y - 0.56) / 2, z, r * 0.74, y - 0.56, n=10)
        self.pin(x, y - 0.56, z, 0.56, r)

    def port(self, x, z, a, m=blue):
        for off, r, h, k in [
            (-0.39, 0.32, 0.6, m),
            (-0.156, 0.41, 0.09, dark),
            (-0.07, 0.46, 0.14, steel),
            (0.002, 0.295, 0.01, dark),
        ]:
            self.c(k, x + sin(a) * off, 1.2, z + cos(a) * off, r, h, rx=Q, ry=a)
        for i in range(8):
            l = 0.38 * sin(i * pi / 4)
            self.c(
                iron, x + l * cos(a), 1.2 + 0.38 * cos(i * pi / 4), z - l * sin(a), 0.044, 0.05, n=6, rx=Q, ry=a
            )

    def mouth(self, x, z, a=0):
        def wall(m, u, y, b, w, h, d):
            self.b(m, x + u * cos(a) + b * sin(a), y, z - u * sin(a) + b * cos(a), w, h, d, 0.025, ry=a)

        wall(dark, 0, 0.98, -0.36, 1.28, 1.13, 0.14)
        wall(iron, 0, 0.795, -0.18, 1.35, 0.2, 0.4)
        wall(steel, 0, 1.56, -0.17, 1.38, 0.13, 0.42)
        for s in S:
            wall(iron, s * 0.635, 1.14, -0.17, 0.145, 0.83, 0.43)
            wall(gold, s * 0.635, 1.03, 0.024, 0.15, 0.38, 0.07)
        for i in range(3):
            wall(steel, 0, 0.898, -0.05 - i * 0.11, 1.1, 0.015, 0.025)

    def motor(self, x, y, z, r, l):
        self.c(dark, x, y, z, r * 0.84, l, rz=Q)
        for i in range(7):
            self.c(cu, x + (i - 3) * l * 0.082, y, z, r * 0.91, l * 0.063, rz=Q)
        for s in S:
            self.c(iv, x + s * l * 0.393, y, z, r, l * 0.19, rz=Q)
            self.c(steel, x + s * l * 0.29, y, z, r * 1.02, l * 0.055, rz=Q)
        for i in range(10):
            a = i * tau / 10
            self.b(iron, x, y + r * 0.97 * cos(a), z + r * 0.97 * sin(a), l * 0.59, r * 0.1, r * 0.14, rx=a)

    def stack(self, x, z, y, h, r):
        self.c(steel, x, y + h * 0.455, z, r, h * 0.91, n=20)
        for f in [0.08, 0.32, 0.74, 0.9, 0.98]:
            self.c(iron, x, y + h * f, z, r * 1.14, h * 0.038)
        self.c(dark, x, y + h * 0.94, z, r * 0.84, h * 0.09)
        for i in range(10):
            self.c(
                steel,
                x + sin(i * 0.628) * r * 0.94,
                y + h * 0.94,
                z + cos(i * 0.628) * r * 0.94,
                r * 0.075,
                h * 0.09,
                n=5,
            )
        self.c(steel, x, y + h * 0.98, z, r * 1.27, h * 0.036, r * 0.67)


def fan(p, r, n=10, y=0, front=False):
    p.c(steel, 0, y, 0, r * 0.2, r * 0.18, rx=Q if front else 0)
    for i in range(n):
        a = i * tau / n
        if front:
            p.b(iron, r * 0.56 * cos(a), y + r * 0.56 * sin(a), 0, r * 0.85, r * 2.35 / n, r * 0.095, rx=0.6, rz=a)
        else:
            p.b(steel, r * 0.56 * sin(a), y, r * 0.56 * cos(a), r * 2.6 / n, r * 0.056, r * 0.83, ry=a, rz=0.43)


def wheel(p, r, side=False):
    rot = {"rz": Q} if side else {"rx": Q}
    p.ring(steel, 0, 0, 0, r, r * 0.25, r * 0.12, 28, **rot)
    p.c(iron, 0, 0, 0, r * 0.26, r * 0.37, **rot)
    p.c(steel, 0, 0, 0, r * 0.15, r * 0.4, **rot)
    for i in range(6):
        a = i * tau / 6
        if side:
            p.b(steel, 0, r * 0.53 * sin(a), r * 0.53 * cos(a), r * 0.13, r * 0.15, r * 0.8, rx=-a)
        else:
            p.b(steel, r * 0.53 * sin(a), r * 0.53 * cos(a), 0, r * 0.15, r * 0.8, r * 0.13, rz=-a)


class Unit:
    def __init__(self, name):
        self.name = name
        self.parts = {"body": Mesh()}
        self.p = self.parts["body"]
        self.screens = []

    def part(self, k="rotor"):
        self.parts[k] = Mesh()
        return self.parts[k]

    def light(self, x, y, z, w=0.15, h=0.09, d=0.08):
        self.part("lamp").b(ice, x, y, z, w, h, d)

    def display(self, x, y, z, w=1.4, h=0.7):
        self.p.plate(x, y, z - 0.045, w + 0.49, h + 0.411, 0.269, 0.104)
        self.p.b(dark, x, y, z - 0.03, w + 0.105, h + 0.099, 0.05, 0.024)
        self.screens.append(flat_screen(self.name + "_screen", w, h, (x, y, z), 0))

    def build(self):
        return [
            p.build(self.name + "_" + k, 0.38 if k == "body" else 0, rays=8) for k, p in self.parts.items()
        ] + self.screens
