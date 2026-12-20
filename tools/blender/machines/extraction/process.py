"""EX3, EX4, EX9. Stationary pipes stay independent of the rotating machinery."""

from energy.hardware import concrete
from math import sin, cos, pi, tau
from kit import at
from .hardware import Rig, S, Q, iv, steel, iron, dark, gold, ice, black, glass, polar


def elbow(p, m, x, y, z, r, b, a):
    pts = [(x + b * cos(a + i * pi / 16), y + b * sin(a + i * pi / 16), z) for i in range(9)]
    p.line(m, r, *pts, n=16)


def collector(port, pipe):
    p, r, l = Rig(), Rig(), Rig()
    p.c(concrete, 0, -0.3075, 0, 1.58, 0.985, n=12)
    p.c(dark, 0, 1.29, 0, 1.43, 2.24, n=12)
    for i in range(4):
        a = pi * 0.25 + i * Q
        x, y, z = polar(2.04, 0.32, a)
        p.boot(x, z)
        p.strut(iron, (x, y, z), polar(1.34, 1.42, a), 0.46, 0.48)
        p.tile(gold, at(x, 0.47, z, ry=a), 0.23, 0.25, 0.58, 0.04)
    for s in S:
        p.b(iron, s * 1.35, 1.28, 0, 0.92, 1.11, 1.38, 0.14)
        p.panel(at(s * 1.35, 1.32, 0.759), 0.85, 0.88)
        p.vent(s * 1.35, 1.32, 0.778, 0.56, 0.45, 5)
        p.c(iv, s * 1.71, 2.115, 0, 0.31, 1.15)
        p.c(steel, s * 1.71, 2.48, 0, 0.34, 0.147)
        elbow(p, iv, s * 1.03, 2.63, 0, 0.31, 0.68, 0 if s > 0 else Q)
        p.c(dark, s * 1.76, 1.14, 0, 0.55, 0.42, rz=Q)
        p.c(steel, s * 1.988, 1.14, 0, 0.448, 0.075, rz=Q)
    p.b(iron, 0, 1.46, 1.5, 1.37, 1.87, 0.52, 0.09)
    p.c(iron, 0, 1.2, 1.9, 0.406, 0.74, rx=Q)
    p.port(pipe[0], pipe[2], 0, steel)
    p.c(iron, 0, 2.657, 0, 1.19, 0.67)
    p.c(dark, 0, 2.65, 1.203, 0.239, 0.21, rx=Q)
    p.c(iv, 0, 2.65, 1.323, 0.175, 0.038, rx=Q)
    p.b(iron, 0, 2.67, 1.353, 0.036, 0.24, 0.028, rz=-0.56)
    for i in range(3):
        y = 3.213 + 0.49 * i
        radius = 1.27 + 0.189 * i
        p.c(steel, 0, y, 0, radius, 0.52, radius + 0.19, n=32)
        for j in range(40):
            a = j * tau / 40
            p.tile(iron, at(*polar(radius + 0.109, y, a), ry=a) @ at(rx=0.35), 0.034, 0.433, 0.039)
        p.c(dark, 0, y - 0.201, 0, radius + 0.143, 0.136, n=32)
        p.radial(gold, 6, radius + 0.148, y - 0.2, 0.17, 0.24, 0.082)
    for i in range(6):
        a = i * pi / 3 + 0.55
        p.strut(iron, polar(1.22, 2.78, a), polar(2.07, 5.06, a), 0.16, 0.19)
    p.shell(
        iv,
        0,
        0,
        (1.64, 4.38),
        (1.98, 4.82),
        (2.49, 5.55),
        (2.49, 5.68),
        (2.3, 5.77),
        (2.21, 5.77),
        (2.21, 5.51),
        (1.69, 4.62),
        (1.64, 4.38),
        n=40,
    )
    p.panel(at(0, 5.324, 2.384, rx=-0.55), 1.273, 0.467, 0.168, 0.085)
    p.ring(iron, 0, 5.692, 0, 2.23, 0.24, 0.105, 40)
    p.radial(gold, 10, 2.24, 5.747, 0.122, 0.123, 0.27)
    p.c(black, 0, 4.83, 0, 1.93, 0.13)
    p.c(iron, 0, 5.12, 0, 0.31, 0.66)
    for i in range(10):
        a = i * tau / 10
        r.tile(iron, at(*polar(1.224, 0, a), ry=a) @ at(rx=0.06, rz=0.29), 0.57, 0.076, 1.49, 0.045)
    r.c(steel, 0, 0.061, 0, 0.56, 0.25, 0.31)
    r.c(ice, 0, 0.012, 0, 0.51, 0.041)
    p.post(*port)
    p.c(iron, -0.746, 5.812, -2.203, 0.12, 0.19)
    l.c(iv, -0.746, 5.951, -2.203, 0.079, 0.153)
    lcd = p.lcd("gas_collector", (0, 1.95, 1.831))
    return [
        lcd,
        p.build("gas_collector_body", 0.35, rays=8),
        r.build("gas_collector_rotor", 0.13),
        l.build("gas_collector_lamp", 0),
    ]


def cryostat(p, r):
    for x, y, rad in [(-1.337, 4.998, 0.69), (1.34, 4.118, 0.676)]:
        p.c(iron, x, 2.089, 0, rad, 0.51, rad * 0.81)
        p.c(steel, x, (2 + y) / 2, 0, rad * 0.84, y - 2)
        p.c(iv, x, y - 0.162, 0, rad, 0.56, rad * 0.751)
        p.c(dark, x, y + 0.151, 0, 0.412, 0.12)
        for h in [2.4, y - 0.42]:
            p.c(iron, x, h, 0, rad + 0.032, 0.163)
            p.c(steel, x, h, 0, rad + 0.048, 0.068)
            for s in S:
                p.b(gold, x + s * 0.47, h, 0.49, 0.136, 0.21, 0.122, 0.022)
        p.c(steel, x, y + 0.31, 0, 0.285, 0.28)
    for s in S:
        p.c(steel, -1.337 + s * 0.452, 3.54, 0.5, 0.062, 2.19)
    p.c(glass, -1.337, 3.53, 0.506, 0.207, 1.63)
    for j in range(6):
        p.c(ice, -1.337, 2.97 + j * 0.224, 0.506, 0.215, 0.045)
    p.panel(at(-1.337, 4.725, 0.66), 1.01, 0.481, 0.21, 0.092)
    for i in range(10):
        p.c(steel, 1.34, 2.55 + i * 0.112, 0.56, 0.045, 1.06, rz=Q)
    for s in S:
        p.b(iv, 1.34 + s * 0.557, 3.054, 0.607, 0.178, 1.46, 0.255, 0.054)
    p.b(iv, 1.34, 3.04, 0.711, 1.44, 0.177, 0.167, 0.033, rz=0.758)
    elbow(p, steel, -1.011, 5.31, 0, 0.269, 0.326, Q)
    elbow(p, steel, 0.347, 4.643, 0, 0.269, 0.993, 0)
    p.c(steel, -0.332, 5.636, 0, 0.269, 1.39, rz=Q)
    for x in [-0.87, 0.19]:
        p.c(iron, x, 5.636, 0, 0.33, 0.15, rz=Q)
        p.b(gold, x, 5.578, 0.304, 0.121, 0.133, 0.086)
    p.c(steel, 1.34, 4.52, 0, 0.271, 0.36)
    p.valve(2.288, 2.278, 0)
    p.c(steel, -1.724, 2.158, 1.163, 0.095, 0.63)
    p.line(iron, 0.108, (-1.724, 2.121, 1.163), (-1.724, 2.121, 0))
    p.valve(-1.724, 2.599, 1.163)
    p.b(iv, 1.34, 3.645, 0.694, 1.131, 0.183, 0.192, 0.042)
    p.b(iv, 1.34, 2.489, 0.694, 1.131, 0.183, 0.192, 0.042)
    for x in [-1.337, 1.34]:
        p.b(iron, x - 0.556, 3.204, 0.484, 0.237, 0.891, 0.301, 0.046)
        p.b(ice, x - 0.556, 3.204, 0.644, 0.058, 0.602, 0.039)
    p.c(steel, 0, 2, 0, 0.568, 0.24)
    r.c(dark, 0, 2.339, 0, 0.539, 0.431)
    r.radial(steel, 10, 0.537, 2.339, 0.189, 0.398, 0.118)
    r.radial(gold, 10, 0.583, 2.319, 0.075, 0.306, 0.054)
    r.c(steel, 0, 2.555, 0, 0.593, 0.092)
    r.c(ice, 0, 2.62, 0, 0.42, 0.045)
    p.line(iron, 0.108, (2.288, 1.24, 0), (2.288, 2.01, 0), (1.74, 2.01, 0))
