"""Oil wells of G11: the pumpjack, the drilling derrick and the offshore platform."""
from petro_kit import *  # noqa: F403


def oil_pump(mod):
    k, rot, lamp = K(), K(), K()
    k.slab(2.7, 6.9, 0.26)
    for x in (-0.95, 0.95):
        k.B(x, 0.36, 0, 0.22, 0.2, 6.5, IRON, 0.03)
    for z in (-2.6, -0.9, 0.9, 2.4):
        k.B(0, 0.34, z, 2.1, 0.14, 0.18, INK, 0.02)
    # Samson post: four raking legs to the saddle bearing at the fulcrum.
    for sx in (-1, 1):
        for sz in (-1, 1):
            k.R((sx * 0.95, 0.4, sz * 1.0), (sx * 0.2, 4.36, sz * 0.14), 0.11, ORANGE, 8)
            k.B(sx * 0.95, 0.46, sz * 1.0, 0.42, 0.1, 0.42, INK, 0.02)
        k.R((sx * 0.74, 1.5, -0.74), (sx * 0.74, 1.5, 0.74), 0.05, ORANGE, 5)
        k.R((sx * 0.46, 3.0, -0.44), (sx * 0.46, 3.0, 0.44), 0.05, ORANGE, 5)
        k.R((sx * 0.74, 1.5, -0.74), (sx * 0.46, 3.0, 0.44), 0.035, STEEL, 5)
    for sz in (-1, 1):
        k.R((-0.74, 1.5, sz * 0.74), (0.74, 1.5, sz * 0.74), 0.05, ORANGE, 5)
        k.R((-0.46, 3.0, sz * 0.44), (0.46, 3.0, sz * 0.44), 0.05, ORANGE, 5)
    k.B(0, 4.4, 0, 0.62, 0.16, 0.5, INK, 0.03)
    k.C(0, 4.6, 0, 0.17, 0.74, STEEL, rz=pi / 2, n=12)
    for sx in (-1, 1):
        k.B(sx * 0.3, 4.55, 0, 0.1, 0.36, 0.42, IRON, 0.03)
    k.ladder(0.55, -0.62, 0.4, 4.3, pi, cage=False)
    # Gearbox, cranks and counterweights behind the post.
    k.B(0, 1.05, -2.05, 1.25, 1.2, 1.3, IRON, 0.1)
    k.B(0, 1.7, -2.05, 1.0, 0.16, 1.05, INK, 0.04)
    k.C(0, 1.72, -2.05, 0.13, 2.2, STEEL, rz=pi / 2, n=10)
    for sx in (-1, 1):
        k.B(sx * 0.98, 1.5, -2.32, 0.16, 1.55, 0.34, IRON, 0.03, rx=0.55)
        k.C(sx * 1.0, 1.02, -2.62, 0.78, 0.26, RUST, rz=pi / 2, n=18)
        k.C(sx * 1.14, 1.02, -2.62, 0.6, 0.06, HAZARD, rz=pi / 2, n=18)
        k.bolts((sx * 1.18, 1.02, -2.62), 0.42, 6, (1, 0, 0))
        k.C(sx * 1.0, 2.12, -1.95, 0.1, 0.4, STEEL, rz=pi / 2, n=8)
    # Motor and belt guard.
    k.C(0.1, 0.78, -3.05, 0.34, 0.9, GREEN, rz=pi / 2, n=14)
    for j in range(5):
        k.C(-0.25 + j * 0.16, 0.78, -3.05, 0.37, 0.03, INK, rz=pi / 2, n=14)
    k.B(0.1, 0.42, -3.05, 0.9, 0.12, 0.6, INK, 0.02)
    k.B(0.78, 1.2, -2.55, 0.1, 0.62, 1.5, HAZARD, 0.04, rx=-0.72)
    # Wellhead: casing head, tree valves and the stuffing box the polished rod runs through.
    z = 2.75
    k.C(0, 0.42, z, 0.34, 0.34, IRON, n=12)
    k.bolts((0, 0.6, z), 0.27, 8, (0, 1, 0))
    k.C(0, 1.25, z, 0.16, 1.4, RED, n=10)
    k.C(0, 1.2, z, 0.22, 0.34, RED, n=10)
    k.C(0, 2.05, z, 0.2, 0.22, STEEL, n=10)
    k.C(0, 2.24, z, 0.11, 0.2, BRASS, n=8)
    for sx in (-1, 1):
        k.R((0, 0.85, z), (sx * 0.62, 0.85, z), 0.09, RED, 8)
        k.C(sx * 0.66, 0.85, z, 0.2, 0.05, HAZARD, rz=pi / 2, n=10)
    k.R((0, 1.2, z), (0, 1.2, 3.1), 0.2, STEEL, 10)
    k.B(0.62, 0.34, 2.0, 0.9, 0.012, 0.8, OILY, 0)  # the stain every pumpjack leaves
    # Guard rail round the cranks, control cabinet and signage.
    for sx in (-1, 1):
        k.rail([(sx * 1.32, 0.26, -3.4), (sx * 1.32, 0.26, -1.2)], step=1.1, h=1.0)
    k.rail([(-1.32, 0.26, -3.4), (1.32, 0.26, -3.4)], step=1.3, h=1.0)
    k.B(-1.0, 0.95, 1.5, 0.5, 1.2, 0.36, IVORY, 0.03)
    k.sign(-1.0, 1.25, 1.69, 0, RED, 0.36, 0.26)
    k.B(-1.0, 0.3, 1.5, 0.12, 0.2, 0.12, INK, 0)
    k.light(0, 4.72, -0.3, WARM, 0.07)
    sockets(k, mod, back=0.9)
    # Rotor: the walking beam, horsehead, bridle, equalizer and pitman arms (origin at the fulcrum).
    r = rot
    r.B(0, 0.3, 0.1, 0.16, 0.44, 5.7, ORANGE, 0.02)
    for y in (0.08, 0.52):
        r.B(0, y, 0.1, 0.36, 0.06, 5.7, ORANGE, 0.01)
    r.B(0, 0.3, 0.1, 0.2, 0.2, 2.2, ACCENT, 0.01)
    r.B(0, 0.02, 0, 0.5, 0.12, 0.6, INK, 0.02)
    rad = 3.25
    pts = []
    for sx in (-0.17, 0.17):
        for j in range(9):
            a = -0.62 + j * 0.135
            pts.append((sx, sin(a) * rad + 0.3, cos(a) * rad))
        pts += [(sx, 0.75, 2.55), (sx, -0.25, 2.5)]
    r.H(pts, ORANGE, 0.02)
    for j in range(9):
        a = -0.62 + j * 0.135
        r.B(0, sin(a) * (rad + 0.02) + 0.3, cos(a) * (rad + 0.02), 0.2, 0.06, 0.1, INK, 0, rx=-a)
    by = sin(-0.62) * rad + 0.3
    for sx in (-0.1, 0.1):
        r.R((sx, by + 0.1, 2.72), (sx, -2.2, 2.75), 0.018, STEEL, 4)
    r.B(0, -2.2, 2.75, 0.36, 0.08, 0.12, INK, 0.01)
    r.R((0, -2.2, 2.75), (0, -3.25, 2.75), 0.03, STEEL, 6)
    r.C(0, 0.3, -2.6, 0.1, 2.3, STEEL, rz=pi / 2, n=8)
    r.B(0, 0.3, -2.6, 0.5, 0.3, 0.3, INK, 0.03)
    for sx in (-1, 1):
        r.R((sx * 1.0, 0.3, -2.6), (sx * 1.0, -2.3, -2.2), 0.06, STEEL, 6)
        r.C(sx * 1.0, -2.3, -2.2, 0.13, 0.14, INK, rz=pi / 2, n=8)
    lamp.B(-1.0, 1.62, 1.5, 0.3, 0.1, 0.3, LAMP, 0.01)
    lamp.C(0, 0.45, 2.0, 0.07, 0.12, LAMP, n=8)
    return {"body": k, "rotor": rot, "lamp": lamp}


def oil_derrick(mod):
    k, rot, lamp = K(), K(), K()
    k.slab(6.2, 6.2, 0.24)
    deck = 2.05
    # Substructure: a braced steel box under the drill floor.
    for sx in (-1, 1):
        for sz in (-1, 1):
            k.B(sx * 2.5, 1.1, sz * 2.5, 0.28, 1.75, 0.28, IRON, 0.02)
        k.R((sx * 2.5, 0.3, -2.5), (sx * 2.5, 1.85, 2.5), 0.06, GALV, 5)
        k.R((sx * 2.5, 1.85, -2.5), (sx * 2.5, 0.3, 2.5), 0.06, GALV, 5)
        k.R((-2.5, 0.3, sx * 2.5), (2.5, 1.85, sx * 2.5), 0.06, GALV, 5)
    k.B(0, deck - 0.09, 0, 5.7, 0.18, 5.7, IRON, 0.03)
    k.B(0, deck + 0.005, 0, 5.5, 0.01, 5.5, GALV, 0)
    for j in range(4):
        k.stripes(sin(j * pi / 2) * 2.86, deck - 0.09, cos(j * pi / 2) * 2.86, 5.6, 0.16, 14, j * pi / 2)
    # Blowout preventer stack under the floor, and the flow line to the two outlets.
    for y, rr, m in ((0.5, 0.5, RED), (0.95, 0.42, IRON), (1.35, 0.5, RED), (1.75, 0.36, IRON)):
        k.C(0, y, 0, rr, 0.4, m, n=12)
        k.bolts((0, y + 0.21, 0), rr * 0.82, 8, (0, 1, 0))
    for sx in (-1, 1):
        k.R((0, 0.95, 0), (sx * 0.9, 0.95, 0), 0.1, RED, 8)
        k.C(sx * 0.95, 0.95, 0, 0.22, 0.05, HAZARD, rz=pi / 2, n=10)
    k.pipe([(0, 1.35, 0.3), (0, 1.2, 1.2), (0, 1.2, 3.3)], 0.2, STEEL, 10)
    k.pipe([inward(mod.PIPE_PORTS[0], 0.85), (0, 1.2, 3.3), inward(mod.PIPE_PORTS[1], 0.85)], 0.2, STEEL, 10)
    k.C(0, 1.2, 2.2, 0.3, 0.3, RED, rx=pi / 2, n=10)
    k.C(0, 1.62, 2.2, 0.22, 0.05, HAZARD, n=10)
    # The derrick: four legs tapering to the crown, cross-braced in ten bays.
    lattice(k, 2.45, 0.6, deck, 21.4, 10, GALV, 0.1, 0.05)
    k.B(0, 21.6, 0, 1.6, 0.3, 1.6, IRON, 0.04)
    for x in (-0.3, 0, 0.3):
        k.C(x, 21.95, 0, 0.42, 0.1, HAZARD, rz=pi / 2, n=14)
    k.B(0, 21.95, 0, 1.0, 0.16, 0.2, INK, 0.02)
    for sx in (-1, 1):
        k.R((sx * 0.7, 21.75, 0), (0, 23.5, 0), 0.05, GALV, 5)
    k.R((0, 21.75, 0.7), (0, 23.5, 0), 0.05, GALV, 5)
    k.light(0, 23.5, 0, NAV_RED, 0.14)
    k.rail([(-0.8, 21.75, -0.8), (0.8, 21.75, -0.8), (0.8, 21.75, 0.8), (-0.8, 21.75, 0.8), (-0.8, 21.75, -0.8)], h=0.9, step=1.6)
    # Monkey board with racked stands of drill pipe.
    k.B(0, 13.0, 1.15, 2.3, 0.08, 1.3, GALV, 0.01)
    k.rail([(-1.15, 13.04, 1.8), (1.15, 13.04, 1.8)], h=0.95)
    for j in range(9):
        k.R((-0.96 + j * 0.24, deck, 1.25), (-0.96 + j * 0.24, 13.5, 0.9), 0.05, RUST, 5)
    for j in range(6):
        k.B(-1.0 + j * 0.4, 13.06, 1.0, 0.04, 0.05, 0.9, INK, 0)
    # Drill string and drilling lines (the travelling block rides them).
    k.R((0, deck, 0), (0, 21.5, 0), 0.055, STEEL, 6)
    for x in (-0.3, 0.3):
        k.R((x, 6.4, 0), (x, 21.9, 0), 0.016, INK, 4)
    k.R((0.3, 21.9, 0), (1.5, deck + 0.9, -1.9), 0.016, INK, 4)
    k.C(0, deck + 0.12, 0, 0.55, 0.22, IRON, n=12)  # rotary table
    k.C(0, deck + 0.25, 0, 0.3, 0.06, HAZARD, n=12)
    # Drawworks, doghouse, stairs and rails on the floor's apron.
    k.B(1.4, deck + 0.55, -1.95, 1.9, 1.0, 1.1, IRON, 0.06)
    k.C(1.4, deck + 0.95, -1.9, 0.46, 1.5, RUST, rz=pi / 2, n=12)
    k.C(0.25, deck + 0.6, -1.95, 0.36, 0.5, GREEN, rz=pi / 2, n=12)
    k.B(-1.75, deck + 0.95, -1.75, 1.7, 1.8, 1.7, IVORY, 0.06)
    k.B(-1.75, deck + 1.92, -1.75, 1.9, 0.12, 1.9, ACCENT, 0.03)
    k.B(-1.75, deck + 1.15, -0.89, 1.2, 0.55, 0.03, WARM, 0)
    k.B(-0.89, deck + 1.15, -1.75, 0.03, 0.55, 1.1, GLASS, 0)
    k.sign(-1.75, deck + 0.5, -0.88, 0, BLUE, 0.7, 0.3, 2)
    k.stairs((-3.3, 0.24, 2.6), (-3.3, deck, -0.6), 0.8, GALV, solid=0.1, rail=False)
    k.rail([(-3.68, 0.3, 2.6), (-3.68, deck, -0.6)], step=1.6)
    k.B(-3.3, deck - 0.09, -1.2, 0.84, 0.18, 1.2, IRON, 0.02)
    k.rail([(-2.82, deck, 2.82), (2.82, deck, 2.82), (2.82, deck, -2.82), (-3.7, deck, -2.82), (-3.7, deck, -0.7)], step=1.42)
    k.rail([(-2.82, deck, 0.2), (-2.82, deck, 2.82)], step=1.3)
    k.ladder(2.3, 2.3, deck, 13.0, pi / 4)
    k.flood(-2.3, 6.6, 2.3, -pi / 4)
    k.flood(2.3, 6.6, -2.3, 3 * pi / 4)
    k.B(2.2, deck + 0.4, 1.6, 0.7, 0.8, 0.9, HAZARD, 0.04)  # mud tank
    k.B(3.02, 0.9, 0.0, 0.04, 0.5, 0.9, OILY, 0)
    sockets(k, mod, back=0.9)
    # Rotor: travelling block, hook and swivel (origin at its hang point; the game lifts it up the derrick).
    r = rot
    r.B(0, 0.55, 0, 0.9, 1.0, 0.5, HAZARD, 0.06)
    for x in (-0.28, 0, 0.28):
        r.C(x, 0.7, 0, 0.36, 0.08, INK, rz=pi / 2, n=12)
    r.stripes(0, 0.3, 0.26, 0.86, 0.3, 6)
    r.C(0, -0.1, 0, 0.14, 0.4, STEEL, n=8)
    r.S(0, -0.42, 0, 0.26, RED, u=10, v=6)
    r.C(0, -0.9, 0, 0.2, 0.7, IRON, n=10)
    r.C(0, -1.3, 0, 0.3, 0.14, STEEL, n=10)
    r.R((0, -1.3, 0), (0, -3.4, 0), 0.085, BRASS, 6)
    r.R((0.2, -0.9, 0), (0.75, -1.5, 0.3), 0.05, INK, 5)
    lamp.B(-1.75, deck + 1.62, -0.88, 1.0, 0.12, 0.04, LAMP, 0)
    lamp.C(2.2, deck + 0.9, 1.6, 0.08, 0.14, LAMP, n=8)
    return {"body": k, "rotor": rot, "lamp": lamp}


def oil_platform(mod):
    k, rot, lamp = K(), K(), K()
    deck = 8.4
    half = 7.8
    # Four legs down to the seabed, with boat-landing collars and submerged bracing.
    for sx in (-1, 1):
        for sz in (-1, 1):
            x, z = sx * 6.3, sz * 6.3
            k.C(x, -0.6, z, 1.0, 17.0, IVORY, n=16)
            k.C(x, 0.2, z, 1.16, 1.6, HAZARD, n=16)
            k.C(x, -3.4, z, 1.08, 0.3, RUST, n=16)
            k.C(x, 6.6, z, 1.12, 0.4, IRON, n=16)
            k.bolts((x, 6.82, z), 1.0, 10, (0, 1, 0), s=0.09)
        k.R((sx * 6.3, -4.2, -6.3), (sx * 6.3, -4.2, 6.3), 0.4, RUST, 8)
        k.R((-6.3, -4.2, sx * 6.3), (6.3, -4.2, sx * 6.3), 0.4, RUST, 8)
        k.R((sx * 6.3, -4.2, -6.3), (sx * 6.3, 5.6, 6.3), 0.24, IVORY, 6)
        k.R((-6.3, 5.6, sx * 6.3), (6.3, -4.2, sx * 6.3), 0.24, IVORY, 6)
    # The hull under the deck: an inverted pyramid of plate (it also makes the whole deck solid ground for the game).
    k.B(0, 5.0, 0, 5.6, 5.8, 5.6, IRON, 0.0, taper=(2.75, 2.75))
    for j in range(4):
        a = j * pi / 2
        for t in (-0.5, 0, 0.5):
            x0, z0 = sin(a) * 2.82 + cos(a) * t * 5.2, cos(a) * 2.82 - sin(a) * t * 5.2
            x1, z1 = sin(a) * 7.72 + cos(a) * t * 14.6, cos(a) * 7.72 - sin(a) * t * 14.6
            k.R((x0, 2.15, z0), (x1, 7.88, z1), 0.13, GALV, 5)
    k.C(0, -3.4, 0, 1.5, 11.2, RUST, n=14)  # the conductor caisson
    k.B(0, deck - 0.25, 0, 2 * half, 0.5, 2 * half, IRON, 0.04)
    k.B(0, deck + 0.005, 0, 2 * half - 0.3, 0.01, 2 * half - 0.3, GALV, 0)
    for j in range(4):
        k.stripes(sin(j * pi / 2) * (half + 0.01), deck - 0.25, cos(j * pi / 2) * (half + 0.01), 2 * half, 0.4, 26, j * pi / 2)
    # Boat landing with the outlet manifold, and the stair up the front of the hull.
    k.B(0, 0.6, 9.75, 11.2, 0.3, 2.9, IRON, 0.03)
    k.B(0, 0.755, 9.75, 11.0, 0.01, 2.7, GALV, 0)
    for x in (-4.6, 4.6):
        k.bullet((x, 0.05, 8.5), (x, 0.05, 11.0), 0.6, HAZARD, 12, bands=2, band_m=INK)
    k.C(0, -4.0, 10.25, 0.34, 10.0, RUST, n=10)
    inner = [inward(p, 0.85) for p in mod.PIPE_PORTS]
    k.pipe([inner[0], inner[1], (0, 1.2, 10.05), inner[2], inner[3]], 0.26, STEEL, 10)
    k.pipe([(0, 1.0, 10.25), (0, 1.2, 10.05)], 0.3, STEEL, 10)
    for q in inner:
        k.C(q[0], 1.2, q[2], 0.34, 0.26, RED, n=10)
        k.C(q[0], 1.62, q[2], 0.24, 0.05, HAZARD, n=10)
        k.R((q[0], 0.75, q[2]), (q[0], 1.0, q[2]), 0.12, IRON, 6)
    k.rail([(-5.5, 0.75, 8.4), (-5.5, 0.75, 11.1), (-5.2, 0.75, 11.1)], step=1.35)
    k.rail([(5.5, 0.75, 9.1), (5.5, 0.75, 11.1), (5.2, 0.75, 11.1)], step=1.35)
    k.stairs((-5.0, 0.75, 8.5), (7.4, deck, 8.5), 1.0, IRON, solid=0.45, rail=False)
    k.rail([(-5.0, 0.75, 8.98), (7.4, deck, 8.98)], step=1.55)
    k.B(7.55, deck - 0.2, 8.3, 0.5, 0.4, 1.4, IRON, 0.02)
    # Deck rails (open where the stair lands).
    c = half - 0.12
    k.rail([(6.9, deck, c), (-c, deck, c), (-c, deck, -c), (c, deck, -c), (c, deck, c - 0.2)], step=1.5)
    # Accommodation block with the bridge, its helideck and antenna mast.
    ax, az = -4.4, -4.3
    k.B(ax, deck + 3.3, az, 5.6, 6.6, 6.2, WHITE, 0.08)
    for f in range(3):
        y = deck + 1.2 + f * 2.1
        k.B(ax, y, az + 3.11, 4.8, 0.7, 0.03, WARM if f != 1 else GLASS, 0)
        k.B(ax + 2.81, y, az, 0.03, 0.7, 5.2, GLASS if f != 1 else WARM, 0)
        k.B(ax, y - 0.75, az, 5.72, 0.1, 6.32, ACCENT, 0.01)
        for j in range(7):
            k.B(ax - 2.4 + j * 0.8, y, az + 3.12, 0.06, 0.74, 0.04, WHITE, 0)
    k.B(ax + 0.6, deck + 7.3, az + 1.0, 3.6, 1.5, 3.4, WHITE, 0.06)
    k.B(ax + 0.6, deck + 7.5, az + 2.71, 3.3, 0.6, 0.03, GLASS, 0)
    k.B(ax + 2.41, deck + 7.5, az + 1.0, 0.03, 0.6, 3.0, GLASS, 0)
    k.B(ax + 0.6, deck + 8.12, az + 1.0, 3.9, 0.14, 3.7, ORANGE, 0.02)
    k.R((ax + 1.6, deck + 8.1, az + 0.2), (ax + 1.6, deck + 11.6, az + 0.2), 0.07, GALV, 6)
    for j in range(3):
        k.R((ax + 1.0, deck + 9.0 + j * 0.9, az + 0.2), (ax + 2.2, deck + 9.0 + j * 0.9, az + 0.2), 0.03, GALV, 4)
    k.S(ax - 0.2, deck + 8.75, az + 1.8, 0.55, WHITE, u=12, v=8)
    k.light(ax + 1.6, deck + 11.6, az + 0.2, NAV_RED, 0.12)
    hx, hy, hz = -6.2, deck + 7.6, -6.2
    k.C(hx, hy - 0.15, hz, 3.5, 0.3, IRON, n=8, ry=pi / 8)
    k.C(hx, hy + 0.01, hz, 3.3, 0.02, GREEN, n=8, ry=pi / 8)
    k.C(hx, hy + 0.025, hz, 2.3, 0.012, WHITE, n=24)
    k.C(hx, hy + 0.035, hz, 2.05, 0.012, GREEN, n=24)
    for x in (-0.55, 0.55):
        k.B(hx + x, hy + 0.045, hz, 0.24, 0.012, 1.7, WHITE, 0)
    k.B(hx, hy + 0.045, hz, 1.1, 0.012, 0.24, WHITE, 0)
    for j in range(8):
        a = j * pi / 4 + pi / 8
        k.light(hx + sin(a) * 3.3, hy, hz + cos(a) * 3.3, NAV_GREEN, 0.07)
        k.R((hx + sin(a) * 3.2, hy - 0.3, hz + cos(a) * 3.2), (hx + sin(a) * 4.0, hy - 0.05, hz + cos(a) * 4.0), 0.03, GALV, 4)
    for j in range(8):
        a, b = j * pi / 4 + pi / 8, (j + 1) * pi / 4 + pi / 8
        k.R((hx + sin(a) * 4.0, hy - 0.05, hz + cos(a) * 4.0), (hx + sin(b) * 4.0, hy - 0.05, hz + cos(b) * 4.0), 0.03, GALV, 4)
    k.R((hx, hy - 0.3, hz), (ax - 1.0, deck + 4.2, az - 1.0), 0.16, IRON, 6)
    k.R((hx - 1.6, hy - 0.3, hz + 1.2), (ax - 2.7, deck + 5.0, az + 0.6), 0.1, IRON, 5)
    k.R((hx + 1.2, hy - 0.3, hz - 1.6), (ax + 0.6, deck + 5.0, az - 3.0), 0.1, IRON, 5)
    # The drilling derrick over the well bay.
    dx, dz = 3.6, -0.6
    k.B(dx, deck + 0.7, dz, 4.6, 1.4, 4.6, IRON, 0.06)
    k.stripes(dx, deck + 1.3, dz + 2.31, 4.5, 0.2, 12)
    lattice(k, 2.1, 0.5, deck + 1.4, 26.6, 9, GALV, 0.11, 0.055, ox=dx, oz=dz)
    k.B(dx, 26.8, dz, 1.4, 0.3, 1.4, IRON, 0.03)
    k.R((dx, 26.9, dz), (dx, 28.6, dz), 0.05, GALV, 5)
    k.light(dx, 28.6, dz, NAV_RED, 0.16)
    k.R((dx, deck + 1.4, dz), (dx, 26.7, dz), 0.07, STEEL, 6)
    k.B(dx, 15.0, dz, 0.9, 1.1, 0.6, HAZARD, 0.05)
    k.B(dx, 18.5, dz + 0.9, 2.0, 0.08, 1.0, GALV, 0.01)
    for j in range(7):
        k.R((dx - 0.75 + j * 0.25, deck + 1.4, dz + 1.0), (dx - 0.75 + j * 0.25, 19.0, dz + 0.75), 0.05, RUST, 4)
    # Flare stack on the far corner, three-legged, with its pilot flame.
    fx, fz = 6.5, -6.5
    lattice(k, 0.95, 0.3, deck, 22.6, 8, GALV, 0.07, 0.04, sides=3, ox=fx, oz=fz)
    k.R((fx, deck, fz), (fx, 23.3, fz), 0.16, RUST, 8)
    k.C(fx, 23.5, fz, 0.3, 0.5, INK, 0.2, n=10)
    k.S(fx, 23.95, fz, 0.24, FLAME, (1, 1.7, 1), u=8, v=5)
    # Process modules: separators, compressor house, pipe rack, mud tanks and lifeboats.
    for j, z in enumerate((3.2, 5.0)):
        k.bullet((1.2, deck + 1.25, z), (5.6, deck + 1.25, z), 0.72, (BLUE, TEAL)[j], 14, bands=3)
        for x in (2.0, 4.8):
            k.B(x, deck + 0.3, z, 0.3, 0.6, 1.3, IRON, 0.02)
        k.R((3.4, deck + 1.9, z), (3.4, deck + 2.9, z), 0.12, STEEL, 6)
    k.pipe([(3.4, deck + 2.9, 3.2), (3.4, deck + 2.9, 5.0), (3.4, deck + 2.9, 6.6), (6.9, deck + 2.9, 6.6), (6.9, deck + 2.9, -5.6)], 0.13, COPPER, 6)
    for z in (6.6, 2.0, -2.6):
        k.R((6.9, deck, z), (6.9, deck + 2.9, z), 0.08, IRON, 5)
    k.B(-0.6, deck + 1.3, 5.6, 2.4, 2.6, 2.8, ORANGE, 0.08)
    for j in range(6):
        k.B(-0.6, deck + 0.6 + j * 0.36, 7.02, 2.0, 0.08, 0.04, INK, 0, rx=0.4)
    k.C(-0.6, deck + 3.2, 5.6, 0.3, 1.3, INK, n=10)
    for j in range(3):
        k.B(-0.5 + j * 1.5, deck + 0.55, -6.4, 1.3, 1.1, 1.8, HAZARD, 0.05)
    for z in (-1.5, 1.6):
        k.bullet((-8.25, deck + 1.0, z - 1.1), (-8.25, deck + 1.0, z + 1.1), 0.62, ORANGE, 10, bands=0)
        k.B(-8.25, deck + 1.68, z, 0.5, 0.3, 0.9, ORANGE, 0.06)
        for s in (-0.8, 0.8):
            k.pipe([(-7.5, deck, z + s), (-7.5, deck + 2.3, z + s), (-8.25, deck + 2.3, z + s), (-8.25, deck + 1.6, z + s)], 0.05, GALV, 5, elbow=False)
    # Crane pedestal (the cab and jib are the rotor).
    px, py, pz = mod.PIVOT
    k.C(px, (deck + py) / 2, pz, 0.6, py - deck, IVORY, n=14)
    k.C(px, py - 0.12, pz, 0.85, 0.24, IRON, n=14)
    k.C(px, deck + 0.2, pz, 0.9, 0.4, IRON, n=12)
    for j, (x, z, m) in enumerate(((half, half, NAV_GREEN), (-half, half, NAV_RED), (half, -half, NAV_GREEN), (-half, -half, NAV_RED))):
        k.light(x * 0.97, deck + 1.15, z * 0.97, m, 0.1)
    for x, z, yaw in ((0, 7.4, pi), (-7.4, 2.5, pi / 2), (7.4, 3, -pi / 2)):
        k.R((x, deck, z), (x, deck + 3.6, z), 0.06, GALV, 5)
        k.flood(x, deck + 3.7, z, yaw)
    for port in mod.PIPE_PORTS:
        k.flange(port, 0.9)
    k.post(mod.CABLE)
    # The cable post stands in the sea: give it a braced arm from the leg instead of a bare mast.
    cx, cy, cz = mod.CABLE
    k.R((-6.3, 4.6, -6.3), (cx, cy - 0.5, cz), 0.07, GALV, 5)
    k.R((-6.3, 2.0, -6.3), (cx, 2.6, cz), 0.07, GALV, 5)
    # Rotor: crane cab, A-frame and lattice jib slewing about the pedestal (origin at the slew ring), jib toward -X.
    r = rot
    r.C(0, 0.15, 0, 0.9, 0.3, INK, n=14)
    r.B(0.3, 1.1, 0, 2.2, 1.7, 1.7, HAZARD, 0.08)
    r.B(-0.3, 1.3, 0.86, 1.0, 0.8, 0.03, GLASS, 0)
    r.B(-0.82, 1.3, 0.3, 0.03, 0.8, 0.9, GLASS, 0)
    r.B(1.55, 0.9, 0, 0.6, 1.3, 1.5, IRON, 0.05)
    tip = Vector((-7.6, 5.6, 0))
    for sz in (-0.45, 0.45):
        r.R((-0.7, 0.5, sz), tip + Vector((0, -0.25, sz * 0.25)), 0.07, HAZARD, 5)
        r.R((0.9, 1.9, sz), (0.2, 4.4, 0), 0.07, IRON, 5)
    r.R((-0.7, 1.4, 0), tip + Vector((0, 0.25, 0)), 0.07, HAZARD, 5)
    for j in range(8):
        t0, t1 = j / 8, (j + 1) / 8
        a = Vector((-0.7, 0.5, 0.45)).lerp(tip + Vector((0, -0.25, 0.11)), t0)
        b = Vector((-0.7, 1.4, 0)).lerp(tip + Vector((0, 0.25, 0)), t1)
        c = Vector((-0.7, 0.5, -0.45)).lerp(tip + Vector((0, -0.25, -0.11)), t0)
        r.R(a, b, 0.035, HAZARD, 4)
        r.R(c, b, 0.035, HAZARD, 4)
        r.R(a, c, 0.03, HAZARD, 4)
    r.R((0.2, 4.4, 0), tip, 0.025, INK, 4)
    r.R(tip, tip + Vector((0, -6.0, 0)), 0.02, INK, 4)
    r.B(tip.x, tip.y - 6.2, 0, 0.3, 0.4, 0.2, HAZARD, 0.03)
    r.S(tip.x, tip.y + 0.2, 0, 0.1, NAV_RED, u=6, v=4)
    lamp.B(ax, deck + 6.72, az + 3.13, 5.2, 0.14, 0.04, LAMP, 0)
    lamp.C(-5.3, 1.2, 10.9, 0.1, 0.9, LAMP, n=8)
    lamp.C(5.3, 1.2, 10.9, 0.1, 0.9, LAMP, n=8)
    return {"body": k, "rotor": rot, "lamp": lamp}


BUILDERS = {"oil_pump": oil_pump, "oil_derrick": oil_derrick, "oil_platform": oil_platform}
