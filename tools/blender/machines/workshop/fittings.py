"""Production tooling in metres, +Y up, +Z dispatch. Keep the port plane clear."""

from energy.hardware import concrete
from math import sin, cos, tau
from kit import at, mat, box, lathe
from extraction.hardware import Rig, S, Q, iv, iron, dark, steel, gold, ice, black

heat = mat("#ff8417", glow=1.14, metal=0.17)
ceramic = mat("#643e34", metal=0.35, rough=0.63)
copper = mat("#e78548", metal=0.68, rough=0.29)
blue = mat("#142835", metal=0.55, rough=0.25)


class Cell(Rig):
    def stand(self, w=4.82, d=4.18, h=1.68):
        self.b(concrete, 0, -0.39, 0, w * 0.954, 0.82, d * 0.947)
        self.b(iron, 0, 0.286, 0, w, 0.53, d, 0.114)
        self.b(dark, 0, h * 0.5, 0, w - 0.32, h - 0.092, d - 0.26, 0.138)
        self.b(steel, 0, h - 0.154, 0, w - 0.093, 0.085, d - 0.115, 0.023)
        self.b(iron, 0, h - 0.058, 0, w, 0.149, d, 0.049)
        for s in S:
            for t in S:
                self.boot(s * (w / 2 - 0.353), t * (d / 2 - 0.311), 0.935)
            self.b(ice, s * w * 0.31, 0.418, d * 0.5, 0.544, 0.064, 0.043)

    def cabinet(self, x, y, z, w, h, angle=0):
        f = at(x, y, z, ry=angle)
        self.panel(f, w, h, 0.338, 0.125)
        self.tile(black, f @ at(0, 0.086, 0.011), w * 0.61, h * 0.431, 0.05, 0.024)
        for j in range(5):
            self.tile(iron, f @ at(0, 0.086 + h * (j - 2) * 0.079, 0.054, rx=0.294), w * 0.567, 0.037, 0.081)

    def socket(self, x, y, z, r, a=0):
        f = at(x, y, z, ry=a)
        for m, k, d, h in [
            (dark, 1, 0, 0.156),
            (steel, 0.905, 0.092, 0.065),
            (gold, 0.733, 0.155, 0.091),
            (iron, 0.648, 0.21, 0.062),
            (steel, 0.366, 0.25, 0.043),
        ]:
            self.drum(m, f @ at(z=d, rx=Q), r * k, h, 16)
        for i in range(6):
            self.drum(
                dark,
                f @ at(r * 0.802 * sin(i * tau / 6), r * 0.802 * cos(i * tau / 6), 0.131, rx=Q),
                r * 0.063,
                0.044,
                6,
            )

    def lamp(self, l, x, y, z):
        self.c(dark, x, y + 0.062, z, 0.166, 0.167, n=12)
        self.c(steel, x, y + 0.142, z, 0.139, 0.044)
        l.c(iv, x, y + 0.259, z, 0.096, 0.217, 0.089)
        self.c(iron, x, y + 0.363, z, 0.1, 0.023)

    def clamp(self, x, y, z, r, count=8):
        self.c(iron, x, y, z, r, 0.19, n=32)
        self.c(steel, x, y, z, r + 0.016, 0.055, n=32)
        for j in range(count):
            a = tau * j / count
            f = at(x, y, z, ry=a) @ at(z=r)
            self.tile(gold, f, 0.163, 0.285, 0.109, 0.023)
            self.drum(dark, f @ at(z=0.06, rx=Q), 0.041, 0.039, 6)

    def pins(self, f, w, h):
        for s in S:
            for t in S:
                self.drum(iron, f @ at(w * s, h * t, 0, rx=Q), 0.042, 0.035, 6)

    def stack(self, x, y, z, h, r):
        self.c(iron, x, y - h / 2, z, r, h)
        self.c(iv, x, y - h * 0.51, z, r * 1.061, 0.494 * h)
        for j in [0.2, 0.78]:
            self.c(steel, x, y - h * j, z, r * 1.19, 0.087)
        self.shell(
            steel, x, z, (r, y - 0.35), (r * 1.49, y - 0.064), (r * 1.49, y), (r * 1.24, y), (r * 0.72, y - 0.293)
        )
        self.c(black, x, y - 0.285, z, r * 0.841, 0.041)

    def bin(self, x, y, z, w, h, d):
        self.add(box(w, h, d, at(x, y, z, rx=Q * 2), bevel=0.033, segs=1, taper=(0.454, 0.514)), iron)
        self.b(iv, x, y + 0.215 * h, z, w * 0.877, h * 0.483, d * 1.014, 0.077)
        self.b(dark, x, y + 0.493 * h, z, w * 1.02, 0.083, d * 1.036, 0.025)
        self.panel(at(x, y + 0.249 * h, z + d * 0.52), w * 0.802, h * 0.408, 0.115, 0.066)
        self.b(gold, x, y - 0.366 * h, z, w * 0.42, 0.161, d * 0.7, 0.023)

    def hoop(self, m, f, r, h, w, n=32):
        self.add(lathe([(r - w, -h / 2), (r, -h / 2), (r, h / 2), (r - w, h / 2), (r - w, -h / 2)], f, n), m)

    def drum_end(self, f, r):
        self.hoop(steel, f, r, 0.135, 0.099)
        self.hoop(iron, f, r * 0.925, 0.142, 0.099)
        for j in range(8):
            self.tile(iron, f @ at(ry=j * tau / 8) @ at(z=r * 0.541), 0.106, 0.108, r * 0.751, 0.019)
        self.drum(steel, f, r * 0.229, 0.235, 12)
