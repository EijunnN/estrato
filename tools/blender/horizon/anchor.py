"""Gravity anchor of the deep base: 9 m tall, origin at the centre of its base.

anchor_body is a clawed tripod under a lantern cage with a pole at each end; anchor_core, centred on the Y axis
(the game spins it about Y), is the cut core hanging in the cage at CORE_Y with its two gimbal rings and shards.
"""
from hz import *  # noqa: F401,F403

CORE_Y = 5.0


def cage_r(y):
    """Radius of the lantern cage: narrow at the poles, widest around the core."""
    t = (y - 2.0) / 6.0
    return .78 + 1.02 * sin(pi * min(max(t, 0), 1)) ** .8


def body():
    p = Part()
    # hub: a squat drum over the ground emitter
    p.add(rev([(.5, .55), (1.25, .55), (1.42, .75), (1.42, 1.35), (1.2, 1.62), (.82, 1.9), (.5, 1.9), (.5, .55)], I, 12, sharp=.4), GRAPHITE)
    band(p, 1.47, .1, .1, at(0, 1.05, 0), TITAN, 12)
    band(p, 1.45, .05, .03, at(0, .85, 0), AMBER_LOW, 12)
    p.add(rev([(.7, .55), (.34, .22), (.0, .22)], I, 10, sharp=.6, flip=True), SLATE)
    p.add(cyl(.3, .22, .1, at(0, .19, 0), segs=8, bevel=0), CYAN_LOW)
    for i in range(6):
        a = i * tau / 6 + pi / 6
        blk(p, (.5, .5, .12), surf(a, 1.08, 1.43), ARMOR if i % 2 else SLATE, 0)
        if i % 2:
            for j in range(3):
                blk(p, (.4, .05, .06), surf(a, .95 + j * .13, 1.5), GRAPHITE, 0)
    for i in range(3):
        a = i * tau / 3
        f = surf(a, 0, 0)
        hip, knee, ankle = (1.25, 1.35), (2.75, 2.25), (3.35, .55)
        # thigh and shin: tapered box booms with armour shins
        for (r0, y0), (r1, y1), w0, w1, m in ((hip, knee, .62, .44, SLATE), (knee, ankle, .46, .34, GRAPHITE)):
            a_, b_ = f @ V(0, y0, r0), f @ V(0, y1, r1)
            pose, ln = ypose(a_, b_, up=f.to_3x3() @ Vector((1, 0, 0)))
            p.add(box(w0, ln, w0 * .9, pose, bevel=.04, segs=1, taper=(w1 / w0, w1 / w0)), m)
        a_, b_ = f @ V(0, 2.1, 2.86), f @ V(0, .8, 3.36)
        pose, ln = ypose(a_, b_, up=f.to_3x3() @ Vector((1, 0, 0)))
        blk(p, (.52, ln, .14), pose @ at(0, 0, -.22), ARMOR, 0)
        for j in range(3):
            blk(p, (.4, .05, .05), pose @ at(0, -.3 + j * .3, -.31), GRAPHITE, 0)
        p.add(cyl(.36, .36, .74, f @ at(0, knee[1], knee[0], rz=pi / 2), segs=10, bevel=0), TITAN)
        p.add(cyl(.17, .17, .84, f @ at(0, knee[1], knee[0], rz=pi / 2), segs=6, bevel=0), GOLD)
        p.add(cyl(.3, .3, .8, f @ at(0, hip[1], hip[0] + .05, rz=pi / 2), segs=10, bevel=0), TITAN)
        # ram from the hub to the shin
        stick(p, f @ V(0, .8, 1.35), f @ V(0, 1.2, 2.3), .12, STEEL, 6)
        stick(p, f @ V(0, 1.2, 2.3), f @ V(0, 1.42, 2.95), .07, TITAN, 5)
        for s in (-1, 1):
            stick(p, f @ V(s * .2, 1.7, 1.1), f @ V(s * .16, 2.3, 2.55), .04, COPPER, 3)
        # foot: ankle block, pad and three talons biting the ground
        blk(p, (.6, .34, .7), f @ at(0, .45, 3.38), TITAN, .05)
        p.add(cyl(.62, .72, .16, f @ at(0, .2, 3.4), segs=6, bevel=0), GRAPHITE)
        blk(p, (.5, .05, .5), f @ at(0, .29, 3.4), HAZARD, 0)
        for da in (-.75, 0, .75):
            t = f @ at(0, 0, 3.4) @ at(ry=da)
            p.add(hull([(-.13, .42, .35), (.13, .42, .35), (-.1, .5, .95), (.1, .5, .95), (-.1, .22, .5), (.1, .22, .5), (0, -.02, 1.28), (0, .3, 1.2)], t), ARMOR if da == 0 else TITAN)
        navlight(p, f @ V(0, 2.62, 2.75), CYAN, .09, (0, 1, 0))
        # stay from the knee to the cage
        stick(p, f @ V(0, 2.45, 2.6), f @ V(0, 3.9, cage_r(3.9)), .05, TITAN, 3)
    # lantern cage: six ribs, three hoops, lacing in the lower and upper thirds
    ys = [2.0, 2.6, 3.4, 4.4, 5.6, 6.6, 7.4, 8.0]
    for i in range(6):
        a = i * tau / 6 + pi / 6
        f = surf(a, 0, 0)
        for y0, y1 in zip(ys, ys[1:]):
            a_, b_ = f @ V(0, y0, cage_r(y0)), f @ V(0, y1, cage_r(y1))
            beam(p, a_, b_, .13, .22, TITAN if i % 2 else ARMOR, up=f.to_3x3() @ Vector((1, 0, 0)), bevel=0)
        a2 = a + tau / 6
        for y0, y1 in ((2.0, 3.4), (6.6, 8.0)):
            q0, q1 = (y0, y1) if i % 2 else (y1, y0)
            stick(p, pt_(a, q0), pt_(a2, q1), .035, STEEL, 3)
        blk(p, (.06, .4, .04), f @ at(0, 5.0, cage_r(5.0) + .13), CYAN_LOW if i % 2 == 0 else GRAPHITE, 0)
    for y in (2.6, 4.1, 5.9, 7.4):
        band(p, cage_r(y) + .16, .12, .07, at(0, y, 0), SLATE, 18)
        bolts(p, at(0, y + .09, 0), cage_r(y) + .1, 6, GOLD, .05, pi / 6)
    # poles: emitter cones aimed at the core
    p.add(rev([(.5, 1.9), (.84, 1.9), (.84, 2.1), (.5, 2.36), (.2, 2.9), (.0, 2.9)], I, 12, sharp=.5), SLATE)
    p.add(cyl(.16, .1, .2, at(0, 2.98, 0), segs=8, bevel=0), AMBER_LOW)
    for j in range(3):
        band(p, .66 - j * .12, .09, .035, at(0, 2.2 + j * .2, 0), COPPER, 12)
    p.add(rev([(.0, 7.1), (.2, 7.1), (.52, 7.66), (.9, 7.9), (.9, 8.25), (.6, 8.5), (.0, 8.5)], I, 12, sharp=.5), GRAPHITE)
    p.add(cyl(.1, .16, .2, at(0, 7.02, 0), segs=8, bevel=0), AMBER_LOW)
    for j in range(3):
        band(p, .7 - j * .13, .09, .035, at(0, 7.78 - j * .2, 0), COPPER, 12)
    band(p, .95, .08, .08, at(0, 8.1, 0), ARMOR, 12)
    for i in range(3):
        a = i * tau / 3 + pi / 3
        p.add(prism([(-.16, 0), (.16, 0), (.05, .9), (-.05, .9)], .08, surf(a, 8.2, .66) @ at(rx=-.42) @ at(rx=pi / 2)), TITAN)
    antenna(p, (0, 8.5, 0), (0, 9.0, 0), TITAN, .04, NAV_RED)
    # field junction box and conduit up one rib
    blk(p, (.7, .8, .4), surf(pi, 1.1, 1.62), SLATE, .04)
    blk(p, (.5, .1, .05), surf(pi, 1.3, 1.84), CYAN, 0)
    blk(p, (.5, .3, .05), surf(pi, 1.0, 1.84), ARMOR, 0)
    sweep(p, [surf(pi, 1.5, 1.6) @ V(0, 0, 0), surf(pi, 1.95, 1.1) @ V(0, 0, 0), surf(pi, 2.3, .9) @ V(0, 0, 0)], .06, COPPER, 5)
    return p.build("anchor_body", .5, rays=10)


def pt_(a, y):
    return surf(a, y, cage_r(y)) @ Vector((0, 0, 0))


def core():
    p = Part()
    c = at(0, CORE_Y, 0)
    bipyr(p, c, .52, 1.5, (mat("#ffb05a", glow=.6, rough=.15), mat("#ffc98a", glow=1.0, rough=.15), mat("#e88a3a", glow=.4, rough=.2)), 6, .58)
    bipyr(p, c, .2, .5, (HOT,), 4, .5, .4)
    r1 = c @ at(rz=.42)
    band(p, 1.2, .12, .05, r1, TITAN, 28)
    band(p, 1.085, .03, .03, r1, CYAN, 28)
    for i in range(6):
        blk(p, (.3, .14, .16), r1 @ surf(i * tau / 6, 0, 1.18), ARMOR if i % 2 else SLATE, 0)
    r2 = c @ at(ry=1.1) @ at(rx=1.15)
    band(p, .92, .09, .04, r2, GOLD, 24)
    band(p, .835, .025, .025, r2, AMBER, 24)
    for i in range(3):
        blk(p, (.2, .1, .12), r2 @ surf(i * tau / 3, 0, .9), TITAN, 0)
    for i in range(3):
        a = i * tau / 3 + .3
        for sy in (-1, 1):
            q = at(.82 * sin(a + sy * .5), CORE_Y + sy * 1.05, .82 * cos(a + sy * .5))
            bipyr(p, q, .09, .42, (AMBER, AMBER_LOW), 4, .5)
    return p.build("anchor_core", .15, rays=6)


def build_all():
    return [body(), core()]
