"""Shared freight details, in game metres. Conveyor centres refer to the top of the rollers."""

from math import pi, tau
from kit import at, flat_screen, shell, mat
from energy.hardware import concrete, dark, iron, steel, gold, iv, ice, S, Q
from fluids.parts import Unit
from extraction.hardware import black

purple = mat("#b073ff", glow=1.48)
ink = mat("#392064", metal=0.4, rough=0.21)
window = mat("#152536", metal=0.51, rough=0.13)
paint = mat("#e1ded5", rough=0.41, tint=1.0)


class Freight(Unit):
    def apron(self, w, d):
        self.b(concrete, 0, -0.39, 0, w, 0.82, d)

    def band(self, m, f, r, h, a, span, w, n=10):
        self.add(shell(r, -h / 2, h / 2, a - span / 2, a + span / 2, w, f, segs_a=n, segs_y=1, bevel=0), m)

    def console(self, name, pos, yaw=0):
        f = at(*pos, ry=yaw)
        self.tile(iron, f @ at(z=-0.215), 1.838, 1.116, 0.379, 0.114)
        self.tile(iv, f @ at(z=-0.098), 1.741, 1.017, 0.137, 0.092)
        self.tile(black, f @ at(z=-0.059), 1.503, 0.797, 0.096, 0.042)
        for s in S:
            self.drum(steel, f @ at(s * 0.791, 0, -0.022, rx=Q), 0.034, 0.029, 6)
        return flat_screen(name + "_screen", 1.4, 0.7, pos, yaw)

    def throat(self, port, yaw, out, head=0.69):
        f = at(*port, ry=yaw)
        self.tile(black, f @ at(0, 0.198, -0.529), 1.223, 0.979, 0.088)
        self.tile(iron, f @ at(0, -0.231, -0.227), 1.328, 0.222, 0.641, 0.04)
        for i in range(5):
            self.drum(steel, f @ at(0, -0.055, -0.015 - i * 0.113, rz=Q), 0.054, 1.074, 8)
        for s in S:
            self.tile(iron, f @ at(s * 0.596, head / 2 - 0.157, -0.219), 0.159, head + 0.32, 0.606, 0.037)
            self.tile(gold, f @ at(s * 0.596, -0.182, 0.063), 0.139, 0.249, 0.09, 0.019)
        if head:
            self.tile(iron, f @ at(0, head, -0.25), 1.363, 0.171, 0.642, 0.043)
            self.tile(ice if out else gold, f @ at(0, head - 0.016, 0.077), 0.789, 0.055, 0.022)

    def shoe(self, f, k=1):
        self.tile(iron, f @ at(y=0.114), 0.706 * k, 0.228, 0.742 * k, 0.043)
        self.tile(steel, f @ at(y=0.211), 0.654 * k, 0.071, 0.686 * k, 0.019)
        self.tile(dark, f @ at(y=0.289), 0.511 * k, 0.177, 0.512 * k, 0.027)
        for s in S:
            self.drum(gold, f @ at(s * 0.241 * k, 0.267, 0.229 * k), 0.052 * k, 0.078, 6)

    def pulse(self, f, r, count=8):
        self.hoop(dark, f, r, 0.195, 0.213, 32)
        for j in range(count):
            a = tau * j / count
            self.band(steel, f, r + 0.025, 0.151, a, 5.878 / count, 0.13, 6)
            self.band(purple, f, r + 0.035, 0.055, a, 3.257 / count, 0.036, 5)
            self.tile(gold, f @ at(ry=a + pi / count) @ at(z=r - 0.094), 0.071, 0.243, 0.284, 0.013)


def finish(name, p, *extra, **parts):
    return [p.build(name + "_body", 0.38, rays=8), *extra] + [
        m.build(name + "_" + key, 0.12 if key in ("rotor", "ring") else 0, rays=5) for key, m in parts.items()
    ]
