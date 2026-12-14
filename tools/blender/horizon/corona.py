"""Segments of the Corona de Horizonte, the crown around the black hole: a ring of radius 150 m built in 60 degree
sectors. The game instances each mesh along the arc, so each is centred on the origin with its long axis along X;
"inward", toward the hole, is -Z and the spine side is +Z.

spine_seg (service spine, 40 m), arc_seg + arc_glow (collector arc, 40 m: a trough of mirror petals open toward -Z),
lens_unit + lens_glow (confinement lens, ring in the XY plane, struts toward +Z), radiator_unit + radiator_glow (two
folding wings along X), converter_unit + converter_glow (coil stacks and capacitor banks, 10 m) and transmitter_unit
+ transmitter_glow (12 m phased dish on a gimbal, aimed along +Z, away from the hole).
"""
import hz
from hz import *  # noqa: F401,F403

LENS_A = mat("#e8873a", glow=.16, rough=.08, metal=.3)
LENS_B = mat("#ffa550", glow=.3, rough=.08, metal=.2)
LENS_C = mat("#ffc98a", glow=.5, rough=.08, metal=.1)
STRIP = mat("#ffb05a", glow=.8, rough=.25)
FOCUS = mat("#ffb05a", glow=.45, rough=.25)
DEPTH, HALF = 5.0, 5.6
FOCUS_Z = 2.0 - HALF * HALF / (4 * DEPTH)
XPOSE = at(rz=-pi / 2)  # local +Y along +X


def spine():
    p = Part("spine_seg")
    truss(p, (-19.6, 0, 0), (19.6, 0, 0), 3.6, 3.6, 10, SLATE, .16, .09, mw=STEEL)
    for x in (-19.75, 0, 19.75):  # ring frames: the ends butt against the next segment
        big = x != 0
        t, m = (.5, GRAPHITE) if big else (.3, SLATE)
        for s in (-1, 1):
            beam(p, (x, s * 2.0, -2.25), (x, s * 2.0, 2.25), t, t, m, up=(1, 0, 0))
            beam(p, (x, -2.25, s * 2.0), (x, 2.25, s * 2.0), t, t, m, up=(1, 0, 0))
            if big:
                for q in (-1, 1):
                    blk(p, (.56, .8, .8), at(x, s * 2.0, q * 2.0), ARMOR, .06)
                    blk(p, (.6, .3, .3), at(x, s * 2.0, q * 2.0), HAZARD, 0)
                navlight(p, (x, 2.3, s * 2.0), NAV_RED if s > 0 else NAV_GREEN, .16, (0, 1, 0))
    # walkway on top, toward the hole side
    for i in range(10):
        xc = -17.64 + i * 3.92
        blk(p, (3.7, .07, 1.3), at(xc, 1.96, -.9), GRAPHITE, 0)
        blk(p, (3.7, .1, .06), at(xc, 1.97, -1.55), TITAN, 0)
        blk(p, (3.7, .1, .06), at(xc, 1.97, -.25), TITAN, 0)
        for j in range(3):
            blk(p, (.08, .09, 1.2), at(xc - 1.2 + j * 1.2, 1.97, -.9), STEEL, 0)
    for z in (-1.6, -.2):
        handrail(p, [(-19.2 + i * 3.84, 1.98, z) for i in range(11)], (0, 1, 0), TITAN, 1.05, .035)
    for x in (-11.6, 0, 11.6):
        stick(p, (x, 1.98, -1.6), (x, 3.9, -1.6), .04, TITAN, 3)
        p.add(sphere(.11, at(x, 3.95, -1.6), u=6, v=4), CYAN)
    # pipe runs along the outer side
    z = 2.2
    sweep(p, [(-19.5, .95, z), (19.5, .95, z)], .3, ARMOR, 8, caps=True)
    sweep(p, [(-19.5, .15, z), (-2.2, .15, z), (-1.6, .15, z + 1.1), (1.6, .15, z + 1.1), (2.2, .15, z), (19.5, .15, z)], .16, COPPER, 6, caps=True)
    sweep(p, [(-19.5, -.6, z), (19.5, -.6, z)], .21, STEEL, 6, caps=True)
    for i in range(11):
        x = -19.6 + i * 3.92
        blk(p, (.22, 2.3, .5), at(x, .2, 2.02), SLATE, 0)
        if i % 2:
            band(p, .38, .1, .1, at(x + 1.9, .95, z) @ XPOSE, TITAN, 8)
            band(p, .28, .08, .07, at(x + 1.9, -.6, z) @ XPOSE, GOLD, 6)
    blk(p, (.9, .9, .9), at(0, .15, z + 1.1), SLATE, .05)  # valve at the expansion loop
    p.add(cyl(.3, .3, .5, at(0, .75, z + 1.1), segs=8, bevel=0), HAZARD)
    # cable tray on top, tanks under, hardpoints and junction boxes on the hole side
    blk(p, (39.0, .12, .6), at(0, 1.92, 1.0), DARK, 0)
    for k in range(3):
        sweep(p, [(-19.4, 2.02, .8 + k * .2), (19.4, 2.02, .8 + k * .2)], .06, (COPPER, GRAPHITE, STEEL)[k], 4)
    for x in (-8.0, 8.0):
        tank(p, (x - 1.7, -2.75, 0), (x + 1.7, -2.75, 0), .8, CERAM, 12, GOLD)
        for dx in (-1.1, 1.1):
            beam(p, (x + dx, -1.8, -.6), (x + dx, -1.8, .6), .14, .14, STEEL)
            stick(p, (x + dx, -1.8, 0), (x + dx, -2.0, 0), .1, STEEL, 4)
    for x in (-10.0, 10.0):
        beam(p, (x, 0, -1.8), (x, 0, -3.5), .5, .5, TITAN)
        for s in (-1, 1):
            stick(p, (x, s * 1.7, -1.8), (x, s * .3, -3.4), .08, STEEL, 4)
            stick(p, (x + s * 1.9, 0, -1.8), (x + s * .3, 0, -3.4), .08, STEEL, 4)
        blk(p, (1.7, 1.7, .22), at(x, 0, -3.6), GRAPHITE, .05)
        for sx in (-1, 1):
            for sy in (-1, 1):
                blk(p, (.34, .34, .26), at(x + sx * .6, sy * .6, -3.62), HAZARD, 0)
        p.add(cyl(.4, .4, .3, at(x, 0, -3.7, rx=pi / 2), segs=8, bevel=0), TITAN)
    for x, m in ((-3.9, ARMOR), (3.9, SLATE)):
        blk(p, (2.4, 1.5, .7), at(x, -.4, -2.1), m, .06)
        for j in range(4):
            blk(p, (1.6, .08, .1), at(x - .2, -.8 + j * .2, -2.46), GRAPHITE, 0)
        blk(p, (.5, .1, .06), at(x + .8, .15, -2.47), CYAN, 0)
        sweep(p, [(x, .35, -2.1), (x, 1.2, -2.0), (x + .4, 1.9, -1.9)], .07, COPPER, 4)
    return p.build("spine_seg", 1.0, rays=8)


def trough_z(y):
    return 2.0 - DEPTH * (y / HALF) ** 2


def plate(p, quad, n, t, m):
    """Closed slab under quad, t thick away from n."""
    n = Vector(n).normalized()
    quad = [Vector(q) for q in quad]
    verts = quad + [q - n * t for q in quad]
    p.add(mesh(verts, [(0, 1, 2, 3), (7, 6, 5, 4)] + [(i, 4 + i, 4 + (i + 1) % 4, (i + 1) % 4) for i in range(4)], None, .3, recalc=True), m)


def arc():
    p, g = Part("arc_seg"), Part()
    cols = 8
    cw = 40.0 / cols
    ys = (.74, 2.3, 4.0, 5.6)
    for c in range(cols):
        x0, x1 = -20 + c * cw + .13, -20 + (c + 1) * cw - .13
        for s in (-1, 1):
            for k in range(3):
                ya, yb = ys[k] + .07, ys[k + 1] - .07
                ia, ib = .12 * k, .12 * (k + 1) + (.7 if k == 2 else 0)
                tw = .14 * (1 if (c + k) % 2 else -1)  # each petal is canted a little: the trough reads as cut facets
                quad = [Vector((x0 + ia, s * ya, trough_z(ya) + tw * .5)), Vector((x1 - ia, s * ya, trough_z(ya) - tw * .5)),
                        Vector((x1 - ib, s * yb, trough_z(yb) - tw)), Vector((x0 + ib, s * yb, trough_z(yb) + tw))]
                n = (quad[1] - quad[0]).cross(quad[3] - quad[0])
                n = -n if n.z > 0 else n
                mid = sum(quad, Vector()) / 4
                if p.rule:
                    slab(p, quad, -n, GRAPHITE, .06, .0)
                else:
                    plate(p, quad, n, .12, GRAPHITE)
                slab(p, [q.lerp(mid, .07) for q in quad], n, MIRROR if (c + k + (s > 0)) % 2 else TITAN, .03, .0)
                if k == 2 and c % 2 == (0 if s > 0 else 1):
                    blk(p, (.3, .12, .12), at(*(quad[2].lerp(quad[3], .5) + Vector((0, s * .1, -.05)))), CYAN, 0)
    for c in range(cols + 1):  # ribs behind the petals, tied to the backbone
        if p.rule and c % 2:
            continue
        x = max(min(-20 + c * cw, 19.86), -19.86)
        sweep(p, [(x, y, trough_z(y) + .32) for y in (-5.5, -4.0, -2.3, -.74, .74, 2.3, 4.0, 5.5)], .14, SLATE, 4)
        for s in (-1, 1):
            stick(p, (x, s * .5, 4.3), (x, s * 2.3, trough_z(2.3) + .4), .09, STEEL, 4)
            stick(p, (x, s * .7, 4.9), (x, s * 4.0, trough_z(4.0) + .4), .08, STEEL, 4)
            stick(p, (x, s * .74, 2.3), (x, 0, FOCUS_Z), .05, TITAN, 3)  # focus-line struts
        band(p, 1.02, .2, .14, at(x, 0, 4.6) @ XPOSE, TITAN if c % 2 else SLATE, 8)
    p.add(flat(cyl(.85, .85, 40.0, at(0, 0, 4.6) @ XPOSE, segs=8, bevel=0)), GRAPHITE)
    for c in range(cols):
        xc = -20 + (c + .5) * cw
        blk(p, (3.6, 1.0, .1), at(xc, 0, 5.48), ARMOR if c % 2 else SLATE, 0)
        if c % 2 == 0:
            blk(p, (1.6, .5, .5), at(xc, .0, 5.7), GRAPHITE, .04)
            blk(p, (.6, .1, .06), at(xc, 0, 5.96), CYAN, 0)
        g.add(box(cw - .7, .07, .07, at(xc, .42, 2.14), bevel=0), STRIP)
        g.add(box(cw - .7, .07, .07, at(xc, -.42, 2.14), bevel=0), STRIP)
        g.add(cyl(.19, .19, 2.4, at(xc, 0, FOCUS_Z) @ XPOSE, segs=6, bevel=0), FOCUS)
    for s in (-1, 1):
        beam(p, (-19.9, s * .64, 2.12), (19.9, s * .64, 2.12), .14, .34, SLATE, up=(0, 0, 1))
        sweep(p, [(-19.9, s * 5.66, trough_z(5.6) - .1), (19.9, s * 5.66, trough_z(5.6) - .1)], .09, TITAN, 4)
        sweep(p, [(-19.8, s * .95, 4.85), (19.8, s * .95, 4.85)], .1, COPPER if s > 0 else STEEL, 5)
    blk(p, (39.8, .7, .1), at(0, 0, 2.22), DARK, 0)
    sweep(p, [(-19.8, 0, FOCUS_Z), (19.8, 0, FOCUS_Z)], .13, TITAN, 6, caps=True)
    for e in (-1, 1):
        band(p, 1.25, .4, .16, at(e * 19.84, 0, 4.6) @ XPOSE, GRAPHITE, 8)
        bolts(p, at(e * 19.84 + e * .17, 0, 4.6) @ XPOSE, 1.05, 8, GOLD, .08)
    return [p.build("arc_seg", 1.0, rays=8), g.build("arc_glow", 0)]


def W(a, r, z):
    """Point of the lens plane: a = 0 is down, 90 deg toward +X."""
    return Vector((r * sin(a), -r * cos(a), z))


def lens():
    p, g = Part(), Part()
    o = at(rx=pi / 2)
    p.add(rev([(4.55, -.3), (4.8, -.46), (5.0, -.3), (5.0, .3), (4.8, .46), (4.55, .3), (4.55, -.3)], o, 36, sharp=.3), GRAPHITE)
    for i in range(6):
        a0, a1 = i * tau / 6 + .25, (i + 1) * tau / 6 - .25
        p.add(rev([(4.97, -.24), (5.09, -.24), (5.09, .24), (4.97, .24), (4.97, -.24)], o, 4, a0, a1), ARMOR if i % 2 else TITAN)
    band(p, 3.86, .32, .24, o, TITAN, 36)
    band(p, 3.9, .05, .28, o, GOLD, 36)
    for i in range(12):
        a = i * tau / 12
        blk(p, (.14, .34, .78), o @ surf(a, 0, 4.2), SLATE, 0)
        if i % 2:
            p.add(cyl(.12, .12, .6, o @ surf(a + .09, 0, 4.2) @ at(rx=pi / 2), segs=6, bevel=0), GOLD)
    # the cut lens: three rings of facets a side
    rim = [W(i * tau / 12, 3.56, 0) for i in range(12)]
    for sgn in (-1, 1):
        inn = [W(i * tau / 6, 1.75, sgn * .58) for i in range(6)]
        out = [q + Vector((0, 0, sgn * .12)) for q in rim]
        apex = Vector((0, 0, sgn * .86))
        tris_ = []
        for i in range(6):
            j = (i + 1) % 6
            tris_ += [((apex, inn[i], inn[j]), LENS_C if i % 2 else LENS_B), ((inn[i], out[2 * i], out[2 * i + 1]), LENS_A),
                      ((inn[i], out[2 * i + 1], inn[j]), LENS_B if i % 2 else LENS_A), ((inn[j], out[2 * i + 1], out[(2 * i + 2) % 12]), LENS_A if i % 2 else LENS_B)]
        for (a, b, c), m in tris_:
            f = (0, 1, 2) if (b - a).cross(c - a).z * sgn > 0 else (0, 2, 1)
            g.add(mesh([a, b, c], [f], None, None), m)
    g.add(rev([(4.58, -.02), (4.62, -.02), (4.62, .02), (4.58, .02), (4.58, -.02)], o @ at(0, -.36, 0), 36), CYAN_LOW)
    # three actuator struts to the mount on the spine side
    for i in range(3):
        a = i * tau / 3 + pi / 3
        r0, r1 = W(a, 4.82, .42), W(a, 1.1, 6.3)
        blk(p, (1.1, .5, .7), o @ surf(a, .34, 4.8), SLATE, .05)
        blk(p, (.5, .2, .1), o @ surf(a, -.2, 5.12), CYAN, 0)
        m1 = r0.lerp(r1, .56)
        stick(p, r0, m1, .22, ARMOR, 8, caps=True)
        stick(p, m1, r1, .12, TITAN, 6)
        stick(p, r0.lerp(r1, .5), r0.lerp(r1, .58), .27, GOLD, 8, caps=True)
        for q in (r0, r1):
            p.add(sphere(.3, at(*q), u=8, v=5), TITAN)
        a2 = a + tau / 3
        stick(p, r0.lerp(r1, .56), W(a2, 4.82, .42).lerp(W(a2, 1.1, 6.3), .56), .04, STEEL, 3)
        sweep(p, [r0 + Vector((0, 0, .3)), r0.lerp(r1, .3) + W(a, .5, 0), r0.lerp(r1, .8) + W(a, .4, 0), r1], .05, COPPER, 4)
    hub = at(0, 0, 6.3, rx=pi / 2)
    p.add(rev([(.6, 0), (1.5, 0), (1.62, .14), (1.62, .5), (1.4, .7), (.9, .7), (.9, 1.2), (.6, 1.2), (.6, 0)], hub, 6, sharp=.3), GRAPHITE)
    band(p, 1.05, .16, .08, hub @ at(0, 1.2, 0), TITAN, 12)
    bolts(p, hub @ at(0, .72, 0), 1.2, 6, GOLD, .08)
    for i in range(6):
        blk(p, (.7, .3, .1), hub @ surf(i * tau / 6 + pi / 6, .32, 1.42), ARMOR if i % 2 else SLATE, 0)
    return [p.build("lens_unit", .8, rays=8), g.build("lens_glow", 0)]


def radiator():
    p, g = Part(), Part()
    hub = [octa(-2.0, .7, .6, .25), octa(-1.5, 1.05, .95, .32), octa(1.5, 1.05, .95, .32), octa(2.0, .7, .6, .25)]
    p.add(loft(hub), GRAPHITE)
    skin_panels(p, hub, (1, 2, 3), ARMOR, .06, .1, only=(1,), split=2)
    skin_panels(p, hub, (5, 6, 7), SLATE, .06, .1, only=(1,), split=2)
    co = at(0, 0, 2.0, rx=pi / 2)
    p.add(rev([(.5, 0), (.8, 0), (.8, .5), (1.1, .5), (1.1, .8), (.5, .8), (.5, 0)], co, 12), TITAN)
    bolts(p, co @ at(0, .82, 0), .92, 8, GOLD, .07)
    for x in (-.45, .45):  # pump drums
        p.add(cyl(.36, .36, 1.5, at(x, 1.15, -.4, rx=pi / 2), segs=10, bevel=0), ARMOR)
        band(p, .4, .08, .1, at(x, 1.15, -.4, rx=pi / 2), GOLD, 10)
    antenna(p, (0, .95, 1.4), (0, 2.5, 1.7), TITAN, .04, NAV_RED)
    ln, dp = 3.6, 5.2
    for s in (-1, 1):
        pose = at(s * 1.1, 0, 0)
        x = 0.0
        for k in range(4):
            fold = (.16, -.16, .16, -.16)[k] * s
            leaf = pose @ at(s * x, 0, 0, rz=fold)
            c = leaf @ at(s * (ln / 2 + .1), 0, 0)
            g.add(box(ln - .2, .06, dp - .2, c, bevel=0), HEAT)
            for e in (-1, 1):
                blk(p, (ln, .14, .14), c @ at(0, 0, e * dp / 2), TITAN, 0)
                blk(p, (.12, .14, dp), c @ at(e * (ln / 2 - .06), 0, 0), TITAN, 0)
            for j in range(4):
                blk(p, (ln - .2, .1, .07), c @ at(0, 0, -dp / 2 + (j + 1) * dp / 5), SLATE, 0)
            blk(p, (.2, .22, dp + .1), c @ at(0, 0, 0), GRAPHITE, 0)
            p.add(cyl(.11, .11, dp + .3, leaf @ at(rx=pi / 2), segs=6, bevel=0), STEEL)
            for e in (-1, 1):
                p.add(cyl(.17, .17, .5, leaf @ at(0, 0, e * dp * .32, rx=pi / 2), segs=8, bevel=0), GOLD)
            sweep(p, [leaf @ V(s * .1, .12, dp / 2 - .3), leaf @ V(s * (ln - .1), .12, dp / 2 - .3)], .06, COPPER, 4)
            x += (ln + .2) * cos(fold)
            pose = pose @ at(0, s * (ln + .2) * sin(fold), 0)
        tip = pose @ at(s * (x + .02), 0, 0)
        blk(p, (.16, .2, dp + .3), tip, SLATE, 0)
        blk(p, (.1, .22, .4), tip @ at(0, 0, dp / 2 - .3), NAV_RED if s > 0 else NAV_GREEN, 0)
        blk(p, (.1, .22, .4), tip @ at(0, 0, -dp / 2 + .3), CYAN, 0)
        for e in (-1, 1):  # deployment stays
            stick(p, (s * .8, .9, e * 1.2), pose @ V(s * (ln + .2) * 1.0, 0, e * 1.6), .045, STEEL, 3)
    return [p.build("radiator_unit", .6, rays=8), g.build("radiator_glow", 0)]


def converter():
    p, g = Part(), Part()
    y0 = -1.9
    for s in (-1, 1):
        beam(p, (-5, y0, s * 1.4), (5, y0, s * 1.4), .5, .44, GRAPHITE)
        blk(p, (9.4, .34, .08), at(0, y0, s * 1.68), ARMOR, 0)
    for x in (-4.7, -2.35, 0, 2.35, 4.7):
        beam(p, (x, y0, -1.4), (x, y0, 1.4), .3, .34, SLATE)
    blk(p, (9.5, .1, 2.5), at(0, y0 + .25, 0), DARK, 0)
    for i, x in enumerate((-3.3, -.9, 1.5)):  # coil stacks
        p.add(flat(cyl(1.12, 1.0, .5, at(x, y0 + .55, 0), segs=6, bevel=0)), GRAPHITE)
        p.add(cyl(.42, .42, 3.7, at(x, y0 + 2.5, 0), segs=10, bevel=0), TITAN)
        for j in range(5):
            y = y0 + 1.15 + j * .62
            p.add(rev([(.55, -.2), (.94, -.2), (1.06, -.08), (1.06, .08), (.94, .2), (.55, .2), (.55, -.2)], at(x, y, 0), 14, sharp=None), COPPER)
            if j < 4:
                p.add(cyl(.66, .66, .1, at(x, y + .31, 0), segs=10, bevel=0), CERAM)
                g.add(rev([(.68, -.045), (.8, -.045), (.8, .045), (.68, .045), (.68, -.045)], at(x, y + .31, 0), 12, sharp=None), STRIP)
        p.add(flat(cyl(1.0, .62, .42, at(x, y0 + 4.2, 0), segs=6, bevel=0)), SLATE)
        for j in range(3):
            p.add(cyl(.34 - j * .05, .26 - j * .05, .2, at(x, y0 + 4.55 + j * .24, 0), segs=8, bevel=0), CERAM)
        stick(p, (x, y0 + 4.4, 0), (x, y0 + 5.5, 0), .08, TITAN, 5)
        p.add(sphere(.17, at(x, y0 + 5.55, 0), u=8, v=5), GOLD)
        for s in (-1, 1):
            stick(p, (x + .75, y0 + .8, s * .75), (x + .75, y0 + 4.1, s * .6), .05, STEEL, 3)
            stick(p, (x - .75, y0 + .8, s * .75), (x - .75, y0 + 4.1, s * .6), .05, STEEL, 3)
        if i:
            xp = (-3.3, -.9, 1.5)[i - 1]
            sweep(p, [(xp, y0 + 5.55, 0), (xp + .6, y0 + 5.9, .2), (x - .6, y0 + 5.9, .2), (x, y0 + 5.55, 0)], .09, GRAPHITE, 5)
    # capacitor bank
    for ix in range(3):
        for s in (-1, 1):
            cx, cz = 3.25 + ix * .8, s * .62
            p.add(cyl(.34, .34, 2.1, at(cx, y0 + 1.4, cz), segs=10, bevel=0), ARMOR)
            p.add(cyl(.36, .36, .16, at(cx, y0 + 1.9, cz), segs=10, bevel=0), SLATE)
            p.add(cyl(.12, .12, .3, at(cx, y0 + 2.58, cz), segs=6, bevel=0), GOLD)
    for s in (-1, 1):
        for y in (y0 + .55, y0 + 2.2):
            beam(p, (2.75, y, s * 1.06), (5.35, y, s * 1.06), .1, .12, TITAN)
        for x in (2.8, 5.3):
            beam(p, (x, y0 + .3, s * 1.06), (x, y0 + 2.9, s * 1.06), .12, .12, TITAN)
        beam(p, (3.0, y0 + 2.75, s * .62), (5.1, y0 + 2.75, s * .62), .14, .08, COPPER)
        g.add(box(2.0, .06, .05, at(4.05, y0 + 2.2, s * 1.13), bevel=0), CYAN)
    sweep(p, [(1.5, y0 + 5.55, 0), (2.3, y0 + 5.7, 0), (3.0, y0 + 4.4, 0), (3.2, y0 + 3.0, .5), (3.25, y0 + 2.75, .62)], .11, GRAPHITE, 5)
    sweep(p, [(-3.3, y0 + 5.55, 0), (-4.2, y0 + 5.3, .3), (-4.6, y0 + 3.6, .6), (-4.5, y0 + 2.2, .5)], .11, GRAPHITE, 5)
    sweep(p, [(5.1, y0 + 2.75, -.62), (5.7, y0 + 2.2, -.9), (5.6, y0 + .6, -1.2), (4.9, y0 + .2, -1.4)], .09, COPPER, 5)
    # cooler block at the far end, control box, bus duct along the base
    blk(p, (1.3, 2.0, 2.3), at(-4.5, y0 + 1.25, 0), SLATE, .06)
    for j in range(7):
        blk(p, (1.44, 1.7, .08), at(-4.5, y0 + 1.3, -.9 + j * .3), TITAN, 0)
    blk(p, (1.0, 1.2, .5), at(.3, y0 + .9, -1.45), ARMOR, .05)
    blk(p, (.7, .5, .06), at(.3, y0 + 1.1, -1.72), GLASS, 0)
    g.add(box(.7, .08, .05, at(.3, y0 + .62, -1.72), bevel=0), CYAN)
    g.add(box(.08, 1.4, .06, at(-5.18, y0 + 1.3, 0), bevel=0), AMBER_LOW)
    blk(p, (7.5, .34, .4), at(-.6, y0 + .45, 1.2), GRAPHITE, 0)
    for j in range(6):
        blk(p, (.12, .4, .46), at(-4.0 + j * 1.3, y0 + .45, 1.2), GOLD, 0)
    for x in (-4.4, 4.4):
        for s in (-1, 1):
            blk(p, (.7, .3, .7), at(x, y0 - .32, s * 1.4), TITAN, .04)
    navlight(p, (5.3, y0 + 3.0, 1.06), NAV_RED, .12)
    navlight(p, (5.3, y0 + 3.0, -1.06), NAV_GREEN, .12)
    return [p.build("converter_unit", .7, rays=8), g.build("converter_glow", 0)]


def transmitter():
    p, g = Part(), Part()
    R, depth = 6.0, 1.45
    d = at(0, 0, .7, rx=pi / 2)  # dish: local +Y is +Z
    dish(p, d, R, depth, SLATE, GRAPHITE, 18, 3, thick=.1, sharp=0.0)
    band(p, R + .1, .16, .12, d @ at(0, depth - .04, 0), TITAN, 18)
    for ring_i, (rr, n) in enumerate(((1.6, 6), (3.2, 12), (4.9, 18))):  # phased tiles and their emitters
        slope = atan2(2 * depth * rr / R, R)
        y = depth * (rr / R) ** 2
        for i in range(n):
            f = d @ surf((i + .5 * ring_i) * tau / n, y, rr) @ at(rx=-slope)
            slab(p, [f @ V(sx * .52, .06, sz * .57) for sx, sz in ((-1, -1), (1, -1), (1, 1), (-1, 1))], f.to_3x3() @ Vector((0, 1, 0)),
                 ARMOR if (i + ring_i) % 3 else TITAN, .08, .04)
            g.add(box(.26, .06, .26, f @ at(0, .17, 0), bevel=0), FOCUS)
    for i in range(9):  # back ribs
        a = i * tau / 9
        stick(p, d @ V(1.0 * sin(a), -1.1, 1.0 * cos(a)), d @ V(5.9 * sin(a), depth - .2, 5.9 * cos(a)), .1, STEEL, 4)
        stick(p, d @ V(1.0 * sin(a), -.2, 1.0 * cos(a)), d @ V(3.4 * sin(a), depth * .32 - .14, 3.4 * cos(a)), .07, STEEL, 3)
    sweep(p, [d @ V(3.3 * sin(i * tau / 9), .12, 3.3 * cos(i * tau / 9)) for i in range(10)], .07, TITAN, 4)
    p.add(cyl(1.25, 1.1, 1.3, d @ at(0, -.7, 0), segs=12, bevel=0), GRAPHITE)
    band(p, 1.3, .1, .1, d @ at(0, -.3, 0), GOLD, 12)
    # feed on a tripod
    for i in range(3):
        a = i * tau / 3 + .3
        stick(p, d @ V(4.6 * sin(a), depth * .6, 4.6 * cos(a)), d @ V(.3 * sin(a), 5.0, .3 * cos(a)), .07, TITAN, 4)
    p.add(cyl(.5, .3, .7, d @ at(0, 5.05, 0), segs=10, bevel=0), SLATE)
    p.add(cyl(.34, .34, .3, d @ at(0, 5.5, 0), segs=8, bevel=0), ARMOR)
    g.add(rev([(.44, 4.68), (0, 4.68)], d, 10, sharp=None, flip=True), AMBER)
    g.add(rev([(R + .12, depth - .06), (R + .12, depth + .0)], d, 18, sharp=None), mat("#8fe9ff", glow=.5, rough=.2))
    antenna(p, d @ V(0, 5.6, 0), d @ V(0, 6.6, 0), TITAN, .04, NAV_RED)
    # gimbal: yoke on an azimuth drum, a pedestal toward the crown
    for s in (-1, 1):
        beam(p, (s * 1.75, 0, .2), (s * 1.75, 0, -3.0), .5, .9, ARMOR, up=(0, 1, 0))
        blk(p, (.56, .5, 1.6), at(s * 1.75, 0, -1.4), GRAPHITE, 0)
        p.add(cyl(.5, .5, .8, at(s * 1.55, 0, .0, rz=pi / 2), segs=10, bevel=0), TITAN)
        p.add(cyl(.24, .24, 1.0, at(s * 1.6, 0, .0, rz=pi / 2), segs=6, bevel=0), GOLD)
        stick(p, (s * 1.5, .5, -2.6), d @ V(s * 2.6, depth * .2 - .2, -1.2), .09, TITAN, 5)  # elevation rams
        stick(p, (s * 1.5, .5, -2.6), (s * 1.9, .9, -1.2), .13, STEEL, 6)
    blk(p, (4.2, 1.2, .8), at(0, 0, -3.1), GRAPHITE, .08)
    az = at(0, 0, -3.5, rx=-pi / 2)  # local +Y is -Z
    p.add(rev([(1.7, 0), (1.7, .5), (1.5, .7), (1.2, .7), (.95, 1.5), (.95, 2.1), (1.9, 2.1), (2.05, 2.25), (2.05, 2.5), (.6, 2.5)], az, 12, sharp=.4), SLATE)
    band(p, 1.76, .1, .1, az @ at(0, .25, 0), HAZARD, 12)
    bolts(p, az @ at(0, 2.52, 0), 1.75, 12, GOLD, .09)
    for i in range(6):
        a = i * tau / 6
        p.add(prism([(-.12, 0), (.12, 0), (.12, 1.3), (-.12, .5)], .7, az @ surf(a, .72, 1.02) @ at(rz=pi / 2) @ at(ry=0)), TITAN)
    blk(p, (1.3, 1.1, 1.0), at(0, -1.2, -3.3), ARMOR, .06)
    g.add(box(.7, .06, .08, at(0, -1.76, -3.3), bevel=0), CYAN)
    sweep(p, [(0, -1.2, -2.8), (0, -1.5, -1.6), (0, -1.0, -.4), (0, -.6, .1)], .1, COPPER, 5)
    return [p.build("transmitter_unit", .8, rays=8), g.build("transmitter_glow", 0)]


def build_all():
    hz.CHAMFER = False
    out = [spine()] + arc() + lens() + radiator() + converter() + transmitter()
    hz.CHAMFER = True
    return out
