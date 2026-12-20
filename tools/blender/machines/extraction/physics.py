"""EX1, EX2 and EX10. Kinematic clearances correspond to LabFx."""

from math import pi, tau
from kit import at, sphere, shell
from .hardware import S, Q, iv, steel, iron, dark, gold, ice, cu, glass, violet, polar


def accelerator(p, r):
    for a in [-2.276, -1.058, 1.058, 2.276]:
        x, y, z = polar(2.831, 0.23, a)
        p.boot(x, z)
        p.strut(iron, (x, y, z), polar(2.26, 3.39, a), 0.52, 0.62)
        p.strut(steel, (x * 0.91, 0.42, z * 0.91), polar(2, 2.96, a), 0.15, 0.18)
        p.strut(iron, polar(1.59, 1.56, a), polar(2.68, 3, a), 0.37, 0.37)
    for m, y, rad, h, w in [
        (iron, 2.91, 2.89, 0.27, 0.68),
        (steel, 3.09, 2.82, 0.11, 0.5),
        (dark, 3.55, 2.93, 0.55, 0.49),
        (cu, 3.55, 2.99, 0.43, 0.58),
        (iron, 4.04, 2.86, 0.13, 0.48),
    ]:
        p.ring(m, 0, y, 0, rad, h, w, 48)
    for i in range(12):
        a = tau * i / 12
        f = at(*polar(2.69, 3.56, a), ry=a)
        p.tile(dark, f, 1.08, 1.3, 1.19, 0.18)
        p.tile(iv, f @ at(y=0.024), 0.98, 1.38, 1.33, 0.16)
        p.panel(f @ at(z=0.69), 0.91, 0.54, 0.12, 0.064)
        p.tile(iron, f @ at(0, 0.718, 0), 0.63, 0.036, 0.65)
        for j in range(3):
            p.tile(dark, f @ at(0, 0.742, (j - 1) * 0.15), 0.53, 0.022, 0.069)
        b = a + pi / 12
        p.drum(steel, at(*polar(2.7, 3.55, b), ry=b) @ at(rz=Q), 0.33, 0.136)
        for s in S:
            p.tile(iron, f @ at(s * 0.456, 0.279, 0.564), 0.067, 0.122, 0.177)
        p.tile(ice, f @ at(0, -0.51, 0.645), 0.44, 0.052, 0.04)
    r.ring(steel, 0, 3.55, 0, 2.045, 0.24, 0.13, 40)
    r.radial(ice, 12, 1.97, 3.55, 0.37, 0.11, 0.18)
    p.b(iron, 1.45, 3.59, -2.36, 2.61, 0.62, 0.86, 0.084, ry=0.19)
    p.c(iron, 2.38, 3.54, 1.942, 0.302, 0.451, rx=Q, ry=0.914)
    p.c(steel, 2.562, 3.54, 2.082, 0.27, 0.12, rx=Q, ry=0.914)
    p.c(dark, 2.617, 3.54, 2.125, 0.201, 0.062, rx=Q, ry=0.914)
    p.b(iv, 2.59, 3.59, -2.58, 1.05, 0.82, 1, 0.11, ry=0.19)


def containment(p, r):
    p.panel(at(0, 5.144, 1.448), 1.243, 0.432, 0.189, 0.067)
    for s in S:
        p.line(steel, 0.073, (s * 0.714, 1.851, 1.74), (s * 0.714, 2.246, 1.74), (s * 0.714, 2.246, 0.859))
    p.c(steel, 0, 2, 0, 1.41, 0.4, 1.23)
    p.add(sphere(1.405, at(0, 3.51, 0), 32, 18), glass)
    for i in range(8):
        a = i * pi / 4
        for lo, hi in [(2.28, 3.27), (3.83, 4.81)]:
            p.add(
                shell(
                    lambda y: (1.5**2 - (y - 3.52) ** 2) ** 0.5,
                    lo,
                    hi,
                    a + 0.15,
                    a + 0.642,
                    0.105,
                    at(),
                    10,
                    6,
                    0.022,
                ),
                iv,
            )
        if i % 2 == 0:
            continue
        for s in S:
            u = polar(1.06, 3.5 + s * 1.52, a)
            v = polar(1.89, 3.5 + s * 0.65, a)
            p.strut(iron, u, v, 0.36, 0.38)
            p.strut(dark, v, polar(1.9, 3.5, a), 0.34, 0.4)
            p.strut(iron, v, polar(1.448, 3.5 + s * 1.55, a), 0.26, 0.24)
            p.tile(gold, at(*polar(1.42, 3.5 + s * 1.55, a), ry=a), 0.49, 0.33, 0.56, 0.05)
    for m, y, rad, h in [
        (dark, 4.96, 1.35, 0.27),
        (iv, 5.15, 1.42, 0.34),
        (iron, 5.37, 0.91, 0.16),
        (steel, 5.46, 0.52, 0.14),
    ]:
        p.c(m, 0, y, 0, rad, h, n=24)
    p.ring(gold, 0, 5.59, 0, 0.61, 0.09, 0.11)
    p.radial(steel, 6, 0.29, 5.59, 0.065, 0.062, 0.56)
    p.c(iron, 0, 5.55, 0, 0.15, 0.18)
    p.radial(iron, 8, 1.37, 5.12, 0.46, 0.39, 0.27)
    p.radial(ice, 8, 1.516, 5.11, 0.25, 0.05, 0.024)
    r.ring(steel, 0, 3.55, 0, 1.62, 0.175, 0.16, 32)
    r.radial(gold, 8, 1.597, 3.55, 0.16, 0.29, 0.145, 0.32, 0.022)
    r.radial(ice, 8, 1.614, 3.55, 0.26, 0.042, 0.026)
    p.jewel(0, 3.987, 1.36, 0.222)
    for y in [3.753, 4.235]:
        p.c(violet, 0, y, 1.34, 0.179, 0.025)


def quantum_fab(p, r):
    for s in S:
        for z in [-1.17, 1.15]:
            p.strut(iron, (2 * s, 1.78, z), (1.72 * s, 3.99, z), 0.61, 0.75)
            p.strut(iron, (1.72 * s, 3.73, z), (1.08 * s, 4.74, z), 0.66, 0.76)
            p.b(iv, 1.876 * s, 2.93, z, 0.46, 1.92, 0.88, 0.089, rz=s * 0.13)
            p.b(iv, 1.446 * s, 4.215, z, 0.47, 1.31, 0.88, 0.085, rz=s * 0.64)
            p.b(dark, 2 * s, 2.09, z, 0.79, 0.34, 0.92, 0.066)
        p.b(iron, 1.875 * s, 2.11, 0, 0.66, 0.42, 3.34, 0.09)
        for j in range(3):
            p.c(steel, 2.04 * s + j * 0.094, 1.77, 1.33, 0.04, 0.68)
        p.b(iron, s * 1.976, 3.417, 0, 0.549, 0.824, 2.264, 0.098)
        p.b(iron, s * 2.091, 1.843, 1.336, 0.558, 0.438, 0.413, 0.041)
        p.c(steel, 2.08 * s, 3.49, 0, 0.46, 0.59, rz=Q)
        p.c(gold, 2.39 * s, 3.49, 0, 0.35, 0.08, rz=Q)
        p.c(iron, 2.44 * s, 3.49, 0, 0.29, 0.07, rz=Q)
    p.b(dark, 0, 4.882, 0, 2.53, 0.44, 3.07, 0.084)
    p.b(iv, 0, 4.971, 0, 2.56, 0.36, 3.32, 0.08)
    p.panel(at(0, 4.932, 1.707), 1.86, 0.43, 0.14, 0.08)
    for x in [-1.39, 0, 1.39]:
        p.b(iron, x, 4.76, -1.45, 0.82, 1.35, 1.44, 0.12)
        p.b(iv, x, 5.18, -1.41, 0.9, 0.57, 1.62, 0.124)
        p.vent(x, 5.18, -0.591, 0.58, 0.31, 4)
        p.b(ice, x, 4.94, -0.648, 0.47, 0.057, 0.12)
    # Match all four beam origins in LabFx, with the working die centered below.
    for x in S:
        for z in S:
            f = at(x * 0.7, 4.65, z * 0.7, ry=(pi if z < 0 else 0) + x * z * pi / 4) @ at(rx=0.72)
            for m, y, rad, h in [
                (iron, 0.09, 0.19, 0.38),
                (cu, -0.12, 0.154, 0.09),
                (steel, -0.208, 0.113, 0.09),
                (ice, -0.263, 0.08, 0.028),
            ]:
                p.drum(m, f @ at(y=y), rad, h)
        p.tile(iron, at(x * 1.486, 4.298, 1.574, rz=x * 0.64), 0.675, 1.71, 0.262, 0.074)
        p.tile(iv, at(x * 1.486, 4.298, 1.698, rz=x * 0.64), 0.555, 1.618, 0.182, 0.061)
        p.vent(x * 1.39, 4.688, -0.713, 0.51, 0.31, 4)
        p.b(iron, x * 1.83, 2.875, 1.57, 0.553, 1.692, 0.319, 0.092, rz=x * 0.131)
        p.b(iv, x * 1.83, 2.94, 1.711, 0.42, 1.386, 0.184, 0.073, rz=x * 0.131)
        p.b(iron, x * 1.836, 2.99, 1.815, 0.19, 0.834, 0.053, 0.021, rz=x * 0.131)
        p.b(ice, x * 1.836, 2.99, 1.848, 0.075, 0.622, 0.022, rz=x * 0.131)
        f = at(x * 1.299, 3.758, -0.12, rz=-x * 1.31)
        p.drum(iron, f, 0.198, 0.84)
        p.drum(steel, f @ at(y=-0.38), 0.167, 0.171)
        p.drum(ice, f @ at(y=-0.49), 0.087, 0.06)
    p.c(iron, 0, 2.15, 0, 1.31, 0.56, 1)
    p.c(steel, 0, 2.46, 0, 0.98, 0.12)
    r.c(dark, 0, 2.84, 0, 0.97, 0.245)
    r.radial(gold, 12, 0.937, 2.85, 0.203, 0.13, 0.11)
    r.c(steel, 0, 3.017, 0, 1.22, 0.136, n=3)
    r.radial(ice, 3, 0.6, 3.043, 0.92, 0.041, 0.045, pi)
    r.jewel(0, 3.56, 0, 0.387)
