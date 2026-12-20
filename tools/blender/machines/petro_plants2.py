"""Electrolysis and treatment plants."""
from petro_kit import *  # noqa: F403


def electrolyzer(mod):
    k, lamp = K(), K()
    k.slab(7.6, 7.6, 0.26)
    # Two banks of cells: filter-press stacks of plates between end frames, on copper bus bars.
    for bz in (0.7, 2.5):
        k.B(0, 0.5, bz, 5.2, 0.3, 1.3, IRON, 0.04)
        for sx in (-1, 1):
            k.B(sx * 2.55, 1.55, bz, 0.26, 2.0, 1.4, INK, 0.05)
            k.C(sx * 2.72, 1.55, bz, 0.3, 0.1, STEEL, rz=pi / 2, n=10)
        for j in range(22):
            x = -2.3 + j * 0.219
            k.B(x, 1.55, bz, 0.1, 1.8, 1.2, (IVORY, BLUE)[j % 2], 0.015)
            if j % 2:
                k.B(x + 0.11, 1.55, bz, 0.05, 1.5, 1.0, CYAN, 0)
        for y, z2 in ((2.52, bz - 0.4), (2.52, bz + 0.4), (0.72, bz - 0.68)):
            k.R((-2.7, y, z2), (2.7, y, z2), 0.06, STEEL, 6)
        k.B(0, 2.72, bz, 5.0, 0.08, 0.22, COPPER, 0.01)
        for j in range(8):
            k.R((-2.1 + j * 0.6, 2.5, bz + 0.2), (-2.1 + j * 0.6, 3.25, bz + 0.2), 0.035, (WHITE, BLUE)[j % 2], 5)
    k.R((-2.3, 3.25, 0.9), (2.3, 3.25, 0.9), 0.09, WHITE, 6)
    k.R((-2.0, 3.25, 2.7), (2.3, 3.25, 2.7), 0.09, BLUE, 6)
    # Twin gas holders at the back: hydrogen (pale, taller) and oxygen (blue), with separators on top.
    for x, h, m, band in ((-1.5, 6.8, WHITE, RED), (1.5, 5.9, BLUE, WHITE)):
        k.tank(x, 0.6, -2.3, 1.05, h - 0.6, m, 0.5, 22, (0.25, 0.5, 0.75), STEEL)
        k.C(x, 0.45, -2.3, 1.12, 0.4, IRON, n=22)
        k.C(x, h * 0.62, -2.3, 1.07, 0.5, band, n=22)
        k.C(x, h + 0.2, -2.3, 0.26, 0.4, IRON, n=10)
        k.light(x, h + 0.4, -2.3, NAV_RED if m is WHITE else CYAN, 0.08)
        k.ladder(x, -1.23, 0.8, h - 0.5, 0, cage=False)
    k.pipe([(2.3, 3.25, 0.9), (2.9, 3.25, 0.9), (2.9, 3.25, -1.2), (-1.5, 4.4, -1.24)], 0.09, WHITE, 6)
    k.pipe([(2.3, 3.25, 2.7), (3.3, 3.25, 2.7), (3.3, 3.25, -2.3), (2.55, 3.25, -2.3)], 0.09, BLUE, 6)
    k.R((-1.5, 4.9, -2.3), (1.5, 4.9, -2.3), 0.05, GALV, 5)
    # Rectifier transformer with cooling fins, feeding the bus bars.
    k.B(-3.0, 1.3, -0.2, 1.1, 2.0, 1.6, IRON, 0.07)
    for j in range(8):
        k.B(-3.6, 1.3, -0.9 + j * 0.2, 0.2, 1.6, 0.05, GALV, 0)
    for z in (-0.6, 0.2):
        for j in range(3):
            k.C(-3.0, 2.4 + j * 0.1, z, 0.14 - j * 0.02, 0.07, IVORY, n=10)
        k.C(-3.0, 2.72, z, 0.05, 0.1, COPPER, n=6)
    k.pipe([(-3.0, 2.75, 0.2), (-3.0, 3.0, 0.7), (-2.5, 2.76, 0.7)], 0.04, COPPER, 5)
    k.sign(-3.0, 1.5, 0.61, 0, HAZARD, 0.5, 0.4)
    k.B(3.2, 1.0, 1.6, 0.7, 1.5, 1.0, IVORY, 0.05)
    k.B(3.2, 1.82, 1.6, 0.86, 0.1, 1.16, ACCENT, 0.02)
    k.B(2.84, 1.2, 1.6, 0.03, 0.45, 0.7, WARM, 0)
    q = inward(mod.PIPE_PORTS[0], 0.8)
    k.pipe([q, (-3.8, 1.2, 1.6), (-2.75, 1.2, 1.6)], 0.16, STEEL, 8)
    for port, src, m in zip(mod.PIPE_PORTS[1:], ((-1.5, 1.2, -2.3), (1.5, 1.2, -2.3)), (WHITE, BLUE)):
        q = inward(port, 0.8)
        k.pipe([q, (3.75, 1.2, q[2]), (3.75, 1.2, -3.55), (src[0], 1.2, -3.55), (src[0], 1.2, -3.2)], 0.14, m, 8)
    sockets(k, mod, back=0.85)
    lamp.B(2.83, 1.55, 1.6, 0.03, 0.1, 0.8, LAMP, 0)
    for bz in (0.7, 2.5):
        lamp.B(0, 2.62, bz - 0.66, 4.6, 0.06, 0.03, LAMP, 0)
    return {"body": k, "lamp": lamp}


def treatment(mod):
    k, rot, lamp = K(), K(), K()
    k.pad(4.95, 0.22, 20)
    water = mat("#3f8f86", glow=0.25, rough=0.1, metal=0.4)
    # The clarifier: a round basin with a launder ring, a centre well and a raking bridge (the rotor).
    k.L([(3.25, 0.2), (3.25, 1.75), (3.5, 1.75), (3.5, 0.2)], CONCRETE, 0, 0, 0, 28)
    k.C(0, 1.45, 0, 3.25, 0.04, water, n=28)
    k.L([(2.95, 1.2), (2.95, 1.62), (3.0, 1.62)], GALV, 0, 0, 0, 28)
    k.C(0, 1.2, 0, 0.5, 2.0, IRON, n=14)
    k.C(0, 2.35, 0, 0.8, 0.3, GALV, n=14)
    for j in range(16):
        a = j * pi / 8
        k.B(sin(a) * 3.38, 1.0, cos(a) * 3.38, 0.2, 1.5, 0.3, IRON, 0.02, ry=a)
    k.hoop(0, 1.8, 0, 3.22, HAZARD, 0.08, 0.32, 28)
    k.stairs((-1.9, 0.22, 4.25), (0.2, 1.75, 3.62), 0.8, GALV, solid=0.1, rail=False)
    k.B(0.75, 1.69, 3.55, 1.1, 0.12, 0.9, GALV, 0.01)
    # Two pressure filters and a sludge press at the back, over the belt mouths.
    for x in (-3.6, 3.6):
        k.tank(x, 0.5, -2.9, 0.62, 5.6, TEAL if x < 0 else BLUE, 0.5, 16, (0.2, 0.5, 0.8), STEEL)
        k.legs(x, -2.9, 0.55, 0.9, 3, IRON, 0.07, brace=False)
        k.light(x, 6.15, -2.9, CYAN, 0.07)
        k.pipe([(x, 6.0, -2.9), (x, 6.45, -2.9), (x, 6.45, -3.9), (x * 0.2, 6.45, -3.9), (x * 0.2, 3.8, -3.9)], 0.1, STEEL, 6)
    k.B(0, 2.4, -3.9, 2.2, 2.6, 1.3, IVORY, 0.08)
    k.B(0, 3.78, -3.9, 2.4, 0.14, 1.5, ACCENT, 0.03)
    for j in range(9):
        k.B(-0.8 + j * 0.2, 2.5, -3.22, 0.1, 1.6, 0.06, (GALV, INK)[j % 2], 0)
    k.B(0, 1.2, -4.3, 1.5, 0.5, 0.9, IRON, 0.04)
    k.B(0, 1.1, 4.3, 1.5, 0.9, 1.1, IRON, 0.06)
    k.C(0, 1.9, 4.2, 0.4, 0.7, RUST, n=10)
    k.B(2.9, 1.05, 3.2, 0.7, 1.6, 0.9, IVORY, 0.05)
    k.B(2.9, 1.92, 3.2, 0.86, 0.1, 1.06, ACCENT, 0.02)
    k.sign(2.9, 1.2, 3.66, 0, TEAL, 0.5, 0.36)
    q = inward(mod.PIPE_PORTS[0], 0.8)
    k.pipe([q, (-3.6, 1.2, 0)], 0.18, RUST, 8)
    q = inward(mod.PIPE_PORTS[1], 0.8)
    k.pipe([q, (3.6, 1.2, 0)], 0.18, BLUE, 8)
    k.pipe([(3.6, 2.2, -2.9), (4.25, 2.2, -1.5), (4.25, 1.2, 0)], 0.12, BLUE, 6)
    sockets(k, mod, back=0.85)
    # Rotor: the walkway bridge across the basin with its scraper arms, turning on the centre pier.
    r = rot
    r.B(0, 0.0, 0, 6.3, 0.1, 0.8, GALV, 0.01)
    for s in (-1, 1):
        r.rail([(-3.15, 0.05, s * 0.38), (3.15, 0.05, s * 0.38)], step=1.3, h=0.95)
        r.R((s * 3.1, -1.05, 0), (s * 3.1, 0, 0), 0.07, IRON, 5)
        r.C(s * 3.1, -1.08, 0, 0.2, 0.14, INK, rx=pi / 2, n=10)
        r.R((s * 1.5, 0, 0), (s * 1.5, -1.9, 0), 0.05, IRON, 5)
        r.B(s * 1.6, -1.95, 0, 2.6, 0.26, 0.06, RUST, 0, ry=0.3)
    r.C(0, 0.32, 0, 0.36, 0.5, GREEN, n=12)
    r.C(0, -0.2, 0, 0.6, 0.3, IRON, n=12)
    lamp.B(2.9, 1.62, 3.66, 0.5, 0.1, 0.03, LAMP, 0)
    lamp.C(0, 3.52, 0, 0.1, 0.14, LAMP, n=8)
    return {"body": k, "rotor": rot, "lamp": lamp}


BUILDERS = {"electrolyzer": electrolyzer, "treatment": treatment}
