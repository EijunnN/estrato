"""EQ12–16. Local +Y follows the arm. Only the left wrist carries the display."""

import math
from kit import M, at, box, cyl, frame, lathe, rad, ribbed, screen_mesh, shell, skin, surf
from mathutils import Vector
from tailor import Gear, S, Q, pose, bone, ink, graph, cloth, steel, gold, ice, stripe, rubber


def fp_upper():
    p = Gear()
    p.add(lathe(ribbed(0, 0.29, 0.054, 0.05), at(), 20), cloth)
    p.wrap(ink, lambda y: 0.064 - 1.6 * max(0, 0.086 - y) ** 2, 16, 148, -38, 155, 11, 2)
    p.spin(cloth, [(50, 1), (57, 14), (59, 36), (60, 66)])
    p.wrap(bone, lambda y: 0.067 - 1.6 * max(0, 0.086 - y) ** 2, 22, 135, -34, 149, 10, 3)
    p.wrap(stripe, 68, 108, 23, -34, 149, 3, 0.4)
    p.disk(pose(62, 125, 0, ry=Q), 21)
    for a in [-22, 61, 126]:
        p.bolt(surf(rad(a), 0.045, 0.0645), 0, 0, 3)
    p.ticks(surf(rad(46), 0.098, 0.067), 0, 0, 1.3)
    for y in [168, 207]:
        p.wrap(bone, 61, y, 35, 3, 111, 8, 2)
    p.wrap(graph, 56, 210, 22, 141, 356, 6)
    p.c(steel, 0, 161, 65, 6, 36, rz=Q)
    p.band(0, 170, 61, 16, 8, gold)
    p.c(rubber, 0, 246, 0, 56, 19)
    p.band(74, 246, 57, 23, 22, steel)
    p.band(74, 246, 59, 9, 16, gold)
    p.add(lathe(ribbed(0.262, 0.335, 0.05, 0.047, pitch=0.009, depth=0.004), at(), 20), rubber)
    return p.build("fp_upper", 0.05)


def fp_fore():
    p = Gear()
    p.add(lathe(ribbed(-0.012, 0.275, 0.048, 0.041), at(), 20), cloth)
    p.add(lathe(ribbed(0.003, 0.062, 0.049, 0.048, pitch=0.012, depth=0.004), at(), 22), ink)
    p.wrap(graph, 53, 51, 195, -67, 67, 9, 1)
    p.face(rubber, pose(0, 148, 54), 52, 172, 12, 10, 2)
    for y in [78, 220]:
        p.c(steel, 0, y, 55, 6, 3, rx=Q)
        p.b(ink, 0, y, 56.6, 8, 2, 1, 0.2, rz=0.55)
    for s in S:
        f = surf(s * 0.72, 0.148, 0.055)
        pts = [(-15, -97), (7, -97), (16, -73), (16, 69), (5, 94), (-15, 94), (-20, 55), (-20, -59)]
        p.panel(bone, f, [(s * x, y) for x, y in pts], 10, 2)
        p.b(stripe, 3 * s, 0, 0, 6, 151, 1, 0.3, f)
        for y in [-71, 67]:
            p.bolt(f, -9 * s, y, 2.6)
    p.ticks(surf(0.705, 0.061, 0.055), 0, 0)
    p.c(rubber, 0, 255, 0, 49, 26)
    p.c(steel, 0, 264, 0, 50, 8)
    p.band(0, 252, 50, 17, 9, gold)
    p.add(lathe(ribbed(0.269, 0.296, 0.045, 0.043, pitch=0.007, depth=0.002), at(), 22), rubber)
    return p.build("fp_fore", 0.05)


def fp_device():
    p = Gear()
    p.wrap(graph, 62, 88, 149, -43, 43, 10, 1)
    for y in [103, 222]:
        p.wrap(steel, 58, y, 10, -66, 66, 8, 1)
    p.face(ink, pose(0, 163, 75), 82, 158, 24, 14, 4)
    p.face(bone, pose(0, 163, 82), 80, 152, 14, 14, 3)
    p.face(graph, pose(0, 167, 84), 60, 100, 6, 5)
    for s in S:
        x = s * 34
        p.face(bone, pose(x, 166, 88), 12, 114, 10, 4)
        p.b(ink, x, 171, 88, 5, 71, 2)
        p.b(ice, x, 171, 89, 2, 64, 1, 0.3)
        p.bolt(pose(x * 0.73, 101, 82), 0, 0, 3)
        p.c(steel, s * 20, 232, 82, 8, 9, rz=Q)
        p.b(graph, s * 30, 167, 84, 5, 97, 5, 1)
    p.ticks(pose(0, 112, 82), -7, 0)
    p.b(ink, 0, 94, 83, 29, 12, 5, 2)
    p.b(gold, 0, 93, 86, 16, 6, 3)
    head = pose(0, 234, 83, rx=1.05)
    for m, r, y, h in [
        (ink, 16, 0, 26),
        (steel, 13, 13, 4),
        (graph, 11, 15, 3),
        (ice, 9, 17, 2),
        (M["lens"], 7, 18, 3),
    ]:
        p.c(m, 0, y, 0, r, h, n=28, f=head)
    p.b(ink, 0, 221, 90, 35, 10, 8)
    p.b(ice, 0, 221, 94, 19, 2, 1, 0.3)
    for y in [136, 158, 180]:
        p.face(ink, pose(-41, y, 80, ry=-0.66), 13, 18, 11, 3)
    dial = pose(32, 106, 85, ry=0.41)
    p.disk(dial, 14)
    for i in range(20):
        p.b(steel, 0, 12, 4, 2, 2, 6, 0.5, dial @ pose(rz=i * math.pi / 10))
    for m, z, r in [(ice, 8, 9), (graph, 9, 8)]:
        p.c(m, 0, 0, z, r, 1.2, f=dial, rx=Q)
    return p.build("fp_device", 0.03)


def fp_screen():
    return screen_mesh("fp_screen", 0.052, 0.09, (0, 0.167, 0.0878), curve=0.12, cols=12, rows=12)


FINGERS = (  # (height along the handle, thickness, last angle of the curl)
    (0.036, 1.0, -235),
    (0.012, 1.04, -240),
    (-0.012, 0.98, -235),
    (-0.034, 0.86, -215),
)


def _finger(p, y, k, end, R=0.031):
    p.b(bone, 31, y * 1000, -36, 20, 18 * k, 6, 2, ry=-0.14)
    pts = [Vector((0.05, y, -0.022))]
    angles = list(range(-60, end - 1, -25))
    pts += [Vector((R * math.cos(rad(d)), y, R * math.sin(rad(d)))) for d in angles]
    n = len(pts)
    p.add(skin(pts, [(0.0112 - 0.0026 * i / (n - 1)) * k for i in range(n)], subsurf=2), M["glove"])
    for d, size in ((-102, 0.017), (-152, 0.014), (-76, 0.013)):  # armored phalanges
        a = rad(d)
        out = Vector((math.cos(a), 0, math.sin(a)))
        tangent = Vector((-math.sin(a), 0, math.cos(a)))
        p.add(
            box(
                size,
                0.0165 * k,
                0.005,
                frame(Vector((0, y, 0)) + out * (R + 0.0098 * k), tangent, (0, 1, 0)),
                bevel=0.0018,
            ),
            bone if d == -76 else graph,
        )


def fp_hand():
    p = Gear()
    p.add(box(0.04, 0.098, 0.082, at(0.043, 0.0, 0.014), bevel=0.014, segs=3), M["glove"])
    p.add(box(0.011, 0.088, 0.06, at(0.066, 0.002, 0.016), bevel=0.0045, segs=2, taper=(1.0, 0.85)), bone)
    dorsal = pose(72, 0, 16, ry=Q)
    p.b(stripe, -9, 0, 0, 12, 63, 2, 0.4, dorsal)
    p.ticks(dorsal, 5, 24)
    for y in [-36, 36]:
        p.bolt(dorsal, 8, y, 2.5)
    p.b(gold, 94, -8, 69, 6, 16, 10)
    for y, k, _end in FINGERS:
        p.add(box(0.022, 0.018 * k, 0.024, at(0.057, y, -0.025), bevel=0.004), M["gunmetal"])  # knuckle guards
    for y, k, end in FINGERS:
        _finger(p, y, k, end)
    thumb = [Vector((0.046, 0.026, 0.044)), Vector((0.03, 0.046, 0.042))]
    thumb += [Vector((0.033 * math.cos(rad(d)), 0.052, 0.033 * math.sin(rad(d)))) for d in (62, 92, 122, 150, 172)]
    p.add(skin(thumb, [0.0135, 0.0128, 0.0122, 0.0115, 0.0108, 0.0101, 0.0095], subsurf=2), M["glove"])
    a = rad(105)
    p.add(
        box(
            0.016,
            0.017,
            0.005,
            frame(
                Vector((0.0435 * math.cos(a), 0.052, 0.0435 * math.sin(a))),
                (-math.sin(a), 0, math.cos(a)),
                (0, 1, 0),
            ),
            bevel=0.0018,
        ),
        M["gunmetal"],
    )
    cuff = at(0.045, -0.01, 0.068, rx=math.pi / 2)  # local +Y runs up the forearm
    p.add(lathe(ribbed(-0.03, 0.032, 0.04, 0.043, pitch=0.008, depth=0.002), cuff, 20), M["rubber"])
    p.add(
        cyl(0.0405, 0.0405, 0.004, cuff @ at(0, 0.024, 0), segs=20, bevel=0.0), M["fabric"]
    )  # closes the cuff (seen when only gloves show)
    p.add(shell(lambda y: 0.047 + 0.12 * (y + 0.028), -0.028, 0.018, rad(35), rad(145), 0.005, cuff, 14, 3), bone)
    return p.build("fp_hand", 0.035)


def build_all():
    return [fp_upper(), fp_fore(), fp_device(), fp_screen(), fp_hand()]
