"""Third-person limbs, hand, wrist device and pick.

Limbs hang along -Y from their pivots (shoulder, elbow, hip, knee) and are authored
for the RIGHT side (outer side +X, forward -Z); the game mirrors them for the left.
The fist is in elbow space around the pick handle (along Z at y = -0.33); the
device sits on the outer side of the LEFT forearm (-X) and is not mirrored.
"""

import math

from kit import M, Part, at, box, cyl, lathe, rad, ribbed, shell, sphere, surf


def _dome(radius, center):
    return lambda y: math.sqrt(max(radius * radius - (y - center) ** 2, 1e-6))


def tp_upperarm():
    p = Part()
    p.add(lathe(ribbed(-0.3, 0.0, 0.058, 0.064, pitch=0.014, depth=0.003), at(), 18), M["fabric"])
    p.add(shell(_dome(0.1, -0.01), -0.075, 0.07, rad(-10), rad(190), 0.01, at(), 20, 6, 0.004), M["plate"])
    p.add(shell(_dome(0.088, -0.07), -0.14, -0.06, rad(15), rad(165), 0.009, at(), 16, 3, 0.003), M["plate"])
    p.add(shell(_dome(0.1035, -0.01), -0.01, 0.0, rad(30), rad(150), 0.003, at(), 16, 1, 0.001), M["accent"])
    p.add(cyl(0.066, 0.066, 0.018, at(0, -0.21, 0), segs=20, bevel=0.002), M["rubber"])
    return p.build("tp_upperarm", 0.07)


def tp_forearm():
    p = Part()
    r = lambda y: 0.062 + 0.03 * y  # noqa: E731 - wider at the elbow (y = 0)
    p.add(lathe(ribbed(-0.28, 0.0, 0.046, 0.056, pitch=0.012, depth=0.0025), at(), 18), M["fabric"])
    p.add(sphere(0.06, at(0, -0.005, 0), 18, 10), M["rubber"])
    p.add(shell(r, -0.25, -0.045, rad(25), rad(215), 0.008, at(), 18, 4, 0.003), M["plate"])
    p.add(box(0.005, 0.17, 0.003, surf(rad(120), -0.145, r(-0.145) + 0.0005), bevel=0.001, segs=1), M["accent"])
    p.add(cyl(0.05, 0.05, 0.012, at(0, -0.255, 0), segs=20, bevel=0.0015), M["steel"])
    p.add(lathe(ribbed(-0.29, -0.262, 0.046, 0.048, pitch=0.008, depth=0.002), at(), 18), M["rubber"])
    return p.build("tp_forearm", 0.06)


def tp_device():
    p = Part()
    p.add(box(0.022, 0.105, 0.058, at(-0.058, -0.17, 0.0), bevel=0.006, segs=2), M["housing"])
    p.add(box(0.004, 0.075, 0.042, at(-0.0695, -0.17, 0.0), bevel=0.0012, segs=1), M["cyan"])
    p.add(cyl(0.011, 0.009, 0.016, at(-0.058, -0.228, -0.012), segs=14, bevel=0.0015), M["gunmetal"])
    p.add(cyl(0.007, 0.007, 0.004, at(-0.058, -0.237, -0.012), segs=14), M["lens"])
    return p.build("tp_device", 0.04)


def tp_hand():
    p = Part()
    p.add(box(0.07, 0.085, 0.09, at(0.008, -0.305, 0.0), bevel=0.022, segs=3), M["glove"])
    for k in range(4):
        z = -0.034 + k * 0.0225
        p.add(box(0.036, 0.03, 0.02, at(-0.028, -0.343, z), bevel=0.009, segs=2), M["glove"])
        p.add(box(0.012, 0.022, 0.018, at(0.04, -0.33, z), bevel=0.004), M["gunmetal"])
    p.add(box(0.012, 0.075, 0.075, at(0.045, -0.3, 0.0), bevel=0.005, taper=(1.0, 0.85)), M["plate"])
    p.add(box(0.03, 0.026, 0.05, at(-0.02, -0.31, -0.05, rx=0.4), bevel=0.011, segs=2), M["glove"])
    p.add(lathe(ribbed(-0.27, -0.24, 0.046, 0.05, pitch=0.008, depth=0.002), at(), 18), M["rubber"])
    return p.build("tp_hand", 0.04)


def tp_thigh():
    p = Part()
    p.add(lathe(ribbed(-0.45, 0.0, 0.074, 0.09, pitch=0.016, depth=0.003), at(), 20), M["fabric"])
    p.add(shell(lambda y: 0.095 + 0.03 * y, -0.36, -0.07, rad(125), rad(235), 0.011, at(), 14, 5, 0.004), M["plate"])
    p.add(box(0.045, 0.13, 0.095, at(0.095, -0.2, 0.0), bevel=0.014, segs=2), M["olive"])
    p.add(box(0.05, 0.035, 0.1, at(0.097, -0.13, 0.0), bevel=0.008), M["olive"])
    p.add(cyl(0.006, 0.006, 0.004, at(0.122, -0.135, 0.0, rz=-math.pi / 2), segs=10), M["steel"])
    p.add(cyl(0.088, 0.088, 0.018, at(0, -0.27, 0), segs=22, bevel=0.002), M["rubber"])
    p.add(shell(0.091, -0.39, -0.1, rad(-32), rad(32), 0.008, at(), 8, 5, 0.003), M["gunmetal"])
    return p.build("tp_thigh", 0.08)


def tp_shin():
    p = Part()
    p.add(sphere(0.07, at(0, 0.0, 0), 18, 10), M["rubber"])
    p.add(shell(_dome(0.088, 0.0), -0.06, 0.055, rad(135), rad(225), 0.012, at(), 12, 5, 0.004), M["plate"])
    p.add(cyl(0.022, 0.022, 0.012, at(0, 0.0, -0.093, rx=math.pi / 2), segs=18, bevel=0.002), M["gunmetal"])
    p.add(lathe(ribbed(-0.41, 0.0, 0.058, 0.07, pitch=0.014, depth=0.0025), at(), 18), M["fabric"])
    p.add(shell(lambda y: 0.075 + 0.025 * y, -0.37, -0.09, rad(122), rad(238), 0.01, at(), 14, 5, 0.004), M["plate"])
    p.add(box(0.005, 0.22, 0.003, surf(rad(180), -0.23, 0.0755 - 0.025 * 0.23), bevel=0.001, segs=1), M["accent"])
    p.add(shell(lambda y: 0.071 + 0.02 * y, -0.33, -0.07, rad(-38), rad(38), 0.008, at(), 8, 5, 0.003), M["gunmetal"])
    # boot
    p.add(box(0.135, 0.03, 0.285, at(0, -0.508, -0.045), bevel=0.01, segs=2), M["rubber"])
    for k in range(6):
        p.add(box(0.12, 0.012, 0.022, at(0, -0.527, 0.07 - k * 0.045), bevel=0.003), M["rubber"])
    p.add(box(0.122, 0.095, 0.25, at(0, -0.45, -0.035), bevel=0.035, segs=3, taper=(0.95, 0.9)), M["gunmetal"])
    p.add(box(0.118, 0.065, 0.085, at(0, -0.47, -0.145), bevel=0.025, segs=3), M["plate"])
    p.add(lathe(ribbed(-0.43, -0.37, 0.066, 0.064, pitch=0.012, depth=0.003), at(), 20), M["rubber"])
    p.add(box(0.05, 0.012, 0.004, at(0, -0.46, 0.0845), bevel=0.0012, segs=1), M["accent"])
    for k in range(2):
        p.add(box(0.126, 0.012, 0.03, at(0, -0.43 + k * 0.03, -0.06), bevel=0.003), M["steel"])
    return p.build("tp_shin", 0.08)


def tp_pick():
    """Pick in its own frame: handle along +Y, head at y 0.58 with the spike toward -Z."""
    p = Part()
    p.add(cyl(0.016, 0.018, 0.7, at(0, 0.25, 0), segs=12), M["housing"])
    p.add(lathe(ribbed(-0.08, 0.13, 0.021, 0.021, pitch=0.03, depth=0.003), at(), 12), M["rubber"])
    p.add(cyl(0.025, 0.023, 0.06, at(0, 0.52, 0), segs=14), M["gunmetal"])
    p.add(box(0.058, 0.08, 0.105, at(0, 0.58, 0), bevel=0.01), M["gunmetal"])
    p.add(cyl(0.022, 0.03, 0.12, at(0, 0.584, -0.11, rx=-math.pi / 2 - 0.08), segs=10), M["steel"])
    p.add(cyl(0.022, 0.0, 0.13, at(0, 0.57, -0.225, rx=-math.pi / 2 - 0.22), segs=10, bevel=0.0), M["steel"])
    p.add(cyl(0.034, 0.03, 0.08, at(0, 0.58, 0.09, rx=math.pi / 2), segs=16), M["steel"])
    for s in (-1, 1):
        p.add(box(0.004, 0.012, 0.075, at(s * 0.03, 0.598, 0), bevel=0.001, segs=1), M["accent"])
    return p.build("tp_pick", 0.05)


def build_all():
    return [tp_upperarm(), tp_forearm(), tp_device(), tp_hand(), tp_thigh(), tp_shin(), tp_pick()]
