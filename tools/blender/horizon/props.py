"""Small Horizonte props, origin at the centre of each: probe_body + probe_glow (deep probe, 3 m, nose +Z),
beacon_body + beacon_glow (nav beacon, 2.5 m tall), depot_body (cargo depot, 6 m along Z, docking port at +Z),
bay_body (drone bay, 6 m along Z, mouth at +Z) and forge_body + forge_glow (calibration rig, 6 m along X)."""
from hz import *  # noqa: F401,F403

ZPOSE = at(rx=pi / 2)  # local +Y along +Z


def probe():
    p, g = Part(), Part()
    p.add(flat(cyl(.46, .46, 1.1, ZPOSE, segs=6, bevel=0)), ARMOR)
    for z in (-.5, .5):
        p.add(flat(cyl(.5, .5, .14, at(0, 0, z) @ ZPOSE, segs=6, bevel=0)), GOLD)
    for i in range(6):
        a = i * tau / 6 + pi / 6
        f = ZPOSE @ surf(a, 0, .4)
        if i % 2:
            blk(p, (.34, .5, .06), f, GRAPHITE, 0)
            blk(p, (.1, .34, .08), f @ at(.07, 0, .01), TITAN, 0)
        else:
            blk(p, (.3, .3, .1), f @ at(0, -.15, 0), SLATE, 0)
    d = at(0, 0, .62, rx=pi / 2)
    p.add(cyl(.2, .14, .2, d @ at(0, 0, 0), segs=8, bevel=0), SLATE)
    dd = d @ at(0, .1, 0)
    dish(p, dd, .78, .24, SLATE, CERAM, 14, 3, thick=.03)
    for i in range(3):
        a = i * tau / 3
        stick(p, dd @ V(.66 * sin(a), .18, .66 * cos(a)), dd @ V(0, .62, 0), .016, TITAN, 3)
    p.add(cyl(.07, .05, .1, dd @ at(0, .62, 0), segs=6, bevel=0), TITAN)
    g.add(sphere(.04, dd @ at(0, .69, 0), u=6, v=4), AMBER)
    for s in (-1, 1):  # cell wings
        stick(p, (s * .4, 0, 0), (s * .62, 0, 0), .04, TITAN, 4)
        w = at(s * 1.06, 0, 0, rx=.32)
        blk(p, (.86, .03, .62), w, CELL, 0)
        for e in (-1, 1):
            blk(p, (.9, .045, .03), w @ at(0, 0, e * .31), TITAN, 0)
        for x in (-.43, 0, .43):
            blk(p, (.03, .045, .62), w @ at(x, 0, 0), TITAN, 0)
        g.add(box(.02, .05, .2, w @ at(s * .46, 0, 0), bevel=0), CYAN)
        stick(p, (s * .42, .2, .2), w @ V(-s * .2, 0, .28), .014, STEEL, 3)
        stick(p, (s * .42, -.2, -.2), w @ V(-s * .2, 0, -.28), .014, STEEL, 3)
    # sensor boom, magnetometer whip, thruster, star trackers
    stick(p, (0, .38, -.2), (0, 1.2, -.95), .028, TITAN, 4)
    stick(p, (0, .4, -.45), (0, .75, -.55), .018, STEEL, 3)
    blk(p, (.16, .14, .22), at(0, 1.22, -.97, rx=.7), SLATE, 0)
    g.add(sphere(.06, at(0, 1.3, -1.06), u=8, v=5), CYAN)
    antenna(p, (.2, -.35, -.5), (.34, -.75, -1.5), TITAN, .016)
    # isotope generator on a ventral boom, foil-wrapped instrument box
    stick(p, (0, -.38, -.1), (0, -.95, -.7), .03, TITAN, 4)
    rp, rl = ypose((0, -.9, -.65), (0, -1.25, -1.0))
    p.add(cyl(.11, .11, rl, rp, segs=8, bevel=0), GRAPHITE)
    for j in range(6):
        p.add(box(.4, rl * .8, .02, rp @ at(ry=j * pi / 6), bevel=0), SLATE)
    blk(p, (.3, .24, .3), at(-.1, .4, .12), GOLD, 0)
    p.add(cyl(.08, .1, .16, at(-.1, .56, .12), segs=6, bevel=0), GLASS)
    antenna(p, (-.2, -.35, .3), (-.5, -1.0, .6), TITAN, .014)
    p.add(cyl(.2, .32, .36, at(0, 0, -.72, rx=-pi / 2), segs=10, bevel=0), SLATE)
    p.add(cyl(.24, .2, .12, at(0, 0, -.6, rx=-pi / 2), segs=8, bevel=0), TITAN)
    g.add(rev([(.27, .13), (.05, -.05)], at(0, 0, -.74, rx=-pi / 2), 10, sharp=None), EMBER)
    for s in (-1, 1):
        blk(p, (.12, .12, .2), at(s * .26, .34, .2, rz=s * .5), GRAPHITE, 0)
        g.add(box(.07, .07, .02, at(s * .26, .34, .31, rz=s * .5), bevel=0), CYAN_LOW)
    return [p.build("probe_body", .25, rays=8), g.build("probe_glow", 0)]


def beacon():
    p, g = Part(), Part()
    p.add(rev([(0, -.92), (.16, -.88), (.3, -.62), (.44, -.52), (.44, -.2), (.3, -.1), (.3, .1), (.44, .2), (.44, .52), (.3, .62), (.16, .88), (0, .92)], I, 6, sharp=0.0), GRAPHITE)
    for i in range(6):
        a = i * tau / 6 + pi / 6
        for sy in (-1, 1):
            blk(p, (.3, .24, .04), surf(a, sy * .36, .39), ARMOR if (i + (sy > 0)) % 2 else TITAN, 0)
    for i in range(3):  # reflector vanes
        a = i * tau / 3
        f = surf(a, 0, 0)
        p.add(prism([(-.34, .4), (-.1, 1.08), (.1, 1.08), (.34, .4)], .05, f @ at(rz=pi / 2)), TITAN if i else ARMOR)
        blk(p, (.07, .26, .1), f @ at(0, 0, 1.08), HAZARD, 0)
        stick(p, f @ V(0, .56, .32), f @ V(0, .08, 1.0), .018, STEEL, 3)
        stick(p, f @ V(0, -.56, .32), f @ V(0, -.08, 1.0), .018, STEEL, 3)
        b = surf(a + pi / 3, 0, 0)
        for sy in (-1, 1):  # lamp cages
            stick(p, b @ V(0, sy * .86, .2), b @ V(0, sy * 1.12, .14), .014, TITAN, 3)
            stick(p, b @ V(0, sy * 1.12, .14), b @ V(0, sy * 1.2, 0), .014, TITAN, 3)
    g.add(rev([(.31, -.03), (.325, -.03), (.325, .03), (.31, .03), (.31, -.03)], I, 6, sharp=0.0), AMBER_LOW)
    g.add(sphere(.09, at(0, 1.02, 0), u=8, v=5), CYAN)
    g.add(sphere(.09, at(0, -1.02, 0), u=8, v=5), AMBER)
    for sy in (-1, 1):
        p.add(cyl(.13, .13, .05, at(0, sy * .93, 0), segs=6, bevel=0), TITAN)
    antenna(p, (0, 1.12, 0), (0, 1.26, 0), TITAN, .012)
    return [p.build("beacon_body", .2, rays=8), g.build("beacon_glow", 0)]


def depot():
    p = Part()
    truss(p, (0, 0, -2.5), (0, 0, 2.5), 2.9, 2.9, 4, TITAN, .07, .045, mw=STEEL)
    core = [octa(-2.6, .42, .42, .14), octa(2.6, .42, .42, .14)]
    p.add(loft(core), GRAPHITE)
    mats = (ARMOR, SLATE, GOLD, TITAN, ARMOR, STEEL)
    k = 0
    for b in range(4):
        zc = -1.875 + b * 1.25
        for qx, qy in ((1, 1), (-1, 1), (-1, -1), (1, -1)):
            k += 1
            if k in (3, 8, 14):  # empty slots show the rack
                blk(p, (1.0, .06, 1.1), at(qx * .92, qy * .92 - qy * .5, zc), STEEL, 0)
                continue
            m = mats[(k * 5) % 6]
            c = at(qx * .92, qy * .92, zc)
            blk(p, (.98, .98, 1.08), c, m, 0)
            blk(p, (1.02, .12, .12), c @ at(0, .0, .36), GRAPHITE, 0)
            blk(p, (1.02, .12, .12), c @ at(0, .0, -.36), GRAPHITE, 0)
            blk(p, (.3, .2, .04), c @ at(qx * .2, qy * .52, 0) @ at(rx=pi / 2 * 0), DARK, 0)
        for s in (-1, 1):
            beam(p, (-1.4, s * .42, zc + .6), (1.4, s * .42, zc + .6), .06, .06, STEEL)
            beam(p, (s * .42, -1.4, zc + .6), (s * .42, 1.4, zc + .6), .06, .06, STEEL)
    # docking port at +Z, tank and mast at -Z
    for z, m in ((2.56, SLATE), (-2.56, SLATE)):
        p.add(flat(cyl(1.5, 1.5, .14, at(0, 0, z) @ ZPOSE, segs=8, bevel=0)), m)
    dk = at(0, 0, 2.62, rx=pi / 2)
    p.add(rev([(.45, 0), (.86, 0), (.86, .26), (.74, .4), (.56, .4), (.56, .16), (.45, .16), (.45, 0)], dk, 14), TITAN)
    p.add(cyl(.56, .56, .05, dk @ at(0, .16, 0), segs=12, bevel=0), DARK)
    bolts(p, dk @ at(0, .41, 0), .65, 8, GOLD, .045)
    band(p, .88, .02, .02, dk @ at(0, .1, 0), CYAN_LOW, 14)
    p.add(sphere(.62, at(0, 0, -3.0), u=12, v=7), CERAM)
    band(p, .65, .06, .06, at(0, 0, -3.0) @ ZPOSE, GOLD, 12)
    antenna(p, (.9, 1.2, -2.6), (1.1, 2.3, -2.9), TITAN, .025, NAV_RED)
    for s in (-1, 1):
        navlight(p, (s * 1.45, 1.45, 2.5), NAV_RED if s > 0 else NAV_GREEN, .08, (s, 1, 0))
        rcs(p, at(s * 1.48, 0, -2.0, ry=s * pi / 2), SLATE, .5)
    return [p.build("depot_body", .5, rays=8)]


def bay():
    p = Part()
    hullsec = [octa(-3.0, .9, .7, .3), octa(-2.4, 1.55, 1.25, .5), octa(2.2, 1.55, 1.25, .5), octa(2.75, 1.4, 1.1, .45)]
    p.add(loft(hullsec), GRAPHITE)
    skin_panels(p, hullsec, (1, 2, 3), ARMOR, .05, .09, only=(1,), split=3)
    skin_panels(p, hullsec, (0, 4), SLATE, .05, .09, only=(1,), split=3, alt=TITAN)
    skin_panels(p, hullsec, (5, 6, 7), SLATE, .05, .09, only=(1,), split=2)
    skin_panels(p, hullsec, (0, 2, 4, 6), TITAN, .05, .08, only=(0,))
    # mouth: recessed bay, clamshell doors folded open, a landing rail with a parked drone
    blk(p, (2.3, 1.7, .1), at(0, 0, 2.74), DARK, 0)
    for s in (-1, 1):
        blk(p, (.14, 1.9, .16), at(s * 1.2, 0, 2.8), TITAN, 0)
        blk(p, (2.5, .14, .16), at(0, s * .92, 2.8), TITAN, 0)
        p.add(box(2.3, .08, .95, at(0, s * 1.0, 2.8) @ at(rx=-s * .95) @ at(0, 0, .48), bevel=0), ARMOR)
        p.add(box(2.1, .1, .12, at(0, s * 1.0, 2.8) @ at(rx=-s * .95) @ at(0, 0, .9), bevel=0), HAZARD)
        beam(p, (s * .4, -.62, 2.6), (s * .4, -.62, 3.5), .06, .06, STEEL)
        blk(p, (.1, .5, .06), at(s * .9, 0, 2.81), CYAN, 0)
    blk(p, (1.0, .05, .5), at(0, -.58, 3.3), SLATE, 0)
    p.add(flat(cyl(.34, .34, .16, at(0, -.46, 3.3), segs=6, bevel=0)), ARMOR)
    p.add(cyl(.12, .12, .06, at(0, -.36, 3.3), segs=6, bevel=0), CYAN_LOW)
    for i in range(3):
        a = i * tau / 3
        stick(p, (.3 * sin(a), -.46, 3.3 + .3 * cos(a)), (.5 * sin(a), -.46, 3.3 + .5 * cos(a)), .03, TITAN, 3)
    # two folded manipulator arms along the flanks
    for s in (-1, 1):
        sh, el, wr = Vector((s * 1.72, .35, 1.6)), Vector((s * 1.95, .45, -1.7)), Vector((s * 2.2, .75, .9))
        blk(p, (.5, .7, .8), at(*sh), SLATE, .05)
        beam(p, sh, el, .26, .3, ARMOR, up=(0, 1, 0))
        beam(p, el, wr, .2, .24, TITAN, up=(0, 1, 0))
        for q, r in ((sh, .26), (el, .22), (wr, .16)):
            p.add(cyl(r, r, .42, at(*q), segs=8, bevel=0), TITAN)
            p.add(cyl(r * .5, r * .5, .5, at(*q), segs=6, bevel=0), GOLD)
        stick(p, sh + Vector((0, .22, -.3)), sh.lerp(el, .6) + Vector((0, .2, 0)), .04, COPPER, 3)
        for e in (-1, 1):
            stick(p, wr, wr + Vector((s * .05, e * .16, .5)), .035, STEEL, 3)
            stick(p, wr + Vector((s * .05, e * .16, .5)), wr + Vector((0, e * .05, .8)), .03, STEEL, 3)
        navlight(p, (s * 1.56, 1.0, -2.2), NAV_RED if s > 0 else NAV_GREEN, .08, (s, 1, 0))
        rcs(p, at(s * 1.5, -.9, -2.0, ry=s * pi / 2), SLATE, .5)
    # roof and tail
    blk(p, (1.2, .16, 1.6), at(0, 1.3, .6), SLATE, 0)
    for j in range(4):
        blk(p, (1.0, .06, .1), at(0, 1.4, .1 + j * .34), TITAN, 0)
    dd = at(.5, 1.6, -1.4, rx=.5)
    stick(p, (.5, 1.25, -1.4), (.5, 1.6, -1.4), .04, TITAN, 4)
    dish(p, dd, .5, .15, SLATE, CERAM, 10, 2, thick=.03)
    antenna(p, (-.5, 1.25, -1.9), (-.6, 2.4, -2.3), TITAN, .025, CYAN)
    p.add(cyl(.5, .5, .2, at(0, 0, -3.05) @ ZPOSE, segs=10, bevel=0), TITAN)
    p.add(cyl(.4, .4, .08, at(0, 0, -3.16) @ ZPOSE, segs=10, bevel=0), DARK)
    tank(p, (0, -1.5, -1.6), (0, -1.5, .2), .34, CERAM, 8, GOLD, up=(1, 0, 0))
    return [p.build("bay_body", .5, rays=8)]


def forge():
    p, g = Part(), Part()
    base = [octa(-.7, 3.0, .26, .12, y=-1.5), octa(.7, 3.0, .26, .12, y=-1.5)]
    p.add(loft(base), GRAPHITE)
    skin_panels(p, base, (2,), SLATE, .04, .1)
    for x in (-1.5, 0, 1.5):
        blk(p, (.12, .1, 1.5), at(x, -1.22, 0), HAZARD, 0)
    xp = at(rz=-pi / 2)  # local +Y along +X
    for s in (-1, 1):  # emitter towers
        p.add(box(.9, 2.2, 1.0, at(s * 2.5, -.3, 0), bevel=.05, segs=1, taper=(.7, .7)), SLATE)
        blk(p, (.1, 1.5, .6), at(s * 2.94, -.4, 0, rz=s * .06), ARMOR, 0)
        for j in range(3):
            blk(p, (.66, .06, 1.06), at(s * 2.5, -1.0 + j * .3, 0), GRAPHITE, 0)
        e = at(s * 2.3, .55, 0) @ at(rz=s * pi / 2)  # local +Y toward the core
        p.add(cyl(.5, .5, .7, e @ at(0, -.1, 0), segs=10, bevel=0), GRAPHITE)
        for j in range(3):
            band(p, .56 - j * .08, .1, .07, e @ at(0, .32 + j * .17, 0), COPPER, 10)
        p.add(cyl(.3, .14, .5, e @ at(0, .86, 0), segs=8, bevel=0), TITAN)
        g.add(cyl(.1, .06, .08, e @ at(0, 1.14, 0), segs=6, bevel=0), CYAN)
        g.add(rev([(.5, .24), (.52, .24), (.52, .28), (.5, .28), (.5, .24)], e, 10), CYAN_LOW)
        blk(p, (.6, .3, .7), e @ at(0, -.5, 0), ARMOR, .04)
        sweep(p, [(s * 2.75, .5, .4), (s * 3.0, .1, .6), (s * 2.9, -1.0, .65), (s * 2.5, -1.3, .6)], .06, COPPER, 4)
        antenna(p, (s * 2.6, .85, -.3), (s * 2.75, 1.6, -.4), TITAN, .02, NAV_RED if s > 0 else NAV_GREEN)
    # cradle: two posts, a ring yoke and three claws holding the collector core
    for s in (-1, 1):
        beam(p, (0, -1.25, s * .95), (0, .3, s * .95), .26, .3, TITAN)
        p.add(cyl(.2, .2, .34, at(0, .45, s * .92, rx=pi / 2), segs=8, bevel=0), GOLD)
        stick(p, (.9, -1.25, s * .9), (0, -.2, s * .95), .05, STEEL, 3)
        stick(p, (-.9, -1.25, s * .9), (0, -.2, s * .95), .05, STEEL, 3)
    c = at(0, .45, 0) @ xp
    band(p, .96, .12, .09, c, SLATE, 16)
    for i in range(3):
        a = i * tau / 3 + pi / 2
        f = c @ surf(a, 0, 0)
        blk(p, (.12, 1.2, .16), f @ at(0, 0, .74), TITAN, 0)
        for sy in (-1, 1):
            blk(p, (.1, .12, .3), f @ at(0, sy * .56, .62), GOLD, 0)
    p.add(rev([(.4, -.46), (.56, -.46), (.68, -.2), (.68, .2), (.56, .46), (.4, .46)], c, 12, sharp=.4), SLATE)
    p.add(rev([(.4, .46), (.52, .2), (.52, -.2), (.4, -.46)], c, 12, sharp=.4), DARK)
    g.add(rev([(.42, .4), (.5, .18), (.5, -.18), (.42, -.4)], c, 12, sharp=None), mat("#ff9a45", glow=.4, rough=.3))
    bipyr(g, c, .26, .62, (AMBER, HOT, AMBER_LOW), 6, .5)
    # console and rail
    blk(p, (.9, .8, .4), at(1.2, -.85, -.55), ARMOR, .04)
    blk(p, (.6, .34, .05), at(1.2, -.7, -.77), GLASS, 0)
    g.add(box(.6, .06, .04, at(1.2, -1.0, -.77), bevel=0), CYAN)
    handrail(p, [(-2.0, -1.24, -.66), (-1.0, -1.24, -.66), (.3, -1.24, -.66)], (0, 1, 0), TITAN, .6, .022, False)
    return [p.build("forge_body", .4, rays=8), g.build("forge_glow", 0)]


def build_all():
    return probe() + beacon() + depot() + bay() + forge()
