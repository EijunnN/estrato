"""Passive transport components and modular bucket elevator."""

from math import pi, tau
from kit import at
from energy.hardware import S, Q, iv, iron, dark, gold, steel, ice, concrete
from .hardware import Freight, finish, window


def junction(name, ins, outs):
    p = Freight()
    smart = len(outs) == 3
    p.apron(1.788, 1.788)
    p.b(iron, 0, 0.849, 0, 1.372, 1.631, 1.372, 0.105)
    for s in S:
        for t in S:
            f = at(s * 0.824, 0, t * 0.824, ry=s * t * pi / 4)
            p.shoe(f, 0.626)
            p.tile(iron, f @ at(y=0.767), 0.371, 1.167, 0.358, 0.051)
            p.tile(iv, f @ at(y=1.043), 0.347, 0.651, 0.414, 0.048)
            p.tile(ice, f @ at(y=0.941, z=0.216), 0.042, 0.287, 0.022)
    for out, ports in enumerate([ins, outs]):
        for x, y, z in ports:
            a = 0 if z > 0 else pi if z < 0 else Q if x > 0 else -Q
            f = at(ry=a)
            p.throat((x, y, z), a, out, 0.507)
            p.tile(iron, f @ at(0, 1.462, 0.852), 1.416, 0.316, 0.514, 0.078)
            for s in S:
                p.tile(iv if out else gold, f @ at(s * 0.639, 1.108, 1.206), 0.106, 0.624, 0.143, 0.024)
                p.tile(
                    iv if out else steel, f @ at(s * 0.558, 1.464, 1.204, rz=s * 0.586), 0.145, 0.319, 0.145, 0.024
                )
    if smart:
        p.c(iron, 0, 1.589, 0, 1.082, 0.182, n=12)
        p.ring(steel, 0, 1.708, 0, 0.775, 0.121, 0.092, 32)
        p.c(window, 0, 1.689, 0, 0.69, 0.048, n=32)
        for a in [0, tau / 3, -tau / 3]:
            f = at(ry=a)
            p.tile(steel, f @ at(y=1.719, z=0.318), 0.117, 0.021, 0.63)
            p.tile(ice, f @ at(y=1.732, z=0.323), 0.017, 0.009, 0.614)
        for a in [0, Q, -Q]:
            f = at(ry=a) @ at(y=1.766, z=0.904)
            p.tile(iv, f, 0.556, 0.181, 0.462, 0.056)
            p.tile(dark, f @ at(y=0.096), 0.34, 0.022, 0.149)
            for j in range(3):
                p.tile(ice, f @ at((j - 1) * 0.063, 0.115, 0), 0.031, 0.02, 0.082)
            p.tile(gold, f @ at(z=0.233), 0.097, 0.157, 0.051)
        for j in range(4):
            f = at(ry=pi / 4 + Q * j) @ at(y=1.54, z=1.002)
            p.tile(iron, f, 0.359, 0.541, 0.334, 0.059)
            p.tile(gold, f @ at(y=0.269), 0.224, 0.032, 0.187)
            p.tile(dark, f @ at(y=0.287), 0.152, 0.019, 0.106)
    else:
        p.b(iron, 0, 1.514, 0, 1.799, 0.289, 1.799, 0.111)
        for a in [0, Q, -Q]:
            f = at(ry=a)
            p.tile(iv, f @ at(0, 1.724, -0.41, rx=0.061), 0.219, 0.153, 1.146, 0.035)
            p.tile(steel, f @ at(0, 1.749, -0.731), 0.149, 0.112, 0.23)
        for s in S:
            for j in range(4):
                p.c(
                    steel, s * (0.314 + j * 0.081), 1.661, 0.179 + j * 0.097, 0.052, 0.377, n=8, rz=Q, ry=-s * 0.69
                )
            p.c(iron, s * 1.142, 0.498, 0, 0.192, 0.172, rz=Q)
            p.c(gold, s * 1.23, 0.498, 0, 0.129, 0.033, rz=Q)
        p.b(iv, 0, 1.593, 0.706, 1.29, 0.251, 0.387, 0.063)
        p.face(at(0, 1.592, 0.921), 0.686, 0.221)
    return finish(name, p)


def trestle(ports):
    p = Freight()
    for s in S:
        x = s * 0.367
        p.b(concrete, x, -0.389, 0, 0.159, 0.822, 0.512)
        p.foot(x, 0, 0.231, 0.497)
        p.strut(iron, (x, 0.121, 0), (s * 0.302, 0.811, 0), 0.116, 0.165, 0.018)
        p.b(ice, s * 0.328, 0.565, 0.084, 0.037, 0.103, 0.015, rz=s * 0.089)
        p.b(iron, x, 0.824, 0, 0.089, 0.224, 0.571, 0.029)
        p.face(at(x + s * 0.071, 0.833, 0, ry=s * Q), 0.449, 0.178)
    p.b(iv, 0, 0.423, 0, 0.591, 0.093, 0.092, 0.012)
    p.b(iron, 0, 0.714, 0, 0.831, 0.064, 0.521, 0.02)
    for z in [ports[0][2] + 0.066, 0, ports[1][2] - 0.066]:
        p.c(steel, 0, 0.836, z, 0.064, 0.633, rz=Q)
        for s in S:
            p.c(gold, s * 0.304, 0.836, z, 0.084, 0.028, rz=Q, n=10)
    return finish("support", p)


def hub(port):
    p = Freight()
    for j in range(3):
        f = at(ry=tau * j / 3)
        p.drum(concrete, f @ at(y=-0.39, z=0.458), 0.093, 0.821, 8)
        p.drum(steel, f @ at(y=0.052, z=0.458), 0.117, 0.104, 10)
        p.drum(gold, f @ at(y=0.137, z=0.458), 0.071, 0.102, 8)
        p.tile(iron, f @ at(0, 0.551, 0.332, rx=-0.319), 0.172, 0.854, 0.164, 0.022)
        p.face(f @ at(0, 0.687, 0.391, rx=-0.319), 0.152, 0.187)
        p.tile(steel, f @ at(0, 0.249, -0.198), 0.709, 0.067, 0.071)
    for m, y, r, h in [
        (iron, -0.264, 0.251, 0.179),
        (steel, -0.174, 0.319, 0.085),
        (dark, -0.014, 0.413, 0.303),
        (iv, 0.192, 0.371, 0.159),
        (steel, 0.29, 0.327, 0.055),
    ]:
        p.ring(m, 0, port[1] + y, 0, r, h, r - 0.191, n=16)
    for i in range(3):
        p.ring(iron, 0, 1.122 + i * 0.061, 0, 0.423, 0.034, 0.024)
    for j in range(3):
        f = at(ry=tau * j / 3 + 0.52)
        p.tile(iron, f @ at(y=1.268, z=0.401), 0.121, 0.348, 0.081, 0.017)
        p.tile(gold, f @ at(y=1.341, z=0.444), 0.091, 0.191, 0.047)
    p.face(at(0, 1.402, 0.371), 0.299, 0.173)
    return finish("pipe_support", p)


def elevator(m):
    p = Freight()
    p.apron(1.555, 1.537)
    p.b(iron, -0.167, 2.658, 0, 0.992, 5.25, 0.871, 0.056)
    p.b(dark, 0.344, 2.751, 0, 0.073, 3.376, 0.881)
    for s in S:
        p.b(iron, 0.562, 2.711, s * 0.587, 0.419, 4.14, 0.238, 0.053)
        p.b(steel, 0.793, 2.76, s * 0.454, 0.038, 3.28, 0.071)
        p.b(ice, 0.817, 2.731, s * 0.453, 0.021, 3.011, 0.023)
        p.b(iv, -0.078, 2.816, s * 0.609, 1.079, 3.273, 0.228, 0.062)
        for t in S:
            p.b(iron, t * 0.617, 2.681, s * 0.641, 0.202, 4.877, 0.224, 0.031)
            p.shoe(at(t * 0.628, 0, s * 0.608), 0.609)
        p.b(iron, 0, 2.693, s * 0.678, 1.579, 0.213, 0.157, 0.019)
        p.b(steel, 0, 2.69, s * 0.772, 0.866, 0.106, 0.067)
        p.b(gold, -0.83, 2.621, s * 0.267, 0.05, 4.529, 0.051)
        for y in [0.626, 2.686, 4.706]:
            p.b(steel, -0.71, y, s * 0.267, 0.315, 0.076, 0.085)
    for i in range(15):
        p.b(gold, -0.829, 0.438 + i * 0.305, 0, 0.058, 0.042, 0.551)
    for y in [0.741, 4.856]:
        p.b(iron, 0, y, 0, 1.632, 1.092, 0.894, 0.128)
        for s in S:
            p.face(at(s * 0.829, y, 0, ry=s * Q), 1.378, 0.887)
            p.c(iron, s * 0.878, y, 0, 0.327, 0.124, rz=Q)
            p.c(steel, s * 0.946, y, 0, 0.241, 0.045, rz=Q)
            p.c(gold, s * 0.978, y, 0, 0.103, 0.047, rz=Q, n=8)
    for s in S:
        p.face(at(-0.074, 1.815, s * 0.751, ry=0 if s > 0 else pi), 0.799, 0.687)
        p.face(at(-0.074, 3.786, s * 0.751, ry=0 if s > 0 else pi), 0.799, 1.257)
        p.b(iron, s * 0.624, 2.716, 0.653, 0.253, 0.227, 0.294, 0.034)
        p.b(steel, s * 0.624, 2.716, 0.801, 0.197, 0.144, 0.065, 0.016)
        p.b(gold, s * 0.624, 2.716, 0.842, 0.052, 0.084, 0.026)
        p.b(iron, s * 0.809, 4.863, 0, 0.153, 0.82, 0.862, 0.129)
        for j in range(8):
            f = at(s * 0.958, 4.856, 0, rz=Q) @ at(ry=tau * j / 8)
            p.drum(iron, f @ at(z=0.197), 0.027, 0.073, 6)
    p.b(iv, 0, 5.313, 0, 1.511, 0.174, 1.276, 0.07)
    p.c(dark, 0, 5.374, 0, 0.133, 0.071)
    p.vent(-0.069, 0.717, 0.467, 0.621, 0.361, 4)
    p.throat(m.IN_PORTS[0], pi, False, 0.45)
    p.throat(m.OUT_PORTS[0], 0, True, 0.451)
    return finish("lift", p, m.chain(), m.lamp())
