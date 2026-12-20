"""Fluid equipment in local metres. All external connections come from generated G11 sockets."""

from math import tau
from kit import at, lathe, mat
from extraction.hardware import Rig, Q, S, dark, iron, iv, steel, gold, black
from petro_kit import LAMP

glass = mat("#08212a", metal=0.34, rough=0.16)


class Unit(Rig):
    def hoop(self, m, f, r, h, w, n=24):
        self.add(lathe([(r - w, -h / 2), (r, -h / 2), (r, h / 2), (r - w, h / 2), (r - w, -h / 2)], f, n), m)

    def face(self, f, w, h):
        v = min(w, h) * 0.18
        self.tile(dark, f @ at(z=-0.044), w + 0.025, h + 0.025, 0.081, v)
        self.tile(iv, f @ at(z=-0.027), w, h, 0.054, v)
        for s in S:
            self.drum(iron, f @ at(-w * 0.36, s * h * 0.27, 0.002, rx=Q), min(0.037, h * 0.063), 0.018, 6)
            self.tile(
                gold,
                f @ at(w * (0.26 + s * 0.057), -h * 0.21, 0.006, rz=-0.64),
                min(0.08, w * 0.061),
                min(0.23, h * 0.3),
                0.015,
            )

    def foot(self, x, z, w=0.44, d=0.55):
        self.b(iron, x, 0.057, z, w, 0.114, d, 0.034)
        self.b(dark, x, 0.115, z, w * 0.67, 0.061, d * 0.68, 0.017)
        for s in S:
            self.c(steel, x + w * 0.35 * s, 0.135, z + d * 0.33, 0.039, 0.065, n=6)
        self.b(gold, x, 0.132, z + d * 0.49, w * 0.21, 0.139, 0.043, 0.012)

    def flange(self, port, r=0.39, depth=0.46, band=iron):
        x, y, z, a = port[:4]
        f = at(x, y, z, ry=a) @ at(rx=Q)
        # Recessed bore; bolt seats are dark sockets, not protruding studs.
        self.hoop(steel, f @ at(y=-0.056), r, 0.11, r * 0.48)
        self.hoop(iron, f @ at(y=-0.028), r * 0.61, 0.056, r * 0.094)
        self.hoop(band, f @ at(y=-0.139), r * 0.84, 0.063, r * 0.3)
        self.hoop(iron, f @ at(y=-(depth + 0.12) / 2), r * 0.69, depth - 0.12, r * 0.18, 16)
        self.drum(black, f @ at(y=-depth + 0.025), r * 0.57, 0.056, 16)
        for i in range(8):
            self.drum(black, f @ at(ry=(i + 0.5) * tau / 8) @ at(z=r * 0.82), r * 0.079, 0.009, 8)

    def display(self, f, w):
        self.tile(iv, f @ at(z=-0.138), w, w * 0.66, 0.272, w * 0.115)
        self.tile(dark, f @ at(z=-0.045), w * 0.88, w * 0.55, 0.11, w * 0.075)
        self.tile(glass, f @ at(z=0.014), w * 0.77, w * 0.436, 0.016, w * 0.054)
        for i in range(5):
            h = w * (0.054 + i * 0.051)
            self.tile(light, f @ at(w * (i - 2) * 0.108, -w * 0.14 + h / 2, 0.029), w * 0.071, h, 0.014)

    def beacon(self, l, x, y, z, k=1):
        self.c(dark, x, y + 0.066 * k, z, 0.143 * k, 0.132 * k)
        l.c(LAMP, x, y + 0.209 * k, z, 0.091 * k, 0.183 * k, n=12)
        self.c(steel, x, y + 0.31 * k, z, 0.103 * k, 0.03 * k, n=12)

    def fence(self, path, h=0.92):
        for x, y, z in path:
            self.c(gold, x, y + h / 2, z, 0.031, h, n=6)
        for dy in [h * 0.48, h]:
            self.line(gold, 0.032, *[(x, y + dy, z) for x, y, z in path], n=6)


light = mat("#62edff", glow=1.1)


def assembly(mod, designer):
    parts = {key.removeprefix(mod.NAME + "_"): Unit() for key in mod.PARTS}
    p = parts["body"]
    if mod.CABLE:
        p.post(*mod.CABLE, 0.103)
    designer(mod, **parts)
    return parts
