"""Three storage scales. Tread dimensions and landing gaps match client/petro/access/decks.ts."""

from math import sin, cos, pi, tau
from kit import at, sphere
from extraction.hardware import S, iv, iron, dark, steel, gold, polar
from petro_kit import LAMP

# Shell radius, stair start and sweep, landing, stair width, foundation.
LAYOUT = {
    "tank2": (2.85, 0.42, 4.5, 7, 0.8, 3.55),
    "tank3": (6, 0.3, 4.9, 11.4, 0.85, 6.75),
    "tank4": (9.3, 0.27, 2.71, 8, 0.9, 11.9),
}


def indicator(p, mod, lamp, level, r, a):
    y, h = mod.GAUGE
    f = at(ry=a) @ at(z=r + 0.219)
    p.tile(iron, f @ at(y=y + h / 2), 0.813, h + 0.629, 0.468, 0.092)
    p.tile(iv, f @ at(y=y + h / 2, z=0.203), 0.649, h + 0.404, 0.154, 0.068)
    p.tile(dark, f @ at(y=y + h / 2, z=0.295), 0.452, h + 0.121, 0.081)
    level.tile(LAMP, f @ at(y=0.5, z=0.359), 0.309, 1, 0.05)
    for i in range(13):
        p.tile(steel, f @ at(x=0.237, y=y + h * i / 12, z=0.331), 0.146 if i % 3 == 0 else 0.084, 0.032, 0.052)
    for i in range(4):
        p.tile(iron, f @ at(y=y + 0.249 + (h - 0.48) * i / 3), 1.127, 0.16, 0.246, 0.027)
    p.c(dark, *polar(r + 0.244, y + h + 0.362, a), 0.185, 0.146)
    lamp.c(LAMP, *polar(r + 0.244, y + h + 0.526, a), 0.132, 0.229)
    # Flat backing for the actual runtime status texture.
    f = at(ry=-0.342 if mod.NAME == "tank2" else -0.52) @ at(y=1.86, z=r + (1.75 if mod.NAME == "tank4" else 0.28))
    if mod.NAME == "tank4":
        p.tile(iron, f @ at(0, -0.741, -0.413), 1.552, 1.59, 0.608, 0.138)
        p.tile(steel, f @ at(0, -1.439, -0.413), 1.797, 0.22, 0.889, 0.049)
        p.tile(gold, f @ at(0, -0.74, -0.101), 0.681, 0.074, 0.026)
    p.tile(iron, f @ at(z=-0.181), 1.833, 1.053, 0.327, 0.088)
    p.tile(steel, f @ at(z=-0.064), 1.681, 0.877, 0.106, 0.037)


def crown(p, x, y, z, r):
    p.c(dark, x, y, z, r, 0.224, n=20)
    p.c(steel, x, y + 0.159, z, r * 0.932, 0.161, n=20)
    for j in range(8):
        f = at(x, y, z, ry=j * pi / 4) @ at(z=r * 0.914)
        p.tile(iron, f @ at(y=0.135), 0.133, 0.352, 0.183, 0.017)
        p.drum(gold if j == 0 else steel, f @ at(y=0.35), 0.069, 0.106, 6)


def roof(p, r, small):
    y = 7 if small else 12.3
    h = 0.418 if small else 1.48
    p.c(iv, 0, y + h / 2, 0, r, h, r * 0.34, n=40)
    if small:
        p.c(iv, 0, 6.76, 0, r, 0.488, n=40)
        p.line(
            steel,
            0.104,
            (-0.84, 7.165, 1.15),
            (-0.84, 7.799, 1.15),
            (-1.124, 8.059, 1.15),
            (-1.573, 8.059, 1.15),
            (-1.573, 8.322, 1.15),
        )
        p.c(iron, -1.573, 8.316, 1.15, 0.202, 0.279)
        for j in range(4):
            f = at(ry=pi / 4 + pi * j / 2)
            p.tile(iron, f @ at(0, 0.866, 2.516, rx=-0.319), 0.474, 1.249, 0.566, 0.077)
            p.tile(steel, f @ at(0, 0.419, 2.697), 0.721, 0.246, 0.719, 0.061)
        p.face(at(ry=0.119) @ at(0, 3.674, r + 0.049), 1.34, 0.876)
    else:
        for j in range(12):
            a = tau * j / 12
            p.line(iron, 0.082, polar(r, 12.328, a), polar(2, 13.814, a), n=6)
        for x in [-2.82, -3.56]:
            p.c(steel, x, 13.461, -1, 0.182, 1.453)
            p.c(iron, x, 14.119, -1, 0.267, 0.37)
            p.c(steel, x, 14.346, -1, 0.251, 0.084, 0.173)
        p.face(at(ry=-0.052) @ at(0, 8.744, r + 0.056), 2.14, 1.213)
    crown(p, 0, y + h + 0.023, 0, 0.81 if small else 1.691)


def bridge(p, x, z, u, v):
    from math import atan2, hypot

    d = hypot(u - x, v - z)
    f = at((x + u) / 2, 16.12, (z + v) / 2, ry=atan2(u - x, v - z))
    p.tile(steel, f, 1.14, 0.16, d)
    for s in S:
        p.fence([tuple((f @ at(s * 0.531, 0.08, d * (j / 4 - 0.5))).translation) for j in range(5)], 0.848)


def terminal(p):
    p.c(steel, 0, 7.884, 0, 9.321, 0.232, n=48)
    for x, z in [(-6, -1.68), (0, 3.8), (6, -1.68)]:
        p.add(sphere(3.35, at(x, 12.65, z), u=32, v=20), iv)
        p.ring(iron, x, 12.65, z, 3.427, 0.267, 0.139, 32)
        for j in range(6):
            f = at(x, 0, z, ry=j * pi / 3)
            p.tile(iron, f @ at(y=10.172, z=2.532, rx=0.337), 0.361, 4.51, 0.419, 0.042)
            p.tile(gold, f @ at(y=11.71, z=3.117), 0.412, 0.582, 0.453, 0.039)
            p.tile(iron, f @ at(y=8.129, z=1.811), 0.831, 0.257, 0.866, 0.067)
            p.tile(steel, f @ at(y=12.65, z=3.411), 0.396, 0.442, 0.167, 0.043)
            for i in range(5):
                a = (i + 0.5) * 0.238
                p.tile(iron, f @ at(0, 12.65 + 3.325 * sin(a), 3.325 * cos(a), rx=-a), 0.119, 0.815, 0.112)
        p.face(at(x, 13.556, z + 3.311, rx=-0.271), 1.839, 0.916)
        p.c(iron, x, 8.821, z, 0.338, 1.771)
        for y in [8.294, 9.117]:
            p.c(steel, x, y, z, 0.462, 0.119)
        p.line(
            steel,
            0.146,
            (x, 8.611, z),
            (x - 1.153, 8.611, z + 0.377),
            (x - 1.271, 8.415, z + 0.485),
            (x - 1.271, 8, z + 0.485),
        )
        p.c(iron, x, 15.934, z, 1.413, 0.536, n=24)
        crown(p, x, 16.246, z, 0.641)
        p.line(
            steel,
            0.124,
            (x, 16.419, z),
            (x, 17.432, z),
            (x + 0.249, 17.685, z),
            (x + 0.778, 17.685, z),
            (x + 0.979, 17.48, z),
            (x + 0.979, 16.018, z),
        )
        for j in range(6):
            if (x == 0 and j in [0, 2, 3, 5]) or (x < 0 and j == 0) or (x > 0 and j == 5):
                continue
            p.fence([(x + 1.329 * sin(a), 16.2, z + 1.329 * cos(a)) for a in [j * pi / 3, (j + 1) * pi / 3]], 0.85)
        if x:
            bridge(p, x, z, 0, 3.8)
        p.line(
            steel,
            0.175,
            (x, 12.572, z + 3.34),
            (x, 11.901, z + 3.621),
            (x, 8.464, z + 3.621),
            (x + 0.442, 8.107, z + 3.621),
        )
    bridge(p, 0, 3.8, 0, 8.071)
    p.ladder(0, 8.075, 8, 16.941)
    for s in S:
        p.b(iron, s * 0.476, 12.056, 8.047, 0.149, 8.162, 0.161)
    for j in range(12):
        f = at(ry=(j + 0.5) * pi / 6)
        p.tile(iron, f @ at(y=4.135, z=9.261), 0.383, 7.597, 0.319)
        p.tile(gold, f @ at(y=6.881, z=9.294), 0.414, 0.57, 0.367)
        p.tile(iron, f @ at(y=1.371, z=9.633, rx=-0.347), 0.554, 2.31, 0.667, 0.064)
    p.face(at(0, 5.067, 9.369), 2.967, 1.716)
