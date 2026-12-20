"""EQ1–5. Joint-local frames in millimetres. Forward is -Z."""

from math import pi
from kit import at, sphere, mat, M
from tailor import Gear, S, Q, dome, pose, bone, trim, ink, graph, cloth, steel, gold, ice, stripe, rubber


def tp_head():
    p = Gear()
    p.add(sphere(0.164, pose(0, 101, 9, s=(1, 1, 1.052)), 36, 22), bone)
    p.wrap(ink, dome(178, 106), 17, 165, 116, 244, 17, 2, n=36)
    p.wrap(mat("#08182e", rough=0.095, metal=0.56), dome(182, 106), 24, 150, 121, 239, 9, 2, n=40)
    p.wrap(bone, dome(183, 103), 171, 66, 132, 228, 24, 3, n=28)
    p.wrap(trim, dome(182, 103), 172, 6, 132, 228, 7, 1)
    crest = pose(0, 94, 7, rz=Q)
    p.wrap(ink, 170, -43, 86, 52, 132, 9, 2, crest)
    p.wrap(graph, 172, -32, 64, 59, 127, 7, 1, crest)
    for s in S:
        p.wrap(stripe, dome(171, 102), 162, 24, 84 * s - 37, 84 * s + 37, 8, 1)
        ear = pose(s * 157, 87, 0, ry=s * Q)
        for m, r, z, h in [
            (ink, 68, 0, 28),
            (bone, 63, 12, 25),
            (graph, 47, 24, 12),
            (ice, 39, 29, 4),
            (ink, 36, 31, 5),
            (graph, 31, 33, 3),
        ]:
            p.c(m, 0, 0, z, r, h, n=32, f=ear, rx=Q)
        side = pose(s * 145, 174, -61, ry=s * 1.97, rz=-s * 0.19)
        p.ticks(side, 0, 0, 1.4)
        brow = pose(s * 93, 186, -135, ry=pi - s * 0.63)
        p.bolt(brow, 0, 0, 4)
        cheek = pose(s * 93, 22, -131, ry=pi - s * 0.7, rz=-s * 0.28)
        p.face(graph, cheek, 137, 53, 32, 14, 3)
        p.face(bone, cheek @ pose(0, 0, 4), 132, 46, 22, 12, 3)
        p.face(ink, cheek @ pose(0, 0, 6), 84, 19, 4, 5)
        p.b(ice, 0, 0, 7, 68, 7, 2, 1, cheek)
        p.bolt(cheek @ pose(0, 0, 5), -s * 52, 0, 3)
        p.b(bone, s * 51, 9, -150, 33, 49, 26, 6, ry=-s * 0.32)
    p.wrap(graph, dome(174, 100), -29, 53, 124, 236, 18, 2)
    chin = pose(0, 4, -168, ry=pi)
    p.face(bone, chin, 87, 69, 38, 19, 4)
    p.face(steel, chin @ pose(0, 0, 4), 58, 44, 10, 9, 3)
    for i in [-1, 0, 1]:
        p.b(ink, 0, i * 11, 5, 43, 7, 4, 1, chin)
    p.spin(rubber, [(85, -59), (99, -52), (93, -40), (97, -31), (92, -20), (94, -8)])
    p.c(graph, 0, -51, 0, 101, 15)
    p.b(gold, 0, -51, -101, 32, 10, 6)
    return p.build("tp_head", 0.055, rays=10)


def tp_torso():
    p = Gear()
    p.b(cloth, 0, 263, 0, 332, 566, 206, 68, taper=(1.19, 1.08))
    for i in range(5):
        p.b(rubber, 0, 33 + 48 * i, -93, 235, 54, 67, 21)
    p.b(bone, 0, 474, -45, 357, 95, 158, 30)
    for y in [20, 57, 99]:
        p.c(graph, 0, y, 0, 168, 19, s=(1, 1, 0.69))
    for s in S:
        p.b(bone, s * 159, 345, -80, 70, 169, 123, 20, rz=-s * 0.22)
    p.b(graph, 0, 373, -104, 325, 193, 68, 24)
    for s in S:
        p.b(graph, s * 123, 126, -98, 23, 244, 46, 9, rz=-s * 0.099)
        p.b(bone, s * 150, 297, -54, 104, 57, 127, 12, rz=-s * 0.48)
        f = pose(s * 89, 372, -149, ry=pi - s * 0.185)
        pts = [(-68, -77), (-82, 34), (-54, 83), (57, 96), (80, 68), (80, -60), (61, -84), (-43, -91)]
        points = [(x * s, y) for x, y in pts]
        p.panel(ink, f, points, 39, 5)
        p.panel(bone, f @ pose(0, 0, 5), [(x * 0.94, y * 0.944) for x, y in points], 27, 5)
        for x, y in [(-52, 44), (58, 57), (51, -62), (-43, -61)]:
            p.bolt(f @ pose(0, 0, 6), x * s, y, 5)
        if s < 0:
            p.panel(
                stripe,
                f @ pose(0, 0, 6),
                [(-59, -39), (-37, -10), (56, 21), (56, 1), (-23, -24), (-38, -51)],
                2,
                0.3,
            )
            p.ticks(f @ pose(0, 0, 6), 6, -46, 2.4)
        p.b(rubber, s * 138, 529, 2, 62, 47, 249, 13)
        strap = pose(s * 139, 492, -118, rx=0.76)
        p.b(ink, 0, 0, 0, 62, 117, 25, 6, strap)
        p.b(steel, 0, 0, -12, 49, 54, 13, 4, strap)
        p.b(cloth, 0, 0, -19, 36, 39, 6, 1, strap)
        p.b(gold, 0, -8, -22, 27, 9, 4, 1, strap)
        p.disk(pose(s * 189, 463, 0, ry=s * Q), 67)
    p.b(ink, 0, 485, -122, 89, 29, 29, 6)
    p.b(bone, 0, 506, -93, 107, 14, 55, 5)
    p.b(ice, 0, 485, -138, 58, 8, 4)
    p.spin(cloth, [(108, 519), (116, 540), (105, 573), (107, 594), (95, 606)])
    p.c(graph, 0, 542, 0, 121, 17, 116)
    p.b(graph, 0, 362, 176, 298, 361, 144, 31)
    p.b(bone, 0, 512, 187, 298, 87, 150, 15)
    for s in S:
        p.b(ink, s * 96, 369, 247, 57, 327, 43, 11)
        p.b(stripe, s * 96, 389, 269, 29, 236, 6)
        p.b(ice, s * 96, 464, 273, 7, 64, 3)
        p.b(gold, s * 96, 246, 272, 26, 12, 5)
    for j in range(8):
        p.b(ink, 0, 267 + j * 24, 248, 99, 13, 13, 3)
    return p.build("tp_torso", 0.078, rays=10)


def tp_pelvis():
    p = Gear()
    p.b(cloth, 0, -11, 0, 304, 168, 212, 49)
    p.c(rubber, 0, 32, 0, 166, 63, n=32, s=(1, 1, 0.727))
    f = pose(0, 32, -132, ry=pi)
    p.face(steel, f, 112, 62, 29, 9, 3)
    p.face(bone, f @ pose(0, 0, 3), 79, 58, 11, 7)
    p.face(gold, f @ pose(0, -6, 9), 58, 24, 9, 6)
    for s in S:
        p.b(steel, s * 64, 32, -112, 17, 60, 25, 3)
        p.wrap(bone, 168, -79, 83, s * 84 - 29, s * 84 + 29, 15, 2)
        p.wrap(stripe, 170, -58, 16, s * 84 - 25, s * 84 + 25, 4, 1)
        f = pose(s * 119, 2, -134, ry=pi - s * 0.35)
        p.b(cloth, 0, 0, -14, 82, 117, 58, 12, f)
        p.face(graph, f @ pose(0, 27, 19), 86, 64, 19, 10, 4)
        p.b(ink, 0, -11, 19, 35, 29, 9, 3, f)
        p.b(gold, 0, -15, 24, 25, 12, 5, 1, f)
        p.bolt(f @ pose(0, 0, 20), 26, 34, 3)
        p.b(ink, 0, 3, 20, 59, 4, 4, 1, f)
        p.b(graph, s * 81, 1, 116, 104, 93, 49, 9)
    return p.build("tp_pelvis", 0.055, rays=10)


NOZZLES = [(-0.12, 0.1, 0.33), (0.12, 0.1, 0.33)]


def tp_jetpack():
    p = Gear()
    p.b(graph, 0, 337, 302, 201, 363, 65, 21)
    p.b(ink, 0, 339, 346, 107, 307, 23, 11)
    for i in range(5):
        p.b(graph, 0, 298 + i * 24, 362, 73, 11, 19, 3)
    p.b(ice, 0, 451, 363, 61, 7, 4)
    p.b(bone, 0, 215, 358, 88, 85, 24, 9)
    p.b(gold, 0, 221, 374, 45, 17, 10, 2)
    for x, y, z in NOZZLES:
        f = at(x, 0, z)
        p.spin(bone, [(49, 188), (59, 209), (59, 454), (52, 489), (31, 518), (14, 525)], f)
        p.c(stripe, 0, 347, 0, 60, 43, f=f)
        for h in [232, 270, 427]:
            p.c(graph, 0, h, 0, 62, 16, f=f)
            p.c(steel, 0, h, 0, 63, 9, f=f)
        p.b(graph, 0, 459, 44, 73, 71, 34, 11, f, rx=-0.15)
        for j in range(3):
            p.b(ink, 0, 444 + j * 14, 61, 57, 8, 6, 1, f)
        p.spin(graph, [(53, 100), (51, 114), (41, 152), (48, 174), (48, 205)], f)
        p.c(M["copper"], 0, 108, 0, 54, 6, f=f)
        p.c(ink, 0, 101, 0, 47, 3, f=f)
        p.c(M["amber"], 0, 100, 0, 32, 2, f=f)
        p.b(steel, 0, 518, -72, 43, 36, 143, 6, f)
        p.ticks(f @ pose(0, 389, 60), 0, 0, 1.4)
    return p.build("tp_jetpack", 0.056, rays=10)


def build_all():
    return [tp_pelvis(), tp_torso(), tp_head(), tp_jetpack()]
