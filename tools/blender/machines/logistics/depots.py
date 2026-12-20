"""One, two, four and six lane storage systems."""

from math import pi
from kit import at
from energy.hardware import S, Q, steel, dark, iron, gold, ice, iv
from .hardware import Freight, finish, window
from .fields import vault


def corner(p, x, y, z):
    p.b(iron, x, y, z, 0.404, 0.416, 0.403, 0.061)
    p.b(gold, x, y + 0.183, z, 0.327, 0.071, 0.312, 0.032)
    p.b(dark, x, y + 0.219, z, 0.169, 0.022, 0.153, 0.008)
    p.b(ice, x, y - 0.038, z + 0.204, 0.158, 0.039, 0.018)


def chest(mod):
    p, g = Freight(), Freight()
    p.apron(4.352, 2.833)
    # Recessed footboard under the shutter, clear of the two locking handles.
    p.b(iron, 0, 0.163, 1.528, 1.741, 0.273, 0.492, 0.045)
    p.b(steel, 0, 0.308, 1.6, 1.718, 0.042, 0.345)
    for j in range(-5, 6):
        p.b(dark, j * 0.144, 0.332, 1.621, 0.064, 0.012, 0.211)
    for s in S:
        p.b(gold, s * 0.762, 0.24, 1.774, 0.139, 0.078, 0.017)
    p.b(iron, 0, 1.71, 0, 3.669, 3.321, 2.87, 0.167)
    for s in S:
        p.throat(mod.IN_PORT if s < 0 else mod.OUT_PORT, s * Q, s > 0)
        p.b(iv, s * 1.938, 2.364, 0, 0.517, 1.513, 2.567, 0.166)
        p.b(iron, s * 2.15, 1.71, 0, 0.426, 0.318, 1.92, 0.082)
        p.b(iron, s * 1.29, 0.251, 0, 1.136, 0.447, 3.107, 0.046)
        p.b(dark, s * 1.29, 0.247, 1.565, 0.813, 0.238, 0.052, 0.03)
        for t in S:
            p.b(iron, s * 1.927, 1.673, t * 1.269, 0.403, 3.044, 0.455, 0.063)
            p.b(steel, s * 1.927, 0.304, t * 1.269, 0.511, 0.327, 0.521, 0.063)
            corner(p, s * 1.927, 3.318, t * 1.269)
        for t in S:
            f = at(ry=s * Q) @ at(t * 0.954, 1.014, 2.073)
            p.tile(iron, f, 0.471, 1.477, 0.462, 0.086)
            p.face(f @ at(z=0.255), 0.387, 1.098)
    p.b(iv, 0, 1.817, 0, 3.523, 2.704, 2.951, 0.164)
    for i in range(10):
        p.b(steel, 0, 0.712 + i * 0.226, 1.48, 3.059, 0.028, 0.021)
        p.b(iv, 0, 0.813 + i * 0.226, 1.49, 3.061, 0.177, 0.04, 0.021)
    for x in [-1.262, 1.262]:
        p.b(dark, x, 0.763, 1.541, 0.284, 0.657, 0.115, 0.033)
        p.b(gold, x, 0.772, 1.605, 0.172, 0.389, 0.072, 0.022)
        p.c(steel, x, 0.873, 1.645, 0.056, 0.027, rx=Q, n=6)
    p.b(dark, 1.023, 1.476, 1.515, 0.299, 1.771, 0.029, 0.014)
    g.b(iv, 1.023, 0.825, 1.539, 0.231, 1.65, 0.018)
    for j in range(10):
        p.b(steel, (j - 4.5) * 0.352, 3.388, 0, 0.104, 0.079, 2.499, 0.024)
    for x in [-0.749, 0.749]:
        p.b(gold, x, 3.442, 0, 0.236, 0.065, 0.341, 0.031)
    return finish("storage", p, p.console("storage", (-0.083, 1.8, 1.573)), fill=g)


def industrial(p, x, z):
    for s in S:
        for t in S:
            for y in [2.719, 4.432]:
                p.b(iron, s * 1.346, y, t * 1.049, 2.565, 1.649, 2.156, 0.136)
                f = at(s * 1.346, y, t * 2.144, ry=0 if t > 0 else pi)
                p.tile(iv, f, 2.489, 1.55, 0.208, 0.18)
                p.tile(dark, f @ at(z=0.104), 1.977, 0.671, 0.093, 0.062)
                for j in range(4):
                    u = (j - 1.5) * 0.468
                    p.tile(iron, f @ at(u, 0, 0.161), 0.391, 0.527, 0.09, 0.024)
                    p.tile(steel, f @ at(u, 0.077, 0.204), 0.327, 0.158, 0.026)
                    p.tile(gold, f @ at(u, -0.151, 0.214), 0.261, 0.059, 0.022)
                p.face(at(s * 2.709, y, t * 1.044, ry=s * Q), 1.934, 1.437)
            corner(p, s * 2.547, 5.235, t * 1.964)
        p.b(iron, 0, 3.623, s * 2.181, 0.694, 3.673, 0.303, 0.076)
        for t in S:
            p.b(steel, t * 0.259, 3.623, s * 2.343, 0.068, 3.354, 0.08)
        for j in range(4):
            p.b(steel, 0, 2.438 + 0.817 * j, s * 2.347, 0.093, 0.901, 0.086, rz=0.558 * (-1) ** j)
        p.b(iv, s * 1.287, 5.491, 0, 1.83, 0.412, 2.993, 0.141)
        p.b(iron, s * 1.287, 5.599, 0, 1.508, 0.317, 2.956, 0.085)
        p.vent(s * 1.287, 5.541, 1.497, 1.227, 0.265, 3)
    p.b(iron, 0, 5.273, 0, x * 2, 0.294, z * 2, 0.072)


def library(p, x, z):
    p.b(iron, 0, 4.812, 0, 6.41, 6.106, 5.73, 0.116)
    for s in S:
        for t in S:
            p.b(iron, s * 3.077, 5.112, t * 2.878, 0.534, 6.851, 0.483, 0.064)
            corner(p, s * 3.08, 8.376, t * 2.888)
            for x0 in [1.148, 2.26]:
                p.b(dark, s * x0, 5, t * 2.912, 1.104, 6.108, 0.238)
                for j in range(8):
                    f = at(s * x0, 2.292 + j * 0.716, t * 3.066, ry=0 if t > 0 else pi)
                    p.tile(iv, f, 1.004, 0.564, 0.153, 0.044)
                    p.tile(gold, f @ at(0.256, -0.171, 0.079), 0.269, 0.041, 0.013)
        p.b(iv, s * 3.186, 4.886, 0, 0.257, 5.978, 5.361, 0.101)
        for j in range(2):
            for t in S:
                p.strut(
                    iron,
                    (s * 3.395, 1.921 + j * 3.04, t * 2.644),
                    (s * 3.395, 4.931 + j * 3.04, -t * 2.644),
                    0.169,
                    0.184,
                )
        for y in [1.937, 4.962, 7.994]:
            p.b(iron, s * 3.384, y, 0, 0.204, 0.228, 5.808)
        p.b(window, 0, 5.023, s * 3.043, 1.227, 6.063, 0.232, 0.094)
        for t in S:
            p.b(steel, t * 0.601, 5.061, s * 3.178, 0.086, 6.051, 0.109)
            p.b(ice, t * 0.536, 5.05, s * 3.186, 0.027, 5.937, 0.044)
            p.b(iron, t * 0.253, 5.05, s * 3.184, 0.052, 5.963, 0.069)
        p.b(iron, 0, 5.687, s * 3.246, 0.915, 0.669, 0.23, 0.053)
        p.b(gold, 0, 5.396, s * 3.357, 1.021, 0.114, 0.091)
        for j in range(10):
            p.b(steel, (j - 4.5) * 0.588, 8.188, s * 3.069, 0.081, 0.732, 0.114, rz=0.903 * (-1) ** j)
        p.b(iron, 0, 8.451, s * 3.069, 6.681, 0.123, 0.192)
    p.b(steel, 0, 6.097, 3.197, 0.793, 0.089, 0.261)
    for x0 in [-0.353, 0.353]:
        p.b(gold, x0, 5.841, 3.384, 0.047, 0.829, 0.047)
    p.b(steel, -1.839, 6.117, 3.452, 2.145, 0.144, 0.947)
    p.fence(
        [(x, 6.17, z) for x, z in [(-2.87, 3.04), (-2.87, 3.89), (-1.861, 3.89), (-0.811, 3.89), (-0.811, 3.04)]],
        0.651,
    )
    for x0 in [-2.557, -1.16]:
        p.strut(iron, (x0, 5.336, 3), (x0, 6.078, 3.797), 0.113, 0.119)
    p.b(dark, 0, 7.914, 0, 6.571, 0.163, 5.881)
    for i in range(12):
        p.b(steel, (i - 5.5) * 0.506, 8.018, 0, 0.104, 0.112, 5.833)


def warehouse(n, mod):
    p, g = Freight(), Freight()
    name = f"storage{n}"
    x, z = {2: (2.77, 2.21), 3: (3.4, 2.97), 4: (4.12, 4.17)}[n]
    p.apron(x * 2, z * 2)
    p.b(iron, 0, 0.938, 0, 2 * x - 0.216, 1.847, 2 * z, 0.119)
    p.b(steel, 0, 1.807, 0, 2 * x + 0.073, 0.137, 2 * z + 0.071, 0.032)
    for s, ports in [(-1, mod.IN_PORTS), (1, mod.OUT_PORTS)]:
        for pos in ports:
            p.throat(pos, s * Q, s > 0)
        for t in S:
            p.b(iron, s * (x - 0.63), 1, t * z, 0.414, 1.458, 0.108, 0.041)
            g.b(iv, s * (x - 0.63), 0.62, t * (z + 0.067), 0.17, 1.24, 0.025)
            p.b(iv, s * (x - 0.236), 1, t * z, 0.272, 1.443, 0.129, 0.046)
            p.face(at(s * (x - 0.63) * 0.593, 1, t * (z + 0.066), ry=0 if t > 0 else pi), x * 0.191, 0.907)
            p.b(dark, s * (x - 0.63) * 0.583, 0.207, t * z, 0.698, 0.223, 0.109, 0.04)
            p.shoe(at(s * (x - 0.217), 0, t * (z - 0.124)))
    extra = {}
    if n == 4:
        extra["rotor"] = Freight()
        vault(p, extra["rotor"])
    else:
        (industrial if n == 2 else library)(p, x, z)
    return finish(name, p, p.console(name, (0.33, 1, z + 0.136)), fill=g, **extra)
