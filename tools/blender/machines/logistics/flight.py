"""Cargo pad and construction bot tower, in the same landing coordinate system as the flight controllers."""

from math import pi
from kit import at
from energy.hardware import S, Q, iv, steel, dark, iron, ice, gold, concrete
from .hardware import Freight, finish, window


def landing(p, y, r):
    p.c(dark, 0, y - 0.098, 0, r, 0.196, n=8, ry=pi / 8)
    p.c(iron, 0, y - 0.027, 0, r * 0.89, 0.052, n=24)
    for j in range(8):
        f = at(ry=j * pi / 4)
        p.tile(iv if j % 2 == 0 else steel, f @ at(0, y - 0.089, r * 0.916), r * 0.621, 0.158, 0.138, 0.027)
        p.tile(gold if j % 2 else ice, f @ at(0, y - 0.063, r * 0.95), r * 0.133, 0.096, 0.06)
        p.tile(steel, f @ at(0, y - 0.004, r * 0.747), r * 0.071, 0.008, r * 0.21)
        p.band(iv, at(y=y + 0.002), r * 0.572, 0.012, j * pi / 4, 0.551, r * 0.043, 6)


def port(m):
    p = Freight()
    p.c(concrete, 0, -0.39, 0, 2.351, 0.82, n=8)
    p.c(iron, 0, 0.532, 0, 2.288, 1.04, n=8, ry=pi / 8)
    p.c(steel, 0, 0.157, 0, 2.589, 0.294, n=8, ry=pi / 8)
    landing(p, m.PAD_Y, m.PAD_R)
    for s in S:
        p.throat(m.IN_PORT if s < 0 else m.OUT_PORT, s * Q, s > 0, 0.233)
        p.b(iron, s * 2.091, 0.258, 0.6, 0.769, 0.434, 1.57, 0.062)
        for t in S:
            f = at(ry=s * t * pi / 4 + (pi if t < 0 else 0))
            p.tile(dark, f @ at(y=0.652, z=2.183), 1.473, 0.763, 0.342, 0.087)
            p.face(f @ at(y=0.657, z=2.397), 1.274, 0.548)
        p.b(iron, s * 1.275, 1.997, -2.698, 0.365, 3.994, 0.817, 0.086)
        p.strut(iron, (s * 1.308, 1, -1.807), (s * 1.308, 1.569, -2.546), 0.213, 0.203)
        p.fence([(s * 1.306, 1.183, -2.116), (s * 1.938, 1.183, -1.824)], 0.564)
    p.b(iron, 0, 2.124, -2.891, 2.521, 4.234, 0.726, 0.15)
    p.b(iv, 0, 3.547, -2.783, 2.477, 1.238, 0.755, 0.147)
    p.b(window, 0, 3.529, -2.393, 2.041, 0.64, 0.121, 0.056)
    for s in S:
        p.b(steel, s * 0.591, 3.54, -2.316, 0.064, 0.657, 0.044)
    p.face(at(0, 0.623, 2.211), 1.259, 0.512)
    p.b(iron, 0, 0.634, 2.161, 1.773, 0.751, 0.094, 0.035)
    for j in range(8):
        f = at(ry=j * Q / 2)
        p.tile(ice, f @ at(0, 1.201, 2.127), 0.192, 0.021, 0.063)
        p.tile(steel, f @ at(0, 1.194, 1.87), 0.321, 0.022, 0.211, 0.009)
    p.b(steel, 0, 4.213, -2.788, 2.521, 0.167, 0.827, 0.048)
    p.pin(0.55, m.PORT[1] - 0.46, -2.8, 0.46)
    p.c(iron, -0.45, 4.641, -2.8, 0.078, 0.764)
    p.c(steel, -0.45, 4.923, -2.8, 0.127, 0.164)
    p.c(iron, 1.023, 4.636, -2.722, 0.041, 0.789)
    return finish("drone_port", p, p.console("drone_port", (0, 2.35, -2.464)), m.lamp())


def hive(m):
    p, r = Freight(), Freight()
    p.c(concrete, 0, -0.389, 0, 2.399, 0.822, n=12)
    p.c(iron, 0, 0.465, 0, 2.517, 0.911, n=12)
    p.c(steel, 0, 0.15, 0, 2.625, 0.293, n=12)
    p.c(iron, 0, 4.118, 0, 1.199, 6.657, 0.691, n=8, ry=pi / 8)
    for j in range(8):
        f = at(ry=j * pi / 4)
        if j == 4:
            continue
        p.tile(iron, f @ at(0, 4.026, 0.928, rx=-0.101), 0.52, 5.86, 0.32)
        p.tile(iv, f @ at(0, 4.026, 1.087, rx=-0.101), 0.684, 5.854, 0.123, 0.055)
        p.tile(iron, f @ at(0, 4.04, 1.159, rx=-0.101), 0.146, 5.434, 0.059)
        if j not in (0, 4):
            p.face(f @ at(y=0.628, z=2.546), 1.124, 0.514)
    for a, y in m.BAYS:
        f = at(ry=a) @ at(y=y + (0.24 if abs(a - pi) < 0.01 else 0), z=1.569)
        p.tile(iron, f @ at(z=-0.164), 1.37, 1.662, 1.256, 0.17)
        p.tile(window, f @ at(z=0.437), 1.038, 1.195, 0.078, 0.037)
        p.tile(steel, f @ at(y=-0.662, z=0.387), 1.39, 0.128, 0.974, 0.042)
        p.tile(iv, f @ at(y=0.712, z=0.157), 1.413, 0.237, 0.818, 0.086)
        p.tile(ice, f @ at(y=0.688, z=0.579), 0.695, 0.056, 0.028)
        for s in S:
            p.tile(iv, f @ at(s * 0.596, 0.021, 0.388), 0.213, 1.287, 0.465, 0.064)
            p.tile(gold, f @ at(s * 0.576, 0.441, 0.622), 0.094, 0.157, 0.041)
            p.tile(iv, f @ at(s * 0.454, 0.569, 0.581, rz=s * 0.69), 0.176, 0.382, 0.154, 0.034)
            p.tile(steel, f @ at(s * 0.441, -0.593, 0.736), 0.187, 0.148, 0.334, 0.021)
            p.tile(ice, f @ at(s * 0.449, 0.373, 0.522), 0.047, 0.149, 0.061)
            p.tile(gold, f @ at(s * 0.274, -0.122, 0.481), 0.084, 0.438, 0.058)
            p.tile(iron, f @ at(s * 0.411, -0.932, -0.019, rx=0.988), 0.111, 1.081, 0.136)
    p.b(iron, 0, 0.56, 1.891, 2.024, 0.871, 0.442, 0.119)
    for s in S:
        p.b(iv, s * 0.858, 1.417, 1.997, 0.248, 1.379, 0.166, 0.043)
        p.b(gold, s * 0.845, 0.734, 2.064, 0.153, 0.143, 0.092)
    p.c(iron, 0, 7.886, 0, 0.65, 1.449, n=16)
    for y in [6.889, 7.132, 8.124, 8.307]:
        p.c(steel, 0, y, 0, 0.898, 0.116)
    landing(p, m.DECK_Y, 1.868)
    r.ring(iron, 0, 0, 0, 2.087, 0.251, 0.309, 32)
    for j in range(8):
        f = at(ry=j * pi / 4)
        r.tile(steel, f @ at(z=1.211), 0.155, 0.13, 1.233)
        r.tile(iv, f @ at(z=2.058), 0.641, 0.352, 0.211, 0.046)
        r.tile(ice, f @ at(z=2.174), 0.382, 0.078, 0.03)
        if j % 2:
            r.drum(gold, f @ at(y=0.172, z=1.93), 0.115, 0.233)
            r.drum(iron, f @ at(y=0.412, z=1.93), 0.052, 0.311)
    p.b(iron, 0, 1.418, 1.539, 2.039, 1.519, 0.91, 0.175)
    p.b(iron, 0, 3.625, -1.05, 0.259, 0.593, 0.297, 0.046)
    p.pin(0, 3.823, -1.05, 0.677, 0.125)
    p.c(dark, 0.55, 2.157, 1.75, 0.126, 0.087)
    return finish("roboport", p, p.console("roboport", (0, 1.35, 2.126)), m.lamp(), ring=r)
