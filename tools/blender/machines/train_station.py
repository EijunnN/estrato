"""Train station: a stretch of track through a raised platform under a steel canopy. The track runs along Z through the
middle (x = 0) from z = -TRACK_Z to +TRACK_Z with its rail heads at RAIL_Y, the platform is on its +X side with a
control booth, and two belt mouths on the platform's outer (+X) wall load and unload the trains: items for the
train go in at IN_PORT, what trains bring comes out at OUT_PORT. Two steel portals (pórticos) span the track near
each end and carry the canopy; nothing enters the train's clearance envelope (|x| <= CLEAR_X, RAIL_Y <= y <= CLEAR_TOP).

Origin at the track's center on the ground (Y up), authored at game size (SCALE 1). Recolored parts:
`train_station_lamp` (the beacon on the +Z portal) and `train_station_screen` (status display on the booth's outer
wall, facing +X). RAIL_PORTS are the track's ends (port 0 faces +Z, port 1 faces -Z): the game's rails continue from
there with the same profile (track()). PORT is the cable attachment, as in src/client/machines/machineLibrary.ts.
"""

import math

from kit import M, Part, at, box, lathe, mat
from smelter import skirt

SCALE = (1.0, 1.0, 1.0)
RAIL_Y = 1.1
RAIL_PORTS = [(0.0, 1.1, 7.5), (0.0, 1.1, -7.5)]  # port 0 faces +Z, port 1 faces -Z
IN_PORT = (4.3, 0.9, -2.2)  # belt mouth, faces +X (game space, ports in src/shared/data/machines.ts)
OUT_PORT = (4.3, 0.9, 2.2)  # belt mouth, faces +X
PORT = (3.7, 6.0, -5.6)  # cable attachment: top of the roof insulator
SCREEN = (4.17, 2.4, 0.0)  # front of the display frame, on the booth's outer wall, facing +X
LAMP = (4.0, 6.1, 5.2)  # the beacon atop the +Z portal
TRACK_Z = 7.5  # the track spans z in [-TRACK_Z, TRACK_Z]
CLEAR_X, CLEAR_TOP = 1.5, RAIL_Y + 4.6  # the train's clearance envelope
GAUGE = 1.5  # rails at x = ±GAUGE / 2
SLEEPER_PITCH = 0.65
DECK_Y = 1.2  # platform deck top
PLAT_X = (1.8, 4.1)
PLAT_Z = 6.0
ROOF_Y = 5.71  # canopy underside (above CLEAR_TOP)
ROOF_TOP = 5.77
PORTAL_Z = 5.2
COLS_X = (-2.0, 4.0)

DECK = mat("#2a2e33", rough=0.7, metal=0.2)
SLEEPER = mat("#5d5a53", rough=0.9)
TI_DARK = mat("#59616a", rough=0.34, metal=0.85)
ORANGE = mat("#ff8a2a", glow=0.35, rough=0.4, metal=0.2)
EDGE = mat("#4fe0ff", glow=1.4, rough=0.2)


def track(p, z0, z1, lo=False):
    """The rail profile the game's code-generated track uses: two rails, sleepers every SLEEPER_PITCH, a box girder."""
    length, zc = z1 - z0, (z0 + z1) / 2
    p.add(box(2.2, 0.5, length, at(0, RAIL_Y - 0.57, zc), bevel=0.015), M["gunmetal"])
    for sx in (-1, 1):  # girder stiffeners
        for k in range(int(length / 1.3) + 1):
            z = z0 + 0.65 + k * 1.3
            if z < z1 - 0.1:
                p.add(box(0.04, 0.42, 0.08, at(sx * 1.115, RAIL_Y - 0.57, z), bevel=0.0, segs=1), TI_DARK)
    k0, k1 = math.ceil((z0 + 0.13) / SLEEPER_PITCH), math.floor((z1 - 0.13) / SLEEPER_PITCH)
    for k in range(k0, k1 + 1):
        z = k * SLEEPER_PITCH
        p.add(box(2.6, 0.16, 0.26, at(0, RAIL_Y - 0.24, z), bevel=0.012, segs=1), SLEEPER)
        if not lo:
            for sx in (-1, 1):
                for dx in (-0.09, 0.09):
                    p.add(
                        box(0.06, 0.03, 0.12, at(sx * GAUGE / 2 + dx, RAIL_Y - 0.145, z), bevel=0.0, segs=1),
                        M["dark"],
                    )
    for sx in (-1, 1):
        x = sx * GAUGE / 2
        p.add(box(0.14, 0.03, length, at(x, RAIL_Y - 0.145, zc), bevel=0.0, segs=1), M["steel"])
        p.add(box(0.04, 0.09, length, at(x, RAIL_Y - 0.085, zc), bevel=0.0, segs=1), M["steel"])
        p.add(box(0.08, 0.05, length, at(x, RAIL_Y - 0.025, zc), bevel=0.006, segs=1), M["steel"])


def bed(p):
    """Concrete slab under the track out to the -X side, a cable trough along it."""
    p.add(box(4.0, 0.28, 2 * TRACK_Z, at(-0.2, 0.14, 0), bevel=0.02), M["concrete"])
    skirt(p, lambda h, y: box(4.0, h, 2 * TRACK_Z, at(-0.2, y, 0), bevel=0.01), SCALE)
    p.add(box(0.36, 0.14, 2 * TRACK_Z - 0.2, at(-1.85, 0.35, 0), bevel=0.01), M["concrete"])
    p.add(box(0.3, 0.02, 2 * TRACK_Z - 0.3, at(-1.85, 0.43, 0), bevel=0.0, segs=1), TI_DARK)
    for sz in (-1, 1):  # hazard stripes at the ends of the slab
        for k in range(7):
            m = M["hazard"] if k % 2 == 0 else M["dark"]
            p.add(
                box(0.28, 0.01, 0.3, at(-2.05 + k * 0.3, 0.285, sz * (TRACK_Z - 0.2), ry=0.6), bevel=0.0, segs=1),
                m,
            )


def lamp():
    p = Part()
    p.add(
        lathe([(0.1, 0.0), (0.1, 0.05), (0.075, 0.13), (0.0, 0.17)], at(LAMP[0], LAMP[1], LAMP[2]), 16, cap=True),
        M["white"],
    )
    return p.build("train_station_lamp", 0, scale=SCALE)


def build_all():
    import sys
    from logistics.rail import station

    return station(sys.modules[__name__])
