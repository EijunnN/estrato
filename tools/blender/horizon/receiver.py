"""Ground beam receiver: a rectenna on the planet's surface, footprint radius 5 m, 11 m tall, origin at ground centre.

beam_receiver_base is the pad, buttress legs, column, yoke and power cabinet. beam_receiver_dish (dish, back frame,
trunnion and collector mast) and beam_receiver_glow (the collector at the focus and the throat ring) are modelled in
place, pointing straight up and centred on the Y axis: the game tilts both about the trunnion axis, the X line
through PIVOT.
"""
from hz import *  # noqa: F401,F403

PIVOT = (0.0, 7.0, 0.0)
DISH_Y, DISH_R, DISH_D = 7.75, 4.5, 1.45


def base():
    p = Part()
    p.add(flat(cyl(5.0, 5.0, .3, at(0, .15, 0), segs=6, bevel=0)), M["concrete"])
    p.add(flat(cyl(3.3, 3.1, .25, at(0, .42, 0), segs=12, bevel=0)), GRAPHITE)
    band(p, 3.36, .14, .06, at(0, .5, 0), HAZARD, 12)
    p.add(rev([(1.6, .54), (1.6, .95), (1.1, 1.55), (.82, 5.0), (1.0, 5.4), (1.0, 5.85), (.5, 5.85)], I, 12, sharp=.4), SLATE)
    for y, r in ((1.0, 1.66), (2.6, 1.02), (4.2, .92), (5.6, 1.06)):
        band(p, r + .02, .1, .08, at(0, y, 0), TITAN, 12)
    for i in range(6):
        a = i * tau / 6
        blk(p, (.6, 1.3, .08), surf(a, 3.4, .93, -.085), ARMOR if i % 2 else GRAPHITE, 0)
        blk(p, (.7, .4, .12), surf(a, .78, 1.62), ARMOR, 0)
    # yoke
    blk(p, (3.9, .55, 1.3), at(0, 5.95, 0), GRAPHITE, .08)
    for s in (-1, 1):
        p.add(box(.5, 1.9, 1.1, at(s * 1.72, 6.9, 0), bevel=.05, segs=1, taper=(1.0, .62)), ARMOR)
        blk(p, (.54, .9, .5), at(s * 1.72, 6.5, 0), GRAPHITE, 0)
        p.add(cyl(.46, .46, .7, at(s * 1.72, PIVOT[1], 0, rz=pi / 2), segs=10, bevel=0), TITAN)
        p.add(cyl(.22, .22, .84, at(s * 1.72, PIVOT[1], 0, rz=pi / 2), segs=6, bevel=0), GOLD)
        stick(p, (s * 1.0, 5.3, 0), (s * 1.75, 5.9, 0), .12, STEEL, 4)
    blk(p, (.8, .7, .7), at(2.2, 6.3, 0), SLATE, .05)  # elevation drive
    blk(p, (.3, .1, .06), at(2.2, 6.45, .36), CYAN, 0)
    # buttress legs
    for i in range(3):
        a = i * tau / 3 + pi / 6
        f = surf(a, 0, 0)
        beam(p, f @ V(0, .45, 4.1), f @ V(0, 4.5, .85), .42, .5, SLATE, up=f.to_3x3() @ Vector((1, 0, 0)))
        beam(p, f @ V(0, .9, 3.9), f @ V(0, 4.0, 1.45), .5, .1, ARMOR, up=f.to_3x3() @ Vector((1, 0, 0)))
        blk(p, (1.1, .5, 1.2), f @ at(0, .55, 4.1), GRAPHITE, .06)
        blk(p, (1.2, .1, .5), f @ at(0, .82, 4.3), HAZARD, 0)
        for s in (-1, 1):
            p.add(cyl(.09, .09, .12, f @ at(s * .4, .84, 3.8), segs=6, bevel=0), TITAN)
            stick(p, f @ V(s * .5, .5, 3.6), f @ V(0, 2.4, 2.55), .06, STEEL, 3)
        stick(p, f @ V(0, .6, 3.3), f @ V(0, 1.6, 1.25), .1, TITAN, 5)
        blk(p, (.6, .5, .5), f @ at(0, 4.5, .95), TITAN, .05)
        navlight(p, f @ V(0, .82, 4.55), NAV_RED, .12)
    # power cabinet with its conduits
    c = surf(-3*pi/4, 0, 3.86)
    blk(p, (1.9, 1.39, 1.1), c @ at(0, 1.01, 0), GRAPHITE, .06)
    blk(p, (2.0, .12, 1.2), c @ at(0, 1.73, 0), TITAN, 0)
    blk(p, (.8, 1.5, .08), c @ at(-.45, .96, .56), ARMOR, 0)
    for j in range(5):
        blk(p, (.7, .07, .08), c @ at(.48, .54 + j * .2, .56), STEEL, 0)
    blk(p, (.5, .1, .06), c @ at(.48, 1.53, .57), CYAN, 0)
    blk(p, (.14, .14, .06), c @ at(-.45, 1.44, .6), AMBER, 0)
    for s in (-1, 1):
        sweep(p, [c @ V(s * .5, 1.6, -.55), c @ V(s * .5, 1.2, -1.2), c @ V(s * .3, .62, -1.6), c @ V(s * .2, .62, -2.2)], .09, COPPER, 5)
    p.add(cyl(.2, .2, .9, at(-2.9, 1.65, -2.9), segs=6, bevel=0), CERAM)
    p.add(sphere(.16, at(-2.9, 2.2, -2.9), u=6, v=4), GOLD)
    # ladder up the column
    lf = surf(pi, 0, 0)
    for s in (-1, 1):
        stick(p, lf @ V(s * .25, .55, 1.72), lf @ V(s * .25, 5.9, 1.1), .035, TITAN, 3)
    for j in range(12):
        t = j / 11
        stick(p, lf @ V(-.25, .8 + t * 4.9, 1.7 - t * .6), lf @ V(.25, .8 + t * 4.9, 1.7 - t * .6), .028, TITAN, 3)
    handrail(p, [(-1.7, 6.24, .6), (0, 6.24, .6), (1.7, 6.24, .6)], (0, 1, 0), TITAN, .6, .03, False)
    for i in range(6):
        f = surf(tau*i/6,0,0)
        blk(p,(1.6,.24,.68),f @ at(0,.52,3.54),ARMOR,.057)
        blk(p,(.64,.056,.07),f @ at(0,.52,3.913),CYAN,0)
        blk(p,(.263,.72,.3),f @ at(0,1.411,1.57),GRAPHITE,.045)
    return p.build("beam_receiver_base", .6, rays=8)


def dish_part():
    p, g = Part(), Part()
    px, py, pz = PIVOT
    blk(p, (2.9, .8, .9), at(px, py, pz), GRAPHITE, .08)
    p.add(cyl(.34, .34, 3.1, at(px, py, pz, rz=pi / 2), segs=8, bevel=0), STEEL)
    p.add(cyl(.55, .75, .5, at(0, py + .55, 0), segs=10, bevel=0), SLATE)
    d = at(0, DISH_Y, 0)
    dish(p, d, DISH_R, DISH_D, TITAN, mat("#98a1ae",rough=.38,metal=.55), 32, 5, thick=.09, sharp=0.0)
    band(p, DISH_R + .09, .14, .1, d @ at(0, DISH_D - .02, 0), GRAPHITE, 32)
    for k, rr in enumerate((1.04, 2.19, 3.33, 4.12)):  # rectenna grid
        y = DISH_D * (rr / DISH_R) ** 2
        p.add(rev([(rr - .05, y + .02), (rr + .05, y + .07), (rr + .1, y + .06)], d, 32, sharp=None, flip=True), GOLD)
    for i in range(16):
        a = i * tau / 16
        if i % 2 == 0:
            stick(p, d @ V(.7 * sin(a), .06, .7 * cos(a)), d @ V(4.45 * sin(a), DISH_D + .03, 4.45 * cos(a)), .04, GOLD, 3)
            stick(p, d @ V(.8 * sin(a), -.5, .8 * cos(a)), d @ V(4.4 * sin(a), DISH_D - .22, 4.4 * cos(a)), .09, STEEL, 4)
        else:
            stick(p, d @ V(.8 * sin(a), -.3, .8 * cos(a)), d @ V(2.6 * sin(a), DISH_D * .33 - .13, 2.6 * cos(a)), .06, STEEL, 3)
    sweep(p, [d @ V(2.55 * sin(i * tau / 8), .14, 2.55 * cos(i * tau / 8)) for i in range(9)], .07, TITAN, 4)
    p.add(cyl(.7, .5, .2, d @ at(0, .06, 0), segs=10, bevel=0), TITAN)
    for i in range(16):
        a = i * tau / 16
        blk(p, (.37, .22, .21), surf(a, DISH_Y + DISH_D, 4.49), HAZARD if i % 2 == 0 else ARMOR, .027)
        stick(p, d @ V(2.55*sin(a),.14,2.55*cos(a)),d @ V(4.44*sin(a+.393),1.25,4.44*cos(a+.393)),.055,TITAN,4)
    for h in (.28,.4,.52):
        band(p, .93, .047, .092, d @ at(0,h,0), GOLD, 24)
    for i in range(3):
        a = i * tau / 3 + .2
        stick(p, d @ V(4.1 * sin(a), DISH_D * .83, 4.1 * cos(a)), d @ V(.34 * sin(a), 2.85, .34 * cos(a)), .06, TITAN, 4)
    p.add(cyl(.34, .5, .5, d @ at(0, 2.9, 0), segs=8, bevel=0), SLATE)
    p.add(cyl(.5, .3, .2, d @ at(0, 3.2, 0), segs=8, bevel=0), ARMOR)
    g.add(rev([(.3, 2.64), (0, 2.42)], d, 8, sharp=None), AMBER)
    g.add(rev([(.3, 2.64), (.34, 2.66)], d, 8, sharp=None), HOT)
    g.add(rev([(.56, .19), (.4, .19)], d, 10, sharp=None), AMBER_LOW)
    for i in range(4):
        a = i * tau / 4 + pi / 4
        navlight(p, d @ V(4.55 * sin(a), DISH_D + .05, 4.55 * cos(a)), CYAN, .1)
    return [p.build("beam_receiver_dish", .6, rays=8), g.build("beam_receiver_glow", 0)]


def build_all():
    return [base()] + dish_part()
