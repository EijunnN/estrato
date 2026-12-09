"""Third-person body core: pelvis, torso with power pack, and helmet.

Each piece is in its joint's local frame (see src/client/remote/avatar/avatarRig.ts):
hips at the pelvis center, spine 0.08 above it (torso up +Y, shoulders at y 0.5),
head pivot at the neck with the helmet center 0.1 above. Forward is -Z.
"""

import math

from kit import M, Part, at, box, cyl, lathe, rad, ribbed, shell, sphere


def tp_pelvis():
    p = Part()
    p.add(box(0.31, 0.17, 0.2, at(0, -0.01, 0), bevel=0.05, segs=3), M["fabric"])
    p.add(cyl(0.166, 0.166, 0.05, at(0, 0.04, 0, s=(1, 1, 0.7)), segs=36, bevel=0.006, bsegs=2), M["rubber"])
    p.add(box(0.075, 0.048, 0.014, at(0, 0.04, -0.118), bevel=0.004), M["steel"])
    p.add(box(0.045, 0.006, 0.004, at(0, 0.04, -0.126), bevel=0.0012, segs=1), M["accent"])
    p.add(box(0.11, 0.075, 0.025, at(0, -0.045, -0.103), bevel=0.01, taper=(1.25, 1.0)), M["plate"])
    for s in (-1, 1):
        a0, a1 = (rad(62), rad(118)) if s > 0 else (rad(-118), rad(-62))
        p.add(shell(0.172, -0.095, 0.015, a0, a1, 0.012, at(), 10, 3, 0.004), M["plate"])
        p.add(box(0.085, 0.085, 0.048, at(s * 0.075, 0.0, 0.122), bevel=0.014, segs=2), M["olive"])
        p.add(box(0.088, 0.03, 0.052, at(s * 0.075, 0.035, 0.124), bevel=0.008), M["olive"])
        p.add(cyl(0.006, 0.006, 0.004, at(s * 0.075, 0.03, 0.152, rx=math.pi / 2), segs=10), M["steel"])
    return p.build("tp_pelvis", 0.08)


def tp_torso():
    p = Part()
    p.add(box(0.33, 0.6, 0.21, at(0, 0.24, 0), bevel=0.08, segs=4, taper=(1.24, 1.1)), M["fabric"])
    for k in range(3):
        p.add(box(0.29, 0.04, 0.2, at(0, 0.02 + k * 0.05, -0.014), bevel=0.016, segs=2), M["rubber"])
    p.add(box(0.3, 0.05, 0.25, at(0, 0.522, 0.0), bevel=0.02, segs=3), M["plate"])
    for s in (-1, 1):
        p.add(box(0.195, 0.2, 0.06, at(s * 0.103, 0.405, -0.108, rx=-0.08, ry=-s * 0.2), bevel=0.018, segs=3, taper=(1.12, 0.9)), M["plate"])
        p.add(box(0.07, 0.03, 0.31, at(s * 0.13, 0.535, 0.03), bevel=0.01), M["rubber"])
        p.add(box(0.035, 0.12, 0.05, at(s * 0.2, 0.33, -0.02), bevel=0.012), M["gunmetal"])
    p.add(box(0.07, 0.17, 0.05, at(0, 0.37, -0.128), bevel=0.01), M["gunmetal"])
    p.add(cyl(0.033, 0.033, 0.008, at(0, 0.395, -0.15, rx=math.pi / 2), segs=28, bevel=0.002), M["steel"])
    p.add(cyl(0.024, 0.024, 0.012, at(0, 0.395, -0.154, rx=math.pi / 2), segs=28, bevel=0.002), M["accent"])
    p.add(box(0.2, 0.1, 0.04, at(0, 0.21, -0.117), bevel=0.012, taper=(1.2, 1.0)), M["plate"])
    p.add(lathe(ribbed(0.52, 0.6, 0.086, 0.076, pitch=0.012, depth=0.004), at(0, 0, -0.01), 24), M["rubber"])
    p.add(cyl(0.122, 0.106, 0.036, at(0, 0.528, -0.005, s=(1, 1, 0.86)), segs=36, bevel=0.006, bsegs=2), M["steel"])
    p.add(box(0.34, 0.26, 0.05, at(0, 0.38, 0.112), bevel=0.02, segs=3), M["plate"])
    # power pack: housing, two glowing cells in cages, vent grille, antenna
    p.add(box(0.3, 0.36, 0.11, at(0, 0.33, 0.186), bevel=0.03, segs=3, taper=(0.92, 1.0)), M["gunmetal"])
    for s in (-1, 1):
        p.add(box(0.012, 0.28, 0.085, at(s * 0.148, 0.33, 0.188), bevel=0.004), M["plate"])
    for s in (-1, 1):
        x = s * 0.09
        p.add(cyl(0.022, 0.022, 0.25, at(x, 0.33, 0.256), segs=18, bevel=0.003), M["cell"])
        for yy in (0.2, 0.46):
            p.add(cyl(0.029, 0.029, 0.026, at(x, yy, 0.256), segs=18, bevel=0.003), M["steel"])
        for a in (0.0, 2.1, -2.1):
            p.add(box(0.005, 0.24, 0.005, at(x + 0.027 * math.sin(a), 0.33, 0.256 + 0.027 * math.cos(a)), bevel=0.0015), M["dark"])
    for k in range(7):
        p.add(box(0.075, 0.009, 0.012, at(0, 0.21 + k * 0.03, 0.243), bevel=0.002), M["dark"])
    p.add(box(0.06, 0.03, 0.06, at(0.1, 0.52, 0.2), bevel=0.008), M["housing"])
    p.add(cyl(0.004, 0.0025, 0.17, at(0.1, 0.62, 0.2), segs=8, bevel=0.0), M["dark"])
    p.add(sphere(0.007, at(0.1, 0.71, 0.2), 10, 6), M["amber"])
    return p.build("tp_torso", 0.1)


def _dome(radius, center=0.1):
    return lambda y: math.sqrt(max(radius * radius - (y - center) ** 2, 1e-6))


def tp_head():
    p = Part()
    p.add(sphere(0.165, at(0, 0.1, 0.01, s=(1.0, 1.0, 1.06)), 36, 22), M["plate"])
    p.add(shell(_dome(0.181), 0.035, 0.168, rad(128), rad(232), 0.012, at(), 26, 8, 0.004), M["visor"])
    p.add(shell(_dome(0.186), 0.163, 0.184, rad(121), rad(239), 0.016, at(), 26, 2, 0.004), M["gunmetal"])
    p.add(shell(_dome(0.1875), 0.169, 0.176, rad(132), rad(228), 0.003, at(), 22, 1, 0.0008), M["accent"])
    for a0, a1 in ((121, 129), (231, 239)):
        p.add(shell(_dome(0.185), 0.03, 0.17, rad(a0), rad(a1), 0.016, at(), 3, 8, 0.004), M["gunmetal"])
    p.add(shell(_dome(0.174), -0.02, 0.07, rad(-40), rad(40), 0.012, at(), 10, 4, 0.004), M["gunmetal"])
    crest = at(0, 0.1, 0.005, rz=math.pi / 2)  # shells around X: 0 = back, 90 = top, 180 = front
    p.add(shell(0.181, -0.024, 0.024, rad(15), rad(150), 0.014, crest, 20, 2, 0.004), M["gunmetal"])
    p.add(shell(0.1825, -0.004, 0.004, rad(35), rad(140), 0.003, crest, 18, 1, 0.0008), M["accent"])
    for s in (-1, 1):
        ear = at(s * 0.168, 0.085, 0.01, rz=-s * math.pi / 2)
        p.add(cyl(0.052, 0.046, 0.032, ear, segs=28, bevel=0.004, bsegs=2), M["gunmetal"])
        p.add(cyl(0.036, 0.036, 0.006, ear @ at(0, 0.017, 0), segs=28, bevel=0.0012), M["accent"])
        p.add(cyl(0.028, 0.028, 0.008, ear @ at(0, 0.018, 0), segs=24, bevel=0.0015), M["dark"])
    p.add(box(0.032, 0.024, 0.045, at(0.172, 0.165, -0.055), bevel=0.006), M["housing"])
    p.add(cyl(0.009, 0.009, 0.006, at(0.172, 0.165, -0.079, rx=math.pi / 2), segs=14), M["lamp"])
    p.add(shell(_dome(0.178), -0.04, 0.038, rad(124), rad(236), 0.018, at(), 22, 4, 0.004), M["gunmetal"])
    for k in range(3):
        p.add(box(0.034, 0.006, 0.01, at(0, 0.018 - k * 0.016, -0.176, rx=-0.3), bevel=0.002), M["dark"])
    p.add(lathe(ribbed(-0.06, 0.0, 0.092, 0.084, pitch=0.012, depth=0.004), at(), 24), M["rubber"])
    return p.build("tp_head", 0.08)


NOZZLES = [(-0.12, 0.1, 0.33), (0.12, 0.1, 0.33)]  # jet exits (spine frame; RemoteAvatar.ts lights flames there)


def tp_jetpack():
    """The J-4 worn over the power pack (spine frame, like tp_torso): a plate carrier, two fuel-cell thrusters with
    flared nozzles pointing down, glowing rings and a pair of shoulder clamps."""
    p = Part()
    p.add(box(0.2, 0.36, 0.05, at(0, 0.34, 0.31), bevel=0.015, segs=2), M["gunmetal"])
    p.add(box(0.16, 0.22, 0.03, at(0, 0.36, 0.345), bevel=0.01), M["plate"])
    for k in range(4):
        p.add(box(0.1, 0.008, 0.01, at(0, 0.28 + k * 0.035, 0.362), bevel=0.002), M["dark"])
    for x, y, z in NOZZLES:
        p.add(cyl(0.055, 0.055, 0.32, at(x, 0.34, z), segs=20, bevel=0.012), M["plate"])
        p.add(sphere(0.055, at(x, 0.5, z, s=(1, 0.6, 1)), 18, 8), M["plate"])
        for yy in (0.24, 0.42):
            p.add(cyl(0.058, 0.058, 0.014, at(x, yy, z), segs=20, bevel=0.002), M["gunmetal"])
        p.add(cyl(0.057, 0.057, 0.01, at(x, 0.31, z), segs=20, bevel=0.0), M["accent"])
        p.add(lathe([(0.05, y), (0.036, y + 0.05), (0.03, 0.19)], at(x, 0, z), 18), M["steel"])
        p.add(cyl(0.04, 0.04, 0.006, at(x, y + 0.012, z), segs=18, bevel=0.0), M["amber"])
    for s in (-1, 1):  # clamps over the shoulders and the side struts
        p.add(box(0.05, 0.03, 0.14, at(s * 0.1, 0.53, 0.25), bevel=0.008), M["gunmetal"])
        p.add(box(0.03, 0.26, 0.03, at(s * 0.16, 0.34, 0.3), bevel=0.006), M["steel"])
    return p.build("tp_jetpack", 0.08)


def build_all():
    return [tp_pelvis(), tp_torso(), tp_head(), tp_jetpack()]
