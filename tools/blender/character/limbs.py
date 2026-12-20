"""External suit modules. Right limb meshes mirror across X; only the terminal is left-specific."""

from math import pi
from kit import M, at, sphere
from tailor import Gear, Q, dome, pose, bone, trim, ink, graph, cloth, steel, gold, ice, stripe, rubber


def tp_upperarm():
    p = Gear()
    p.spin(cloth, [(53, -300), (62, -267), (58, -232), (66, -169), (63, -94), (65, 0)])
    p.add(sphere(0.071, at(), 18, 10), cloth)
    p.wrap(ink, dome(101, -15), -109, 180, -6, 186, 15, 2)
    p.wrap(bone, dome(104, -15), -101, 171, 0, 180, 13, 3)
    p.ticks(pose(70, -48, -72, ry=2.37), 0, 0, 1.3)
    p.bolt(pose(78, 20, -59, ry=2.23), 0, 0, 3)
    p.wrap(stripe, dome(106, -15), -69, 38, 1, 179, 4, 1)
    p.c(ink, 0, -213, 0, 66, 29)
    f = pose(68, -153, 0, ry=Q)
    p.face(graph, f, 56, 120, 23, 10)
    p.face(bone, f @ pose(0, 0, 3), 37, 97, 11, 7)
    p.bolt(f @ pose(0, 0, 4), 0, 29, 4)
    p.b(gold, 70, -212, 0, 9, 23, 19)
    p.disk(pose(76, -68, -62, ry=2.24), 16)
    for i in range(3):
        p.c(graph, 0, -252 - 13 * i, 0, 60 - i, 6)
    return p.build("tp_upperarm", 0.052, rays=8)


def tp_forearm():
    p = Gear()
    p.spin(cloth, [(43, -290), (50, -233), (56, -111), (54, 0)])
    p.add(sphere(0.057, at(), 20, 12), rubber)
    r = lambda y: 0.064 + 0.034 * y
    p.wrap(bone, r, -244, 198, 28, 217, 9, 2)
    p.wrap(ink, lambda y: r(y) + 0.001, -235, 177, 49, 121, 6, 1)
    for h in [-90, -195]:
        p.bolt(pose(56 + h * 0.034, h, -31, ry=2.08), 0, 0, 3)
    p.wrap(graph, lambda y: r(y) + 0.002, -215, 142, 58, 118, 5, 1.2)
    p.wrap(stripe, lambda y: r(y) + 0.002, -219, 155, 128, 138, 3, 0.4)
    p.ticks(pose(35, -67, -54, ry=2.57), 0, 0, 1.3)
    p.disk(pose(53, -12, 0, ry=Q), 42)
    for y, m in [(-248, steel), (-261, ink), (-274, steel), (-285, rubber)]:
        p.c(m, 0, y, 0, 51, 11)
    p.b(gold, 44, -238, -26, 9, 12, 16, 2, ry=0.57)
    return p.build("tp_forearm", 0.044, rays=8)


def tp_device():
    p = Gear()
    f = pose(-72, -170, 0, ry=-Q)
    p.face(graph, f, 61, 125, 24, 9, 2)
    p.face(bone, f @ pose(0, 0, 0.2), 58, 119, 12, 8)
    p.face(ink, f @ pose(0, 0, 0.7), 53, 90, 4, 4, 0.4)
    p.face(M["visor"], f @ pose(0, 0, 0.9), 47, 83, 2, 4, 0.3)
    p.b(ice, 0, 52, 1, 19, 3, 2, 0.4, f)
    p.c(steel, 30, 38, -9, 10, 7, f=f, rz=Q)
    p.c(gold, 34, 38, -9, 7, 2, f=f, rz=Q)
    for y in [-16, 2, 20]:
        p.b(ink, -30, y, -8, 6, 14, 10, 2, f)
    p.ticks(f @ pose(0, -53, 0.6), -10, 0, 0.72)
    return p.build("tp_device", 0.024, rays=8)


def tp_hand():
    p = Gear()
    p.c(rubber, 0, -263, 0, 47, 37)
    p.c(graph, 0, -256, 0, 49, 11)
    p.b(cloth, 9, -302, 0, 66, 59, 86, 17)
    f = pose(46, -307, 0, ry=Q)
    p.face(bone, f, 88, 74, 14, 13, 3)
    p.b(stripe, 0, 9, 1, 77, 11, 3, 1, f)
    p.ticks(f @ pose(0, 9, 3), -21, 0, 0.82)
    for k in range(4):
        z = -33 + 22 * k
        p.b(rubber, 26, -336, z, 32, 55, 21, 8)
        p.b(cloth, 0, -359, z, 62, 21, 20, 7)
        p.b(rubber, -29, -337, z, 22, 46, 19, 7)
        p.b(graph, 44, -335, z, 11, 22, 16, 3)
        p.b(bone, 3, -369, z, 24, 4, 16, 1)
    p.b(cloth, -23, -307, -39, 31, 37, 59, 12, rx=0.45)
    p.b(ink, -38, -332, -35, 21, 52, 21, 8, rx=-0.51)
    for y in [-22, 22]:
        p.bolt(f @ pose(0, 0, 1), 30, y, 2.5)
    p.b(gold, 47, -267, -4, 7, 12, 22)
    return p.build("tp_hand", 0.032, rays=8)


def tp_thigh():
    p = Gear()
    p.spin(cloth, [(66, -450), (79, -380), (88, -246), (91, -131), (89, 0)])
    p.c(rubber, 0, -264, 0, 90, 33)
    p.wrap(graph, 97, -282, 34, 26, 125, 9, 1)
    p.b(gold, 98, -265, 0, 5, 21, 13)
    p.wrap(bone, lambda y: 0.105 + 0.045 * y, -415, 327, 65, 215, 13, 2.4)
    p.wrap(stripe, lambda y: 0.107 + 0.045 * y, -147, 28, 68, 146, 4, 0.6)
    f = pose(111, -194, -8, ry=Q)
    p.face(ink, f, 104, 121, 34, 21, 3)
    p.face(bone, f @ pose(0, 0, 4), 95, 112, 17, 19, 3)
    p.ticks(f @ pose(0, 0, 5), 18, -25, 1.46)
    for y in [-38, 38]:
        p.bolt(f @ pose(0, 0, 5), -22, y, 4)
    p.b(graph, -36, -294, -79, 31, 96, 23, 7, ry=0.39)
    p.b(gold, -39, -294, -88, 15, 62, 12, 3, ry=0.39)
    p.wrap(graph, 79, -430, 33, 12, 332, 7, 2)
    return p.build("tp_thigh", 0.059, rays=8)


def tp_shin():
    p = Gear()
    p.add(sphere(0.069, at(), 18, 12), rubber)
    p.spin(cloth, [(56, -441), (59, -357), (68, -212), (65, -90), (59, -5)])
    p.wrap(bone, lambda y: 0.086 + 0.062 * y, -353, 267, 57, 237, 11, 2)
    f = pose(0, -201, -79, rx=0.071, ry=pi)
    p.panel(bone, f, [(-48, 99), (-28, 122), (31, 122), (47, 94), (33, -104), (7, -138), (-24, -114)], 23, 3)
    p.b(graph, 0, 2, 0, 15, 166, 6, 2, f)
    p.b(stripe, 0, 11, 3, 8, 135, 2, 0.6, f)
    k = pose(0, 0, -87, ry=pi)
    p.face(ink, k, 126, 133, 44, 28, 5)
    p.face(bone, k @ pose(0, 0, 7), 119, 122, 23, 26, 4)
    p.face(graph, k @ pose(0, 0, 13), 94, 98, 19, 19, 4)
    p.ticks(k @ pose(0, 0, 14), -19, -26, 1.33)
    p.wrap(stripe, lambda y: 0.088 + 0.062 * y, -288, 162, 121, 129, 5, 0.5)
    for y in [-308, -112]:
        p.bolt(pose(42, y, -51 + 0.04 * y, ry=2.49), 0, 0, 4)
    p.disk(pose(62, -5, -11, ry=Q), 32)
    for i in range(4):
        p.c(rubber, 0, -352 - i * 14, 0, 63, 12)
    p.b(rubber, 0, -497, -45, 136, 35, 284, 10)
    p.b(trim, 0, -479, -45, 136, 8, 279, 3)
    for i in range(6):
        p.b(ink, 0, -513, 69 - i * 45, 124, 15, 26, 3)
    p.b(cloth, 0, -447, -39, 125, 98, 254, 31)
    p.b(bone, 0, -459, -129, 131, 64, 111, 21)
    p.b(graph, 0, -467, -167, 117, 43, 43, 13)
    p.b(graph, 0, -407, -59, 121, 25, 66, 6, rx=0.41)
    p.b(steel, 0, -410, -94, 65, 21, 12, 4)
    p.b(ink, 0, -410, -99, 48, 13, 7, 2)
    p.b(gold, 48, -404, -83, 19, 25, 31, 3)
    p.b(graph, 0, -452, 70, 126, 54, 40, 9)
    p.b(gold, 0, -449, 91, 61, 7, 4)
    return p.build("tp_shin", 0.058, rays=8)


def build_all():
    return [tp_upperarm(), tp_forearm(), tp_device(), tp_hand(), tp_thigh(), tp_shin()]
