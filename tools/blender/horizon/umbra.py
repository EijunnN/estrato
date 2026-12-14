"""ESTRATO UMBRA, the deep-space ship: 38 m long, nose +Z, origin at its centre of mass.

umbra_body is the spine hull (cockpit, tank neck, cargo hold, engineering section, drive cluster), umbra_ring the
gravity stabiliser (centred on the origin in the XY plane: the game spins it about Z around the hold's collar, at
RING_Z), umbra_fins the four radiator wings and umbra_glow the plasma of the three main nozzles.
"""
import hz
from hz import *  # noqa: F401,F403

RING_Z = 0.0
NOZZLES = ((0.0, 1.2), (-1.6, -.95), (1.6, -.95))
NOZ_Z = -15.6


def door(p, s, z0, z1):
    """Two-leaf cargo door on the hold's flank, with its frame, rails and actuators."""
    x, zc, w = s * 2.2, (z0 + z1) / 2, z1 - z0
    blk(p, (.1, 2.5, w + .3), at(x, 0, zc), DARK, 0)
    for k in (-1, 1):
        blk(p, (.14, 2.14, w / 2 - .08), at(x + s * .05, 0, zc + k * (w / 4 + .01)), ARMOR, .03)
        blk(p, (.03, 1.5, .1), at(x + s * .125, 0, zc + k * .16), HAZARD, 0)
        for y in (-.62, .62):
            blk(p, (.05, .5, w / 2 - .5), at(x + s * .12, y, zc + k * (w / 4 + .04)), TITAN, 0)
        blk(p, (.05, .22, .34), at(x + s * .13, 0, zc + k * (w / 2 - .3)), GLASS, 0)
    for y in (-1.2, 1.2):
        beam(p, (x + s * .1, y, z0 - .5), (x + s * .1, y, z1 + .5), .12, .1, TITAN)
        for z in (z0 - .2, zc, z1 + .2):
            blk(p, (.2, .2, .22), at(x + s * .08, y, z), SLATE, 0)
    for z in (z0 - .12, z1 + .12):
        beam(p, (x + s * .06, -1.2, z), (x + s * .06, 1.2, z), .1, .14, STEEL)
    blk(p, (.05, .08, .3), at(x + s * .13, 1.36, zc), CYAN, 0)


def nozzle(p, g, x, y, z, s=1.0):
    o = at(x, y, z, rx=-pi / 2)  # local +Y = aft
    outer = [(.4, 0), (.52, .3), (.8, 1.25), (1.04, 2.25), (1.2, 3.3)]
    p.add(rev([(r * s, h * s) for r, h in outer], o, 20, sharp=None), SLATE)
    p.add(rev([(r * s - .06, h * s) for r, h in outer[::-1]], o, 20, sharp=None), DARK)
    band(p, 1.25 * s, .1, .05, o @ at(0, 3.28 * s, 0), TITAN, 20)
    for h in (.7, 1.5, 2.4):
        r = (.52 + (h - .3) * .29) * s + .05
        band(p, r + .03, .08, .04, o @ at(0, h * s, 0), STEEL, 16)
    p.add(cyl(.62 * s, .5 * s, .7 * s, o @ at(0, -.3 * s, 0), segs=12, bevel=0), GRAPHITE)
    for i in range(3):  # gimbal actuators
        a = i * tau / 3 + .5
        stick(p, o @ V(.5 * s * sin(a), -.5 * s, .5 * s * cos(a)), o @ V(.86 * s * sin(a), 1.2 * s, .86 * s * cos(a)), .06 * s, TITAN, 4)
        p.add(cyl(.09 * s, .09 * s, .5 * s, o @ at(.62 * s * sin(a), .0, .62 * s * cos(a)), segs=6, bevel=0), GOLD)
    if g is not None:
        g.add(rev([(.5 * s, .5 * s), (0, .5 * s)], o, 12, sharp=None), HOT)
        g.add(rev([(.5 * s, .52 * s), (.7 * s, 1.4 * s)], o, 12, sharp=None, flip=True), AMBER)
        g.add(rev([(.3 * s, .6 * s), (.6 * s, 2.4 * s), (.5 * s, 3.6 * s)], o, 10, sharp=None), AMBER_LOW)
        g.add(rev([(.5 * s, 3.6 * s), (.04 * s, 6.4 * s)], o, 10, sharp=None), mat("#ff8a3c", glow=.45, rough=.3))


def body():
    p = Part("umbra_body")
    # ---- forward module: wedge nose and the four-seat glazed cockpit
    fwd = [octa(19.0, .42, .3, .14, .12, y=-.42), octa(17.7, 1.2, .72, .34, .3, y=-.26), octa(15.4, 2.0, 1.1, .55, .5, y=-.08),
           octa(12.4, 2.25, 1.3, .62, .55), octa(11.0, 1.75, 1.15, .5, .5), octa(10.4, 1.15, .9, .34, .34)]
    p.add(loft(fwd), GRAPHITE)
    skin_panels(p, fwd, (0, 4), ARMOR, .06, .1, only=(0, 1, 2), split=1)
    skin_panels(p, fwd, (1, 3), ARMOR, .06, .08, only=(2, 3), split=2)
    skin_panels(p, fwd, (5, 7), SLATE, .05, .08, only=(1, 2, 3), split=2)
    skin_panels(p, fwd, (6,), TITAN, .05, .14, only=(1, 2), split=2)
    skin_panels(p, fwd, (0, 2, 4), SLATE, .05, .1, only=(3, 4))
    glass = []
    for s in (-1, 1):
        glass += [(s * .62, .22, 18.0), (s * 1.28, .78, 16.2), (s * .74, 1.36, 16.5), (s * 1.6, 1.0, 14.3), (s * .98, 1.86, 14.6),
                  (s * 1.5, 1.05, 13.0), (s * .95, 1.84, 13.2)]
    p.add(hull(glass, at(), bevel=.04), GLASS)
    for s in (-1, 1):
        for a, b in (((.62, .22, 18.0), (.74, 1.36, 16.5)), ((.74, 1.36, 16.5), (.98, 1.86, 14.6)), ((.98, 1.86, 14.6), (.95, 1.84, 13.2)),
                     ((1.28, .78, 16.2), (.74, 1.36, 16.5)), ((1.6, 1.0, 14.3), (.98, 1.86, 14.6)), ((1.5, 1.05, 13.0), (.95, 1.84, 13.2)),
                     ((.62, .22, 18.0), (1.28, .78, 16.2)), ((1.28, .78, 16.2), (1.6, 1.0, 14.3)), ((1.6, 1.0, 14.3), (1.5, 1.05, 13.0))):
            stick(p, (s * a[0], a[1] + .02, a[2]), (s * b[0], b[1] + .02, b[2]), .075, TITAN, 4)
    stick(p, (0, 1.4, 16.5), (0, 1.9, 14.6), .06, TITAN, 4)
    for z in (16.5, 14.6, 13.2):
        k = {16.5: (.74, 1.38), 14.6: (.98, 1.88), 13.2: (.95, 1.86)}[z]
        stick(p, (-k[0], k[1], z), (k[0], k[1], z), .07, TITAN, 4)
    p.add(loft([octa(13.2, .98, .42, .3, .05, y=1.5), octa(11.6, .8, .34, .25, .05, y=1.42), octa(10.5, .5, .2, .15, .05, y=.95)]), ARMOR)
    blk(p, (1.0, .1, .5), at(0, 1.97, 12.6), SLATE, 0)
    for i in range(4):
        blk(p, (.16, .05, .08), at((i - 1.5) * .24, 1.99, 12.86), LAMP if i in (1, 2) else CYAN, 0)
    # chin sensor pod, pitot booms, nose lights
    p.add(loft([oval(17.6, .34, .26, 8, y=-1.02), oval(16.2, .55, .42, 8, y=-1.32), oval(14.6, .5, .38, 8, y=-1.4), oval(13.9, .25, .2, 8, y=-1.3)]), SLATE)
    p.add(sphere(.3, at(0, -1.5, 16.6), u=10, v=6), GLASS)
    band(p, .34, .06, .04, at(0, -1.42, 16.6), TITAN, 10)
    for s in (-1, 1):
        antenna(p, (s * .3, -.4, 18.9), (s * .42, -.4, 20.3), TITAN, .035)
        blk(p, (.12, .1, .22), at(s * 1.32, -.25, 17.5), LAMP, 0)
        navlight(p, (s * 2.27, .1, 12.9), NAV_RED if s > 0 else NAV_GREEN, .14, (s, 0, 0))
        rcs(p, at(s * 2.14, -.1, 14.3, ry=s * pi / 2), SLATE, .9)
        blk(p, (.1, .34, .7), at(s * 2.08, .25, 15.6, ry=-s * .17), GLASS, 0)  # side ports
        blk(p, (.1, .3, .5), at(s * 1.72, .14, 16.75, ry=-s * .33), GLASS, 0)
    antenna(p, (0, 1.9, 13.6), (0, 3.4, 13.1), TITAN, .04, CYAN)
    antenna(p, (.5, 1.9, 12.9), (.7, 2.8, 12.5), TITAN, .03)
    # ---- neck: spine tube in a lattice, four propellant tanks, pipe runs, the high-gain dish
    p.add(loft([octa(10.6, .7, .7, .22), octa(5.4, .7, .7, .22)], caps=False), GRAPHITE)
    for z in (9.6, 8.0, 6.4):
        band(p, 1.0, .3, .09, at(0, 0, z, rx=pi / 2), SLATE, 8)
    truss(p, (0, 0, 10.5), (0, 0, 5.5), 2.9, 2.9, 4, TITAN, .07, .05, frames=False)
    for i, (sx, sy) in enumerate(((1, 1), (-1, 1), (-1, -1), (1, -1))):
        tank(p, (sx * 1.12, sy * 1.12, 9.3), (sx * 1.12, sy * 1.12, 6.7), .72, ARMOR if sy > 0 else TITAN, 12, GOLD, up=(1, 0, 0))
        sweep(p, [(sx * .75, sy * .3, 10.4), (sx * .78, sy * .3, 9.0), (sx * .78, sy * .3, 6.6), (sx * 1.1, sy * .6, 5.5)], .07, COPPER if sx > 0 else STEEL, 5)
    for s in (-1, 1):
        sweep(p, [(s * .2, 1.9, 10.5), (s * .2, 2.0, 9.4), (s * .2, 2.0, 6.4), (s * .2, 1.95, 5.3)], .08, STEEL, 5)
    # dish on a dorsal boom
    stick(p, (0, 1.9, 8.0), (0, 3.3, 7.6), .09, TITAN, 4)
    blk(p, (.4, .4, .4), at(0, 3.4, 7.55), SLATE, 0)
    dp = at(0, 3.5, 7.75, rx=.95)
    dish(p, dp, 1.25, .36, SLATE, CERAM, 14, 3)
    for i in range(3):
        a = i * tau / 3
        stick(p, dp @ V(1.1 * sin(a), .28, 1.1 * cos(a)), dp @ V(0, .95, 0), .025, TITAN, 3)
    p.add(cyl(.1, .07, .16, dp @ at(0, .95, 0), segs=6, bevel=0), CYAN_LOW)
    # ---- cargo hold: two door bays a side around the stabiliser collar
    hold_a = [octa(5.7, 1.15, .95, .34), octa(4.8, 2.2, 1.9, .7), octa(.7, 2.2, 1.9, .7)]
    hold_b = [octa(-.7, 2.2, 1.9, .7), octa(-5.1, 2.2, 1.9, .7), octa(-6.0, 1.3, 1.1, .4)]
    for secs, bay in ((hold_a, 1), (hold_b, 0)):
        p.add(loft(secs), GRAPHITE)
        skin_panels(p, secs, (1, 3), ARMOR, .07, .1, only=(bay,), split=3)
        skin_panels(p, secs, (5, 7), SLATE, .06, .1, only=(bay,), split=3, alt=TITAN)
        skin_panels(p, secs, (2,), SLATE, .06, .14, only=(bay,), split=2)
        skin_panels(p, secs, (6,), SLATE, .05, .14, only=(bay,), split=4, alt=GRAPHITE)
        skin_panels(p, secs, (0, 1, 2, 3, 4), ARMOR, .05, .12, only=(1 - bay,))
    for s in (-1, 1):
        door(p, s, 1.15, 4.35)
        door(p, s, -4.6, -1.15)
        handrail(p, [(s * 1.2, 1.96, z) for z in (4.5, 3.2, 1.9, .95)], (0, 1, 0), TITAN, .5, .03, False)
        handrail(p, [(s * 1.2, 1.96, z) for z in (-.95, -2.2, -3.5, -4.8)], (0, 1, 0), TITAN, .5, .03, False)
        rcs(p, at(s * 1.86, 1.55, 4.3, ry=s * pi / 2) @ at(rx=-s * .0), SLATE, .8)
        rcs(p, at(s * 1.86, -1.55, -4.6, ry=s * pi / 2), SLATE, .8)
        navlight(p, (s * 1.7, 1.75, -4.9), NAV_RED if s > 0 else NAV_GREEN, .12, (s, 1, 0))
    # collar the stabiliser ring rides around
    co = at(0, 0, RING_Z, rx=pi / 2)
    p.add(rev([(2.2, -.72), (2.56, -.72), (2.68, -.56), (2.68, .56), (2.56, .72), (2.2, .72), (2.2, -.72)], co, 32), SLATE)
    for y in (-.3, .3):
        band(p, 2.73, .06, .05, co @ at(0, y, 0), GOLD, 32)
    band(p, 2.71, .04, .03, co, CYAN_LOW, 32)
    for i in range(8):
        blk(p, (.5, .34, .16), co @ surf(i * tau / 8 + pi / 8, .0, 2.66) @ at(0, -.6 if i % 2 else .6, 0), TITAN, 0)
    # dorsal docking port and ventral cargo latches
    dk = at(0, 1.9, -2.9)
    p.add(rev([(.5, 0), (.95, 0), (.95, .3), (.82, .46), (.6, .46), (.6, .2), (.5, .2), (.5, 0)], dk, 16), TITAN)
    p.add(cyl(.6, .6, .06, dk @ at(0, .2, 0), segs=14, bevel=0), DARK)
    bolts(p, dk @ at(0, .47, 0), .71, 8, GOLD, .06)
    band(p, .97, .04, .03, dk @ at(0, .12, 0), CYAN, 16)
    blk(p, (1.3, .2, 1.4), at(0, 1.96, 2.7), SLATE, 0)
    for i in range(5):
        blk(p, (1.1, .07, .08), at(0, 2.08, 2.2 + i * .25), TITAN, 0)
    for z in (3.6, 1.7, -1.7, -3.6):
        blk(p, (.7, .3, .5), at(0, -1.98, z), STEEL, 0)
        blk(p, (.3, .12, .3), at(0, -2.16, z), HAZARD, 0)
    # ---- engineering: reactor drum, tank pair, radiator booms
    p.add(loft([octa(-5.9, 1.2, 1.0, .35), octa(-12.0, 1.2, 1.0, .35)], caps=False), GRAPHITE)
    rd = at(0, 0, -8.7, rx=pi / 2)
    p.add(rev([(1.2, -1.5), (1.55, -1.5), (1.78, -1.2), (1.78, 1.2), (1.55, 1.5), (1.2, 1.5), (1.2, -1.5)], rd, 16, sharp=.4), SLATE)
    for y in (-.8, 0, .8):
        band(p, 1.86, .12, .07, rd @ at(0, y, 0), TITAN, 16)
    for i in range(8):
        a = i * tau / 8 + pi / 8
        blk(p, (.34, 1.3, .1), rd @ surf(a, 0, 1.8), ARMOR if i % 2 else GRAPHITE, 0)
    band(p, 1.8, .05, .04, rd @ at(0, 1.3, 0), AMBER_LOW, 16)
    for sy in (-1, 1):
        tank(p, (0, sy * 1.62, -10.4), (0, sy * 1.62, -11.4), .6, CERAM, 10, GOLD, up=(1, 0, 0))
    for s in (-1, 1):
        for z in (-7.0, -10.5):  # radiator booms: the fins hinge on these
            beam(p, (s * 1.0, 0, z), (s * 2.3, 0, z), .34, .3, STEEL)
            p.add(cyl(.2, .2, 2.3, at(s * 2.3, 0, z - .0, rx=pi / 2), segs=8, bevel=0), TITAN)
            stick(p, (s * 1.1, .7, z), (s * 2.2, .1, z), .05, TITAN, 3)
            stick(p, (s * 1.1, -.7, z), (s * 2.2, -.1, z), .05, TITAN, 3)
        sweep(p, [(s * 1.25, .5, -6.0), (s * 1.9, .5, -6.9), (s * 1.9, .5, -10.6), (s * 1.3, .5, -11.9)], .08, COPPER, 5)
    truss(p, (0, 0, -6.0), (0, 0, -12.0), 2.5, 2.1, 4, TITAN, .06, .045, frames=False)
    # ---- drive block and the three main nozzles
    drv = [octa(-11.8, 1.4, 1.2, .4), octa(-12.8, 2.9, 2.35, .9), octa(-14.9, 3.0, 2.45, .9), octa(-15.7, 2.5, 2.0, .75)]
    p.add(loft(drv), GRAPHITE)
    skin_panels(p, drv, (0, 4), ARMOR, .07, .12, only=(1,), split=2)
    skin_panels(p, drv, (1, 3), ARMOR, .07, .1, only=(0, 1, 2), split=1)
    skin_panels(p, drv, (2, 6), SLATE, .06, .14, only=(0, 1, 2))
    skin_panels(p, drv, (5, 7), TITAN, .06, .1, only=(1, 2))
    skin_panels(p, drv, (0, 4), SLATE, .06, .1, only=(0, 2))
    for s in (-1, 1):
        for i in range(5):  # intake louvres
            blk(p, (.1, 1.3, .1), at(s * 3.1, 0, -13.2 - i * .3), DARK, 0)
        blk(p, (.1, .1, 1.6), at(s * 3.1, .86, -13.8), AMBER_LOW, 0)
        rcs(p, at(s * 2.95, -1.4, -14.4, ry=s * pi / 2), SLATE, .9)
        navlight(p, (s * 3.0, 1.5, -15.0), NAV_RED if s > 0 else NAV_GREEN, .14, (s, .4, 0))
        # vernier pair
        p.add(cyl(.22, .34, .9, at(s * 2.5, 1.35, -16.0, rx=-pi / 2), segs=8, bevel=0), SLATE)
        p.add(cyl(.3, .26, .5, at(s * 2.5, 1.35, -15.5, rx=-pi / 2), segs=8, bevel=0), TITAN)
    # dorsal and ventral blades: the tail's silhouette
    zy = axes((0, 0, 1), (1, 0, 0), (0, 1, 0))  # prism (z, y) pairs, thickness along X
    p.add(prism([(-15.3, 2.3), (-12.5, 2.3), (-13.9, 4.9), (-15.7, 5.3)], .2, zy), ARMOR)
    p.add(prism([(-15.1, 2.3), (-13.0, 2.3), (-14.2, 4.3), (-15.3, 4.6)], .3, zy), SLATE)
    p.add(prism([(-15.2, -2.3), (-13.3, -2.3), (-14.5, -3.9), (-15.5, -4.1)], .2, zy), SLATE)
    blk(p, (.26, .1, 1.5), at(0, 5.12, -14.8, rx=-.2), TITAN, 0)
    antenna(p, (0, 5.2, -15.3), (0, 6.9, -15.7), TITAN, .04, NAV_RED)
    # drive roof: heat exchanger ribs, feed lines from the tanks, service hatches
    for s in (-1, 1):
        for i in range(6):
            blk(p, (1.1, .12, .16), at(s * .95, 2.48, -13.0 - i * .32), TITAN, 0)
        blk(p, (1.3, .1, 2.0), at(s * .95, 2.42, -13.8), DARK, 0)
        sweep(p, [(s * .35, 1.62, -11.3), (s * .5, 2.1, -12.0), (s * 1.9, 2.52, -12.9), (s * 1.9, 2.52, -14.9), (s * 1.6, 2.0, -15.7)], .09, COPPER, 5)
        blk(p, (.9, .08, .7), at(s * 1.1, -2.47, -13.9), TITAN, 0)
        blk(p, (.1, .5, 1.5), at(s * 3.1, -1.05, -13.9), TITAN, 0)
        handrail(p, [(s * 2.05, 2.45, z) for z in (-13.0, -13.9, -14.8)], (0, 1, 0), TITAN, .45, .03, False)
    for x, y in NOZZLES:
        nozzle(p, None, x, y, NOZ_Z)
        p.add(cyl(.75, .62, .5, at(x, y, NOZ_Z + .35, rx=-pi / 2), segs=12, bevel=0), STEEL)
    for i in range(3):
        (x0, y0), (x1, y1) = NOZZLES[i], NOZZLES[(i + 1) % 3]
        stick(p, (x0, y0, NOZ_Z - 1.2), (x1, y1, NOZ_Z - 1.2), .07, TITAN, 4)
    return p.build("umbra_body", 1.0, rays=10)


def ring_part():
    """Gravity stabiliser: a 12 m armoured hoop on six lattice spokes around a slim inner race."""
    p = Part()
    o = at(rx=pi / 2)
    p.add(rev([(5.3, -.28), (5.48, -.5), (5.85, -.5), (6.0, -.28), (6.0, .28), (5.85, .5), (5.48, .5), (5.3, .28), (5.3, -.28)], o, 40, sharp=.3), GRAPHITE)
    for i in range(12):
        a0 = i * tau / 12 + .035
        a1 = (i + 1) * tau / 12 - .035
        p.add(rev([(5.97, -.24), (6.07, -.24), (6.07, .24), (5.97, .24), (5.97, -.24)], o, 3, a0, a1), ARMOR if i % 2 else TITAN)
        for sy in ((-1, 1) if i % 2 else ()):
            p.add(rev([(5.52, sy * .49 - .04), (5.82, sy * .49 - .04), (5.82, sy * .49 + .04), (5.52, sy * .49 + .04), (5.52, sy * .49 - .04)], o, 3, a0, a1),
                  ARMOR)
    band(p, 5.3, .05, .1, o, COPPER, 40)
    band(p, 3.06, .2, .2, o, TITAN, 36)
    band(p, 2.87, .03, .1, o, CYAN_LOW, 36)
    for i in range(6):
        a = i * tau / 6
        f = o @ surf(a, 0, 0)
        # field pod on the rim
        blk(p, (1.1, .8, .5), o @ surf(a, 0, 6.12), SLATE, .04)
        blk(p, (.8, .5, .16), o @ surf(a, 0, 6.42), GRAPHITE, 0)
        blk(p, (.5, .08, .06), o @ surf(a, 0, 6.5), AMBER, 0)
        for sy in (-1, 1):
            blk(p, (.9, .1, .7), o @ surf(a, sy * .56, 5.75), TITAN, 0)
            blk(p, (.12, .06, .12), o @ surf(a, sy * .62, 5.9), CYAN, 0)
            stick(p, f @ V(0, sy * .16, 3.02), f @ V(0, sy * .3, 5.34), .07, TITAN, 4)
            stick(p, f @ V(.34, sy * .0, 3.0), f @ V(0, sy * .3, 5.34), .04, STEEL, 3)
            stick(p, f @ V(-.34, sy * .0, 3.0), f @ V(0, sy * .3, 5.34), .04, STEEL, 3)
        for k in range(3):
            stick(p, f @ V(0, -.2 - k * .03, 3.4 + k * .6), f @ V(0, .2 + k * .03, 3.7 + k * .6), .03, STEEL, 3)
        blk(p, (.5, .5, .3), o @ surf(a, 0, 3.12), SLATE, 0)
        blk(p, (.3, .56, .1), o @ surf(a, 0, 3.26), GOLD, 0)
        # coil saddle between pods
        blk(p, (.7, .6, .22), o @ surf(a + tau / 12, 0, 5.24), COPPER, 0)
        blk(p, (.9, .3, .14), o @ surf(a + tau / 12, 0, 5.2), GRAPHITE, 0)
    return p.build("umbra_ring", .6, rays=8)


def fins():
    """Four radiator wings, each three hinged leaves, on the engineering booms."""
    p = Part()
    for s in (-1, 1):
        for z, dih in ((-7.0, .2), (-10.5, -.2)):
            pose = at(s * 2.3, 0, z, rz=s * dih)
            x = 0.0
            for k in range(3):
                fold = (.11, -.11, .11)[k] * s
                leaf = pose @ at(s * x, 0, 0, rz=fold)
                ln = 1.5
                c = leaf @ at(s * (ln / 2 + .06), 0, 0)
                blk(p, (ln - .14, .05, 2.5), c, HEAT, 0)
                for e in (-1, 1):
                    blk(p, (ln, .1, .1), c @ at(0, 0, e * 1.3), TITAN, 0)
                    blk(p, (.08, .1, 2.6), c @ at(e * (ln / 2 - .04), 0, 0), TITAN, 0)
                for j in range(4):
                    blk(p, (ln - .16, .075, .05), c @ at(0, 0, -.9 + j * .6), SLATE, 0)
                p.add(cyl(.07, .07, 2.7, leaf @ at(0, 0, 0, rx=pi / 2), segs=6, bevel=0), STEEL)
                x += (ln + .12) * cos(fold)
                pose = pose @ at(0, s * (ln + .12) * sin(fold), 0)
            tip = pose @ at(s * (x + .02), 0, 0)
            blk(p, (.1, .12, 2.7), tip, SLATE, 0)
            blk(p, (.06, .14, .3), tip @ at(0, 0, 1.2), NAV_RED if s > 0 else NAV_GREEN, 0)
    return p.build("umbra_fins", .4, rays=6)


def glow():
    g, dump = Part(), Part()
    for x, y in NOZZLES:
        nozzle(dump, g, x, y, NOZ_Z)
    return g.build("umbra_glow", 0)


def build_all():
    hz.CHAMFER = False
    out = [body(), ring_part(), fins(), glow()]
    hz.CHAMFER = True
    return out
