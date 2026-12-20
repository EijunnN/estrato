"""Refining plants of G11: distillation tower, cracker, fuel refinery, polymer plant and chemical plant."""
from petro_kit import *  # noqa: F403


def column(k, x, z, r, h, m, trays, y0=0.5, band_m=STEEL, platforms=(), ladder_yaw=0.0):
    """A process column on a skirt: tray bands, manholes, ring platforms with rails and a caged ladder."""
    k.C(x, y0 / 2 + 0.1, z, r * 1.08, y0 + 0.2, IRON, n=20)
    k.tank(x, y0, z, r, h - y0, m, dome=0.55, n=22)
    for j in range(trays):
        y = y0 + 1.0 + j * (h - y0 - 2.2) / max(1, trays - 1)
        k.band(x, y, z, r + 0.03, band_m, 0.08, 22)
        if j % 2 == 0:
            a = ladder_yaw + 1.9
            k.C(x + sin(a) * r, y + 0.55, z + cos(a) * r, 0.3, 0.12, IRON, rx=pi / 2, ry=a, n=10)
            k.bolts((x + sin(a) * (r + 0.07), y + 0.55, z + cos(a) * (r + 0.07)), 0.24, 6, (sin(a), 0, cos(a)), s=0.04)
    for y in platforms:
        k.C(x, y - 0.05, z, r + 0.95, 0.1, GALV, n=14)
        ring = [(x + sin(j * pi / 6) * (r + 0.9), y, z + cos(j * pi / 6) * (r + 0.9)) for j in range(13)]
        k.rail(ring, step=2.0, h=1.0)
        for j in range(4):
            a = j * pi / 2 + 0.4
            k.R((x + sin(a) * r, y - 0.9, z + cos(a) * r), (x + sin(a) * (r + 0.85), y - 0.1, z + cos(a) * (r + 0.85)), 0.04, IRON, 4)
    k.ladder(x + sin(ladder_yaw) * (r + 0.02), z + cos(ladder_yaw) * (r + 0.02), y0 + 0.3, h - 0.6, ladder_yaw)


def distiller(mod):
    k, lamp = K(), K()
    k.slab(8.6, 8.6, 0.26)
    # Three columns of different heights: the atmospheric tower, the stripper and the stabilizer.
    column(k, -0.9, -1.5, 1.2, 22.4, IVORY, 13, platforms=(7.5, 14.0, 20.2), ladder_yaw=2.6)
    column(k, 1.9, 0.9, 0.86, 16.0, STEEL, 9, band_m=BRASS, platforms=(6.0, 13.4), ladder_yaw=0.6)
    column(k, -2.3, 2.0, 0.66, 11.2, TEAL, 6, platforms=(9.0,), ladder_yaw=-1.2)
    for x, y, z in ((-0.9, 22.5, -1.5), (1.9, 16.1, 0.9), (-2.3, 11.3, 2.0)):
        k.light(x, y, z, NAV_RED, 0.13, pole=0.35)
    k.stripes(-0.9, 21.2, -0.28, 1.6, 0.5, 8, 0)
    k.C(-0.9, 19.0, -1.5, 1.225, 0.9, ACCENT, n=22)
    k.C(-0.9, 17.9, -1.5, 1.225, 0.3, RED, n=22)
    # Overhead vapour line arching down to the condenser drum, and the reflux return.
    k.pipe([(-0.9, 22.3, -1.5), (-0.9, 23.3, -1.5), (-0.9, 23.3, 0.3), (0.6, 23.3, 0.3), (0.6, 7.2, 3.1), (0.6, 6.3, 3.1)], 0.24, COPPER, 10)
    k.bullet((-1.1, 5.6, 3.2), (2.6, 5.6, 3.2), 0.72, BLUE, 16, bands=3)
    for x in (-0.6, 2.1):
        k.R((x, 0.26, 2.7), (x, 4.95, 2.7), 0.09, IRON, 6)
        k.R((x, 0.26, 3.7), (x, 4.95, 3.7), 0.09, IRON, 6)
        k.R((x, 0.4, 2.7), (x, 4.8, 3.7), 0.04, GALV, 4)
    k.B(0.75, 4.92, 3.2, 3.4, 0.12, 1.5, IRON, 0.02)
    k.pipe([(2.3, 5.0, 3.2), (2.3, 3.6, 3.2), (1.9, 3.6, 1.8)], 0.13, STEEL, 8)
    # Side draws: one line from each column down to its outlet flange, with a block valve on each.
    outs = mod.PIPE_PORTS[1:]
    draws = [((-0.9, 15.0, -0.3), ORANGE), ((1.9, 9.0, 1.76), BRASS), ((-2.3, 6.0, 2.66), TEAL)]
    for port, (src, m), dz in zip(outs, draws, (0, 0, 0)):
        q = inward(port, 0.8)
        k.pipe([src, (q[0] - 0.4, src[1], q[2]), (q[0] - 0.4, 1.2, q[2]), q], 0.16, m, 8)
        k.C(q[0] - 0.4, 2.3, q[2], 0.24, 0.3, RED, n=10)
        k.C(q[0] - 0.7, 2.3, q[2], 0.2, 0.05, HAZARD, rz=pi / 2, n=10)
    # Fired heater: the crude passes through it on its way from the inlet to the tower.
    hx, hz = -2.9, -2.2
    k.B(hx, 2.4, hz, 2.4, 3.6, 2.4, RUST, 0.08)
    k.B(hx, 4.7, hz, 1.7, 1.1, 1.7, RUST, 0.06, taper=(0.55, 0.55))
    k.C(hx, 8.0, hz, 0.42, 5.6, INK, 0.34, n=12)
    k.C(hx, 10.7, hz, 0.46, 0.25, STEEL, n=12)
    for j in range(4):
        k.R((hx + (-0.9, 0.9, 0.9, -0.9)[j], 0.26, hz + (-0.9, -0.9, 0.9, 0.9)[j]), (hx + (-0.9, 0.9, 0.9, -0.9)[j], 0.7, hz + (-0.9, -0.9, 0.9, 0.9)[j]), 0.12, IRON, 6)
    for j in range(3):
        k.B(hx - 0.6 + j * 0.6, 1.5, hz + 1.21, 0.3, 0.3, 0.03, EMBER, 0)
        k.B(hx - 1.21, 1.5, hz - 0.6 + j * 0.6, 0.03, 0.3, 0.3, EMBER, 0)
    for j in range(5):
        k.B(hx, 2.3 + j * 0.42, hz + 1.22, 2.1, 0.06, 0.04, IRON, 0)
    q = inward(mod.PIPE_PORTS[0], 0.8)
    k.pipe([q, (-4.2, 1.2, -1.0), (-4.2, 1.2, -2.2)], 0.2, STEEL, 10)
    k.pipe([(hx + 1.2, 3.6, hz), (-0.9, 3.6, -2.4)], 0.2, STEEL, 10)
    # Pipe rack along the outlets, pump skid, floodlights and the control cabin with the status lights.
    for z in (-3.0, 3.0):
        k.R((3.6, 0.26, z), (3.6, 4.0, z), 0.1, IRON, 6)
    k.R((3.6, 4.0, -3.0), (3.6, 4.0, 3.0), 0.1, IRON, 6)
    for j, m in enumerate((COPPER, STEEL, BLUE)):
        k.R((3.3 + j * 0.3, 4.2, -3.2), (3.3 + j * 0.3, 4.2, 3.2), 0.09, m, 6)
    k.B(2.6, 1.3, -3.0, 1.7, 2.1, 1.6, IVORY, 0.06)
    k.B(2.6, 2.42, -3.0, 1.9, 0.14, 1.8, ACCENT, 0.03)
    k.B(2.6, 1.55, -2.19, 1.2, 0.6, 0.03, WARM, 0)
    k.sign(2.6, 0.8, -2.19, 0, BLUE, 0.8, 0.3, 2)
    k.flood(0.4, 7.7, -0.3, 0.6)
    k.flood(2.9, 6.1, 1.6, 0.9)
    k.flood(-1.6, 14.2, -0.3, -0.5)
    sockets(k, mod, back=0.85)
    lamp.B(2.6, 2.05, -2.18, 1.3, 0.12, 0.04, LAMP, 0)
    for y in (7.6, 14.1, 20.3):
        lamp.C(-0.9, y + 1.15, -0.28 + 0.9, 0.08, 0.12, LAMP, n=8)
    return {"body": k, "lamp": lamp}


def cracker(mod):
    k, rot, lamp = K(), K(), K()
    k.slab(8.4, 8.4, 0.26)
    # Two cracking furnaces on legs: firebox, tapering convection section and stack, with the coils outside.
    for i, (fx, fz, top) in enumerate(((-2.2, 0.9, 11.6), (-2.2, -2.2, 10.2))):
        for sx in (-1, 1):
            for sz in (-1, 1):
                k.R((fx + sx * 1.1, 0.26, fz + sz * 1.1), (fx + sx * 1.1, 1.3, fz + sz * 1.1), 0.13, IRON, 6)
        k.B(fx, 3.3, fz, 2.7, 4.0, 2.7, RUST if i else ORANGE, 0.09)
        k.B(fx, 6.0, fz, 2.3, 1.5, 2.3, IRON, 0.06, taper=(0.42, 0.42))
        k.C(fx, (6.7 + top) / 2, fz, 0.44, top - 6.7, INK, 0.36, n=12)
        k.C(fx, top, fz, 0.48, 0.24, STEEL, n=12)
        k.light(fx, top + 0.1, fz, NAV_RED, 0.1)
        for y in (2.0, 3.3, 4.6):
            k.B(fx, y, fz, 2.78, 0.1, 2.78, IRON, 0.02)
        # Serpentine coil on the wall facing +X: tubes with return bends.
        for j in range(7):
            y = 1.75 + j * 0.5
            k.R((fx + 1.42, y, fz - 1.0), (fx + 1.42, y, fz + 1.0), 0.075, COPPER, 6)
            s = 1 if j % 2 else -1
            if j < 6:
                k.pipe([(fx + 1.42, y, fz + s * 1.0), (fx + 1.52, y + 0.25, fz + s * 1.14), (fx + 1.42, y + 0.5, fz + s * 1.0)], 0.075, COPPER, 6)
        for j in range(3):  # burner peep sights
            k.B(fx - 0.8 + j * 0.8, 1.55, fz + 1.36, 0.26, 0.26, 0.03, EMBER, 0)
            k.B(fx - 0.8 + j * 0.8, 1.55, fz + 1.37, 0.34, 0.34, 0.02, INK, 0)
            k.C(fx - 0.8 + j * 0.8, 1.08, fz, 0.16, 0.5, IRON, n=8)
        k.B(fx, 1.32, fz, 2.5, 0.08, 2.5, EMBER, 0)
    k.ladder(-3.57, 0.9, 0.3, 6.6, -pi / 2)
    k.B(-2.2, 6.75, -0.65, 1.2, 0.08, 3.4, GALV, 0.01)
    k.rail([(-2.75, 6.8, -1.2), (-2.75, 6.8, -0.1)], h=0.9)
    # Reactor and fractionator: a fat riser vessel with a cyclone head, and a slim column.
    k.tank(1.4, 0.9, 1.9, 1.05, 6.6, IVORY, 0.5, 20, (0.2, 0.5, 0.8), BRASS)
    k.legs(1.4, 1.9, 0.9, 1.3, 4)
    k.L([(1.05, 7.3), (0.5, 8.4), (0.3, 8.9), (0.3, 9.5)], STEEL, 1.4, 0, 1.9, 16)
    k.C(1.4, 8.0, 1.9, 0.75, 0.9, GALV, 0.45, n=14)
    k.pipe([(1.4, 9.5, 1.9), (1.4, 9.9, 1.9), (-0.6, 9.9, 1.9), (-0.6, 7.0, 0.9), (-1.1, 6.4, 0.9)], 0.18, COPPER, 8)
    k.C(1.4, 4.3, 1.9, 1.075, 0.7, ACCENT, n=20)
    # Fin-fan air cooler on stilts (its fan is the rotor).
    px, py, pz = mod.PIVOT
    for sx in (-1, 1):
        for sz in (-1, 1):
            k.R((px + sx * 1.35, 0.26, pz + sz * 1.35), (px + sx * 1.35, py - 0.7, pz + sz * 1.35), 0.1, IRON, 6)
        k.R((px + sx * 1.35, 0.6, pz - 1.35), (px + sx * 1.35, py - 1.0, pz + 1.35), 0.045, GALV, 4)
        k.R((px - 1.35, py - 1.0, pz + sx * 1.35), (px + 1.35, 0.6, pz + sx * 1.35), 0.045, GALV, 4)
    k.B(px, py - 0.55, pz, 3.1, 0.5, 3.1, GALV, 0.04)
    for j in range(12):
        k.B(px - 1.35 + j * 0.245, py - 0.55, pz + 1.56, 0.07, 0.4, 0.03, INK, 0)
        k.B(px + 1.56, py - 0.55, pz - 1.35 + j * 0.245, 0.03, 0.4, 0.07, INK, 0)
    k.L([(1.25, py - 0.3), (1.25, py + 0.15), (1.36, py + 0.4)], IRON, px, 0, pz, 20)
    k.R((px - 1.25, py - 0.1, pz), (px + 1.25, py - 0.1, pz), 0.05, IRON, 4)
    k.R((px, py - 0.1, pz - 1.25), (px, py - 0.1, pz + 1.25), 0.05, IRON, 4)
    k.C(px, py - 0.12, pz, 0.26, 0.3, GREEN, n=10)
    k.pipe([(1.4, 6.0, 0.9), (1.4, 6.0, pz + 1.0), (px - 0.6, py - 0.85, pz + 1.0)], 0.16, STEEL, 8)
    # Quench drum and the manifolds to the sockets.
    k.bullet((0.4, 1.5, -3.3), (3.6, 1.5, -3.3), 0.62, TEAL, 14, bands=2)
    for x in (0.9, 3.1):
        k.B(x, 0.6, -3.3, 0.26, 0.7, 1.1, IRON, 0.02)
    ins, outs = mod.PIPE_PORTS[:2], mod.PIPE_PORTS[2:]
    for port, tz in zip(ins, (-2.2, 0.9)):
        q = inward(port, 0.8)
        k.pipe([q, (-3.95, 1.2, q[2]), (-3.95, 1.2, tz), (-3.55, 1.2, tz)], 0.17, STEEL, 8)
    for port, src, m in zip(outs, ((3.6, 1.5, -3.3), (3.0, 3.0, 0.0), (1.4, 2.4, 2.9)), (TEAL, COPPER, BRASS)):
        q = inward(port, 0.8)
        k.pipe([q, (q[0] - 0.3, 1.2, q[2]), (q[0] - 0.3, src[1], q[2]), src], 0.15, m, 8)
    k.pipe([(3.0, 3.0, 0.0), (1.4, 3.0, 0.9)], 0.15, COPPER, 8)
    k.B(0.2, 1.15, -4.2, 1.5, 0.5, 0.9, IRON, 0.05, taper=(1.5, 1.2))  # catalyst hopper over the belt mouth
    k.B(3.6, 1.0, 3.5, 0.6, 1.5, 0.5, IVORY, 0.04)
    k.sign(3.6, 1.3, 3.76, 0, RED, 0.44, 0.3)
    k.flood(0.3, 6.9, 2.7, 0.3)
    sockets(k, mod, back=0.85)
    for j in range(6):
        a = j * pi / 3
        rot.B(sin(a) * 0.62, 0, cos(a) * 0.62, 0.34, 0.03, 1.05, IVORY, 0, ry=a, rz=0.32)
    rot.C(0, 0, 0, 0.2, 0.16, HAZARD, n=10)
    lamp.B(3.6, 1.62, 3.76, 0.4, 0.1, 0.03, LAMP, 0)
    lamp.C(-2.2, 6.95, 0.35, 0.09, 0.3, LAMP, n=8)
    return {"body": k, "rotor": rot, "lamp": lamp}


def fuel_refinery(mod):
    k, rot, lamp = K(), K(), K()
    k.slab(9.2, 9.0, 0.26)
    # A horizontal battery: three bullet vessels stepped on saddle frames, joined by a pipe bridge.
    vessels = (((-3.4, 2.3, -2.6), (2.6, 2.3, -2.6), 1.0, IVORY), ((-2.2, 4.6, -1.2), (3.6, 4.6, -1.2), 0.82, ORANGE), ((-3.6, 3.2, 0.5), (1.4, 3.2, 0.5), 0.7, STEEL))
    for a, b, r, m in vessels:
        k.bullet(a, b, r, m, 18, bands=3, band_m=BRASS if m is STEEL else STEEL)
        for t in (0.2, 0.8):
            x = a[0] + (b[0] - a[0]) * t
            k.B(x, (a[1] - r) / 2 + 0.13, a[2], 0.34, a[1] - r - 0.2, r * 1.5, IRON, 0.03)
            k.B(x, a[1] - r * 0.75, a[2], 0.4, r * 0.55, r * 1.9, IRON, 0.05)
        k.C((a[0] + b[0]) / 2, a[1] + r + 0.12, a[2], 0.3, 0.3, IRON, n=10)
        k.bolts(((a[0] + b[0]) / 2, a[1] + r + 0.28, a[2]), 0.24, 6, (0, 1, 0), s=0.04)
    k.B(0.6, 4.6, -1.2, 1.6, 1.68, 0.3, ACCENT, 0.02)
    # Stacked shell-and-tube exchangers and a short stabilizer column.
    for j in range(3):
        k.bullet((2.6, 0.85 + j * 0.85, 1.4), (2.6, 0.85 + j * 0.85, 3.6), 0.36, (BLUE, TEAL, BLUE)[j], 12, bands=2)
        k.C(2.6, 0.85 + j * 0.85, 3.75, 0.42, 0.1, STEEL, rx=pi / 2, n=12)
    for z in (1.7, 3.3):
        k.B(2.6, 1.5, z, 1.0, 2.5, 0.12, IRON, 0.02)
    k.tank(4.0, 0.6, 2.9, 0.55, 7.6, IVORY, 0.5, 16, (0.2, 0.4, 0.6, 0.8), STEEL)
    k.C(4.0, 0.45, 2.9, 0.62, 0.4, IRON, n=16)
    k.ladder(4.0, 2.33, 0.9, 7.6, pi)
    k.light(4.0, 8.25, 2.9, NAV_RED, 0.09)
    # Pipe bridge over everything, with drop legs to each vessel.
    for x in (-4.0, 0.0, 3.4):
        for z in (-3.9, 1.6):
            k.R((x, 0.26, z), (x, 6.4, z), 0.09, IRON, 6)
        k.R((x, 6.4, -3.9), (x, 6.4, 1.6), 0.09, IRON, 6)
        k.R((x, 5.2, -3.9), (x, 6.4, -2.9), 0.04, GALV, 4)
    for j, m in enumerate((COPPER, STEEL, BLUE, BRASS)):
        z = -3.3 + j * 0.55
        k.R((-4.3, 6.6, z), (3.7, 6.6, z), 0.11, m, 6)
    for x, z, y in ((-1.6, -2.75, 3.3), (1.2, -2.2, 5.4), (-0.8, 0.5, 3.9)):
        k.R((x, y, z), (x, 6.6, z), 0.09, STEEL, 6)
    # Pump house: the flywheel of the transfer pump is the rotor.
    px, py, pz = mod.PIVOT
    k.B(px - 0.2, 0.9, pz + 0.1, 1.9, 1.3, 1.5, IRON, 0.07)
    k.C(px - 0.9, 1.5, pz + 0.1, 0.42, 1.2, GREEN, rz=pi / 2, n=14)
    for j in range(5):
        k.C(px - 1.35 + j * 0.2, 1.5, pz + 0.1, 0.45, 0.03, INK, rz=pi / 2, n=14)
    k.C(px, py, pz, 0.14, 0.9, STEEL, rz=pi / 2, n=8)
    for s in (-1, 1):
        k.B(px + s * 0.42, py - 0.2, pz, 0.1, 0.8, 0.3, IRON, 0.03)
    k.B(px, py + 1.0, pz, 0.5, 0.06, 2.1, HAZARD, 0.02)  # belt guard arch
    for s in (-1, 1):
        k.B(px, py + 0.2, pz + s * 1.03, 0.5, 1.7, 0.05, HAZARD, 0.02)
    ins, outs = mod.PIPE_PORTS[:2], mod.PIPE_PORTS[2:]
    for port, y in zip(ins, (2.3, 3.2)):
        q = inward(port, 0.8)
        k.pipe([q, (-4.5, 1.2, q[2]), (-4.5, y, q[2] * 0.4 - 0.9)], 0.17, STEEL, 8)
    for port, m in zip(outs, (ORANGE, BRASS)):
        q = inward(port, 0.8)
        k.pipe([q, (4.55, 1.2, q[2]), (4.55, 4.6 if m is ORANGE else 2.3, -1.2 if m is ORANGE else -2.6)], 0.16, m, 8)
        k.C(4.55, 2.0, q[2], 0.24, 0.28, RED, n=10)
    k.B(-0.2, 1.2, 3.4, 1.5, 1.9, 1.2, IVORY, 0.06)
    k.B(-0.2, 2.22, 3.4, 1.7, 0.12, 1.4, ACCENT, 0.03)
    k.B(-0.2, 1.4, 4.01, 1.0, 0.5, 0.03, WARM, 0)
    k.sign(-0.2, 0.7, 4.01, 0, ORANGE, 0.7, 0.28, 2)
    k.flood(0, 6.7, 1.7, 0)
    sockets(k, mod, back=0.85)
    rot.C(0, 0, 0, 0.82, 0.16, IRON, rz=pi / 2, n=22)
    rot.C(0, 0, 0, 0.86, 0.1, HAZARD, rz=pi / 2, n=22)
    for j in range(3):
        rot.B(0, 0, 0, 0.18, 1.5, 0.14, STEEL, 0, rx=j * pi / 3)
    rot.C(0, 0, 0, 0.2, 0.3, INK, rz=pi / 2, n=10)
    lamp.B(-0.2, 1.85, 4.02, 1.1, 0.1, 0.03, LAMP, 0)
    return {"body": k, "rotor": rot, "lamp": lamp}


def polymer_plant(mod):
    k, rot, lamp = K(), K(), K()
    k.slab(8.4, 8.4, 0.26)
    # Three pellet silos with cone bottoms on a shared frame, of different heights.
    for i, (x, h, m) in enumerate(((-2.4, 9.3, IVORY), (0.0, 8.2, WHITE), (2.4, 7.2, IVORY))):
        z = -2.2
        k.L([(0.14, 2.3), (0.95, 3.7), (0.95, h - 0.5), (0.55, h - 0.1), (0.01, h)], m, x, 0, z, 20)
        for y in (4.3, 5.6, h - 0.9):
            k.band(x, y, z, 0.975, STEEL, 0.07)
        k.C(x, (3.9 + h - 1.2) / 2, z, 0.965, 0.5, (BLUE, ACCENT, TEAL)[i], n=20)
        k.legs(x, z, 0.95, 3.7, 4, IRON, 0.08, brace=True)
        k.C(x, 2.05, z, 0.16, 0.5, IRON, n=8)
        k.C(x, h + 0.12, z, 0.24, 0.24, IRON, n=8)
        k.pipe([(x, h + 0.2, z), (x, h + 0.55, z), (x, h + 0.55, -0.6)], 0.1, STEEL, 6)
    k.pipe([(-2.4, 9.85, -0.6), (2.4, 7.75, -0.6)], 0.1, STEEL, 6)
    k.ladder(-2.4, -3.17, 0.3, 9.0, pi)
    k.B(0, 3.72, -2.2, 6.4, 0.1, 0.3, IRON, 0.02)
    # Extruder line along Z: feed hopper, heated barrel, die head, cooling rolls and the take-up reel.
    k.B(0, 0.75, 0.6, 1.4, 1.0, 4.4, IRON, 0.07)
    k.B(0, 2.3, -1.0, 1.2, 1.1, 1.2, STEEL, 0.05, taper=(1.6, 1.6))
    k.C(0, 1.75, -1.0, 0.3, 0.5, IRON, n=10)
    k.R((0, 1.6, -1.6), (0, 1.6, 1.3), 0.32, GALV, 14)
    for j in range(6):
        k.R((0, 1.6, -0.75 + j * 0.36), (0, 1.6, -0.6 + j * 0.36), 0.36, EMBER if j % 2 else COPPER, 14)
    k.B(0, 1.6, 1.5, 0.9, 0.7, 0.4, INK, 0.06)
    k.B(0, 1.6, 1.72, 0.7, 0.05, 0.05, EMBER, 0)
    k.C(0, 1.6, -2.0, 0.42, 0.8, GREEN, rx=pi / 2, n=14)
    px, py, pz = mod.PIVOT
    for s in (-1, 1):
        k.B(s * 0.95, 1.9, pz, 0.12, 3.3, 0.5, ORANGE, 0.03)
        k.B(s * 0.95, 0.4, pz, 0.3, 0.3, 1.2, INK, 0.03)
        for y in (2.2, 2.75):
            k.C(s * 0.0, y, pz - 0.55 + (y - 2.2), 0.11, 1.7, STEEL, rz=pi / 2, n=8)
    k.C(0, py, pz, 0.07, 2.1, STEEL, rz=pi / 2, n=8)
    k.B(0, 2.0, 1.95, 1.5, 0.02, 0.5, CYAN, 0, rx=-0.9)  # the sheet rising from the die
    # Chiller, gas line and the sockets.
    k.B(3.0, 1.2, 1.4, 1.5, 1.9, 2.2, TEAL, 0.07)
    for j in range(6):
        k.B(3.76, 0.6 + j * 0.26, 1.4, 0.03, 0.12, 1.8, INK, 0)
    k.C(3.0, 2.3, 1.4, 0.55, 0.3, INK, n=14)
    k.B(-3.0, 1.0, 1.6, 1.3, 1.5, 1.6, IVORY, 0.06)
    k.B(-3.0, 1.82, 1.6, 1.5, 0.12, 1.8, ACCENT, 0.03)
    k.B(-3.0, 1.2, 2.41, 0.9, 0.5, 0.03, WARM, 0)
    k.sign(-3.0, 0.6, 2.41, 0, GREEN, 0.7, 0.26, 2)
    ins, out = mod.PIPE_PORTS[:2], mod.PIPE_PORTS[2]
    for port in ins:
        q = inward(port, 0.8)
        k.pipe([q, (-3.9, 1.2, q[2]), (-3.9, 2.6, q[2]), (-0.6, 2.6, q[2] * 0.3 - 0.9)], 0.15, STEEL if port[2] < 0 else BRASS, 8)
    q = inward(out, 0.8)
    k.pipe([q, (3.9, 1.2, 0), (3.9, 1.2, 1.0)], 0.15, TEAL, 8)
    k.flood(0, 4.0, -1.25, 0)
    sockets(k, mod, back=0.85)
    rot.C(0, 0, 0, 0.62, 1.3, CYAN, rz=pi / 2, n=20)
    for s in (-1, 1):
        rot.C(s * 0.7, 0, 0, 0.86, 0.06, STEEL, rz=pi / 2, n=20)
        for j in range(4):
            rot.B(s * 0.74, 0, 0, 0.03, 1.6, 0.12, INK, 0, rx=j * pi / 4)
    lamp.B(-3.0, 1.58, 2.42, 1.0, 0.1, 0.03, LAMP, 0)
    return {"body": k, "rotor": rot, "lamp": lamp}


def chem_plant(mod):
    k, rot, lamp = K(), K(), K()
    k.slab(8.6, 8.6, 0.26)
    px, py, pz = mod.PIVOT
    # The stirred reactor: a caged sphere open between its ribs, so the stirrer and the glowing charge show.
    r = 1.55
    k.L([(0.01, py - r), (r * 0.55, py - r * 0.84), (r * 0.9, py - r * 0.44), (r, py - r * 0.12)], STEEL, px, 0, pz, 22)
    k.L([(r, py + r * 0.62 - 0.5), (r * 0.8, py + r * 0.6), (r * 0.45, py + r * 0.9), (0.01, py + r)], STEEL, px, 0, pz, 22)
    for j in range(10):
        a = j * pi / 5
        k.R((px + sin(a) * r, py - r * 0.12, pz + cos(a) * r), (px + sin(a) * r, py + r * 0.3, pz + cos(a) * r), 0.06, BRASS, 5)
    k.C(px, py - r * 0.3, pz, r * 0.86, 0.04, mat("#7dff5a", glow=1.6, rough=0.2), n=22)
    k.hoop(px, py - r * 0.12, pz, r - 0.02, BRASS, 0.1, 0.07, 22)
    k.hoop(px, py + r * 0.3, pz, r - 0.02, BRASS, 0.1, 0.07, 22)
    k.legs(px, pz, r * 0.8, py - r * 0.5, 5, IRON, 0.09)
    k.C(px, py + r + 0.5, pz, 0.34, 1.0, GREEN, n=12)  # stirrer drive
    k.C(px, py + r + 0.05, pz, 0.5, 0.14, IRON, n=12)
    # A Horton sphere on legs and a small head sphere high on a tower, joined by glass ducts.
    k.S(2.1, 3.1, -2.0, 1.6, IVORY, u=22, v=12)
    k.C(2.1, 3.1, -2.0, 1.62, 0.14, ACCENT, n=22)
    k.legs(2.1, -2.0, 1.45, 3.0, 6, IRON, 0.09)
    k.C(2.1, 4.8, -2.0, 0.3, 0.3, IRON, n=10)
    k.S(1.9, 8.0, 2.0, 1.0, STEEL, u=18, v=10)
    k.band(1.9, 8.0, 2.0, 1.02, BRASS, 0.08, 18)
    for sx in (-1, 1):
        for sz in (-1, 1):
            k.R((1.9 + sx * 0.85, 0.26, 2.0 + sz * 0.85), (1.9 + sx * 0.6, 7.4, 2.0 + sz * 0.6), 0.08, IRON, 6)
    for y in (2.4, 4.8):
        for j in range(4):
            a, b = j * pi / 2 + pi / 4, (j + 1) * pi / 2 + pi / 4
            rr = 1.2 - y * 0.03
            k.R((1.9 + sin(a) * rr, y, 2.0 + cos(a) * rr), (1.9 + sin(b) * rr, y + 2.2, 2.0 + cos(b) * rr), 0.04, GALV, 4)
    glass = mat("#6ff0ff", glow=0.9, rough=0.08, metal=0.3)
    k.pipe([(px, py + r * 0.95, pz + 0.5), (px, 8.9, pz + 0.5), (1.9, 9.4, 2.0), (1.9, 9.0, 2.0)], 0.13, glass, 8)
    k.pipe([(2.4, 7.2, 1.6), (2.4, 5.4, -1.0), (2.1, 4.9, -2.0)], 0.13, glass, 8)
    k.pipe([(px + 1.4, py - 0.3, pz - 0.5), (0.4, 3.6, -1.2), (0.7, 3.2, -1.7)], 0.13, glass, 8)
    for q in ((px, 8.9, pz + 0.5), (2.4, 5.4, -1.0), (0.4, 3.6, -1.2)):
        k.S(*q, 0.2, BRASS, u=8, v=5)
    # Scrubber column with its vent, on the back corner.
    k.tank(-2.6, 0.5, -2.8, 0.55, 9.3, TEAL, 0.5, 16, (0.15, 0.35, 0.55, 0.75, 0.92), STEEL)
    k.C(-2.6, 0.4, -2.8, 0.62, 0.3, IRON, n=16)
    k.C(-2.6, 10.05, -2.8, 0.2, 0.7, INK, n=8)
    k.light(-2.6, 10.4, -2.8, NAV_RED, 0.08)
    k.ladder(-2.6, -2.23, 0.8, 9.4, 0)
    k.pipe([(-2.6, 6.0, -2.25), (-2.6, 6.0, -0.6), (px - 0.6, py + r * 0.8, pz - 0.8)], 0.11, glass, 6)
    # Dosing skid with drums, the control cabinet, and the sockets.
    for j in range(3):
        k.C(-3.3 + j * 0.75, 0.75, 3.2, 0.32, 0.95, (BLUE, HAZARD, RED)[j], n=12)
        k.C(-3.3 + j * 0.75, 1.25, 3.2, 0.33, 0.04, INK, n=12)
    k.B(-2.55, 0.3, 3.2, 2.5, 0.1, 0.9, IRON, 0.02)
    k.B(3.4, 1.2, 0.4, 0.9, 1.9, 1.4, IVORY, 0.06)
    k.B(3.4, 2.22, 0.4, 1.1, 0.12, 1.6, ACCENT, 0.03)
    k.B(3.86, 1.4, 0.4, 0.03, 0.5, 0.9, WARM, 0)
    k.sign(3.86, 0.75, 0.4, pi / 2, RED, 0.7, 0.26, 2)
    ins, outs = mod.PIPE_PORTS[:2], mod.PIPE_PORTS[2:]
    for port in ins:
        q = inward(port, 0.8)
        k.pipe([q, (-4.0, 1.2, q[2]), (-4.0, 2.9, q[2]), (px - 0.9, py - r * 0.8, pz + q[2] * 0.3)], 0.15, STEEL, 8)
    for port, src in zip(outs, ((2.1, 1.45, -2.0), (1.9, 1.2, 1.2))):
        q = inward(port, 0.8)
        k.pipe([q, (4.1, 1.2, q[2]), (src[0] + 1.0, 1.2, q[2]), src], 0.15, BRASS if port[2] < 0 else TEAL, 8)
    k.B(0.0, 1.05, -4.1, 2.9, 0.5, 0.9, IRON, 0.05, taper=(1.25, 1.2))
    k.B(0, 1.0, 3.9, 1.5, 0.9, 1.2, IRON, 0.05)
    k.flood(3.4, 2.5, 1.0, 0.3)
    sockets(k, mod, back=0.85)
    rot.R((0, r + 0.1, 0), (0, -r * 0.55, 0), 0.07, STEEL, 8)
    for y, w in ((-0.6, 1.9), (0.1, 1.5)):
        for j in range(3):
            a = j * 2 * pi / 3 + y
            rot.B(sin(a) * w * 0.25, y, cos(a) * w * 0.25, 0.1, 0.34, w * 0.5, COPPER, 0.01, ry=a, rz=0.5)
        rot.C(0, y, 0, 0.14, 0.2, INK, n=8)
    lamp.B(3.87, 1.85, 0.4, 0.03, 0.1, 1.0, LAMP, 0)
    lamp.C(px, py + r + 1.08, pz, 0.12, 0.14, LAMP, n=8)
    return {"body": k, "rotor": rot, "lamp": lamp}


BUILDERS = {"distiller": distiller, "cracker": cracker, "fuel_refinery": fuel_refinery, "polymer_plant": polymer_plant, "chem_plant": chem_plant}
