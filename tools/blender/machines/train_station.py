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

from extractor import beam, rod
from kit import M, Part, at, box, cyl, lathe, mat
from smelter import bezel, display, insulator, mouth, skirt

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
                    p.add(box(0.06, 0.03, 0.12, at(sx * GAUGE / 2 + dx, RAIL_Y - 0.145, z), bevel=0.0, segs=1), M["dark"])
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
            p.add(box(0.28, 0.01, 0.3, at(-2.05 + k * 0.3, 0.285, sz * (TRACK_Z - 0.2), ry=0.6), bevel=0.0, segs=1), m)


def platform(p):
    x0, x1 = PLAT_X
    w, cx = x1 - x0, (x0 + x1) / 2
    p.add(box(w, DECK_Y - 0.15, 2 * PLAT_Z, at(cx, (DECK_Y - 0.15) / 2, 0), bevel=0.03), M["concrete"])
    skirt(p, lambda h, y: box(w, h, 2 * PLAT_Z, at(cx, y, 0), bevel=0.01), SCALE)
    p.add(box(w + 0.06, 0.15, 2 * PLAT_Z + 0.06, at(cx, DECK_Y - 0.075, 0), bevel=0.02), M["gunmetal"])
    p.add(box(w - 0.1, 0.012, 2 * PLAT_Z - 0.1, at(cx, DECK_Y + 0.002, 0), bevel=0.0, segs=1), DECK)
    # hazard edge along the track, a tactile strip behind it and a cyan light line on the edge face
    n = 30
    for k in range(n):
        z = -PLAT_Z + (k + 0.5) * 2 * PLAT_Z / n
        m = M["hazard"] if k % 2 == 0 else M["dark"]
        p.add(box(0.3, 0.012, 2 * PLAT_Z / n * 0.98, at(x0 + 0.17, DECK_Y + 0.006, z), bevel=0.0, segs=1), m)
    p.add(box(0.12, 0.014, 2 * PLAT_Z - 0.2, at(x0 + 0.42, DECK_Y + 0.006, 0), bevel=0.0, segs=1), M["paint"])
    p.add(box(0.02, 0.04, 2 * PLAT_Z - 0.2, at(x0 - 0.035, DECK_Y - 0.08, 0), bevel=0.0, segs=1), EDGE)
    # outer wall panels around the belt mouths, pilasters
    for z in (-5.0, -3.4, -1.0, 1.0, 3.4, 5.0):
        p.add(box(0.08, DECK_Y - 0.35, 0.2, at(x1 + 0.03, (DECK_Y - 0.35) / 2 + 0.2, z), bevel=0.012), M["gunmetal"])
    p.add(box(0.05, 0.08, 2 * PLAT_Z, at(x1 + 0.035, 0.32, 0), bevel=0.006), ORANGE)
    # stairs down at both ends of the platform (outer half)
    for sz in (-1, 1):
        for k in range(5):
            top = DECK_Y - (k + 1) * DECK_Y / 6
            z = sz * (PLAT_Z + 0.14 + k * 0.28)
            p.add(box(1.3, top, 0.28, at(3.42, top / 2, z), bevel=0.012), M["concrete"])
            p.add(box(1.3, 0.02, 0.06, at(3.42, top + 0.01, z + sz * 0.1), bevel=0.0, segs=1), M["hazard"])
        for x in (2.74, 4.1):
            rod(p, (x, DECK_Y + 1.0, sz * PLAT_Z), (x, 1.0, sz * (PLAT_Z + 1.45)), 0.025, M["steel"], 8)
            rod(p, (x, DECK_Y + 0.02, sz * (PLAT_Z + 0.05)), (x, DECK_Y + 1.0, sz * PLAT_Z), 0.022, M["steel"], 6)
            rod(p, (x, 0.0, sz * (PLAT_Z + 1.45)), (x, 1.0, sz * (PLAT_Z + 1.45)), 0.022, M["steel"], 6)
    # railing along the outer edge (gaps for the booth and the columns)
    spans = ((-5.0, -2.8), (-2.4, -1.45), (1.45, 2.4), (2.8, 5.0))
    for z0, z1 in spans:
        for y in (DECK_Y + 0.55, DECK_Y + 1.0):
            rod(p, (3.98, y, z0), (3.98, y, z1), 0.022, M["steel"], 6)
        for z in (z0, z1):
            rod(p, (3.98, DECK_Y, z), (3.98, DECK_Y + 1.02, z), 0.026, M["steel"], 6)
        p.add(box(0.04, 0.12, z1 - z0, at(3.98, DECK_Y + 0.08, (z0 + z1) / 2), bevel=0.0, segs=1), M["hazard"])


def booth(p):
    x0, x1, z = 2.95, 4.1, 1.3
    cx, top = (x0 + x1) / 2, 3.45
    p.add(box(x1 - x0, top - DECK_Y, 2 * z, at(cx, (top + DECK_Y) / 2, 0), bevel=0.04, segs=2), M["paint"])
    for sx in (x0, x1):
        for sz in (-1, 1):
            p.add(box(0.1, top - DECK_Y, 0.1, at(sx, (top + DECK_Y) / 2, sz * z), bevel=0.015), M["gunmetal"])
    p.add(box(x1 - x0 + 0.06, 0.08, 2 * z + 0.06, at(cx, 3.15, 0), bevel=0.01, segs=1), ORANGE)
    # window band toward the track and on both ends
    p.add(box(0.04, 0.72, 2 * z - 0.3, at(x0 - 0.01, 2.62, 0), bevel=0.01), M["gunmetal"])
    p.add(box(0.03, 0.62, 2 * z - 0.4, at(x0 - 0.025, 2.62, 0), bevel=0.0, segs=1), M["visor"])
    for sz in (-1, 1):
        p.add(box(0.7, 0.62, 0.03, at(cx - 0.1, 2.62, sz * (z + 0.01)), bevel=0.0, segs=1), M["visor"])
    p.add(box(0.6, 1.9, 0.03, at(cx + 0.15, DECK_Y + 0.95, z + 0.015), bevel=0.006), M["housing"])  # door on +Z
    p.add(box(0.36, 0.3, 0.02, at(cx + 0.15, DECK_Y + 1.5, z + 0.03), bevel=0.0, segs=1), M["visor"])
    # roof with an overhang, a vent and an antenna
    p.add(box(x1 - x0 + 0.3, 0.1, 2 * z + 0.4, at(cx - 0.05, top + 0.05, 0), bevel=0.02), M["gunmetal"])
    p.add(box(0.4, 0.18, 0.5, at(cx, top + 0.19, -0.5), bevel=0.02), M["housing"])
    p.add(cyl(0.015, 0.008, 0.7, at(cx + 0.3, top + 0.45, 0.6), segs=6), M["steel"])
    p.add(cyl(0.06, 0.05, 0.08, at(cx - 0.3, top + 0.14, 0.7), segs=12, bevel=0.006), M["amber"])
    # the status display on the outer wall and its control buttons below
    bezel(p, SCREEN, math.pi / 2, SCALE)
    for k in range(3):
        p.add(cyl(0.03, 0.03, 0.03, at(x1 + 0.015, 1.86, -0.25 + k * 0.25, rz=math.pi / 2), segs=10), (M["amber"], M["cyan"], M["rubber"])[k])


def column(p, x, y0, y1, z):
    p.add(box(0.34, y1 - y0, 0.34, at(x, (y0 + y1) / 2, z), bevel=0.025), M["gunmetal"])
    p.add(box(0.56, 0.05, 0.56, at(x, y0 + 0.025, z), bevel=0.01), M["steel"])
    for bx in (-1, 1):
        for bz in (-1, 1):
            p.add(cyl(0.025, 0.025, 0.06, at(x + bx * 0.21, y0 + 0.06, z + bz * 0.21), segs=6), M["steel"])
    p.add(box(0.35, 0.3, 0.35, at(x, y0 + 0.9, z), bevel=0.006, segs=1), M["hazard"])
    p.add(box(0.352, 0.1, 0.352, at(x, y0 + 0.9, z), bevel=0.0, segs=1), M["dark"])


def canopy(p):
    xa, xb = COLS_X
    for sz in (-1, 1):  # the portals: columns up through the roof and an I-beam across above it
        z = sz * PORTAL_Z
        column(p, xa, 0.28, ROOF_TOP, z)
        column(p, xb, DECK_Y, ROOF_TOP, z)
        y = ROOF_TOP
        p.add(box(6.7, 0.05, 0.34, at(1.0, y + 0.025, z), bevel=0.008), M["gunmetal"])
        p.add(box(6.7, 0.22, 0.07, at(1.0, y + 0.16, z), bevel=0.006), M["gunmetal"])
        p.add(box(6.7, 0.05, 0.34, at(1.0, y + 0.295, z), bevel=0.008), M["gunmetal"])
        for k in range(10):  # hazard chevrons on the web over the track
            m = M["hazard"] if k % 2 == 0 else M["dark"]
            for s in (-1, 1):
                p.add(box(0.3, 0.2, 0.01, at(-1.35 + k * 0.3, y + 0.16, z + s * 0.04, rz=0.6), bevel=0.0, segs=1), m)
        for x in (xa, xb):  # gussets where the beam meets the columns
            for s in (-1, 1):
                p.add(box(0.5, 0.24, 0.02, at(x, y + 0.14, z + s * 0.18), bevel=0.004), M["steel"])
        # knee braces under the roof, outside the clearance
        beam(p, (xa + 0.12, 4.6, z), (-CLEAR_X - 0.06, ROOF_Y - 0.03, z), 0.12, 0.12, M["gunmetal"], 0.01)
        beam(p, (xb - 0.12, 4.6, z), (xb - 0.75, ROOF_Y - 0.03, z), 0.12, 0.12, M["gunmetal"], 0.01)
        # signal heads on the -X columns, facing out along the track
        p.add(box(0.26, 0.6, 0.16, at(xa - 0.02, 3.9, z + sz * 0.25), bevel=0.02), M["dark"])
        for k, m in enumerate((M["cyan"], M["amber"])):
            p.add(cyl(0.07, 0.07, 0.04, at(xa - 0.02, 4.05 - k * 0.28, z + sz * 0.34, rx=math.pi / 2), segs=12), m)
            p.add(box(0.2, 0.02, 0.1, at(xa - 0.02, 4.14 - k * 0.28, z + sz * 0.37), bevel=0.0, segs=1), M["dark"])
    for z in (-2.6, 2.6):  # platform columns
        column(p, xb, DECK_Y, ROOF_Y - 0.3, z)
    column(p, xa, 0.28, ROOF_Y - 0.3, 0.0)
    beam(p, (xa + 0.12, 4.6, 0.0), (-CLEAR_X - 0.06, ROOF_Y - 0.03, 0.0), 0.1, 0.1, M["gunmetal"], 0.01)
    for z in (-2.6, 2.6):
        beam(p, (xb - 0.12, 4.6, z), (xb - 0.75, ROOF_Y - 0.03, z), 0.1, 0.1, M["gunmetal"], 0.01)
    # edge beams under the roof (outside the clearance), the roof panels and orange fascias
    for x in COLS_X:
        p.add(box(0.26, 0.3, 2 * PORTAL_Z + 1.2, at(x, ROOF_Y - 0.15, 0), bevel=0.012), M["gunmetal"])
    p.add(box(6.8, ROOF_TOP - ROOF_Y, 12.8, at(1.0, (ROOF_Y + ROOF_TOP) / 2, 0), bevel=0.01), M["housing"])
    for k in range(9):  # standing seams on top
        p.add(box(6.8, 0.03, 0.04, at(1.0, ROOF_TOP + 0.015, -5.6 + k * 1.4), bevel=0.0, segs=1), TI_DARK)
    for x in (-2.43, 4.43):
        p.add(box(0.06, 0.26, 12.86, at(x, ROOF_TOP - 0.06, 0), bevel=0.008), ORANGE)
    for sz in (-1, 1):
        p.add(box(6.92, 0.26, 0.06, at(1.0, ROOF_TOP - 0.06, sz * 6.43), bevel=0.008), M["gunmetal"])
    # light rafters above the roof between the portals
    for z in (-2.6, 0.0, 2.6):
        p.add(box(6.7, 0.14, 0.1, at(1.0, ROOF_TOP + 0.07, z), bevel=0.01), TI_DARK)
    # light strips under the roof over the platform, a hanging sign
    for x in (2.5, 3.4):
        p.add(box(0.08, 0.04, 9.6, at(x, ROOF_Y - 0.02, 0), bevel=0.0, segs=1), EDGE)
    for z in (-3.9, 3.9):
        for dx in (-0.5, 0.5):
            rod(p, (2.95 + dx, 5.05, z), (2.95 + dx, ROOF_Y, z), 0.015, M["steel"], 6)
        p.add(box(1.4, 0.36, 0.06, at(2.95, 4.9, z), bevel=0.012), M["paint"])
        p.add(box(1.3, 0.06, 0.07, at(2.95, 4.78, z), bevel=0.0, segs=1), ORANGE)
        for k in range(4):
            p.add(box(0.16, 0.12, 0.072, at(2.55 + k * 0.25, 4.95, z), bevel=0.0, segs=1), M["dark"])
    # roof insulator (cable attachment) and the beacon's base on the +Z portal
    p.add(box(0.36, 0.04, 0.36, at(PORT[0], ROOF_TOP + 0.02, PORT[2]), bevel=0.008), M["steel"])
    insulator(p, PORT[0], PORT[1], PORT[2])
    p.add(cyl(0.12, 0.12, 0.05, at(LAMP[0], LAMP[1] - 0.02, LAMP[2]), segs=14, bevel=0.006), M["gunmetal"])


def body():
    p = Part()
    bed(p)
    track(p, -TRACK_Z, TRACK_Z)
    platform(p)
    booth(p)
    canopy(p)
    mouth(p, IN_PORT, math.pi / 2, 0.42, SCALE, "in", w=0.66, h=0.48)
    mouth(p, OUT_PORT, math.pi / 2, 0.42, SCALE, "out", w=0.66, h=0.48)
    return p.build("train_station_body", 0.4, rays=10, scale=SCALE)


def lamp():
    p = Part()
    p.add(lathe([(0.1, 0.0), (0.1, 0.05), (0.075, 0.13), (0.0, 0.17)], at(LAMP[0], LAMP[1], LAMP[2]), 16, cap=True), M["white"])
    return p.build("train_station_lamp", 0, scale=SCALE)


def build_all():
    return [body(), lamp(), display("train_station_screen", SCREEN, math.pi / 2, SCALE)]
