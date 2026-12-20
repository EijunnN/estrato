"""Compact 300 L hub with a protected gauge and a caged roof ladder."""

from math import tau, pi
from kit import at
from energy.hardware import S, iron, iv, dark, gold, steel, concrete
from extraction.hardware import polar
from .hardware import Freight, finish


def reservoir(m):
    p = Freight()
    p.c(concrete, 0, -0.39, 0, 2.074, 0.82, n=16)
    p.c(iron, 0, 0.354, 0, 2.192, 0.692, n=12)
    p.c(steel, 0, 0.153, 0, 2.219, 0.085, n=12)
    p.c(dark, 0, 0.921, 0, 1.721, 0.656, n=24)
    p.c(iv, 0, 2.834, 0, m.R, 3.737, n=36)
    p.c(iv, 0, 4.837, 0, m.R, 0.305, 1.478, n=36)
    p.c(iv, 0, 5.057, 0, 1.482, 0.143, 0.467, n=36)
    for j in range(4):
        a = j * pi / 2
        p.flange((*polar(m.FLANGE_R, m.PIPE_PORT[1], a), a), 0.293, 0.669)
        f = at(ry=a + pi / 4)
        p.tile(iron, f @ at(0, 0.852, 1.936, rx=-0.304), 0.341, 1.304, 0.358, 0.057)
        p.tile(steel, f @ at(0, 0.267, 2.123), 0.478, 0.197, 0.446, 0.048)
        p.face(f @ at(0, 0.812, 2.146, rx=-0.304), 0.253, 0.478)
        for t in S:
            p.face(at(ry=a + t * 0.349) @ at(y=0.467, z=2.218), 0.921, 0.394)
    for y in [1.052, 1.52, 4.187, 4.654]:
        p.ring(iron, 0, y, 0, 1.947, 0.127, 0.091, 36)
        for j in range(6):
            f = at(ry=j * tau / 6 - 0.172) @ at(y=y, z=1.957)
            p.tile(steel, f, 0.241, 0.205, 0.137, 0.028)
            p.tile(gold, f @ at(z=0.071), 0.098, 0.131, 0.021)
    p.c(iron, -0.713, 5.141, 0.559, 0.442, 0.165)
    p.c(steel, -0.713, 5.245, 0.559, 0.408, 0.075)
    for j in range(6):
        p.b(
            gold,
            -0.713 + polar(0.393, 0, j * tau / 6)[0],
            5.257,
            0.559 + polar(0.393, 0, j * tau / 6)[2],
            0.067,
            0.106,
            0.067,
        )
    p.line(
        steel,
        0.093,
        (0.322, 4.945, -0.119),
        (0.322, 5.464, -0.119),
        (0.196, 5.607, -0.119),
        (-0.194, 5.607, -0.119),
        (-0.194, 5.799, -0.119),
    )
    p.c(iron, -0.194, 5.823, -0.119, 0.174, 0.159)
    m.ladder(p)
    p.fence([polar(1.659, 4.865, m.LADDER + 0.317 + j * 0.561) for j in range(11)], 0.642)
    f = at(ry=m.LEVEL_YAW)
    p.tile(dark, f @ at(y=2.789, z=1.952), 0.451, 3.822, 0.151, 0.068)
    for s in S:
        p.tile(steel, f @ at(s * 0.192, 2.796, 2.054), 0.063, 3.652, 0.087)
        p.tile(iron, f @ at(0, 2.798 + s * 1.853, 2.001), 0.512, 0.163, 0.239, 0.052)
    for i in range(14):
        p.tile(iv, f @ at(0.193, 1.129 + i * 0.247, 2.112), 0.087, 0.026, 0.033)
    f = at(ry=m.SCREEN_YAW)
    p.tile(iron, f @ at(0, 1.292, 1.907), 0.949, 1.653, 0.297, 0.09)
    p.face(f @ at(y=0.924, z=2.098), 0.842, 0.646)
    return finish(
        "fluid_tank",
        p,
        p.console("fluid_tank", polar(2.066, 1.78, m.SCREEN_YAW), m.SCREEN_YAW),
        m.level(),
        m.lamp(),
    )
