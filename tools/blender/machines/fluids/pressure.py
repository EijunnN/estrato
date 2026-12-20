"""Direct and multistage pump drives, with a guarded Z-axis fan."""

from math import tau
from kit import at
from extraction.hardware import S, Q, iv, iron, dark, gold, steel, black, cu
from petro_kit import LAMP


def gauge(p, x, y, z, a, r):
    f = at(x, y, z, ry=a)
    p.drum(cu, f @ at(rx=Q), r, 0.114)
    p.drum(iv, f @ at(z=0.061, rx=Q), r * 0.877, 0.012)
    p.tile(black, f @ at(0.178 * r, 0.146 * r, 0.077, rz=-0.8), 0.018, r * 1.16, 0.009)
    for j in range(9):
        p.tile(iron, f @ at(rz=(j - 4) * 0.499) @ at(0, 0.712 * r, 0.073), 0.012, 0.037, 0.011)


def booster(mod, body, rotor, lamp):
    p = body
    big = mod.NAME == "booster2"
    _, y, _ = mod.PIVOT
    r = 0.59 if big else 0.342
    d = mod.R
    for port in mod.PIPE_PORTS:
        p.flange(port, 0.344 if big else 0.287, 0.487)
    # Rotor mesh local to the animated axis, projecting forward to the shroud.
    z = d - 0.827 if big else 0.769
    p.c(iron, 0, y, z - 0.279, r + 0.064, 0.215, n=24, rx=Q)
    p.c(black, 0, y, z - 0.19, r, 0.091, n=24, rx=Q)
    for m, radius, h, w in [
        (dark, r + 0.062, 0.388, 0.069),
        (iv, r + 0.147, 0.32, 0.094),
        (steel, r + 0.059, 0.042, 0.054),
    ]:
        p.ring(m, 0, y, z + (0.193 if m == steel else 0), radius, h, w, 28, rx=Q)
    for j in range(8):
        f = at(0, 0, z, rz=j * tau / 8)
        rotor.tile(steel, f @ at(0.031, r * 0.529, 0, ry=0.51, rz=0.235), r * 0.331, r * 0.836, 0.046, 0.017)
    rotor.c(iron, 0, 0, z, r * 0.293, 0.311, rx=Q)
    rotor.c(steel, 0, 0, z + 0.164, r * 0.228, 0.041, rx=Q)
    for j in range(3):
        f = at(0, y, z + 0.224, rz=tau * j / 3)
        p.tile(steel, f @ at(y=r * 0.548), 0.033, r * 0.958, 0.038)
        p.drum(iron, f @ at(0, r + 0.04, 0, rx=Q), 0.042, 0.059, 6)
    p.c(steel, 0, y, z + 0.228, 0.083, 0.05, rx=Q)
    # Compression stages and rear motor.
    p.c(
        iron,
        0,
        y,
        0.371 if big else -0.264,
        0.526 if big else r + 0.008,
        1.732 if big else 2 * z + 0.12,
        rx=Q,
        n=24,
    )
    end = -0.561 if big else -0.964
    p.c(iv, 0, y, end + 0.346, r + 0.055, 0.809, rx=Q, n=20)
    for j in range(15):
        p.tile(steel, at(0, y, end + 0.312, rz=tau * j / 15) @ at(y=r + 0.061), 0.049, 0.087, 0.652)
    p.c(iron, 0, y, end - 0.102, r + 0.071, 0.179, rx=Q, n=20)
    p.b(iv, 0, y + r + 0.166, end + 0.231, 0.6, 0.259, 0.412, 0.055)
    p.line(
        iron,
        0.086,
        mod.CABLE[:1] + (mod.CABLE[1] - 0.51, mod.CABLE[2]),
        (0, mod.CABLE[1] - 0.51, mod.CABLE[2]),
        (0, y, -0.847),
    )
    p.b(iron, mod.CABLE[0], 0.32, mod.CABLE[2], 0.269, 0.64, 0.269, 0.027)
    if big:
        for i in range(4):
            p.c(steel, 0, y, -0.256 + i * 0.411, 0.612, 0.083, rx=Q)
        for s in S:
            for t in S:
                p.c(steel, s * 0.491, y + t * 0.423, 0.384, 0.036, 1.56, rx=Q, n=8)
                p.c(iron, s * 0.491, y + t * 0.423, 1.108, 0.066, 0.094, rx=Q, n=6)
            p.b(iron, s * 0.548, y, -0.491, 0.212, 0.873, 0.709, 0.064)
            p.face(at(s * 0.691, y, -0.491, ry=s * Q), 0.619, 0.725)
            p.c(iv, s * 0.692, 1.881, -1.276, 0.196, 0.901)
            for h in [1.507, 2.211]:
                p.c(cu, s * 0.692, h, -1.276, 0.215, 0.067)
            p.b(iron, s * 0.667, 1.382, -0.886, 0.422, 0.193, 1.17, 0.029)
            for j in range(2):
                gauge(p, s * 0.851, 1.634, -0.618 - j * 0.398, s * Q, 0.178)
        p.line(
            iron,
            0.233,
            (0, 1.2, -1.715),
            (0, 1.2, -1.396),
            (0, 1.438, -1.178),
            (0, y, -1.178),
            (0, y, -0.644),
            n=16,
        )
        p.line(iron, 0.233, (0, 1.2, 1.743), (0, 1.2, 1.37), (0, 1.669, 0.94), (0, 2.19, 0.94), n=16)
    else:
        p.c(iron, 0, 0.924, 0.578, 0.446, 0.686, rx=Q, n=24)
        p.c(iron, 0, 1.14, 1.037, 0.212, 0.377, rx=Q)
        p.c(iron, 0, 1.2, -0.472, 0.218, 1.318, rx=Q)
        p.c(steel, 0, 0.924, 0.58, 0.457, 0.07, rx=Q)
        p.c(steel, 0, 1.14, 1.014, 0.241, 0.058, rx=Q)
        p.c(iron, 0, 1.2, -1.053, 0.246, 0.285, rx=Q)
        p.c(iron, 0, 1.42, -0.765, 0.204, 0.45)
        p.c(steel, 0, 1.2, -0.661, 0.239, 0.064, rx=Q)
        for s in S:
            p.b(iron, s * 0.466, 1.63, -0.243, 0.18, 0.799, 0.94, 0.049)
            p.face(at(s * 0.563, 1.671, -0.183, ry=s * Q), 0.717, 0.546)
        p.line(steel, 0.037, (0.216, 1.275, 0.821), (0.658, 1.275, 0.821), (0.658, 1.62, 0.821))
        gauge(p, 0.658, 1.754, 0.821, -0.43, 0.178)
        p.c(cu, 0, 0.689, 0.918, 0.076, 0.121, rx=Q, n=6)
    p.b(iron, 0, 0.604, 0, 1.766 if big else 1.335, 0.174, 2.4 if big else 1.743, 0.054)
    p.b(steel, 0, 0.689, 0, 1.74 if big else 1.31, 0.036, 2.364 if big else 1.711)
    p.strut(iron, (mod.CABLE[0], 0.49, mod.CABLE[2]), (-0.51, 0.59, -0.661), 0.167, 0.151)
    if big:
        p.b(iron, 0, 1.199, 0, 1.087, 1.097, 1.368, 0.156)
        for s in S:
            p.b(dark, s * 0.549, 1.172, 0, 0.087, 0.676, 0.896, 0.031)
            for j in range(5):
                p.b(steel, s * 0.591, 1.002 + j * 0.088, 0, 0.052, 0.041, 0.687)
        p.line(
            steel,
            0.104,
            (0, 2.785, -0.751),
            (0, 3.102, -0.751),
            (0, 3.148, -0.621),
            (0, 3.148, -0.199),
            (0, 2.717, -0.199),
        )
    for s in S:
        lamp.b(LAMP, s * (0.689 if big else 0.568), y - 0.29, end + 0.143, 0.035, 0.068, 0.071)
        for t in S:
            x = s * (0.757 if big else 0.53)
            z = t * d * 0.478
            p.foot(x, z, 0.51, 0.5)
            p.b(iron, x, 0.444, z, 0.389, 0.15, 0.358, 0.037)
            for h in [0.172, 0.255, 0.338]:
                p.c(dark, x, h, z, 0.173, 0.074)
            p.strut(iron, (x, 0.347, z), (x * 0.434, y - 0.18, z * 0.666), 0.267, 0.32)
            p.b(gold, x, 0.397, z, 0.124, 0.141, 0.341, 0.017)
        p.b(iron, s * 0.37, y - 0.441, 0, 0.238, 0.225, d * 1.028, 0.03)
