"""Deep-space shipyard, 56 m along Z, built beside a station that lies toward -X. Its origin is the centre of the
berth: the Umbra's origin sits there, its nose toward +Z.

Three build stages, each a mesh added to the last: yard_keel (keel truss under the berth, service spine, docking
collar toward -X), yard_arms (gantry ribs around the berth, stringers, cranes, tanks) and yard_dock (clamps,
umbilicals, boarding tube, control cabin, floodlight housings). yard_lights holds the lenses, windows and strips of
the yard_dock stage only, so it is shown with it. The berth stays clear inside a radius of 7.6 m.
"""
import hz
from hz import *  # noqa: F401,F403

KEEL_Y = -10.6
RIBS = (-20.0, -7.0, 7.0, 20.0)
RIB_R = 9.9
A0, A1 = radians(-150), radians(150)


def P(a, r, z):
    """Point of the berth's cross-section: a = 0 is straight down, 90 deg toward +X, 180 deg up."""
    return Vector((r * sin(a), -r * cos(a), z))


def keel():
    p = Part("yard_keel")
    y = KEEL_Y
    truss(p, (0, y, -28), (0, y, 28), 3.4, 2.6, 14, SLATE, .17, .1, mw=STEEL)
    for z in RIBS:  # node blocks the ribs will stand on
        node = [octa(z - 1.3, 2.0, 1.55, .5, y=y), octa(z + 1.3, 2.0, 1.55, .5, y=y)]
        p.add(loft(node), GRAPHITE)
        skin_panels(p, node, (0, 4), ARMOR, .07, .16)
        skin_panels(p, node, (1, 3, 5, 7), SLATE, .06, .1)
        skin_panels(p, node, (2,), TITAN, .06, .2)
        for s in (-1, 1):
            blk(p, (.12, .5, 1.6), at(s * 2.1, y - .9, z), HAZARD, 0)
    for z0, z1 in ((-18.7, -8.3), (-5.7, 5.7), (8.3, 18.7)):  # deck plates and cable trays between the nodes
        blk(p, (2.2, .1, z1 - z0), at(0, y + 1.3, (z0 + z1) / 2), GRAPHITE, 0)
        for i in range(int((z1 - z0) / 1.6)):
            blk(p, (2.3, .14, .12), at(0, y + 1.34, z0 + .8 + i * 1.6), STEEL, 0)
    for x, r, m in ((1.25, .13, COPPER), (.95, .09, TITAN), (-1.3, .16, STEEL)):
        sweep(p, [(x, y - 1.5, -27.5), (x, y - 1.5, 27.5)], r, m, 5, caps=True)
    for i in range(12):
        z = -24.75 + i * 4.5
        blk(p, (3.0, .12, .2), at(0, y - 1.42, z), SLATE, 0)
    # ends: bumpers, masts, nav lights
    for e in (-1, 1):
        cap = [octa(e * 28 - e * .1, 2.1, 1.7, .6, y=y), octa(e * 29.2, 1.5, 1.2, .5, y=y), octa(e * 29.8, .8, .6, .25, y=y)]
        p.add(loft(cap if e > 0 else cap[::-1]), GRAPHITE)
        skin_panels(p, cap, (0, 2, 4, 6), ARMOR if e > 0 else TITAN, .07, .14, only=(0,))
        antenna(p, (0, y + 1.6, e * 28.6), (0, y + 5.2, e * 29.3), TITAN, .06, NAV_RED)
        stick(p, (0, y + 3.0, e * 28.9), (0, y + 1.4, e * 26.5), .035, STEEL, 3)
        for s in (-1, 1):
            navlight(p, (s * 2.0, y, e * 28.9), NAV_RED if s > 0 else NAV_GREEN, .2, (s, 0, 0))
    # service spine: a pressurised gallery along the station side
    sx, sy = -3.9, y + .5
    for k, (z0, z1) in enumerate(((-24.5, -16.5), (-15.5, -8.5), (-7.5, -1.9), (1.9, 7.5), (8.5, 15.5), (16.5, 24.5))):
        mod = [oval(z0, .7, .7, 10, y=sy, x=sx), oval(z0 + .4, 1.12, 1.12, 10, y=sy, x=sx), oval(z1 - .4, 1.12, 1.12, 10, y=sy, x=sx), oval(z1, .7, .7, 10, y=sy, x=sx)]
        p.add(loft(mod, sharp=.6), ARMOR if k % 2 else TITAN)
        for z in (z0 + .45, z1 - .45):
            band(p, 1.24, .16, .12, at(sx, sy, z, rx=pi / 2), SLATE, 10)
        zc = (z0 + z1) / 2
        for j in (-1, 0, 1):
            blk(p, (.08, .34, .9), at(sx - 1.12, sy + .15, zc + j * 1.5), GLASS, 0)
        blk(p, (.6, .14, z1 - z0 - 1.6), at(sx, sy + 1.14, zc), SLATE, 0)
        handrail(p, [(sx - .34, sy + 1.2, z0 + .9), (sx - .34, sy + 1.2, zc), (sx - .34, sy + 1.2, z1 - .9)], (0, 1, 0), TITAN, .7, .035, False)
        for z in (z0 + 1.2, z1 - 1.2):
            beam(p, (sx + 1.0, sy - .5, z), (-1.7, y - .9, z), .2, .2, STEEL)
            beam(p, (sx + 1.0, sy + .4, z), (-1.7, y + 1.1, z), .2, .2, STEEL)
    for z in (-16, -8, 8, 16):
        p.add(cyl(.72, .72, 1.3, at(sx, sy, z, rx=pi / 2), segs=10, bevel=0), GRAPHITE)
    # docking collar toward the station
    hub = [octa(-1.9, 1.5, 1.5, .5, y=sy, x=sx), octa(1.9, 1.5, 1.5, .5, y=sy, x=sx)]
    p.add(loft(hub), GRAPHITE)
    skin_panels(p, hub, (1, 2, 3, 5, 6, 7), ARMOR, .07, .12)
    xo = axes((0, 0, 1), (-1, 0, 0), (0, 1, 0), (sx, sy, 0))  # local +Y toward the station (-X)
    p.add(rev([(1.2, 1.3), (1.2, 7.2), (1.42, 7.4), (1.42, 7.9)], xo, 14, sharp=.5), TITAN)
    for h in (2.4, 4.0, 5.6):
        band(p, 1.34, .16, .16, xo @ at(0, h, 0), SLATE, 14)
    p.add(rev([(1.1, 7.9), (2.15, 7.9), (2.3, 8.1), (2.3, 8.7), (2.05, 8.95), (1.5, 8.95), (1.5, 8.3), (1.1, 8.3), (1.1, 7.9)], xo, 20), SLATE)
    p.add(cyl(1.5, 1.5, .1, xo @ at(0, 8.3, 0), segs=16, bevel=0), DARK)
    bolts(p, xo @ at(0, 8.96, 0), 1.78, 12, GOLD, .09)
    band(p, 2.34, .06, .08, xo @ at(0, 8.4, 0), CYAN_LOW, 20)
    for i in range(3):  # guide petals
        a = i * tau / 3 + .5
        p.add(prism([(-.5, 0), (.5, 0), (.28, 1.1), (-.28, 1.1)], .1, xo @ surf(a, 8.95, 1.85) @ at(rx=pi / 2 - .0) @ at(rx=-pi / 2 - .35)), ARMOR)
    truss(p, (sx - 1.6, sy - 2.4, 0), (sx - 7.4, sy - 1.3, 0), 1.6, 1.0, 4, STEEL, .09, .06, up=(0, 1, 0), tri=True)
    for s in (-1, 1):
        stick(p, (sx - 1.5, sy + 1.4, s * 1.6), (sx - 7.3, sy + 1.3, s * .6), .07, STEEL, 4)
        navlight(p, (sx - 8.2, sy + s * 2.3, 0), NAV_RED if s > 0 else NAV_GREEN, .16, (0, s, 0))
    # solar wings under the keel
    for z in (-13.5, 13.5):
        stick(p, (0, y - 1.3, z), (0, y - 3.2, z), .16, TITAN, 5)
        for s in (-1, 1):
            c = at(s * 3.9, y - 3.2, z, rz=-s * .16)
            blk(p, (6.4, .08, 3.6), c, CELL, 0)
            for j in range(4):
                blk(p, (.06, .12, 3.7), c @ at(-3.2 + j * 2.13, 0, 0), TITAN, 0)
            for e in (-1, 1):
                blk(p, (6.5, .12, .08), c @ at(0, 0, e * 1.8), TITAN, 0)
            stick(p, (s * .1, y - 3.2, z), (s * .8, y - 3.25, z), .1, STEEL, 4)
    # reaction wheel pod and a comms dish at the stern
    blk(p, (1.8, 1.2, 2.4), at(0, y - 1.9, -23.5), SLATE, .08)
    p.add(cyl(.7, .7, 2.0, at(0, y - 2.2, -23.5, rz=pi / 2), segs=12, bevel=0), GOLD)
    dp = at(1.2, y + 2.6, 25.2, rx=.6, rz=-.5)
    stick(p, (1.0, y + 1.3, 25.0), (1.2, y + 2.6, 25.2), .1, TITAN, 4)
    dish(p, dp, 1.5, .42, SLATE, CERAM, 14, 3)
    stick(p, dp @ V(0, 0, 0), dp @ V(0, 1.1, 0), .04, TITAN, 3)
    return p.build("yard_keel", 1.4, rays=8)


def rib(p, z):
    o = at(0, 0, z, rx=pi / 2)
    band(p, RIB_R, .8, .42, o, SLATE, 10, A0, A1)
    for i in range(10):
        a0 = A0 + i * radians(30) + .04
        a1 = A0 + (i + 1) * radians(30) - .04
        if i % 2 == 0 or i in (3, 5):
            p.add(rev([(RIB_R - .04, -.34), (RIB_R + .1, -.34), (RIB_R + .1, .34), (RIB_R - .04, .34), (RIB_R - .04, -.34)], o, 1, a0, a1), ARMOR if i % 4 else TITAN)
    inner = [P(A0 + i * radians(15), 8.15, z) for i in range(21)]
    sweep(p, inner, .11, TITAN, 4)
    for i in range(21):
        a = A0 + i * radians(15)
        stick(p, inner[i], P(a, 9.14, z), .07, STEEL, 4)
        if i < 20:
            a2 = A0 + (i + 1) * radians(15)
            stick(p, P(a, 9.12, z) if i % 2 else inner[i], inner[i + 1] if i % 2 else P(a2, 9.12, z), .055, STEEL, 3)
    for a in (A0, A1):  # tip shoes
        tip = P(a, RIB_R - .4, z)
        blk(p, (1.3, 1.1, 1.3), at(*tip, rz=a), GRAPHITE, .08)
        blk(p, (1.4, .3, 1.0), at(*P(a, RIB_R - .4, z), rz=a) @ at(0, 0, 0), HAZARD, 0)
    for s in (-1, 1):  # feet on the keel node
        beam(p, P(s * .32, RIB_R - .3, z), (s * 1.9, KEEL_Y + 1.0, z), .7, .9, GRAPHITE)
        blk(p, (1.0, .5, 1.2), at(s * 1.9, KEEL_Y + 1.5, z), TITAN, .06)


def crane(p, base, z, s, pose_k):
    """Jointed crane on a top stringer: trolley, two booms and a grapple."""
    bx, by = base
    blk(p, (1.3, .7, 1.8), at(bx, by + .75, z), SLATE, .06)
    blk(p, (1.5, .16, 1.2), at(bx, by + .4, z), HAZARD, 0)
    p.add(cyl(.5, .5, .5, at(bx, by + 1.3, z), segs=10, bevel=0), TITAN)
    sh = Vector((bx, by + 1.7, z))
    el = sh + Vector((-s * 2.6, 2.2, .6)) * pose_k[0]
    wr = el + Vector((-s * 2.2, -2.9, 1.0)) * pose_k[1]
    for a, b, w in ((sh, el, .42), (el, wr, .32)):
        beam(p, a, b, w, w * 1.2, ARMOR, up=(0, 0, 1))
        stick(p, a + Vector((0, .0, .34)), b + Vector((0, 0, .26)), .05, COPPER, 3)
    for j, r in ((sh, .4), (el, .34), (wr, .26)):
        p.add(cyl(r, r, .7, at(*j, rx=pi / 2), segs=10, bevel=0), TITAN)
        p.add(cyl(r * .5, r * .5, .8, at(*j, rx=pi / 2), segs=6, bevel=0), GOLD)
    stick(p, sh + Vector((-s * .3, -.3, 0)), sh.lerp(el, .6), .09, STEEL, 4)
    stick(p, wr, wr + Vector((0, -.9, 0)), .08, STEEL, 4)
    hd = wr + Vector((0, -1.0, 0))
    blk(p, (.6, .3, .6), at(*hd), SLATE, 0)
    for i in range(3):
        a = i * tau / 3
        stick(p, hd + Vector((.2 * sin(a), -.1, .2 * cos(a))), hd + Vector((.5 * sin(a), -.75, .5 * cos(a))), .05, TITAN, 3)
        stick(p, hd + Vector((.5 * sin(a), -.75, .5 * cos(a))), hd + Vector((.22 * sin(a), -1.2, .22 * cos(a))), .04, TITAN, 3)


def arms():
    p = Part("yard_arms")
    for z in RIBS:
        rib(p, z)
    tl, tr = P(A0, RIB_R - .4, 0), P(A1, RIB_R - .4, 0)
    for t in (tl, tr):
        truss(p, (t.x, t.y + .3, -21.5), (t.x, t.y + .3, 21.5), 1.0, 1.0, 11, TITAN, .1, .06, mw=STEEL)
        beam(p, (t.x, t.y + .86, -21.5), (t.x, t.y + .86, 21.5), .5, .12, SLATE)  # crane rail
    for s in (-1, 1):
        truss(p, (s * (RIB_R + .1), 0, -20), (s * (RIB_R + .1), 0, 20), .8, 1.1, 9, STEEL, .09, .055, tri=True, up=(s, 0, 0))
        for a in (radians(45), radians(135)):
            sweep(p, [P(s * a, RIB_R - .2, z) for z in (-20, -7, 7, 20)], .1, STEEL, 4)
    crane(p, (tr.x, tr.y + .6), 12.0, 1, (1.0, 1.0))
    crane(p, (tl.x, tl.y + .6), -13.5, -1, (.75, .55))
    # propellant farm on the far side from the station
    for z0, z1 in ((-17.4, -9.6), (9.6, 17.4)):
        for k, (a, m) in enumerate(((radians(42), CERAM), (radians(68), TITAN))):
            c0, c1 = P(a, RIB_R + 1.75, z0), P(a, RIB_R + 1.75, z1)
            tank(p, c0, c1, 1.45, m, 14, None, up=(1, 0, 0))
            band(p, 1.5, .1, .1, at(*((c0 + c1) / 2), rx=pi / 2), GOLD, 14)
            for z in (z0 + .6, z1 - .6):
                beam(p, P(a, RIB_R + .4, z), P(a, RIB_R - .1, z + (2.2 if z < (z0 + z1) / 2 else -2.2)), .2, .2, STEEL, up=(1, 0, 0))
                band(p, 1.56, .14, .16, at(*P(a, RIB_R + 1.75, z), rx=pi / 2), GRAPHITE, 14)
            p.add(cyl(.3, .3, .5, at(*P(a, RIB_R + 3.3, (z0 + z1) / 2), rz=a), segs=8, bevel=0), STEEL)
        zc = (z0 + z1) / 2
        sweep(p, [P(radians(42), RIB_R + 3.3, zc), P(radians(55), RIB_R + 3.9, zc), P(radians(68), RIB_R + 3.3, zc)], .12, COPPER, 5)
        sweep(p, [P(radians(42), RIB_R + .3, zc), P(radians(25), RIB_R + .6, zc), P(radians(12), RIB_R + .9, zc), (1.4, KEEL_Y - 1.5, zc)], .14, COPPER, 5)
    for z in (-3.0, 3.0):  # two spheres amidships
        c = P(radians(55), RIB_R + 1.6, z)
        p.add(sphere(1.5, at(*c), u=16, v=9), ARMOR)
        band(p, 1.56, .12, .12, at(*c), GOLD, 16)
        beam(p, c, P(radians(55), RIB_R, z + (4 if z > 0 else -4)), .22, .22, STEEL, up=(1, 0, 0))
        stick(p, c, (RIB_R + .1, 0, z), .09, STEEL, 4)
    return p.build("yard_arms", 1.4, rays=8)


CLAMPS = [(z, s * a) for z in (-7.0, 7.0) for s in (-1, 1) for a in (radians(48), radians(132))]
FLOODS = [(z, s * (radians(112) if (i + (s > 0)) % 2 else radians(75))) for i, z in enumerate(RIBS) for s in (-1, 1)]
CABIN = Vector((10.6, 4.9, 13.5))


def clamp(p, g, z, a, reach):
    """Docking clamp reaching from a rib to the hull: bracket, boom, ram, wrist and a two-finger jaw."""
    root, elbow, tip = P(a, 8.1, z), P(a, 5.2, z + .0), P(a, reach, z)
    blk(p, (1.2, 1.0, 1.2), at(*P(a, 8.4, z), rz=a), GRAPHITE, .08)
    beam(p, root, elbow, .62, .5, ARMOR, up=(0, 0, 1))
    beam(p, root.lerp(elbow, .1), root.lerp(elbow, .9), .66, .2, GRAPHITE, up=(0, 0, 1))
    beam(p, elbow, tip, .36, .36, TITAN, up=(0, 0, 1))
    for e in (-1, 1):
        stick(p, P(a, 8.0, z + e * .5), P(a, 5.5, z + e * .42), .08, STEEL, 4)
    p.add(cyl(.42, .42, .9, at(*elbow, rx=pi / 2), segs=10, bevel=0), TITAN)
    p.add(cyl(.2, .2, 1.0, at(*elbow, rx=pi / 2), segs=6, bevel=0), GOLD)
    f = at(*tip, rz=a)
    blk(p, (.9, .4, 1.5), f @ at(0, -.2, 0), SLATE, .06)
    for e in (-1, 1):
        blk(p, (.7, .7, .22), f @ at(0, .3, e * .62) @ at(rx=-e * .3), ARMOR, 0)
        blk(p, (.72, .16, .24), f @ at(0, .6, e * .52) @ at(rx=-e * .3), HAZARD, 0)
    blk(p, (.5, .12, .8), f @ at(0, .06, 0), GRAPHITE, 0)
    g.add(box(.1, 1.4, .07, at(*root.lerp(elbow, .5), rz=a) @ at(0, 0, .29), bevel=0), AMBER)
    g.add(box(.1, 1.4, .07, at(*root.lerp(elbow, .5), rz=a) @ at(0, 0, -.29), bevel=0), AMBER)


def flood(p, g, z, a):
    f = at(*P(a, 8.0, z), rz=a)
    blk(p, (.34, .7, .34), f @ at(0, -.2, 0), STEEL, 0)
    for e in (-1, 1):
        h = f @ at(0, .3, e * .62) @ at(rx=e * .22)
        blk(p, (1.0, .55, .9), h, GRAPHITE, 0)
        for q in (-1, 1):
            blk(p, (1.06, .5, .05), h @ at(0, .42, q * .47) @ at(rx=-q * .35), SLATE, 0)
        g.add(box(.6, .05, .5, h @ at(0, .29, 0), bevel=0), mat("#fff1d6", glow=1.3, rough=.2))
        blk(p, (.86, .06, .74), h @ at(0, .27, 0), DARK, 0)


def dock():
    p, g = Part("yard_dock"), Part()
    for z, a in CLAMPS:
        clamp(p, g, z, a, 2.75 if z > 0 else 2.6)
    for z, a in FLOODS:
        flood(p, g, z, a)
    # umbilicals from the keel to the belly
    for k, (z, x, top) in enumerate(((3.0, .5, -2.25), (-3.0, -.5, -2.25), (-13.6, .6, -2.6))):
        y0 = KEEL_Y + 1.35
        blk(p, (1.3, .7, 1.3), at(x * 2, y0 + .3, z), SLATE, .06)
        blk(p, (1.4, .12, .9), at(x * 2, y0 + .05, z), HAZARD, 0)
        pts = [Vector((x * 2, y0 + .6, z)), Vector((x * 2.6, y0 + 2.6, z + .3)), Vector((x * 2.2, y0 + 4.8, z - .2)), Vector((x * .8, top - 1.2, z)), Vector((0, top - .35, z))]
        sweep(p, pts, .16, GRAPHITE, 6)
        sweep(p, [q + Vector((.3 if x > 0 else -.3, 0, .28)) for q in pts[:-1]] + [Vector((.2, top - .35, z + .2))], .07, COPPER, 4)
        for q in pts[1:4]:
            p.add(cyl(.22, .22, .3, at(*q), segs=6, bevel=0), GOLD)
        p.add(cyl(.42, .3, .34, at(0, top - .18, z), segs=10, bevel=0), TITAN)
        g.add(rev([(.4, -.03), (.46, -.03), (.46, .03), (.4, .03), (.4, -.03)], at(0, top - .2, z), 10), CYAN)
        truss(p, (x * 4.2, y0, z + 1.0), (x * 3.6, y0 + 4.6, z + .4), .5, .5, 4, STEEL, .05, .035, tri=True, up=(0, 0, 1))
        stick(p, (x * 3.6, y0 + 4.6, z + .4), pts[2], .05, STEEL, 3)
    # boarding tube from the station-side stringer to the dorsal port
    port = Vector((0, 2.36, -2.9))
    a, b, c = Vector((-RIB_R + .3, .4, -2.9)), Vector((-4.6, 5.0, -2.9)), Vector((0, 5.0, -2.9))
    blk(p, (1.4, 1.8, 2.0), at(*a), SLATE, .08)
    for q0, q1, r in ((a, b, .62), (b, c, .56), (c, port + Vector((0, .2, 0)), .5)):
        pose, ln = ypose(q0, q1, up=(0, 0, 1))
        p.add(cyl(r, r, ln, pose, segs=10, bevel=0), ARMOR)
        for t in (-.3, 0, .3):
            band(p, r + .06, .1, .06, pose @ at(0, ln * t, 0), SLATE, 10)
    for q in (b, c):
        p.add(sphere(.78, at(*q), u=10, v=6), TITAN)
    p.add(cyl(.72, .86, .3, at(*(port + Vector((0, .22, 0)))), segs=12, bevel=0), GRAPHITE)
    g.add(rev([(.84, -.03), (.9, -.03), (.9, .03), (.84, .03), (.84, -.03)], at(*(port + Vector((0, .3, 0)))), 12), CYAN)
    handrail(p, [b + Vector((0, .8, .0)), b.lerp(c, .5) + Vector((0, .6, 0)), c + Vector((0, .8, 0))], (0, 1, 0), TITAN, .5, .03, False)
    stick(p, b, P(A0, RIB_R - .6, -2.9), .08, STEEL, 4)
    # control cabin on an outrigger, looking down the berth
    cx, cy, cz = CABIN
    cab = [octa(cz - 2.6, .9, .9, .3, y=cy, x=cx), octa(cz - 2.0, 1.7, 1.45, .5, y=cy, x=cx), octa(cz + 1.2, 1.7, 1.45, .5, y=cy, x=cx), octa(cz + 2.5, 1.2, .9, .4, y=cy - .3, x=cx)]
    p.add(loft(cab), GRAPHITE)
    skin_panels(p, cab, (0, 1, 2), ARMOR, .07, .12, only=(1,), split=2)
    skin_panels(p, cab, (6, 7, 5), SLATE, .06, .12, only=(1,), split=2)
    skin_panels(p, cab, (0, 2, 4, 6), TITAN, .06, .1, only=(0, 2))
    for j in range(4):  # the window band faces the berth
        zc = cz - 1.5 + j * .82
        blk(p, (.12, 1.2, .1), at(cx - 1.72, cy + .1, zc - .41), TITAN, 0)
        g.add(box(.05, 1.0, .68, at(cx - 1.73, cy + .1, zc), bevel=0), mat("#bfe8ff", glow=.7, rough=.1))
        g.add(box(.6, .05, .68, at(cx - 1.4, cy + 1.2, zc, rz=-.78), bevel=0), mat("#bfe8ff", glow=.5, rough=.1))
    blk(p, (.12, 1.2, .1), at(cx - 1.72, cy + .1, cz + 1.37), TITAN, 0)
    blk(p, (.1, 1.3, 3.5), at(cx - 1.69, cy + .1, cz - .28), DARK, 0)
    g.add(box(.8, .5, .05, at(cx - .3, cy - .1, cz + 2.52, rx=-.22), bevel=0), mat("#bfe8ff", glow=.6, rough=.1))
    antenna(p, (cx + .6, cy + 1.45, cz - 1.0), (cx + .9, cy + 4.0, cz - 1.4), TITAN, .05, NAV_RED)
    p.add(cyl(.5, .4, .3, at(cx, cy + 1.6, cz + .2), segs=10, bevel=0), SLATE)
    dish(p, at(cx, cy + 1.75, cz + .2, rz=.5, rx=.3), .8, .22, SLATE, CERAM, 10, 2)
    truss(p, (RIB_R + .2, .3, cz), (cx, cy - 1.45, cz), 1.2, 1.2, 3, STEEL, .09, .06, up=(0, 0, 1))
    stick(p, (RIB_R + .1, 0, 7.0), (cx - .5, cy - 1.3, cz - 2.0), .09, STEEL, 4)
    stick(p, (RIB_R + .1, 0, 20.0), (cx - .5, cy - 1.3, cz + 2.0), .09, STEEL, 4)
    blk(p, (.9, .12, 1.4), at(cx + .9, cy - 1.5, cz), SLATE, 0)
    # catwalk along the far stringer with a rail and a status strip
    blk(p, (.9, .08, 26.0), at(RIB_R - .55, .62, 0), GRAPHITE, 0)
    handrail(p, [(RIB_R - .95, .66, z) for z in (-13, -9.75, -6.5, -3.25, 0, 3.25, 6.5, 9.75, 13)], (0, 1, 0), TITAN, 1.0, .035)
    g.add(box(.06, .06, 26.0, at(RIB_R - .98, .64, 0), bevel=0), AMBER_LOW)
    return [p.build("yard_dock", 1.2, rays=8), g.build("yard_lights", 0)]


def build_all():
    hz.CHAMFER = False
    out = [keel(), arms()] + dock()
    hz.CHAMFER = True
    return out
