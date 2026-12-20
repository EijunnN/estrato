"""Passive line fittings, meter and control handwheel."""

from math import pi, cos, sin, tau
from kit import at
from extraction.hardware import S, Q, iv, steel, dark, iron, gold, black, cu
from petro_kit import LAMP
from .parts import glass, light


def bridge(mod, body):
    p = body
    for port in mod.PIPE_PORTS:
        p.flange(port, 0.357, 0.33)
    for i, a in enumerate((0, Q)):
        f = at(0, 1.2 + 0.75 * i, 0, ry=a)
        p.drum(iron, f @ at(rx=Q), 0.228, 1.48)
        p.drum(steel, f @ at(rx=Q), 0.233, 0.041)
    for s in S:
        x = s * 0.511
        p.b(iron, x, 0.111, 0, 0.39, 0.222, 1.079, 0.044)
        p.b(iron, x, 0.934, 0, 0.289, 1.582, 0.465, 0.05)
        p.strut(iron, (x, 1.406, 0), (x, 1.717, 0), 0.241, 0.417)
        p.ring(steel, 0, 1.2, x, 0.276, 0.119, 0.062, 16, rx=Q)
        p.face(at(x, 0.953, 0.267), 0.298, 0.478)
        for t in S:
            p.foot(x, 0.445 * t, 0.446, 0.411)
            p.strut(iron, (x, 0.156, t * 0.45), (x, 0.715, t * 0.089), 0.256, 0.206)
            p.c(steel, x, 1.95, t * 0.297, 0.043, 0.194, n=6)
        for m, r, h, w in [(black, 0.271, 0.339, 0.05), (iv, 0.34, 0.256, 0.077)]:
            p.ring(m, x, 1.95, 0, r, h, w, 12, rz=Q)
        p.b(iron, x, 1.95, 0, 0.277, 0.04, 0.69)


def distributor(mod, body):
    p = body
    for port in mod.PIPE_PORTS:
        p.flange(port, 0.381, 0.64)
    p.c(iron, 0, 1.114, 0, 0.631, 0.711, n=8)
    p.c(dark, 0, 1.433, 0, 0.659, 0.09, n=8)
    p.c(iv, 0, 1.549, 0, 0.673, 0.194, 0.496, n=8)
    p.c(steel, 0, 1.658, 0, 0.29, 0.05, n=8)
    p.c(iron, 0, 0.631, 0, 0.418, 0.852, n=8)
    for s in S:
        p.c(iron, s * 0.633, 1.2, 0, 0.248, 0.412, rz=Q)
        p.c(iron, 0, 1.2, s * 0.633, 0.248, 0.412, rx=Q)
    for j, a in enumerate((0, Q, -Q, pi)):
        f = at(ry=a)
        p.tile(iron, f @ at(0, 0.15, 0.515), 0.341, 0.251, 0.895, 0.041)
        p.tile(gold, f @ at(0, 0.18, 0.919), 0.17, 0.261, 0.115, 0.019)
        p.tile(iron, f @ at(0, 0.531, 0.512, rx=-0.53), 0.24, 0.829, 0.211, 0.024)
        p.drum(steel, f @ at(0, 1.2, 0.693, rx=Q), 0.31, 0.068)
        if j == 3:
            continue
        p.tile(steel, f @ at(0, 1.47, 0.815), 0.412, 0.071, 0.392, 0.026)
        for m, y, r, h in [
            (iron, 1.584, 0.157, 0.171),
            (steel, 1.702, 0.165, 0.099),
            (dark, 1.835, 0.193, 0.18),
            (gold, 1.934, 0.104, 0.031),
        ]:
            p.drum(m, f @ at(0, y, 0.815), r, h, 12)
        for i in range(j + 1):
            p.drum(iron, f @ at(0, 1.679 + i * 0.029, 0.815), 0.17, 0.012)
    p.face(at(0, 1.484, 0.645, rx=-0.47), 0.52, 0.23)


def rack(mod, body):
    p = body
    for s in S:
        x = s * 0.513
        p.foot(x, 0, 0.32, 1.169)
        p.strut(iron, (x, 0.121, 0), (s * 0.439, 3.535, 0), 0.122, 0.208, 0.016)
        for t in S:
            p.strut(iron, (x, 0.144, t * 0.454), (x, 1.041, 0), 0.107, 0.11, 0.015)
        for y in [0.94, 2.104, 3.473]:
            p.b(iv, s * (0.517 - 0.021 * y), y, 0.096, 0.127, 0.252, 0.078, 0.018)
    for y in [0.421, 1.65, 2.55, 3.464]:
        p.b(iron, 0, y, 0, 0.94, 0.102, 0.164, 0.02)
    p.face(at(0, 0.422, 0.128), 0.72, 0.23)
    for x, y, z, *_ in mod.PIPE_PORTS[::2]:
        p.ring(black, x, y, z, 0.327, 0.313, 0.046, 24, rx=Q)
        for i in range(16):
            a = tau * (i + 0.5) / 16
            p.b(iv if i < 8 else iron, 0.36 * cos(a), y + 0.36 * sin(a), 0, 0.085, 0.149, 0.27, 0.012, rz=a)
        for s in S:
            p.b(steel, 0.411 * s, y, 0, 0.121, 0.092, 0.331, 0.011)
            p.c(gold if s == 1 else steel, 0.378 * s, y, 0.164, 0.039, 0.249, n=8)
            p.c(iron, 0.379 * s, y + 0.123, 0.164, 0.05, 0.024, n=6)
        for a in [0.91, 1.11]:
            p.b(gold, 0.354 * cos(a), y + 0.354 * sin(a), 0.139, 0.064, 0.03, 0.015, rz=a - 0.36)


def valve(mod, body, rotor=None, lamp=None):
    p = body
    check = mod.NAME == "check_valve"
    for port in mod.PIPE_PORTS:
        p.flange(port, 0.342 if lamp else 0.457, 0.349, gold if check and port[2] > 0 else iron)
    p.c(iron, 0, 1.2, 0, 0.39, 0.88, n=10, rx=Q)
    for s in S:
        p.c(steel, 0, 1.2, s * 0.406, 0.303, 0.105, rx=Q)
        p.face(at(s * 0.393, 1.185, -0.049, ry=s * Q), 0.437, 0.357)
    if lamp:
        p.b(iron, 0, 0.156, 0, 0.794, 0.312, 0.704, 0.058)
        p.c(iron, 0, 0.584, 0, 0.391, 0.722, 0.253, n=8)
        p.face(at(0, 0.545, 0.375, rx=-0.17), 0.369, 0.409)
        for s in S:
            for t in S:
                p.c(gold, 0.303 * s, 0.231, 0.267 * t, 0.102, 0.165, n=8)
                p.c(steel, 0.303 * s, 0.347, 0.267 * t, 0.062, 0.087, n=6)
        p.c(steel, 0, 1.589, 0, 0.184, 0.236, n=10)
        lamp.b(LAMP, 0, 1.537, 0.405, 0.214, 0.037, 0.036)
        f = at(0, 1.981, 0, rx=-0.274)
        p.tile(iron, f, 0.927, 0.599, 0.491, 0.094)
        p.tile(iv, f @ at(z=0.134), 0.952, 0.642, 0.282, 0.097)
        p.tile(glass, f @ at(z=0.256), 0.814, 0.488, 0.073, 0.064)
        for j in range(15):
            a = j * 0.161 - 0.13
            p.tile(
                light if j < 11 else iron,
                f @ at(-0.048 - 0.261 * cos(a), -0.104 + 0.261 * sin(a), 0.298, rz=-a),
                0.079,
                0.029,
                0.015,
            )
        for j in range(4):
            p.tile(light, f @ at(0.136 + j * 0.053, -0.119 + j * 0.019, 0.299), 0.031, 0.057 + j * 0.04, 0.013)
        p.line(
            dark,
            0.025,
            (0.389, 1.942, 0),
            (0.57, 1.942, 0),
            (0.644, 1.817, 0),
            (0.614, 1.619, 0),
            (0.371, 1.473, 0),
            (0.229, 1.441, 0),
        )
        return
    # A ribbed monoblock cradle for the check valve, two open runners for the regulator.
    for s in S:
        p.b(iron, 0.368 * s, 0.084, 0, 0.264, 0.168, 1.083, 0.042)
        p.b(steel, 0.368 * s, 0.136, 0, 0.269, 0.047, 1.04, 0.014)
        for t in S:
            p.c(steel, 0.368 * s, 0.201, 0.424 * t, 0.061, 0.092, n=6)
            p.strut(iron, (s * 0.368, 0.164, t * 0.326), (s * 0.232, 0.841, t * 0.213), 0.194, 0.197, 0.023)
        if check:
            p.b(iron, s * 0.304, 0.529, 0, 0.218, 0.776, 0.593, 0.081)
            p.c(steel, s * 0.418, 0.551, 0, 0.097, 0.038, n=8, rz=Q)
            p.c(dark, s * 0.447, 0.551, 0, 0.072, 0.036, n=6, rz=Q)
            p.b(iron, 0, 0.649, s * 0.302, 0.747, 0.499, 0.221, 0.067)
        else:
            p.b(gold, 0.368 * s, 0.092, 0.539, 0.106, 0.143, 0.021)
            p.b(iron, s * 0.256, 0.543, 0, 0.139, 0.435, 0.521, 0.048)
            for i in range(3):
                p.b(steel, s * 0.332, 0.426 + i * 0.077, 0, 0.042, 0.031, 0.326)
    p.c(iron, 0, 0.761, 0, 0.347, 0.481, 0.442, n=10)
    p.c(steel, 0, 0.818, 0, 0.389, 0.038, n=10)
    p.c(dark, 0, 1.509, 0, 0.409, 0.051, n=8)
    p.c(iv, 0, 1.558, 0, 0.395, 0.101, n=8)
    for s in S:
        for t in S:
            p.c(steel, s * 0.215, 1.628, t * 0.201, 0.043, 0.055, n=6)
    if check:
        for s in S:
            p.c(steel, s * 0.412, 1.367, 0.226, 0.083, 0.101, rz=Q)
            p.strut(steel, (s * 0.461, 1.367, 0.226), (s * 0.461, 1.09, 0.435), 0.067, 0.064, 0.011)
            p.c(gold, s * 0.464, 1.093, 0.432, 0.074, 0.115, rz=Q)
        return
    p.c(cu, 0, 1.659, 0, 0.116, 0.133, n=8)
    p.c(steel, 0, 1.773, 0, 0.051, 0.341)
    p.c(steel, 0, 1.927, 0, 0.085, 0.134, n=8)
    for i in range(6):
        p.c(dark, 0, 1.741 + i * 0.025, 0, 0.058, 0.012)
    for s in S:
        p.strut(iv, (s * 0.217, 1.577, 0), (s * 0.127, 1.886, 0), 0.079, 0.134, 0.016)
    p.b(iv, 0, 1.861, 0, 0.332, 0.05, 0.134, 0.019)
    rotor.c(steel, 0, 0, 0, 0.098, 0.121, n=8)
    rotor.ring(steel, 0, 0, 0, 0.522, 0.064, 0.065, 32)
    for j in range(3):
        f = at(ry=j * tau / 3)
        for s in S:
            rotor.tile(steel, f @ at(s * 0.039, 0, 0.272), 0.031, 0.051, 0.419)
    for i in range(-2, 3):
        rotor.tile(gold, at(ry=i * 0.114) @ at(z=0.489), 0.058, 0.072, 0.077)
    rotor.c(dark, 0.427, 0.068, -0.24, 0.038, 0.113, n=8)
