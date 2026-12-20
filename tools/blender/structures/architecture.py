"""Architectural kit in metres. Flat faces keep repeated panels inexpensive."""

from math import pi, atan2, hypot, atan
from kit import M, Part, at, box, cyl, mat, flat, hull

ivory = mat("#c9bdad", rough=0.54, metal=0.17)
ash = mat("#928b83", rough=0.76)
iron = mat("#343441", metal=0.62, rough=0.39)
trim = mat("#635f65", metal=0.68, rough=0.42)
black = mat("#191922", metal=0.22)
gold = mat("#f59b09", rough=0.47, metal=0.22)
ice = mat("#21cbff", glow=0.9)
steel = M["steel"]
I = at()


def sides():
    return [at(ry=i * pi / 2) for i in range(4)]


def block(p, c, pos, size, f=I, b=0, **rot):
    obj = box(*size, f @ at(*pos, **rot), bevel=b, segs=1)
    p.add(obj if b else flat(obj), c)


def bar(p, c, f, x, y, z, w, h, d, angle=0):
    block(p, c, (x, y, z), (w, h, d), f, rz=angle)


def brace(p, c, f, a, b, z, w, d):
    dx, dy = b[0] - a[0], b[1] - a[1]
    bar(p, c, f, a[0] + dx / 2, a[1] + dy / 2, z, hypot(dx, dy), w, d, atan2(dy, dx))


def stripes(p, f, x, y, z, k=0.1):
    for i in [-1, 0, 1]:
        bar(p, gold, f, x + i * k * 1.35, y, z, k * 0.72, k * 1.73, 0.008, -0.65)


def stud(p, f, x, y, z, r=0.04):
    p.add(cyl(r, r, 0.012, f @ at(x, y, z, rx=pi / 2), segs=6, bevel=0), black)


def foundation():
    p = Part()
    block(p, iron, (0, -0.52, 0), (7.94, 0.96, 7.94), b=0.06)
    top = at(rx=-pi / 2)
    for s in [-1, 1]:
        for t in [-1, 1]:
            block(p, ivory, (s * 1.993, -0.087, t * 1.993), (3.973, 0.16, 3.973), b=0.017)
    for f in sides():
        face = f @ top
        bar(p, trim, f, 0, -0.914, 3.963, 7.94, 0.122, 0.073)
        bar(p, ash, f, 0, -0.201, 3.966, 7.94, 0.091, 0.068)
        bar(p, trim, face, 0, 3.54, -0.003, 7.09, 0.024, 0.006)
        for x in range(-3, 4):
            bar(p, iron, face, x, 3.684, -0.003, 0.036, 0.25, 0.006)
        bar(p, gold, face, 0, 3.73, -0.002, 0.097, 0.53, 0.006)
        bar(p, gold, face, 0, 0.118, -0.003, 0.038, 0.226, 0.007)
        for s in [-1, 1]:
            bar(p, trim, f, s * 3.747, -0.553, 3.978, 0.46, 0.789, 0.044)
            bar(p, gold, f, s * 3.747, -0.64, 3.994, 0.46, 0.088, 0.012)
            bar(p, black, f, s * 1.89, -0.558, 3.967, 3.124, 0.564, 0.014)
            for x in (0.46, 2.52):
                brace(p, trim, f, (s * x, -0.783), (s * (x + 0.72), -0.321), 3.976, 0.095, 0.044)
            block(p, steel, (s * 1.98, -0.558, 3.976), (0.866, 0.402, 0.048), f, 0.022)
            bar(p, black, f, s * 1.98, -0.558, 3.995, 0.747, 0.274, 0.01)
            bar(p, gold, face, s * 3.582, 3.812, -0.003, 0.46, 0.165, 0.007)
            stud(p, face, s * 3.747, 3.807, -0.006, 0.049)
    return p.build("structure_foundation", 0.36, rays=8)


def footing():
    p = Part()
    block(p, M["concrete"], (0, -2.5, 0), (7.4, 3, 7.4), b=0.033)
    for f in sides():
        block(p, iron, (0, -1.434, 3.712), (6.32, 0.604, 0.097), f, 0.035)
        for x in [-2, -1, 0, 1, 2]:
            bar(p, trim, f, x, -1.434, 3.781, 0.343, 0.412, 0.053)
            for s in [-1, 1]:
                stud(p, f, x + s * 0.101, -1.431, 3.812)
            bar(p, ash, f, x, -2.868, 3.7, 0.023, 2.232, 0.008)
        for x in [-2.5, -1.5, -0.5, 0.5, 1.5, 2.5]:
            for y in [-2.117, -3.591]:
                stud(p, f, x, y, 3.701, 0.028)
        for y in [-1.188, -1.681]:
            bar(p, steel, f, 0, y, 3.757, 6.38, 0.064, 0.045)
        g = f @ at(3.55, 0, 3.55)
        for y, w, h, c in [
            (-2.51, 0.71, 2.8, ash),
            (-3.54, 0.9, 0.92, trim),
            (-1.361, 0.899, 0.719, ivory),
            (-1.795, 0.82, 0.16, iron),
            (-1.938, 0.811, 0.127, gold),
        ]:
            block(p, c, (0, y, 0), (w, h, w), g, 0.051 if h > 0.25 else 0.015)
        p.add(box(0.9, 0.38, 0.9, g @ at(y=-2.934), taper=(0.789, 0.789), bevel=0.024, segs=1), ash)
        block(p, gold, (0, -1.028, 0), (0.68, 0.056, 0.68), g)
        block(p, iron, (0, -1.014, 0), (0.514, 0.028, 0.514), g)
    return p.build("structure_footing", 0.38, rays=8)


def ramp():
    p = Part()
    p.add(hull([(x, y, z) for x in [-3.948, 3.948] for z in [-4, 4] for y in [-0.5, 1 + z * 0.25]], I), iron)
    f = at(y=1, rx=-atan(0.25))
    block(p, ivory, (0, -0.039, 0), (7.632, 0.09, 8.07), f)
    for i in range(9):
        block(p, iron, (0, 0.008, (i - 4) * 0.881), (6.947, 0.009, 0.246), f)
    for s in [-1, 1]:
        block(p, gold, (s * 3.51, 0.01, 0), (0.11, 0.011, 8.146), f)
        block(p, steel, (s * 3.812, -0.014, 0), (0.332, 0.05, 8.18), f)
        g = at(ry=s * pi / 2)
        brace(p, ash, g, (-3.92 * s, 1.86), (3.92 * s, -0.1), 3.971, 0.18, 0.057)
        bar(p, trim, g, 0, -0.393, 3.971, 7.94, 0.162, 0.057)
        for i in range(6):
            x = -3.74 + 1.24 * i
            a, b = (x, -0.32), (x + 1.24, -0.32)
            brace(
                p,
                trim,
                g,
                a if i % 2 == 0 else b,
                ((b if i % 2 == 0 else a)[0], 0.797 - 0.25 * s * (x + 1.24 * (i % 2 == 0))),
                3.972,
                0.12,
                0.054,
            )
        for t in [-1, 1]:
            bar(p, trim, g, t * 3.824, 0.21 - t * s * 0.48, 3.967, 0.325, 1.36 - t * s * 0.96, 0.065)
            bar(p, gold, g, t * 3.824, -0.331, 3.993, 0.325, 0.216, 0.013)
        stripes(p, g, 2.844 * s, -0.117, 3.995)
    return p.build("structure_ramp", 0.42, rays=8)


def wall(kind):
    p = Part()
    # Full depth rails, recessed skins, then matching trim on both faces.
    bar(p, iron, I, 0, 3.875, 0, 8, 0.25, 0.386)
    for s in [-1, 1]:
        bar(p, iron, I, s * 3.864, 1.875, 0, 0.272, 3.75, 0.386)
    if kind == "door_wall":
        for s in [-1, 1]:
            bar(p, iron, I, s * 2.568, 0.21, 0, 2.336, 0.42, 0.394)
            bar(p, ivory, I, s * 2.672, 2.085, 0, 2.113, 3.33, 0.266)
            bar(p, iron, I, s * 1.51, 1.616, 0, 0.22, 3.232, 0.359)
        bar(p, iron, I, 0, 3.116, 0, 2.8, 0.232, 0.36)
        bar(p, ivory, I, 0, 3.491, 0, 3.232, 0.518, 0.266)
    elif kind == "window_wall":
        bar(p, iron, I, 0, 0.21, 0, 7.46, 0.42, 0.394)
        for y, h in [(0.71, 0.58), (3.475, 0.55)]:
            bar(p, ivory, I, 0, y, 0, 7.46, h, 0.26)
        for s in [-1, 1]:
            bar(p, ivory, I, s * 3.264, 2.1, 0, 0.928, 2.2, 0.26)
    else:
        bar(p, iron, I, 0, 0.21, 0, 7.46, 0.42, 0.394)
        bar(p, ivory, I, 0, 2.085, 0, 7.46, 3.33, 0.264)
    skin(p, kind)
    return p.build("structure_" + kind, 0.3, rays=8)


def skin(p, kind):
    for f in [I, at(ry=pi)]:
        for x in [-2.96, 0, 2.96]:
            bar(p, trim, f, x, 3.895, 0.199, 1.003, 0.15, 0.002)
            if x or kind != "door_wall":
                bar(p, black, f, x, 0.231, 0.197, 0.982, 0.172, 0.006)
                bar(p, trim, f, x, 0.211, 0.2, 0.808, 0.059, 0.001)
        for s in [-1, 1]:
            bar(p, gold, f, s * 3.852, 3.706, 0.198, 0.237, 0.492, 0.004)
            bar(p, gold, f, s * 3.645, 3.87, 0.198, 0.268, 0.163, 0.004)
            bar(p, gold, f, s * 3.86, 0.762, 0.198, 0.259, 0.089, 0.004)
            for y in [3.59, 3.89]:
                stud(p, f, s * 3.853, y, 0.194, 0.041)
            stripes(p, f, s * 3.298, 0.71, 0.142)
            for y in [0.512, 3.624]:
                stud(p, f, s * 3.611, y, 0.137, 0.037)
        if kind == "wall":
            for x in [-1.86, 0, 1.86]:
                bar(p, trim, f, x, 2.087, 0.133, 0.019, 3.321, 0.008)
                for s in [-1, 1]:
                    for y in [0.898, 3.62]:
                        stud(p, f, x + s * 0.088, y, 0.138, 0.032)
            bar(p, trim, f, 0, 1.012, 0.133, 7.458, 0.018, 0.009)
        elif kind == "window_wall":
            for s in [-1, 1]:
                bar(p, iron, f, s * 2.891, 2.1, 0.135, 0.182, 2.51, 0.107)
                bar(p, iron, f, 0, 2.1 + s * 1.189, 0.135, 5.62, 0.178, 0.107)
                brace(p, steel, f, (s * 2.547, 1.006), (s * 2.801, 1.26), 0.146, 0.092, 0.057)
                for j in [-1, 1]:
                    bar(p, trim, f, s * 3.35, 2.1 + j * 1.13, 0.132, 0.737, 0.017, 0.012)
            bar(p, ice, f, 0, 3.252, 0.19, 3.448, 0.044, 0.014)
        elif kind == "door_wall":
            bar(p, ice, f, 0, 3.119, 0.185, 0.91, 0.061, 0.019)
            for s in [-1, 1]:
                bar(p, trim, f, s * 1.655, 1.562, 0.157, 0.132, 3.122, 0.044)
                bar(p, gold, f, s * 1.57, 0.344, 0.171, 0.318, 0.688, 0.051)
                for j in range(3):
                    bar(p, black, f, s * 1.571, 0.18 + 0.155 * j, 0.197, 0.161, 0.051, 0.005, -0.59)
                for y in [1.01, 2.236]:
                    bar(p, trim, f, s * 2.723, y, 0.132, 1.994, 0.022, 0.011)
                brace(p, steel, f, (s * 1.41, 3.243), (s * 1.716, 2.948), 0.163, 0.126, 0.055)
                bar(p, gold, f, s * 0.824, 3.119, 0.183, 0.32, 0.13, 0.021, -s * 0.35)
        else:
            pipe = kind == "pipe_wall"
            y = 2.06 if pipe else 1.905
            bar(p, trim, f, 0, y, 0.131, 7.448, 0.023, 0.011)
            bar(p, trim, f, 0, 2.086, 0.131, 0.021, 3.32, 0.011)
            for x in [-2, 2]:
                for s in [-1, 1]:
                    bar(p, trim, f, x + s * 0.961, 1.148, 0.134, 0.043, 1.558, 0.014)
                    stud(p, f, x + s * 0.884, 1.914, 0.143)
                    if pipe:
                        brace(p, iron, f, (x + s * 0.526, 1.97), (x + s * 0.858, 1.62), 0.146, 0.098, 0.049)
                        stripes(p, f, x + s * 0.69, 0.578, 0.148, 0.066)
                    else:
                        for k in range(3):
                            bar(p, gold, f, x + s * 0.881, 0.625 + k * 0.175, 0.172, 0.121, 0.052, 0.025, -0.58)
                if pipe:
                    bar(p, ice, f, x, 1.939, 0.165, 0.317, 0.043, 0.026)


def walkway():
    p = Part()
    for i in range(24):
        block(p, trim, (-1.104 + i * 0.096, -0.038, 0), (0.035, 0.07, 8))
    for j in range(81):
        block(p, steel, (0, -0.021, -3.96 + j * 0.099), (2.29, 0.041, 0.018))
    for s in [-1, 1]:
        f = at(ry=s * pi / 2)
        bar(p, iron, f, 0, -0.15, 1.187, 8, 0.3, 0.126)
        bar(p, gold, f, 0, 0.063, 1.19, 7.99, 0.126, 0.041)
        for k in range(5):
            x = -3.925 + k * 1.9625
            bar(p, steel, f, x, 0.52, 1.189, 0.071, 1.04, 0.071)
            bar(p, iron, f, x, 0.108, 1.184, 0.133, 0.357, 0.129)
            bar(p, trim, f, x, 0.558, 1.188, 0.109, 0.137, 0.103)
            stud(p, f, x, 0.184, 1.241, 0.023)
            if k < 4:
                bar(p, black, f, x + 0.981, -0.143, 1.249, 1.558, 0.14, 0.006)
        bar(p, steel, f, 0, 0.556, 1.19, 7.91, 0.039, 0.037)
        block(p, gold, (0, 1.06, 1.19), (7.94, 0.08, 0.08), f, 0.012)
        for k in [-1, 1]:
            bar(p, gold, f, k * 3.925, 0.971, 1.19, 0.079, 0.186, 0.078)
        block(p, gold, (0, 0.001, s * 3.91), (2.261, 0.012, 0.169))
        for i in range(9):
            block(p, iron, (-0.983 + i * 0.245, 0.009, s * 3.91), (0.105, 0.006, 0.173), ry=0.59)
    for z in [-3.9, -1.96, 0, 1.96, 3.9]:
        block(p, iron, (0, -0.192, z), (2.32, 0.214, 0.121))
    return p.build("structure_walkway", 0.21, rays=6)


def roof_detail(p, glass):
    for f in sides():
        top = f @ at(rx=-pi / 2)
        bar(p, black, f, 0, -0.25, 3.994, 6.53, 0.277, 0.012)
        bar(p, trim, f, 0, -0.238, 3.999, 6.112, 0.084, 0.002)
        for s in [-1, 1]:
            bar(p, gold, f, s * 3.732, -0.246, 3.987, 0.516, 0.453, 0.026)
            for x in [3.575, 3.871]:
                stud(p, f, s * x, -0.23, 3.994)
        if glass:
            bar(p, ivory, top, 0, 3.205, -0.063, 5.62, 0.692, 0.108)
            bar(p, iron, top, 0, 2.899, -0.015, 5.72, 0.099, 0.02)
            bar(p, ice, top, 0, 2.878, -0.003, 0.592, 0.038, 0.006)
            bar(p, iron, top, 0, 3.698, -0.068, 6.901, 0.35, 0.12)
            for s in [-1, 1]:
                bar(p, gold, top, s * 3.686, 3.692, -0.036, 0.556, 0.552, 0.072)
                for k in range(4):
                    brace(
                        p,
                        trim,
                        top,
                        (s * (0.33 + 0.769 * k), 3.532),
                        (s * (1.09 + 0.769 * k), 3.819),
                        -0.023,
                        0.095,
                        0.046,
                    )
                stripes(p, top, s * 2.19, 3.211, -0.004, 0.095)
        else:
            stripes(p, f, 2.95, -0.238, 3.996)
    if not glass:
        for x in [-1.76, 1.76]:
            for s in [-1, 1]:
                block(p, gold, (x, -0.398, s * 3.181), (0.4, 0.045, 0.147))
                block(p, steel, (x + s * 0.184, -0.38, 0), (0.042, 0.046, 6.273))
        for i in range(15):
            block(p, ivory, (-3.442 + i * 0.492, -0.154, 0), (0.442, 0.048, 7.564))


def column_detail(p):
    for f in sides():
        for y in [0.115, 3.885]:
            bar(p, ivory, f, 0, y, 0.574, 0.912, 0.211, 0.038)
            bar(p, black, f, 0, y, 0.592, 0.551, 0.097, 0.01)
            if y > 3:
                bar(p, ice, f, 0, y, 0.598, 0.286, 0.034, 0.004)
            for s in [-1, 1]:
                bar(p, gold, f, s * 0.512, y, 0.57, 0.166, 0.212, 0.06)
                stud(p, f, s * 0.51, y, 0.594, 0.03)
        bar(p, ivory, f, 0, 2.11, 0.365, 0.601, 2.554, 0.045)
        bar(p, iron, f, 0, 2.083, 0.388, 0.448, 0.309, 0.021)
        bar(p, steel, f, 0, 2.083, 0.402, 0.402, 0.249, 0.016)
        for y in [1.459, 2.728]:
            for s in [-1, 1]:
                brace(p, ash, f, (-0.29, y - 0.384 * s), (0.289, y + 0.384 * s), 0.401, 0.092, 0.032)
        for s in [-1, 1]:
            for y in [0.428, 3.572]:
                brace(
                    p, trim, f, (s * 0.523, y + 0.208 * (1 if y > 2 else -1)), (s * 0.372, y), 0.432, 0.089, 0.129
                )
            for y in [1.997, 2.164]:
                stud(p, f, s * 0.151, y, 0.412, 0.021)


def stair_detail(p):
    for s in [-1, 1]:
        f = at(ry=-s * pi / 2)
        for i in range(6):
            z = -3.9 + 1.56 * i
            y = 2 + z / 2
            bar(p, iron, f, z * s, y + 0.168, 1.427, 0.142, 0.331, 0.143)
            bar(p, trim, f, z * s, y + 0.546, 1.427, 0.115, 0.106, 0.114)
            if i in (0, 5):
                bar(p, gold, f, z * s, y + 0.257, 1.427, 0.109, 0.278, 0.14)
                block(p, steel, (z * s, y + 0.046, 1.309), (0.19, 0.084, 0.371), f)
            if i < 5:
                brace(p, trim, f, (s * (z + 0.041), y + 0.203), (s * (z + 1.503), y + 0.923), 1.43, 0.045, 0.058)
    for i in range(20):
        for s in [-1, 1]:
            block(p, iron, (s * 1.292, 0.2 * (i + 1) - 0.006, -3.8 + 0.4 * i), (0.097, 0.01, 0.306))
