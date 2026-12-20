"""EQ17 kinetic drill and EQ18 survey pick. Distances in mm, strike toward -Z."""

from math import atan2, hypot
from mathutils import Vector
from kit import M, hull, at
from tailor import Gear, S, Q, pose, bone, ink, graph, steel, gold, ice, stripe, rubber


def grip(p, f, length):
    p.c(rubber, 0, 0, 0, 21, length, f=f)
    for i in range(-3, 4):
        p.c(ink, 0, i * length * 0.113, 0, 21.6, 4, f=f, rx=0.33)
    for s in S:
        p.c(graph, 0, s * length * 0.49, 0, 23, 9, f=f)
        p.c(bone, 0, s * (length * 0.5 + 7), 0, 24, 12, f=f, n=12)
        p.c(steel, 0, s * (length * 0.5 + 15), 0, 22, 5, f=f)


def chassis(p, h, alt):
    r = pose(0, -6 if alt else 91, 0 if alt else 12, rx=0 if alt else -0.12)
    grip(p, r, 152)
    grip(p, pose(0, h - 270, 0), 128)
    p.c(steel, 0, (h - 270 + (75 if alt else 182)) / 2, 0, 15, h - 270 - (75 if alt else 182) + 10)
    p.c(ink, 0, -89, 0, 22, 21, n=12, f=r)
    p.b(gold, 0, -87, -22, 17, 7, 5, 1, r)
    p.c(stripe, 0, h - 181, 0, 21, 10)
    p.c(steel, 0, h - 110, 0, 21, 132)
    p.c(graph, 0, h - 162, 0, 25, 11)
    p.c(ink, 0, h, 26, 27, 135, rx=Q)
    p.c(steel, 0, h, 72, 29, 12, rx=Q)
    p.c(gold, 0, h, 81, 27, 8, rx=Q)
    p.c(graph, 0, h, 101, 33 if alt else 39, 34, n=8, rx=Q)
    p.c(ink, 0, h, 89, 34 if alt else 39, 6, n=8, rx=Q)
    if alt:
        p.c(steel, 0, h, 124, 33, 12, n=8, rx=Q)
    w = 29 if alt else 32
    for s in S:
        f = pose(s * w, h, 0, ry=s * Q)
        outline = [
            (-69, 24),
            (-48, 47),
            (60, 50),
            (88, 24),
            (82, -36),
            (41, -44),
            (20, -78),
            (-18, -78),
            (-29, -40),
            (-62, -32),
        ]
        p.panel(graph, f, [(s * x, y) for x, y in outline], w + 1, 4)
        p.panel(bone, f @ pose(0, 0, 3), [(s * x * 0.94, y * 0.92) for x, y in outline], 9, 3)
        p.panel(
            stripe,
            f @ pose(0, 0, 4),
            [(s * x, y) for x, y in [(-50, 26), (-40, 37), (51, 39), (66, 27), (24, 24), (16, 16)]],
            2,
            0.4,
        )
        p.ticks(f @ pose(0, 0, 4), -30 * s, -17, 1.3)
        for x, y in [(-51, 6), (62, -22), (10, -57)]:
            p.bolt(f @ pose(0, 0, 4), s * x, y, 3)
        if not alt:
            p.face(ink, f @ pose(37 * s, 0, 5), 70, 25, 7, 7)
            p.b(ice, 25 * s, 0, 6, 32, 8, 2, 1, f)
    p.c(graph, 0, h, -97, 33 if alt else 36, 59, rx=Q)
    for i in range(5):
        p.c(M["copper"], 0, h, -85 - i * 7, 34 if alt else 37, 5, rx=Q)
    p.c(ink, 0, h, -126, 34 if alt else 39, 17, n=12, rx=Q)
    p.c(bone, 0, h, -140, 34 if alt else 38, 15, n=12, rx=Q)


def fp_tool():
    p = Gear()
    chassis(p, 640, False)
    shaft = pose(0, 640, -147, rx=-Q - atan2(50, 145))
    length = hypot(50, 145)
    p.c(graph, 0, 12, 0, 31, 40, f=shaft, n=12)
    for i in range(4):
        p.c(steel if i % 2 else ink, 0, 36 + i * 19, 0, 27 - i * 4, 25, 21 - i * 4, n=8, f=shaft, ry=i * 0.4)
    # Exact sharp vertex for the rig's impact effect.
    p.add(
        hull(
            [(0, 0.590, -0.292)] + [shaft @ Vector((x * 0.012, 0.094, z * 0.011)) for x in S for z in S],
            at(),
            bevel=0,
        ),
        steel,
    )
    for s in S:
        p.b(gold, s * 19, 56, 0, 2, 42, 6, 0.5, shaft, rz=s * 0.19)
    return p.build("fp_tool", 0.035)


def tp_pick():
    p = Gear()
    chassis(p, 570, True)
    sections = [(-143, 570, 29, 26), (-191, 566, 24, 20), (-237, 556, 16, 12), (-288, 531, 0, 0)]
    for a, b in zip(sections, sections[1:]):
        p.add(
            hull(
                [(s * w * 0.001, (y + t * r) * 0.001, z * 0.001) for z, y, r, w in [a, b] for s in S for t in S],
                at(),
                bevel=0,
            ),
            graph,
        )
    for s in S:
        p.b(gold, 22 * s, 571, -181, 3, 7, 63, 0.5, ry=-s * 0.14, rx=-0.1)
    return p.build("tp_pick", 0.03)


def build_all():
    return [fp_tool(), tp_pick()]
