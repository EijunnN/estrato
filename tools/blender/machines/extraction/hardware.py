"""Meter-scale equipment shared by the extraction line. +Z front, +Y up."""

import bmesh
from energy.hardware import concrete
from math import sin, cos, pi, tau
from mathutils import Vector
from kit import at, box, cyl, lathe, mat, flat_screen, _finish
from energy.hardware import Mesh, S, Q, iv, steel, iron, dark, gold, ice, cu as cu

violet = mat("#b373ff", glow=0.49)
glass = mat("#201b3e", rough=0.15, metal=0.55)
black = mat("#0e141b", rough=0.45)


def polar(r, y, a):
    return (r * sin(a), y, r * cos(a))


class Rig(Mesh):
    def tile(self, m, f, w, h, d, v=0):
        self.add(box(w, h, d, f, bevel=v, segs=1), m)

    def drum(self, m, f, r, h, n=20):
        self.add(cyl(r, r, h, f, segs=n, bevel=0), m)

    def strut(self, m, a, b, w, d, v=0.03):
        u = Vector(b) - Vector(a)
        self.tile(
            m,
            at(*((Vector(a) + Vector(b)) * 0.5)) @ u.to_track_quat("Y", "Z").to_matrix().to_4x4(),
            w,
            u.length,
            d,
            v,
        )

    def shell(self, m, x, z, *profile, n=28):
        self.add(lathe(profile, at(x, 0, z), n), m)

    def panel(self, f, w, h, d=0.2, v=0.08):
        self.tile(iron, f @ at(z=-d * 0.68), w + 0.055, h + 0.055, d, v)
        self.tile(iv, f @ at(z=-d * 0.5), w, h, d, v)
        for s in S:
            self.drum(dark, f @ at(s * (w * 0.5 - v * 1.35), h * 0.5 - v * 1.3, 0, rx=Q), 0.031, 0.02, 6)
            self.tile(
                gold,
                f @ at(w * 0.5 - v * 2.35 + s * 0.061, -h * 0.5 + v * 1.52, 0.009, rz=-0.62),
                0.078,
                0.155,
                0.018,
            )

    def boot(self, x, z, k=1):
        for m, y, w, h in [(iron, 0.14, 0.95, 0.28), (steel, 0.29, 0.87, 0.08), (dark, 0.4, 0.7, 0.2)]:
            self.b(m, x, y, z, w * k, h, w * k, 0.065)
        for s in S:
            self.c(gold, x + s * 0.31 * k, 0.35, z + 0.29 * k, 0.084, 0.085, n=6)

    def rail(self, x, y, z, w):
        for s in [-0.5, 0, 0.5]:
            self.c(gold, x + s * w, y + 0.36, z, 0.034, 0.72, n=6)
        for h in [0.35, 0.71]:
            self.c(gold, x, y + h, z, 0.036, w, rz=Q, n=6)

    def ladder(self, x, z, y, top):
        for s in S:
            self.c(gold, x + s * 0.23, (top + y) / 2, z, 0.031, top - y, n=8)
        for i in range(int((top - y) / 0.32)):
            self.c(gold, x, y + 0.16 + i * 0.32, z, 0.028, 0.47, rz=Q, n=6)

    def lcd(self, name, pos, yaw=0):
        f = at(*pos, ry=yaw)
        self.tile(iron, f @ at(z=-0.355), 1.91, 1.26, 0.53, 0.14)
        self.panel(f @ at(z=-0.025), 1.875, 1.211, 0.23, 0.105)
        self.tile(dark, f @ at(z=-0.045), 1.48, 0.78, 0.076, 0.032)
        return flat_screen(name + "_screen", 1.4, 0.7, pos, yaw)

    def gate(self, pos, a=0, low=False):
        x, y, z = pos
        f = at(x, y, z, ry=a)
        self.tile(iron, f @ at(0, -0.55, -0.356), 1.489, 0.458, 0.769, 0.07)
        self.tile(steel, f @ at(0, -0.478, 0.041), 1.344, 0.083, 0.074)
        self.tile(black, f @ at(z=-0.56, y=0.073 if low else 0.25), 1.25, 0.717 if low else 1.14, 0.12)
        self.tile(iron, f @ at(y=-0.294, z=-0.32), 1.51, 0.28, 0.82, 0.055)
        for i in range(5):
            self.drum(steel, f @ at(0, -0.076, 0.016 - i * 0.115, rz=Q), 0.069, 1.11, 12)
        for s in S:
            self.tile(
                iron, f @ at(s * 0.657, 0.136 if low else 0.31, -0.34), 0.235, 0.76 if low else 1.13, 0.77, 0.07
            )
            self.tile(
                gold, f @ at(s * 0.657, 0.259 if low else 0.43, 0.026), 0.188, 0.419 if low else 0.66, 0.114, 0.044
            )
            self.tile(gold, f @ at(s * 0.657, -0.125, 0.066), 0.18, 0.19, 0.16, 0.03)
            self.drum(dark, f @ at(s * 0.657, 0.32 if low else 0.58, 0.087, rx=Q), 0.045, 0.04, 6)
        if low:
            self.tile(iron, f @ at(0, 0.468, -0.38), 1.423, 0.089, 0.784, 0.023)
            self.tile(ice, f @ at(0, 0.46, 0.017), 0.706, 0.034, 0.025)
            return
        self.tile(iv, f @ at(0, 0.82, -0.38), 1.55, 0.29, 0.79, 0.092)
        self.tile(dark, f @ at(0, 0.743, 0.012), 1.04, 0.16, 0.094, 0.035)
        self.tile(ice, f @ at(0, 0.74, 0.065), 0.62, 0.043, 0.018)

    def base(self, r=2.24, h=1.82):
        self.c(concrete, 0, -0.395, 0, r * 0.91, 0.81, n=12)
        self.c(iron, 0, 0.23, 0, r, 0.46, n=12)
        self.c(dark, 0, h * 0.5, 0, r * 0.9, h - 0.08, n=12)
        self.c(steel, 0, h - 0.13, 0, r * 0.96, 0.14, n=12)
        self.c(iron, 0, h, 0, r * 0.93, 0.15, n=12)
        for s in S:
            for t in S:
                self.boot(s * r * 0.69, t * r * 0.64, 0.91)
            for i in [-2, -1, 1, 2]:
                a = s * Q + i * pi / 6
                f = at(*polar(r * 0.96, h * 0.55, a), ry=a)
                self.panel(f, r * 0.44, h * 0.48, 0.32, 0.092)
                self.tile(ice, f @ at(0, -h * 0.33, -0.011), 0.42, 0.065, 0.045)
            self.b(iron, s * r * 0.91, 1, 0, 0.46, 1.22, 1.06, 0.08)

    def valve(self, x, y, z):
        self.c(steel, x, y - 0.137, z, 0.068, 0.299)
        self.ring(gold, x, y, z, 0.221, 0.053, 0.054, 16)
        self.c(gold, x, y, z, 0.034, 0.379, rz=Q)
        self.c(gold, x, y, z, 0.034, 0.379, rx=Q)

    def jewel(self, x, y, z, k):
        self.c(violet, x, y - k * 0.34, z, 0.014, k * 0.74, k * 0.54, n=6)
        self.c(violet, x, y + k * 0.39, z, k * 0.54, k * 0.74, 0.014, n=6)

    def helix(self, y, h, r, w, turns, start=0):
        """Continuous trapezoidal helical flight, with a sharpened rim."""
        bm = bmesh.new()
        prev = None
        count = int(turns * 28)
        for i in range(count + 1):
            a = start + tau * turns * i / count
            ring = [
                bm.verts.new(polar(rad, y + h * i / count + dy, a))
                for rad, dy in [(r, -0.076), (r + w, -0.025), (r + w, 0.025), (r, 0.076)]
            ]
            if prev:
                for j in range(4):
                    bm.faces.new((prev[j - 1], prev[j], ring[j], ring[j - 1]))
            if i in (0, count):
                bm.faces.new(ring)
            prev = ring
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        self.add(_finish(bm, at()), steel)
