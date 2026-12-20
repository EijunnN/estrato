"""NX-01 research terminal in game coordinates. Run blender -b -P tools/blender/machines/nexus.py."""

import math
import os
import sys
from math import pi, tau, sin, cos

import bpy
from mathutils import Vector

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path[:0] = [HERE, os.path.dirname(HERE)]
from common import tris, decimate_to
from compact import pack_surface
from kit import at, cyl, mat, hull, surf, lathe, export_glb
from smelter import display, skirt
from splitter import (
    Cell,
    plate,
    frame,
    tunnel,
    bolt,
    vent,
    gold,
    steel,
    graphite,
    iron,
    black,
    ivory,
    white,
    ice,
    hot,
)

IN_PORTS = [(-2.4, 0.9, 0.0), (2.4, 0.9, 0.0)]
SCALE = (1.0, 1.0, 1.0)
SCREEN = (0, 1.22, 1.37)
RING_Y = 3.75
violet = mat("#8c20ff", glow=0.85, metal=0.6)
plum = mat("#522476", metal=0.45, rough=0.34)
copper = mat("#df692e", metal=0.79, rough=0.26)
nickel = mat("#dadbe0", metal=0.93, rough=0.18)
red = mat("#c92e22", metal=0.21)
I = at()


def link(p, a, b, r, color, n=8):
    delta = Vector(b) - Vector(a)
    mid = (Vector(a) + Vector(b)) * 0.5
    rot = delta.to_track_quat("Y", "Z").to_matrix().to_4x4()
    p.add(cyl(r, r, delta.length, at(*mid) @ rot, segs=n, bevel=0), color)


def bands(p, rows):
    for y, h, lower, upper, color in rows:
        p.add(cyl(lower, upper, h, at(y=y), segs=40, bevel=0), color)


def deck(p):
    def disk(h, y, r=2.15):
        return cyl(r, r, h, at(y=y, ry=pi / 8), segs=8, bevel=0.012)

    skirt(p, disk, SCALE)
    for h, y, r, c in [
        (0.15, 0.094, 2.14, iron),
        (0.032, 0.184, 2.15, steel),
        (0.092, 0.239, 2.107, graphite),
        (0.021, 0.291, 2.09, steel),
    ]:
        p.add(disk(h, y, r), c)
    for i in range(8):
        f = at(ry=i * pi / 4)
        p.b((0, 0.062, 1.963), (0.467, 0.119, 0.322), steel, 0.039, f)
        p.b((0, 0.146, 1.969), (0.301, 0.177, 0.238), iron, 0.026, f)
        p.b((0, 0.228, 1.962), (0.275, 0.094, 0.228), gold, 0.019, f)
        for s in (-1, 1):
            p.b((s * 0.115, 0.219, 1.981), (0.029, 0.133, 0.237), gold, 0.007, f)
            bolt(p, f, s * 0.115, 0.212, 2.099)
            p.c((s * 0.192, 0.128, 2.039), 0.021, 0.02, graphite, f, 6)
            p.b((s * 0.496, 0.117, 1.973), (0.344, 0.13, 0.048), black, 0.014, f)
            p.b((s * 0.496, 0.117, 2.003), (0.263, 0.036, 0.012), violet, 0, f)
            p.c((s * 0.658, 0.309, 1.817), 0.02, 0.016, iron, f, 6)


def console(p):
    # The entire 2:1 UV display is unobstructed.
    plate(p, I, 0, 1.22, 1.309, 1.637, 0.879, 0.106, 0.102, graphite)
    plate(p, I, 0, 1.22, 1.34, 1.49, 0.748, 0.023, 0.029, black)
    frame(p, I, 1.22, 1.368, 1.603, 0.845, 0.087, 0.047, 0.046, steel)
    for s in (-1, 1):
        for y in (0.924, 1.515):
            bolt(p, I, s * 0.774, y, 1.397, 0.012)
        vent(p, I, s * 0.952, 1.354, 1.298, 0.162, 0.245, 6)
        p.b((s * 0.925, 0.556, 1.30), (0.096, 0.386, 0.052), iron, 0.013)
        p.b((s * 0.925, 0.659, 1.332), (0.031, 0.094, 0.014), ice, 0)
        for i in range(3):
            p.b((s * 0.925, 0.433 + 0.056 * i, 1.332), (0.083, 0.03, 0.013), gold, 0, rz=-0.48)
        for y in (0.844, 1.591):
            bolt(p, I, s * 1.034, y, 1.298)
        plate(p, I, s * 0.943, 1.066, 1.293, 0.161, 0.223, 0.022, 0.028, steel)
        for k in range(3):
            p.b((s * 0.943, 0.997 + k * 0.057, 1.308), (0.093, 0.016, 0.009), [ice, violet, plum][k], 0)
    # Inclined instrument tray.
    f = at(0, 0.716, 1.408, rx=-0.872)
    p.b((0, 0.696, 1.355), (1.618, 0.158, 0.246), ivory, 0.041)
    plate(p, f, 0, 0, 0.048, 1.49, 0.186, 0.035, 0.038, iron)
    for i in range(3):
        for j in range(2):
            p.b(
                (-0.625 + i * 0.092, j * 0.078 - 0.039, 0.081),
                (0.074, 0.057, 0.032),
                [ice, violet, white][(i + j) % 3],
                0.005,
                f,
            )
        x = -0.234 + 0.102 * i
        p.c((x, 0, 0.082), 0.034, 0.036, steel, f, 10, rx=pi / 2)
        p.c((x, 0.019, 0.117), 0.013, 0.064, black, f, 8, rx=1.13)
        p.c((0.127 + 0.13 * i, 0, 0.091), 0.051, 0.053, nickel, f, 12, rx=pi / 2)
        p.c((0.127 + 0.13 * i, 0, 0.121), 0.039, 0.014, graphite, f, 12, rx=pi / 2)
    p.b((0.596, 0, 0.096), (0.151, 0.148, 0.068), gold, 0.012, f)
    p.c((0.596, 0, 0.15), 0.056, 0.058, red, f, 14, rx=pi / 2)
    plate(p, I, 0, 0.478, 1.315, 1.235, 0.369, 0.111, 0.063, iron)
    plate(p, I, 0, 0.475, 1.386, 1.091, 0.284, 0.048, 0.045, steel)
    plate(p, I, 0, 0.554, 1.418, 0.461, 0.089, 0.023, 0.027, black)
    p.b((0, 0.622, 1.405), (0.241, 0.014, 0.025), violet, 0)
    p.b((0, 0.371, 1.414), (0.65, 0.053, 0.019), black, 0)
    for i in range(6):
        p.b((-0.261 + i * 0.103, 0.371, 1.43), (0.061, 0.041, 0.013), gold, 0, rz=-0.48)
    for s in (-1, 1):
        for y in (0.389, 0.562):
            bolt(p, I, s * 0.492, y, 1.414)


def housing(p):
    # Two opposed side ducts. The angled shoulder covers carry matching intake indicators.
    plate(p, at(rx=-pi / 2), 0, 0, 1.07, 3.126, 2.55, 1.532, 0.399, iron)
    for a in [0, pi]:
        f = at(ry=a)
        p.b((0, 1.046, 1.186), (2.238, 1.406, 0.199), ivory, 0.041, f)
        p.b((0, 1.79, 1.119), (2.213, 0.228, 0.245), ivory, 0.025, f, rx=-0.55)
        vent(p, f, 0, 1.786, 1.263, 0.461, 0.126, 3)
        if a:
            for x in (-0.653, 0, 0.653):
                vent(p, f, x, 1.14, 1.292, 0.56, 0.81, 12)
        for s in [-1, 1]:
            g = f @ at(s * 1.313, 0, 1.074, ry=s * 0.7854)
            p.b((0, 1.082, 0), (0.612, 1.564, 0.247), graphite, 0.034, g)
            p.b((0, 1.061, 0.132), (0.487, 1.428, 0.106), ivory, 0.024, g)
            p.b((0, 1.069, 0.18), (0.191, 1.528, 0.121), iron, 0.018, g)
            p.b((0, 0.55, 0.249), (0.123, 0.387, 0.054), black, 0.009, g)
            p.b((0, 0.55, 0.285), (0.035, 0.279, 0.018), violet, 0, g)
            p.b((0, 1.838, 0.104), (0.149, 0.079, 0.367), gold, 0.013, g, rx=0.61)
            for x in [-0.052, 0.052]:
                bolt(p, g, x, 1.802, 0.242, 0.012)
            p.b((0, 0.352, 0.164), (0.31, 0.094, 0.296), steel, 0.015, g)
    for x, y, z in IN_PORTS:
        f = at(ry=math.copysign(pi / 2, x))
        # The splitter throat ends at local z=1.2.
        tunnel(p, f @ at(z=abs(x) - 1.2), True)
        p.b((0, 0.949, 1.64), (1.157, 0.97, 0.644), graphite, 0.046, f)
        for s in (-1, 1):
            p.b((s * 0.653, 1.024, 1.513), (0.256, 1.399, 0.287), ivory, 0.032, f)
            p.b((s * 0.641, 0.571, 1.666), (0.073, 0.33, 0.041), iron, 0.01, f)
            p.b((s * 0.641, 0.571, 1.689), (0.029, 0.235, 0.011), hot, 0, f)
        p.b((0, 0.439, 1.641), (1.304, 0.241, 0.624), ivory, 0.03, f)
        p.b((0, 1.612, 1.571), (1.41, 0.331, 0.511), ivory, 0.04, f)
        vent(p, f, 0, 1.6, 1.838, 0.55, 0.223, 5)
        p.b((0, 1.808, 1.419), (1.395, 0.229, 0.536), graphite, 0.054, f)
        p.b((0, 1.467, 1.957), (0.963, 0.236, 0.561), graphite, 0.034, f)
        p.b((0, 1.573, 1.964), (0.856, 0.086, 0.507), steel, 0.018, f)
        p.b((0, 0.452, 1.903), (1.2, 0.248, 0.531), iron, 0.028, f)
        p.b((0, 0.474, 2.184), (0.978, 0.208, 0.068), ivory, 0.015, f)
        vent(p, f, 0, 0.47, 2.226, 0.561, 0.139, 3)
        p.b((0, 1.481, 2.239), (0.598, 0.037, 0.018), gold, 0, f)
        # Guide lights on both cheeks, visible when the belt faces away.
        for side in (-1, 1):
            face = at(x=math.copysign(1.92, x), ry=0 if side == 1 else pi)
            plate(p, face, 0, 0.962, 0.535, 0.8, 0.785, 0.096, 0.082, iron)
            plate(p, face, 0, 0.969, 0.591, 0.752, 0.718, 0.044, 0.063, ivory)
            plate(p, face, 0, 1.173, 0.621, 0.672, 0.201, 0.023, 0.041, graphite)
            for i in (-1, 0, 1):
                for d in (-1, 1):
                    p.b(
                        (i * 0.084, 1.173 + d * 0.033, 0.638),
                        (0.09, 0.024, 0.016),
                        hot,
                        0,
                        face,
                        rz=d * side * math.copysign(0.91, x),
                    )
            vent(p, face, 0, 0.833, 0.621, 0.417, 0.212, 5)
            for s in (-1, 1):
                bolt(p, face, s * 0.31, 0.667, 0.619)
                p.b((s * 0.301, 0.842, 0.623), (0.031, 0.198, 0.018), white, 0, face)
            plate(p, face, 0, 1.474, 0.497, 0.606, 0.28, 0.058, 0.052, graphite)
            vent(p, face, 0, 1.475, 0.529, 0.406, 0.163, 4)
            plate(p, face, 0, 0.459, 0.62, 0.48, 0.194, 0.042, 0.024, steel)
            for j in range(4):
                p.b((-0.115 + j * 0.077, 0.46, 0.645), (0.045, 0.065, 0.01), gold, 0, face, rz=-0.52)
    console(p)


def chamber(p):
    bands(
        p,
        [
            (1.935, 0.105, 1.077, 1.04, steel),
            (2.015, 0.084, 0.962, 0.945, iron),
            (2.154, 0.218, 0.776, 0.776, graphite),
            (2.29, 0.061, 0.803, 0.757, nickel),
            (2.34, 0.073, 0.464, 0.416, iron),
            (2.391, 0.039, 0.398, 0.361, steel),
            (2.42, 0.022, 0.284, 0.284, violet),
            (3.551, 0.019, 0.246, 0.246, violet),
            (3.583, 0.041, 0.273, 0.324, steel),
            (3.64, 0.073, 0.353, 0.389, iron),
        ],
    )
    for i in range(3):
        p.c((0, 2.073 + 0.078 * i, 0), 0.809, 0.047, copper, sides=36)
    for i in range(6):
        f = at(ry=(i + 0.5) * tau / 6)
        for s in [-1, 1]:
            p.b((s * 0.092, 2.943, 0.694), (0.009, 1.283, 0.009), plum, 0, f)
            p.b((s * 0.103, 2.943, 0.695), (0.005, 1.276, 0.005), violet, 0, f)
        p.b((0, 2.932, 0.711), (0.113, 1.43, 0.076), steel, 0.009, f)
        p.b((0, 2.932, 0.757), (0.031, 1.43, 0.032), copper, 0, f)
        for y, h in [(2.143, 0.311), (2.905, 0.148), (3.585, 0.13)]:
            p.b((0, y, 0.744), (0.217, h, 0.188), graphite, 0.019, f)
            for s in (-1, 1):
                p.b((s * 0.074, y, 0.767), (0.042, h + 0.013, 0.178), steel, 0.009, f)
            bolt(p, f, 0, y, 0.841)
        p.b((0, 2.905, 0.86), (0.021, 0.017, 0.007), ice, 0, f)
    for y in (2.326, 3.588):
        for i in range(28):
            p.b((0, 0, 0), (0.163, 0.016, 0.018), plum, 0, surf(i * tau / 28, y, 0.704))
    for s in (-1, 1):
        p.b((s * 0.971, 2.362, 0), (0.098, 0.933, 0.139), graphite)
        p.b((s * 0.971, 2.796, 0), (0.148, 0.217, 0.151), steel)
        for d in [0, 0.148]:
            a = (s * 0.971, 2.739 + d, 0)
            b = (s * (1.412 - d), 3.449, 0)
            link(p, a, b, 0.053, steel)
        p.b((s * 1.357, 3.456, 0), (0.375, 0.078, 0.199), iron)
        p.b((s * 1.395, 3.524, 0), (0.331, 0.064, 0.153), steel)
        p.b((s * 1.353, 3.574, 0), (0.184, 0.078, 0.145), graphite)
        p.c((s * 1.353, 3.615, 0), 0.067, 0.083, nickel, sides=12, rz=pi / 2)
        for y in (2.751, 2.833):
            bolt(p, I, s * 0.971, y, 0.081)
        p.b((s * 0.971, 2.489, 0.075), (0.036, 0.235, 0.011), iron, 0)
        p.b((s * 1.159, 1.96, 0), (0.373, 0.185, 0.669), iron, 0.035)
        for j in range(2):

            def point(i):
                t = i * pi / 16
                return (s * (1.17 + 0.19 * sin(t)), 1.854 + 0.196 * cos(t), 0.289 + 0.153 * sin(t) + j * 0.086)

            for i in range(8):
                link(p, point(i), point(i + 1), 0.039, plum if j else black)


def crown(p):
    bands(
        p,
        [
            (3.881, 0.093, 0.65, 0.735, iron),
            (3.948, 0.046, 0.74, 0.72, steel),
            (4.031, 0.137, 0.709, 0.588, ivory),
            (4.122, 0.046, 0.574, 0.532, graphite),
            (4.174, 0.058, 0.399, 0.36, nickel),
            (4.239, 0.072, 0.297, 0.295, iron),
            (4.291, 0.021, 0.275, 0.27, ice),
            (4.337, 0.068, 0.25, 0.175, steel),
            (4.402, 0.104, 0.116, 0.061, iron),
            (4.561, 0.266, 0.033, 0.021, nickel),
            (4.753, 0.093, 0.017, 0.014, steel),
            (4.777, 0.043, 0.027, 0.027, white),
        ],
    )
    for i in range(8):
        f = at(ry=i * pi / 4)
        vent(p, f, 0, 4.027, 0.663, 0.226, 0.103, 3)
        p.b((0, 3.891, 0.709), (0.105, 0.022, 0.024), ice, 0, f)
        p.b((0, 3.97, 0.711), (0.101, 0.201, 0.084), gold, 0.012, f @ at(ry=pi / 8), rx=-0.29)
    for s in [-1, 1]:
        p.c((s * 0.449, 4.254, 0), 0.026, 0.317, steel)
        p.c((s * 0.203, 4.37, 0), 0.012, 0.284, nickel)
        p.c((s * 0.203, 4.516, 0), 0.018, 0.027, white)
        f = at(s * 0.49, 4.369, 0, rz=s * 0.32)
        p.c((0, 0, 0), 0.134, 0.034, steel, f, 8, rz=pi / 2)
        p.c((s * 0.023, 0, 0), 0.091, 0.02, graphite, f, 8, rz=pi / 2)
        p.c((s * 0.04, 0, 0), 0.034, 0.024, ice, f, 8, rz=pi / 2)


def ring():
    p = Cell()
    # Tangential segments surround a hollow bearing. The mast remains stationary.
    for i in range(36):
        track = surf(i * tau / 36, 3.675, 1.354)
        p.b((0, 0, 0), (0.241, 0.037, 0.103), steel, 0, track)
        if i % 3 == 0:
            p.b((0, 0.042, 0.081), (0.059, 0.069, 0.214), graphite, 0.009, track)
        f = surf(i * tau / 36, RING_Y, 1.566)
        p.b((0, 0, 0), (0.282, 0.132, 0.137), iron, 0.008, f)
        for s in (-1, 1):
            p.b((0, s * 0.077, 0), (0.281, 0.026, 0.172), steel, 0, f)
        if i % 9 == 0:
            p.b((0, 0, 0), (0.361, 0.32, 0.294), graphite, 0.049, f)
            plate(p, f, 0, 0, 0.15, 0.289, 0.246, 0.047, 0.044, black)
            for x in [-0.076, 0, 0.076]:
                p.b((x, 0, 0.18), (0.033, 0.135, 0.017), violet, 0.006, f)
            p.b((0, 0.166, 0), (0.196, 0.017, 0.119), violet, 0, f)
            for s in [-1, 1]:
                bolt(p, f, s * 0.131, 0.089, 0.171, 0.011)
        elif i % 9 in (2, 7):
            p.c((0, 0, 0.084), 0.041, 0.239, copper, f, 10, rz=pi / 2)
            for k in range(-4, 5):
                p.c((0.024 * k, 0, 0.084), 0.045, 0.009, iron, f, 8, rz=pi / 2)
        elif i % 3 == 0:
            p.c((0, 0, 0.087), 0.065, 0.077, steel, f, 10, rx=pi / 2)
            p.c((0, 0, 0.131), 0.043, 0.017, black, f, 10, rx=pi / 2)
            p.c((0, 0, 0.146), 0.025, 0.018, ice, f, 10, rx=pi / 2)
        else:
            p.b((0, 0, 0.073), (0.102, 0.013, 0.008), ice, 0, f)
    for i in range(3):
        f = at(ry=i * tau / 3)
        p.b((0, RING_Y, 1.026), (0.162, 0.11, 0.985), steel, 0.019, f)
        p.b((0, 3.812, 1.04), (0.082, 0.017, 0.751), iron, 0, f)
        for z in [0.691, 1.389]:
            p.b((0, RING_Y, z), (0.216, 0.157, 0.151), graphite, 0.014, f)
    bands(p, [(3.75, 0.146, 0.593, 0.593, graphite), (3.824, 0.024, 0.611, 0.611, nickel)])
    return p.build("nexus_ring", 0.089, rays=8)


def gem():
    p = Cell()
    light = Cell()
    levels = [(2.501, 0), (2.864, 0.179), (3.041, 0.232), (3.49, 0)]
    points = []
    for i in range(8):
        a = i * pi / 4 + 0.14
        edge = [(r * sin(a), y, r * cos(a)) for y, r in levels]
        points += edge
        for j in range(3):
            link(light, edge[j], edge[j + 1], 0.008, white, 6)
        for j in (1, 2):
            y, r = levels[j]
            link(light, edge[j], (r * sin(a + pi / 4), y, r * cos(a + pi / 4)), 0.006, white, 6)
    # Facets alternate between saturated shadow and violet highlights.
    palette = [mat(c, glow=0.34, metal=0.62, rough=0.22) for c in ("#37059b", "#770dda", "#4401b6", "#9424ef")]
    for i in range(8):
        a, b = points[i * 4 : i * 4 + 4], points[(i + 1) % 8 * 4 : (i + 1) % 8 * 4 + 4]
        for j, tri in enumerate([(a[0], a[1], b[1]), (a[1], b[1], b[2]), (a[1], a[2], b[2]), (a[2], a[3], b[2])]):
            p.add(hull([*tri, (0, 2.98, 0)], I), palette[(i + j) % 4])
        link(light, a[1], b[2], 0.0045, white, 6)
    for y, r in [(2.446, 0.316), (3.503, 0.334), (2.941, 0.398)]:
        for i in range(28):
            light.b(
                (0, 0, 0), (2 * r * math.tan(pi / 28) + 0.001, 0.009, 0.009), white, 0, surf(i * tau / 28, y, r)
            )
    return p.build("nexus_crystal", 0), light.build("nexus_flux", 0)


def build_all():
    p = Cell()
    deck(p)
    housing(p)
    chamber(p)
    crown(p)
    glass = Cell()
    glass.add(lathe([(0.702, 2.296), (0.702, 3.648)], I, 32), steel)
    lamp = Cell()
    p.c((1.25, 1.868, -0.95), 0.12, 0.134, graphite)
    p.c((1.25, 2.044, -0.95), 0.081, 0.466, iron)
    lamp.c((1.25, 2.309, -0.95), 0.066, 0.068, white)
    return [
        p.build("nexus_body", 0.32, rays=12),
        ring(),
        *gem(),
        glass.build("nexus_glass", 0),
        lamp.build("nexus_lamp", 0),
        display("nexus_screen", SCREEN, 0, SCALE),
    ]


def export_nexus():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    for obj in build_all():
        print(obj.name, tris(obj))
        if obj.name not in ("nexus_body", "nexus_ring"):
            continue
        low = obj.copy()
        low.name = obj.name + "_lod1"
        low.data = obj.data.copy()
        bpy.context.collection.objects.link(low)
        decimate_to(low, int(tris(obj) * 0.21), low.name)
    path = os.path.join(HERE, "../../../assets/machines/nexus.glb")
    export_glb(path)
    pack_surface(path)


if __name__ == "__main__":
    export_nexus()
