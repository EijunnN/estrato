from functools import partial
from fluids.parts import assembly
from math import tau, pi
from kit import at
from extraction.hardware import iv, iron, steel, gold, dark, polar
from petro_kit import K
from fluids.vessels import LAYOUT, indicator, roof, terminal


def tank(mod, body, lamp, level):
    p = body
    r, start, arc, top, w, pad = LAYOUT[mod.NAME]
    small = mod.NAME == "tank2"
    large = mod.NAME == "tank4"
    p.c(iron, 0, 0.146, 0, pad, 0.292, n=16 if small else 36)
    p.c(steel, 0, 0.277, 0, pad + 0.019, 0.046, n=16 if small else 36)
    if small:
        p.c(iv, 0, 0.967, 0, 1.821, 0.912, r, n=32)
        p.c(iv, 0, 4.11, 0, r, 5.398, n=40)
        p.c(iron, 0, 0.511, 0, 1.835, 0.323, n=32)
        p.face(at(0, 0.16, pad * 0.988), 1.114, 0.244)
    else:
        h = 8 if large else 12.3
        p.c(iv, 0, (h + 0.3) / 2, 0, r, h - 0.3, n=48)
        p.c(iron, 0, 1.038, 0, r + 0.069, 1.473, n=48)
        for i in range(1, 6):
            p.ring(steel, 0, h * i / 6, 0, r + 0.026, 0.036, 0.079, 48)
        for j in range(24):
            a = tau * (j + 0.5) / 24
            if -0.71 < a - tau < -0.34 or start < a < start + 0.71:
                continue
            f = at(ry=a) @ at(y=0.927, z=r + 0.069)
            if j % 3:
                p.face(f @ at(z=0.058), r * 0.209, 0.777)
            else:
                for i in range(5):
                    p.tile(dark, f @ at(y=0.116 * i - 0.231), r * 0.14, 0.06, 0.052)
    for y in [2.03, 5.965] if small else [2.431, top - 0.189]:
        p.ring(iron, 0, y, 0, r + 0.089, 0.213, 0.134, 48)
        for j in range(12):
            f = at(ry=tau * (j + 0.5) / 12) @ at(0, y, r + 0.096)
            p.tile(iron, f, 0.263, 0.351, 0.129, 0.027)
            p.tile(gold, f @ at(z=0.066), 0.084, 0.167, 0.046)
    # Leave an opening above the ascending stair, including clearance for the operator.
    end = start + arc
    k = K()
    k.p = p
    k.spiral(0, 0, r, start, end, 0.3, top, w)
    if small:
        p.b(steel, *polar(r + w / 2, top - 0.061, end + 0.08), 1.034, 0.122, 0.849, ry=end + 0.08)
        p.fence([polar(r - 0.109, top, end + 0.296 + j * (tau - 0.642) / 17) for j in range(18)])
    else:
        count = 32
        delta = (tau - arc * 2.2 / (top - 0.3)) / count
        for j in range(count):
            a = end + delta * (j + 0.5)
            p.b(iron, *polar(r + w / 2, top - 0.067, a), (r + w) * delta * 1.024, 0.134, w + 0.126, ry=a)
            if not j % 2:
                p.line(iron, 0.064, polar(r - 0.08, top - 0.875, a), polar(r + w, top - 0.093, a))
        p.fence([polar(r + w, top, end + j * delta) for j in range(count + 1)])
    if large:
        terminal(p)
        for j in range(6):
            f = at(ry=(j + 0.5) * tau / 6)
            p.tile(iron, f @ at(0, 0.718, 10.347, rx=-0.416), 0.599, 1.097, 0.586, 0.065)
            p.tile(gold, f @ at(0, 0.585, 10.603), 0.401, 0.333, 0.223)
            p.tile(steel, f @ at(0, 0.43, 10.641), 0.77, 0.237, 0.866, 0.051)
            p.tile(iron, f @ at(0, 0.329, 10.121), 0.681, 0.136, 1.326)
            p.tile(iron, f @ at(0, 0.872, 9.819, rx=-0.46), 0.486, 1.356, 0.708, 0.068)
    else:
        roof(p, r, small)
    indicator(p, mod, lamp, level, r, -0.91 if small else -0.765)
    for port in mod.PIPE_PORTS:
        f = at(*port[:3], ry=port[3])
        p.flange(port, 0.514 if large else 0.396, 3.126 if large else 1.078)
        p.drum(iron, f @ at(z=-0.394, rx=pi / 2), 0.423 if large else 0.321, 0.108)
        p.tile(iron, f @ at(0, -0.604, -0.501), 0.567, 0.718, 0.581, 0.072)
        p.tile(steel, f @ at(0, -0.833, -0.501), 0.793, 0.152, 0.868, 0.034)
        if large:
            p.tile(iron, f @ at(0, 0, -1.469), 1.627, 1.781, 2.277, 0.212)
            p.tile(iv, f @ at(0, 0.711, -1.464), 1.683, 0.449, 2.307, 0.109)
            p.tile(gold, f @ at(0, 0.738, -0.288), 0.454, 0.359, 0.067)


BUILDERS = {name: partial(assembly, designer=tank) for name in LAYOUT}
