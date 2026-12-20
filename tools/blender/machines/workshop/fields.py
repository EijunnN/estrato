"""EX12 and EX21. The pulse and lens centers follow GravityFx."""

from math import pi, tau
from kit import at, shell
from extraction.hardware import S, Q, iv, steel, iron, dark, gold, ice, black, violet
from .fittings import Cell, copper


def foundation(p, inputs, outputs, port, w, h):
    p.stand(w, 3.985, h)
    for pos in inputs:
        p.gate(pos, pi)
    p.gate(outputs[0], low=h < 1.4)
    p.b(iron, port[0], 0.612, port[2], 0.548, 1.21, 0.587, 0.063)
    p.post(*port)


def field_forge(name, inputs, outputs, port):
    p, r = Cell(), Cell()
    foundation(p, inputs, outputs, port, 5.664, 1.878)
    p.b(iron, -1.712, 1.079, 1.896, 1.911, 1.456, 0.509, 0.126)
    lcd = p.lcd(name, (-1.75, 1.05, 2.226))
    p.cabinet(1.524, 1.066, 2.101, 1.013, 1.016)
    # Independent laminated C cores, separated by the upper service gap.
    center = at(0, 2.75, 0, rx=-Q)
    for s in S:
        a = s * Q

        def arc(m, radius, thick, depth, angle, front=0):
            p.add(
                shell(
                    radius, -depth / 2, depth / 2, a - angle, a + angle, thick, at(z=front) @ center, 24, 1, 0.021
                ),
                m,
            )

        arc(iron, 2.453, 1.285, 1.255, 1.331)
        arc(copper, 2.221, 0.637, 1.542, 1.284)
        for j in range(13):
            f = at(0, 2.75, 0, rz=-a + (j - 6) * 0.18)
            p.tile(copper, f @ at(0, 1.923, 0.807), 0.275, 0.524, 0.071, 0.019)
        for j in range(5):
            arc(steel if j % 2 else dark, 1.569 - j * 0.082, 0.075, 1.471, 1.237)
        arc(violet, 1.176, 0.063, 1.248, 1.112)
        for j in range(4):
            f = at(0, 2.75, 0, rz=-a + (j - 1.5) * 0.608)
            p.tile(iron, f @ at(0, 2.329, 0), 0.626, 0.705, 1.978, 0.074)
            p.panel(f @ at(0, 2.36, 1.085), 0.596, 0.623, 0.181, 0.075)
            p.tile(gold, f @ at(0, 1.875, 0.866), 0.226, 0.392, 0.161, 0.033)
            p.tile(ice, f @ at(0, 1.647, 0.896), 0.348, 0.056, 0.034)
        p.b(iron, s * 2.347, 2.094, -0.589, 0.981, 2.039, 1.876, 0.129)
        p.cabinet(s * 2.837, 2.146, -0.606, 1.219, 1.099, s * Q)
        p.c(steel, s * 2.282, 3.981, -1.16, 0.333, 2.177, n=18)
        for y in [3.286, 4.223, 4.94]:
            p.clamp(s * 2.282, y, -1.16, 0.369, 5)
        p.line(
            steel,
            0.092,
            (s * 2.282, 5.043, -1.16),
            (s * 2.282, 5.536, -1.16),
            (s * 0.672, 5.536, -1.16),
            (s * 0.672, 4.457, -0.44),
        )
        p.b(iron, s * 2.267, 1.56, 1.164, 0.624, 0.631, 1.237, 0.072)
        p.strut(dark, (s * 2.476, 1.872, 0.777), (s * 1.961, 3.319, 0.619), 0.398, 0.515)
        p.tile(iv, at(s * 2.28, 2.597, 0.977, rz=s * 0.343), 0.346, 1.36, 0.196, 0.064)
        p.tile(ice, at(s * 2.28, 2.597, 1.084, rz=s * 0.343), 0.082, 0.676, 0.038)
        for i in range(6):
            a = s * (0.308 + i * 0.174)
            f = at(0, 2.75, 0, rz=a)
            p.tile(copper, f @ at(y=2.103, z=0.845), 0.062, 0.492, 0.047)
        p.tile(iron, at(s * 0.763, 4.977, 0.559, rz=s * 0.274), 0.624, 0.763, 0.99, 0.096)
        p.panel(at(s * 0.763, 4.977, 1.083, rz=s * 0.274), 0.576, 0.62, 0.18, 0.076)
    p.b(iron, 0, 5.136, 0, 1.817, 0.411, 1.317, 0.091)
    p.b(iv, 0, 5.401, 0, 1.113, 0.227, 0.923, 0.081)
    p.b(ice, 0, 5.171, 0.664, 0.516, 0.046, 0.039)
    p.c(iron, 0, 5.645, 0, 0.137, 0.296)
    p.c(gold, 0, 5.81, 0, 0.111, 0.166)
    p.c(steel, 0, 1.927, 0, 0.917, 0.163)
    p.c(dark, 0, 2.118, 0, 0.791, 0.271, 0.613)
    p.c(violet, 0, 2.258, 0, 0.571, 0.029)
    r.ring(steel, 0, 2.75, 0, 0.852, 0.172, 0.34, 32)
    r.radial(gold, 8, 0.824, 2.75, 0.171, 0.221, 0.095)
    r.ring(violet, 0, 2.745, 0, 0.871, 0.056, 0.052)
    r.c(black, 0, 2.751, 0, 0.518, 0.147)
    return [p.build(name + "_body", 0.35, rays=7), r.build(name + "_rotor", 0.13), lcd]


def graviton_synth(name, inputs, outputs, port):
    p, r = Cell(), Cell()
    foundation(p, inputs, outputs, port, 4.528, 1.377)
    p.b(iron, 0, 1.731, 1.481, 2.046, 1.26, 0.901, 0.082)
    lcd = p.lcd(name, (0, 1.78, 2.006))
    for s in S:
        p.cabinet(s * 1.593, 1.072, 2.026, 0.941, 0.804)
        p.b(iron, s * 1.629, 1.635, 0.856, 1.136, 1.974, 1.331, 0.148)
        p.cabinet(s * 1.629, 2.13, 1.597, 0.913, 0.971)
    for a in [-1.026, 1.026, pi]:
        f = at(ry=a) @ at(0, 4.206, 1.412, rx=-0.263)
        p.tile(dark, f, 0.706, 4.921, 0.764, 0.101)
        p.tile(iron, f @ at(z=0.323), 0.746, 4.427, 0.294, 0.059)
        for j in [-1, 0, 1]:
            p.panel(f @ at(0, j * 1.252, 0.532), 0.614, 1.172, 0.237, 0.076)
            p.tile(copper, f @ at(0, j * 1.252, -0.429), 0.429, 1.109, 0.147)
            for i in range(6):
                p.tile(gold, f @ at(0, j * 1.252 + (i - 2.5) * 0.175, -0.518), 0.444, 0.033, 0.053)
        p.tile(dark, f @ at(0, -1.659, 0.524), 0.246, 0.761, 0.077)
        p.tile(ice, f @ at(0, -1.659, 0.571), 0.091, 0.582, 0.033)
    for y, rad, m in [
        (1.492, 1.523, iron),
        (1.786, 1.393, iv),
        (2.078, 1.257, iron),
        (2.361, 0.897, steel),
        (2.609, 0.664, dark),
        (5.978, 0.684, steel),
        (6.242, 0.917, iron),
        (6.521, 1.082, iv),
        (6.823, 0.959, iron),
        (7.067, 0.726, iv),
    ]:
        p.c(m, 0, y, 0, rad, 0.309, n=12)
    p.radial(iron, 6, 0.962, 6.651, 0.332, 0.751, 0.257)
    p.radial(ice, 6, 1.111, 6.443, 0.208, 0.052, 0.045)
    p.c(violet, 0, 5.816, 0, 0.542, 0.066)
    p.c(violet, 0, 2.783, 0, 0.483, 0.056)
    for x in [-1.51, -0.771]:
        p.c(steel, x, 2.554, -1.347, 0.329, 2.476)
        p.c(iv, x, 3.33, -1.347, 0.367, 0.654)
        p.clamp(x, 3.017, -1.347, 0.389, 5)
        p.line(iron, 0.086, (x, 3.761, -1.347), (x, 4.053, -1.347), (0, 4.053, -1.347))
    # Facets reflect the game light while the central live pulse stays visible.
    from kit import mat

    quartz = mat("#6736bb", glow=0.14, metal=0.6, rough=0.19)
    r.c(quartz, 0, 3.567, 0, 0.052, 0.883, 0.495, n=6)
    r.c(quartz, 0, 4.459, 0, 0.495, 0.914, 0.026, n=6)
    r.c(violet, 0, 4.011, 0, 0.502, 0.041, n=6)
    for s in S:
        r.c(violet, 0, 4 + s * 0.917, 0, 0.091, 0.119)
        p.ring(steel, 0, 4 + s * 1.398, 0, 0.698, 0.132, 0.179)
        f = at(ry=s * 1.026) @ at(0, 4.206, 1.412, rx=-0.263)
        p.tile(dark, f @ at(0, -1.333, 0.597), 0.326, 0.778, 0.156, 0.036)
        p.tile(ice, f @ at(0, -1.333, 0.686), 0.087, 0.561, 0.047)
    p.radial(steel, 12, 0.864, 6.638, 0.136, 0.628, 0.193)
    for s in S:
        p.cabinet(s * 2.139, 1.736, 0.891, 0.922, 0.859, s * Q)
        p.strut(steel, (s * 1.624, 1.044, -1.282), (s * 1.387, 2.529, 0.587), 0.197, 0.193)
    p.b(iron, -1.49, 2.482, -1.33, 1.294, 0.829, 0.939, 0.106)
    for j in range(3):
        f = at(ry=tau * j / 3)
        for s in S:
            r.tile(steel, f @ at(0, s * 0.537 + 4, 0.601, rx=-s * 0.539), 0.098, 1.286, 0.101, 0.017)
            r.tile(gold, f @ at(0, s * 0.648 + 4, 0.527, rx=-s * 0.539), 0.171, 0.201, 0.166, 0.019)
        r.tile(iron, f @ at(0, 4, 0.911), 0.186, 0.398, 0.157, 0.041)
    return [p.build(name + "_body", 0.31, rays=8), r.build(name + "_rotor", 0.128), lcd]
