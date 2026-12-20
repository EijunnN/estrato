"""Freight vault and the four local gravity devices. Rotors turn about world-local Y."""
from math import sin, cos, pi, tau
from kit import at, sphere
from energy.hardware import S, Q, iv, steel, dark, iron, gold, ice, cu, concrete
from extraction.hardware import polar
from .hardware import Freight, finish, ink, purple


def coil(p, f, r, a, b, w):
    p.band(iron, f, r, 0.409, a, b, w)
    p.band(cu, f, r - w + 0.022, 0.301, a, b - 0.01, 0.063)
    p.band(iv, f, r + 0.029, 0.421, a, b * 0.702, w * 0.49)
    for s in S:
        p.band(gold, f, r + 0.039, 0.446, a + s * b * 0.418, 0.035, w + 0.019, 2)


def vault(p, r):
    for s in S:
        for t in S:
            p.b(iv, s * 3.676, 2.27, t * 2.99, 0.558, 0.817, 1.173, 0.094)
            p.b(iron, s * 3.688, 2.207, t * 3.667, 0.661, 0.736, 0.359, 0.064)
            p.b(gold, s * 3.688, 2.371, t * 3.854, 0.183, 0.316, 0.044)
        p.b(iron, s * 3.652, 5.054, 0, 0.821, 0.518, 1.692, 0.113)
        p.vent(s * 3.61, 4.922, 0.86, 0.54, 0.217, 3)
    p.c(dark, 0, 2.01, 0, 3.588, 0.331, n=32)
    p.pulse(at(y=2.241), 3.397, 12)
    for radius in [1.617, 2.173, 2.623, 2.987]:
        p.ring(purple, 0, 2.184, 0, radius, 0.032, 0.049, 40)
    for s in S:
        p.strut(iron, (s * 3.667, 1.781, 0), (s * 3.667, 4.811, 0), 0.749, 1.55)
        p.strut(iron, (s * 3.667, 4.627, 0), (s * 3.611, 6.704, 0), 0.694, 1.496)
        p.b(iv, s * 3.665, 3.534, 0.78, 0.62, 2.027, 0.213, 0.093)
        p.face(at(s * 3.599, 5.576, 0.799, rz=s * 0.058), 0.561, 1.31)
        p.c(steel, s * 3.624, 6.672, 0, 0.667, 0.711, rz=Q, n=12)
        p.c(cu, s * 3.267, 6.672, 0, 0.467, 0.116, rz=Q)
        for t in S:
            p.strut(iron, (s * 3.699, 1.82, t * 2.459), (s * 3.691, 3.562, t * 0.33), 0.348, 0.427)
    # Two great circles and one equatorial race around the geodesic cage.
    c = at(y=5.96)
    for j in range(2):
        f = c @ at(rx=Q + (1 if j else -1) * 0.65, ry=0.41)
        for i in range(6):
            coil(r, f, 2.813 + i % 2 * 0.017, tau * i / 6, 1.02, 0.216)
    r.pulse(c, 3.128, 12)
    rings = []
    for j in range(5):
        a = (j - 2) * 0.608
        loop = [polar(2.227 * cos(a), 5.96 + 2.227 * sin(a), i * tau / 10 + j * pi / 10) for i in range(10)]
        r.line(steel, 0.073, *loop, loop[0], n=6)
        if rings:
            for i, v in enumerate(loop):
                r.line(iron, 0.066, rings[i], v, rings[(i + 1) % 10], n=6)
        rings = loop
    r.jewel(0, 5.96, 0, 1.639)
    for j in range(10):
        a = tau * j / 10
        r.c(steel, *polar(2.235, 5.96, a), 0.107, 0.249, n=6)
        r.line(cu, 0.049, polar(2.234, 5.96, a), polar(3.017, 5.96, a), n=6)
    for y in [4.507, 7.413]:
        r.ring(purple, 0, y, 0, 0.849, 0.092, 0.146)


def grav_coupler(name, inputs, outputs, port):
    p, r = Freight(), Freight()
    p.apron(2.611, 2.259)
    p.b(iron, 0, 0.979, 0, 2.366, 1.927, 1.798, 0.178)
    for s in S:
        p.throat((outputs if s > 0 else inputs)[0], 0 if s > 0 else pi, s > 0, 0.376)
        p.face(at(s * 1.214, 0.864, 0, ry=s * Q), 1.552, 1.163)
        for t in S:
            p.shoe(at(s * 1.019, 0, t * 0.881), 0.84)
        for t in S:
            p.b(iron, s * 1.082, 2.13, t * 0.348, 0.444, 0.603, 0.373, 0.068)
        for j in [-1, 0, 1]:
            a = s * (Q + j * 0.602)
            f = at(y=3.564, rx=Q)
            coil(p, f, 1.678, a, 0.595, 0.357)
            for t in S:
                p.band(iron, f @ at(y=t * 0.249), 1.68, 0.112, a, 0.59, 0.391)
    p.b(steel, 0, 2.008, 0, 2.205, 0.148, 1.974, 0.05)
    p.post(*port, 0.095)
    for s in S:
        p.b(iron, s * 0.783, 0.946, 1.019, 0.194, 1.227, 0.346, 0.039)
        p.b(ice, s * 0.783, 0.961, 1.199, 0.045, 0.311, 0.024)
        p.c(steel, s * 0.509, 2.146, 0, 0.104, 1.544, rx=Q)
        p.b(gold, s * 1.092, 2.331, 0.547, 0.138, 0.222, 0.058)
        p.face(at(s * 1.497, 3.546, 0.342), 0.351, 0.449)
    p.c(iron, 0, 2.318, 0, 0.439, 0.534)
    p.c(steel, 0, 2.61, 0, 0.53, 0.133)
    p.c(ink, 0, 2.703, 0, 0.36, 0.069)
    for s in S:
        y = 3.686 + s * 0.596
        r.pulse(at(y=y), 0.883, 6)
        r.c(iron, 0, y + s * 0.17, 0, 0.414, 0.232)
        r.c(cu, 0, y + s * 0.296, 0, 0.26, 0.061)
        r.ring(purple, 0, y - s * 0.11, 0, 0.651, 0.044, 0.069)
    r.jewel(0, 3.686, 0, 0.521)
    return finish(name, p, r.build(name + "_rotor", 0.13), p.console(name, (0, 1.72, 1.176)))


def grav_anchor(name, port):
    p, r = Freight(), Freight()
    p.c(concrete, 0, -0.39, 0, 0.633, 0.82)
    p.c(iron, 0, 1.369, 0, 0.221, 2.717, n=8)
    for j in range(3):
        a = pi + tau * j / 3
        f = at(ry=a)
        p.shoe(f @ at(z=1.179), 1.059)
        p.tile(iron, f @ at(y=1.59, z=0.804, rx=-0.319), 0.444, 2.822, 0.452, 0.056)
        p.face(f @ at(y=1.644, z=1.034, rx=-0.319), 0.377, 1.394)
        p.tile(ice, f @ at(y=0.652, z=1.367, rx=-0.319), 0.144, 0.314, 0.048)
        p.drum(cu, f @ at(y=3.353, z=0.381), 0.043, 0.796)
        p.drum(iron, f @ at(y=3.32, z=0.334), 0.097, 0.793)
        f = at(ry=a - 0.013)
        r.tile(iron, f @ at(0, 5.361, 0.791, rx=0.389), 0.967, 1.024, 0.424, 0.13)
        r.face(f @ at(0, 5.292, 0.995, rx=0.389), 0.847, 0.796)
        for k in range(5):
            r.tile(cu, f @ at(0, 5.238 + k * 0.118, 0.474 + k * 0.048, rx=0.389), 0.651, 0.055, 0.116)
    p.c(iv, 0, 3.473, 0, 0.339, 1.639, n=10)
    for y in [2.651, 3.039, 3.817, 4.282]:
        p.c(iron, 0, y, 0, 0.462, 0.197, n=12)
        p.c(steel, 0, y + 0.061, 0, 0.471, 0.051, n=12)
    p.c(purple, 0, 4.396, 0, 0.278, 0.037)
    p.post(*port, 0.089)
    p.line(iron, 0.092, (-1.05, 1.206, 0), (-0.401, 1.206, 0))
    r.jewel(0, 5.3, 0, 0.502)
    r.c(iron, 0, 5.926, 0, 0.491, 0.143, n=6)
    r.c(iv, 0, 6.037, 0, 0.556, 0.142, 0.433, n=6)
    r.ring(cu, 0, 5.834, 0, 0.391, 0.054, 0.083)
    for j in range(3):
        f = at(ry=pi + tau * j / 3)
        p.tile(iron, f @ at(0, 0.633, 1.121), 0.51, 0.342, 0.462, 0.056)
        p.tile(steel, f @ at(0, 2.638, 0.493), 0.339, 0.342, 0.239, 0.04)
    return finish(name, p, rotor=r)


def gravity_field(name, port):
    p, r = Freight(), Freight()
    p.apron(2.456, 2.432)
    for j in range(4):
        a = pi / 4 + Q * j
        f = at(ry=a)
        p.shoe(f @ at(z=1.907))
        p.tile(iron, f @ at(0, 0.873, 1.412, rx=-0.792), 0.587, 1.787, 0.443, 0.071)
        p.face(f @ at(0, 1.077, 1.579, rx=-0.792), 0.479, 0.968)
    p.post(*port)
    p.c(iron, 0, 1.09, 0, 1.177, 1.988, 0.829)
    p.b(iron, 0, 0.962, 1.173, 1.779, 1.516, 0.813, 0.113)
    for y in [0.356, 1.362, 1.691, 1.902]:
        p.c(steel, 0, y, 0, 1.117, 0.089)
    p.c(iron, 0, 2.327, 0, 1.167, 0.827, 1.932, n=32)
    p.c(dark, 0, 2.803, 0, 2.016, 0.214, n=32)
    for j in range(12):
        f = at(ry=tau * j / 12) @ at(0, 2.373, 1.681, rx=0.761)
        p.tile(iv, f, 0.76, 0.891, 0.183, 0.062)
        for k in [-1, 0, 1]:
            p.tile(dark, f @ at(x=k * 0.136, z=0.093), 0.081, 0.533, 0.039)
    p.pulse(at(y=2.932), 1.911, 12)
    p.ring(purple, 0, 2.933, 0, 0.897, 0.048, 0.101)
    r.pulse(at(y=4.315), 1.636, 9)
    for j in range(3):
        f = at(y=4.27, ry=j * tau / 3) @ at(rz=Q)
        coil(r, f, 1.389, 0.642, 1.169, 0.227)
        r.band(iron, f, 1.337, 0.188, -0.467, 0.903, 0.139)
    r.c(iron, 0, 5.612, 0, 0.272, 0.211)
    r.c(steel, 0, 5.737, 0, 0.183, 0.081)
    r.c(iron, 0, 3.223, 0, 0.554, 0.123)
    for j in range(3):
        f = at(y=4.27, ry=j * tau / 3) @ at(rz=Q)
        r.band(iron, f, 1.39, 0.214, 1.361, 0.429, 0.186)
        r.band(iron, f, 1.339, 0.149, -1.099, 0.631, 0.177)
    r.add(sphere(0.327, at(y=4.4), u=12, v=7), ink)
    for j in range(3):
        r.hoop(purple, at(y=4.4, ry=j * pi / 3, rx=Q), 0.339, 0.026, 0.032, 20)
    return finish(name, p, p.console(name, (0, 1.3, 1.746)), rotor=r)


def grav_lift(name, port):
    p, r = Freight(), Freight()
    p.c(concrete, 0, -0.392, 0, 1.539, 0.816, n=8)
    p.c(iron, 0, 0.093, 0, 1.716, 0.186, n=8)
    p.c(dark, 0, 0.174, 0, 1.278, 0.052, n=32)
    for j in range(4):
        p.band(ice, at(y=0.2), 1.127, 0.014, Q * j, 1.369, 0.022)
        p.band(iv, at(y=0.173), 1.559, 0.083, Q * j, 0.461, 0.283, 4)
        coil(r, at(y=2.66), 1.544, Q * j + 0.661, 0.891, 0.236)
        r.band(iron, at(y=2.66), 1.524, 0.176, Q * j, 1.596, 0.149)
        r.band(ice, at(y=2.66), 1.54, 0.043, Q * j, 0.221, 0.039)
    for s in S:
        f = at(ry=s * 2.091)
        p.tile(iron, f @ at(0, 1.151, 1.479, rx=-0.123), 0.379, 2.039, 0.318, 0.061)
        p.face(f @ at(0, 1.416, 1.629, rx=-0.123), 0.356, 1.253)
        p.tile(ice, f @ at(0, 1.986, 1.214), 0.147, 0.167, 0.041)
    for j in range(8):
        f = at(ry=j * pi / 4)
        p.tile(iron, f @ at(0, 0.12, 1.591), 0.478, 0.209, 0.179, 0.033)
        p.tile(gold, f @ at(0, 0.12, 1.681), 0.146, 0.212, 0.04, 0.011)
        p.tile(steel, f @ at(0, 0.198, 0.887), 0.366, 0.019, 0.057)
    p.post(*port, 0.079)
    return finish(name, p, rotor=r)
