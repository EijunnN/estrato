"""First-person rig pieces, each in the local frame the game's arm IK drives.

Arm segments run along +Y (shoulder -> elbow, elbow -> wrist) with +Z on top of the
arm and +X on the outer side of the RIGHT arm; the game mirrors them for the left.
The hand grips a handle running along Y through its origin: back of the hand at +X,
knuckles toward -Z, forearm toward +Z. The wrist device is authored for the left
forearm (outer side -X) and is never mirrored.
"""

import math

from kit import M, Part, at, box, cyl, frame, lathe, rad, ribbed, screen_mesh, shell, skin, surf
from mathutils import Vector

UPPER_LEN = 0.31
FORE_LEN = 0.29


def fp_upper():
    p = Part()
    p.add(lathe(ribbed(0.0, 0.29, 0.054, 0.05), at(), 20), M["fabric"])
    p.add(shell(0.062, 0.02, 0.16, rad(-35), rad(150), 0.008, at(), 18, 5), M["plate"])
    p.add(shell(0.06, 0.168, 0.235, rad(-15), rad(130), 0.007, at(), 16, 3), M["plate"])
    p.add(box(0.005, 0.12, 0.003, surf(rad(55), 0.09, 0.0705), bevel=0.001, segs=1), M["accent"])
    p.add(cyl(0.057, 0.057, 0.014, at(0, 0.252, 0), segs=22, bevel=0.002), M["rubber"])
    p.add(box(0.014, 0.018, 0.008, surf(rad(70), 0.252, 0.058)), M["steel"])
    p.add(lathe(ribbed(0.262, 0.335, 0.05, 0.047, pitch=0.009, depth=0.004), at(), 18), M["rubber"])
    return p.build("fp_upper", 0.05)


def fp_fore():
    p = Part()
    r = lambda y: 0.0535 - 0.022 * y  # noqa: E731 - vambrace tapers toward the wrist
    p.add(lathe(ribbed(-0.012, 0.275, 0.048, 0.041), at(), 20), M["fabric"])
    p.add(shell(r, 0.034, 0.146, rad(-75), rad(165), 0.007, at(), 22, 5), M["plate"])
    p.add(shell(r, 0.153, 0.25, rad(-60), rad(150), 0.007, at(), 22, 5), M["plate"])
    for y0, y1 in ((0.046, 0.136), (0.165, 0.238)):
        y = (y0 + y1) / 2
        p.add(box(0.0045, y1 - y0, 0.003, surf(rad(52), y, r(y) + 0.0005), bevel=0.001, segs=1), M["accent"])
    for k in range(3):
        y = 0.058 + k * 0.013
        p.add(box(0.017, 0.0055, 0.004, surf(rad(112), y, r(y)), bevel=0.0015, segs=1), M["dark"])
    for a, y in ((-62, 0.044), (152, 0.044), (-48, 0.24), (138, 0.24)):
        p.add(cyl(0.0034, 0.0034, 0.003, surf(rad(a), y, r(y) + 0.001) @ at(rx=math.pi / 2), segs=8, bevel=0.0008), M["steel"])
    p.add(shell(0.0475, 0.11, 0.128, rad(160), rad(300), 0.004, at(), 12, 1, 0.0012), M["rubber"])
    p.add(box(0.013, 0.022, 0.006, surf(rad(230), 0.119, 0.049)), M["steel"])
    p.add(cyl(0.0495, 0.0475, 0.012, at(0, 0.258, 0), segs=24, bevel=0.0015), M["steel"])
    p.add(lathe(ribbed(0.264, 0.296, 0.045, 0.043, pitch=0.007, depth=0.002), at(), 22), M["rubber"])
    return p.build("fp_fore", 0.05)


def fp_device():
    """Wrist computer ('the RIG'): housing, curved display, hologram projector, controls."""
    p = Part()
    p.add(shell(0.0615, 0.078, 0.246, rad(-46), rad(46), 0.006, at(), 14, 6), M["gunmetal"])
    p.add(box(0.074, 0.15, 0.018, at(0, 0.163, 0.0755), bevel=0.005, segs=3, taper=(0.9, 1.0)), M["housing"])
    p.add(box(0.06, 0.104, 0.004, at(0, 0.167, 0.0855), bevel=0.0015, segs=1), M["glossy"])
    for s in (-1, 1):
        p.add(box(0.006, 0.13, 0.009, at(s * 0.0345, 0.163, 0.0835), bevel=0.002), M["gunmetal"])
        p.add(box(0.0016, 0.11, 0.0035, at(s * 0.0378, 0.163, 0.0838), bevel=0.0005, segs=1), M["cyan"])
    head = at(0, 0.236, 0.08, rx=0.6)  # projector, tilted up toward the hand
    p.add(cyl(0.016, 0.0135, 0.024, head, segs=22, bevel=0.002), M["gunmetal"])
    p.add(cyl(0.0125, 0.0125, 0.004, head @ at(0, 0.013, 0), segs=22, bevel=0.0008), M["cyan"])
    p.add(cyl(0.0085, 0.0055, 0.006, head @ at(0, 0.015, 0), segs=16, bevel=0.001), M["lens"])
    for s in (-1, 1):
        p.add(box(0.004, 0.028, 0.016, head @ at(s * 0.0185, -0.003, 0), bevel=0.0015), M["gunmetal"])
    for k in range(3):
        p.add(cyl(0.0042, 0.0036, 0.006, at(-0.037, 0.124 + k * 0.017, 0.077, rz=math.pi / 2), segs=12, bevel=0.001), M["rubber"])
    p.add(cyl(0.0098, 0.0098, 0.008, at(0.039, 0.108, 0.077, rz=-math.pi / 2), segs=24, bevel=0.0012), M["steel"])
    p.add(cyl(0.004, 0.004, 0.003, at(0.0445, 0.108, 0.077, rz=-math.pi / 2), segs=12, bevel=0.0005), M["accent"])
    for k, name in enumerate(("amber", "cyan", "accent")):
        p.add(box(0.006, 0.0032, 0.0022, at(-0.014 + k * 0.014, 0.0935, 0.0848), bevel=0.0006, segs=1), M[name])
    p.add(cyl(0.0088, 0.0088, 0.1, at(-0.05, 0.16, 0.06), segs=14, bevel=0.002), M["gunmetal"])
    p.add(box(0.003, 0.07, 0.0065, at(-0.0585, 0.16, 0.06), bevel=0.001, segs=1), M["cell"])
    for yy in (0.11, 0.21):
        p.add(cyl(0.0098, 0.0098, 0.006, at(-0.05, yy, 0.06), segs=14, bevel=0.001), M["steel"])
    for sx in (-1, 1):
        for sy in (-1, 1):
            p.add(cyl(0.0022, 0.0022, 0.0015, at(sx * 0.026, 0.167 + sy * 0.048, 0.0878), segs=8, bevel=0.0), M["steel"])
    return p.build("fp_device", 0.03)


def fp_screen():
    return screen_mesh("fp_screen", 0.052, 0.09, (0.0, 0.167, 0.0878))


FINGERS = (  # (height along the handle, thickness, last angle of the curl)
    (0.036, 1.0, -235),
    (0.012, 1.04, -240),
    (-0.012, 0.98, -235),
    (-0.034, 0.86, -215),
)


def _finger(p, y, k, end, R=0.031):
    pts = [Vector((0.05, y, -0.022))]
    angles = list(range(-60, end - 1, -25))
    pts += [Vector((R * math.cos(rad(d)), y, R * math.sin(rad(d)))) for d in angles]
    n = len(pts)
    p.add(skin(pts, [(0.0112 - 0.0026 * i / (n - 1)) * k for i in range(n)], subsurf=2), M["glove"])
    for d, size in ((-102, 0.017), (-152, 0.014)):  # armored phalanges
        a = rad(d)
        out = Vector((math.cos(a), 0, math.sin(a)))
        tangent = Vector((-math.sin(a), 0, math.cos(a)))
        p.add(box(size, 0.0165 * k, 0.005, frame(out * (R + 0.0098 * k), tangent, (0, 1, 0)), bevel=0.0018), M["gunmetal"])


def fp_hand():
    p = Part()
    p.add(box(0.04, 0.098, 0.082, at(0.043, 0.0, 0.014), bevel=0.014, segs=3), M["glove"])
    p.add(box(0.011, 0.088, 0.06, at(0.066, 0.002, 0.016), bevel=0.0045, segs=2, taper=(1.0, 0.85)), M["plate"])
    p.add(box(0.006, 0.05, 0.028, at(0.073, 0.0, 0.03), bevel=0.002), M["gunmetal"])
    p.add(box(0.002, 0.032, 0.003, at(0.0765, 0.0, 0.03), bevel=0.0006, segs=1), M["accent"])
    for y, k, _end in FINGERS:
        p.add(box(0.016, 0.018 * k, 0.014, at(0.058, y, -0.024), bevel=0.004), M["gunmetal"])  # knuckle guards
    for y, k, end in FINGERS:
        _finger(p, y, k, end)
    thumb = [Vector((0.046, 0.026, 0.044)), Vector((0.03, 0.046, 0.042))]
    thumb += [Vector((0.033 * math.cos(rad(d)), 0.052, 0.033 * math.sin(rad(d)))) for d in (62, 92, 122, 150, 172)]
    p.add(skin(thumb, [0.0135, 0.0128, 0.0122, 0.0115, 0.0108, 0.0101, 0.0095], subsurf=2), M["glove"])
    a = rad(105)
    p.add(box(0.016, 0.017, 0.005, frame(Vector((0.0435 * math.cos(a), 0.052, 0.0435 * math.sin(a))), (-math.sin(a), 0, math.cos(a)), (0, 1, 0)), bevel=0.0018), M["gunmetal"])
    cuff = at(0.045, -0.01, 0.068, rx=math.pi / 2)  # local +Y runs up the forearm
    p.add(lathe(ribbed(-0.03, 0.032, 0.04, 0.043, pitch=0.008, depth=0.002), cuff, 20), M["rubber"])
    p.add(cyl(0.0405, 0.0405, 0.004, cuff @ at(0, 0.024, 0), segs=20, bevel=0.0), M["fabric"])  # closes the cuff (seen when only gloves show)
    p.add(shell(lambda y: 0.047 + 0.12 * (y + 0.028), -0.028, 0.018, rad(35), rad(145), 0.005, cuff, 14, 3), M["plate"])
    return p.build("fp_hand", 0.035)


def build_all():
    return [fp_upper(), fp_fore(), fp_device(), fp_screen(), fp_hand()]
