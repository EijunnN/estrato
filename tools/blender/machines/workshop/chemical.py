"""EX20 reagent wash tower. Left intake, right discharge, single rear fluid manifold."""

from math import pi
from kit import at
from extraction.hardware import S, Q, iv, iron, gold, steel, ice
from extraction.process import elbow
from .fittings import Cell, blue


def refinery(inp, out, pipe, port, stack):
    p, l = Cell(), Cell()
    p.stand(5.815, 4.987, 0.732)
    p.b(iron, 0, 1.455, -0.486, 4.592, 1.587, 3.966, 0.109)
    for s in S:
        p.b(iv, s * 2.344, 1.247, 0, 1.127, 1.262, 1.423, 0.111)
        p.b(iron, s * 2.391, 1.282, -1.378, 0.73, 1.341, 1.257, 0.082)
        p.cabinet(s * 2.763, 1.319, -1.361, 1.052, 0.817, s * Q)
    p.gate(inp, -Q)
    p.gate(out, Q)
    p.port(pipe[0], pipe[2], pi, steel)
    p.c(iron, 0, 1.2, -2.712, 0.289, 1.101, rx=Q)
    p.cabinet(1.516, 1.239, 1.663, 1.149, 0.789)
    lcd = p.lcd("refinery", (-1.05, 1.75, 1.776))
    p.cabinet(-1.063, 0.923, 1.641, 1.512, 0.536)
    # Left distillation column and removable filter above the upper gallery.
    x, z = -1.569, -0.787
    p.c(steel, x, 4.556, z, 0.681, 4.979, n=26)
    for y in [2.77, 4.066, 5.325, 6.634]:
        p.c(iv, x, y, z, 0.72, 1.213, n=28)
        p.clamp(x, y + 0.568, z, 0.762, 6)
    p.c(iron, x, 7.284, z, 0.694, 0.223, 0.521)
    p.b(iron, x, 4.529, -0.075, 0.442, 2.644, 0.213, 0.088)
    p.b(blue, x, 4.529, 0.041, 0.271, 2.447, 0.066, 0.028)
    p.b(ice, x, 4.529, 0.081, 0.087, 2.314, 0.041)
    for j in range(7):
        p.b(steel, x + 0.118, 3.681 + j * 0.27, 0.084, 0.093, 0.027, 0.039)
    p.vent(x, 2.847, -0.049, 0.547, 0.376, 5)
    p.b(iron, x, 6.162, z, 2.128, 0.168, 2.274, 0.095)
    p.rail(x, 6.226, 0.306, 1.968)
    p.ladder(-2.358, 0.24, 2.266, 6.936)
    for j in range(7):
        p.b(iron, -2.351, 1.908 + j * 0.216, 1.676 - j * 0.211, 0.796, 0.116, 0.277, 0.018)
    for a in [-2.711, -1.991]:
        p.line(gold, 0.033, (a, 1.892, 1.742), (a, 2.564, 1.742), (a, 3.862, 0.464), (a, 3.229, 0.464))
    # Secondary reaction vessel with a separate exhaust at the smoke emitter.
    x, z = 1.284, -0.418
    p.c(steel, x, 3.459, z, 0.934, 2.716, n=28)
    p.c(iv, x, 3.957, z, 0.967, 1.57, n=28)
    p.c(iv, x, 4.961, z, 0.989, 0.46, 0.571)
    for y in [2.579, 3.257, 4.714]:
        p.clamp(x, y, z, 1.014)
    p.panel(at(1.482, 3.997, 0.564), 1.147, 0.889, 0.277, 0.089)
    p.b(iron, 0.717, 4.013, 0.43, 0.229, 0.831, 0.226, 0.049)
    p.b(ice, 0.717, 4.013, 0.549, 0.069, 0.609, 0.049)
    p.ring(iron, x, 2.672, z, 1.292, 0.169, 0.42)
    for y in [3.051, 3.415]:
        p.ring(gold, x, y, z, 1.246, 0.039, 0.046)
    for j in range(10):
        a = j * pi / 5
        p.drum(gold, at(x, 3.061, z, ry=a) @ at(z=1.229), 0.029, 0.789, 7)
    p.stack(*stack, 1.438, 0.221)
    elbow(p, steel, -1.09, 5.307, -0.788, 0.177, 0.48, Q)
    p.c(steel, -0.106, 5.787, -0.788, 0.176, 1.995, rz=Q)
    elbow(p, steel, 0.871, 5.323, -0.788, 0.176, 0.464, 0)
    p.c(steel, 1.335, 5.163, -0.788, 0.179, 0.416)
    for x in [-0.736, 0.541]:
        p.c(gold, x, 5.787, -0.788, 0.216, 0.118, rz=Q)
    p.b(iron, -0.399, 3.521, -0.52, 0.766, 2.462, 0.596, 0.08)
    for i in range(13):
        p.b(steel, -0.399, 2.523 + i * 0.158, -0.161, 0.704, 0.086, 0.164)
    p.c(steel, 0.063, 2.029, 1.198, 0.271, 1.509)
    p.valve(0.063, 2.937, 1.198)
    p.line(
        steel,
        0.071,
        (0.063, 2.723, 1.198),
        (-0.739, 2.723, 1.198),
        (-0.739, 2.723, -0.612),
        (-1.371, 2.723, -0.612),
    )
    for j in range(4):
        p.line(gold, 0.029, (-2.569 + j * 0.658, 6.301, 0.307), (-2.569 + j * 0.658, 6.904, 0.307))
    p.c(iron, -1.569, 7.383, -0.787, 0.443, 0.161)
    p.c(ice, -1.569, 7.451, -0.787, 0.394, 0.033)
    p.line(
        steel,
        0.093,
        (-1.569, 7.362, -0.787),
        (-1.569, 7.525, -0.787),
        (-0.755, 7.525, -0.787),
        (-0.755, 5.804, -0.787),
    )
    p.b(iron, -2.253, 1.583, 1.136, 0.743, 0.839, 1.973, 0.087)
    p.b(iron, -2.37, 2.374, 0.271, 0.879, 1.763, 0.467, 0.078)
    p.b(iron, -2.399, 3.112, -0.164, 0.85, 0.177, 0.86, 0.036)
    p.cabinet(0.024, 1.116, 2.031, 0.692, 0.644)
    p.b(iron, 0, 1.126, 1.696, 0.533, 0.796, 0.584, 0.038)
    p.b(iron, 1.85, 1.462, 1.261, 0.642, 1.99, 0.471, 0.061)
    p.pin(port[0], port[1] - 0.721, port[2], 0.721)
    p.lamp(l, 2.391, 1.895, 0.112)
    return [p.build("refinery_body", 0.359, rays=7), l.build("refinery_lamp", 0), lcd]
