"""Gravity line (G6): field generator, coupler, anchor, lift and charging pad, in game metres (+Z is the front)."""
from math import atan2, pi, radians, tau

from gravity import (ARMOR, BLUE, COPPER, DEEP, GOLD, GRAPHITE, HAZARD, ORANGE, S, SLATE, TITAN, VIOLET, blk, console,
                     diamond, pin, power_post, pt, ring, seg, tube)
from mathutils import Vector

from kit import M, Part, at, box, cyl, flat, lathe, surf
from smelter import bezel, display, insulator, mouth, skirt
from train_model import rod


def gravity_field(name, port):
    """A squat emitter tower: flared bowl on a wound throat, under a hovering segmented crown."""
    p, rotor = Part(), Part()
    p.add(flat(cyl(1.98, 1.98, .3, at(0, .15, 0, ry=pi / 8), segs=8, bevel=0)), M["concrete"])
    skirt(p, lambda h, y: cyl(1.9, 1.9, h, at(0, y, 0, ry=pi / 8), segs=8, bevel=0), S)
    tube(p, [(1.62, .3), (1.62, .82), (1.5, .98), (1.3, .98)], at(), GRAPHITE, 24)
    p.add(lathe([(1.46, .98), (1.3, 1.35), (1.14, 1.9), (1.08, 2.3)], at(), 24), ARMOR)
    ring(p, 1.64, .03, .03, at(0, .72, 0), VIOLET, 24)
    for y in (1.36, 1.92):
        r = 1.3 if y < 1.5 else 1.14
        ring(p, r + .02, .05, .03, at(0, y, 0), TITAN, 24)
    p.add(cyl(1.03, 1.03, .42, at(0, 2.49, 0), segs=16, bevel=0), GRAPHITE)
    for j in range(4):
        ring(p, 1.17, .15, .034, at(0, 2.36 + j * .085, 0), COPPER, 24)
    tube(p, [(1.02, 2.68), (1.46, 2.98), (1.46, 3.1), (1.34, 3.1), (1.0, 2.84)], at(), GRAPHITE, 24)
    ring(p, 1.49, .05, .035, at(0, 3.06, 0), ARMOR, 24)
    p.add(cyl(1.0, 1.0, .04, at(0, 2.82, 0), segs=20, bevel=0), SLATE)
    ring(p, .82, .05, .012, at(0, 2.85, 0), BLUE, 24)
    ring(p, .46, .04, .012, at(0, 2.85, 0), VIOLET, 16)
    tube(p, [(0, 2.84), (.26, 2.84), (.18, 2.98), (0, 2.98)], at(), TITAN, 12)
    p.add(cyl(.1, .1, .02, at(0, 2.99, 0), segs=10, bevel=0), VIOLET)
    for i in range(12):
        blk(p, (.06, .1, .16), surf(i * tau / 12, 3.02, 1.4), GOLD if i % 3 == 0 else TITAN)
    for k in range(6):
        a = radians(30 + 60 * k)
        blk(p, (.4, .3, .5), surf(a, .45, 1.8), GRAPHITE, .04)
        seg(p, a, (1.92, .3), (1.22, 2.55), .16, .34, SLATE, .03)
        seg(p, a, (1.78, .85), (1.3, 2.38), .22, .06, ARMOR, off=.19)
        if k % 2 == 0:
            seg(p, a, (1.72, 1.05), (1.4, 2.08), .05, .03, BLUE, off=.225)
        else:
            seg(p, a, (1.72, 1.05), (1.4, 2.08), .1, .03, GRAPHITE, off=.225)
    for deg in (60, 120, 180, 240, 300):
        a = radians(deg)
        blk(p, (.7, .4, .06), surf(a, .6, 1.62), ARMOR, .02)
        for j in range(3):
            blk(p, (.56, .04, .05), surf(a, .5 + j * .1, 1.66, -.5), GRAPHITE)
    screen = (0, 1.3, 1.74)
    console(p, screen, 0, depth=.5, y0=.3, w=1.52)
    power_post(p, port)
    # rotor: the crown, two gimbal rings around a spindle and a small upper crown
    for i in range(8):
        a = i * tau / 8
        h = .62 if i % 2 == 0 else .42
        blk(rotor, (.92, h, .24), surf(a, 3.5 + h / 2, 1.5), ARMOR, .04, taper=(.72, .8) if i % 2 == 0 else (.9, .9))
        blk(rotor, (.92 * (.5 if i % 2 == 0 else .7), .05, .26), surf(a, 3.5 + h + .01, 1.5), GRAPHITE)
        if i % 2 == 0:
            blk(rotor, (.12, .16, .1), surf(a, 3.5 + h + .1, 1.5), GOLD, taper=(.4, .4))
        blk(rotor, (.62, .03, .1), surf(a, 3.485, 1.5), VIOLET)
        blk(rotor, (.22, .06, .02), surf(a, 3.72, 1.37), BLUE)
        blk(rotor, (.5, .07, .03), surf(a, 3.64, 1.63), GRAPHITE)
    yc = 4.4
    ring(rotor, 1.1, .08, .035, at(0, yc, 0, rz=.42), TITAN)
    g2 = at(0, yc, 0, ry=.8) @ at(rx=-.75)
    ring(rotor, .9, .07, .03, g2, SLATE, 24)
    ring(rotor, .825, .02, .02, g2, BLUE, 24)
    diamond(rotor, at(0, yc, 0), .26, .95, GRAPHITE, 8)
    ring(rotor, .32, .06, .03, at(0, yc, 0), VIOLET, 12)
    for i in range(4):
        a = (i + .5) * tau / 4
        blk(rotor, (.5, .3, .14), surf(a, 5.02, .62), ARMOR, .03)
        blk(rotor, (.34, .03, .08), surf(a, 4.86, .62), VIOLET)
    ring(rotor, .42, .06, .03, at(0, 5.3, 0), TITAN, 16)
    diamond(rotor, at(0, 5.28, 0), .1, .24, VIOLET, 6)
    return [p.build(name + "_body", .24, rays=8), rotor.build(name + "_rotor", .12, rays=6), display(name + "_screen", screen, 0, S)]


def grav_coupler(name, inputs, outputs, port):
    """A transfer terminal: cargo is thrown up through a muzzle of focusing rings held between three prongs."""
    p, rotor = Part(), Part()
    p.add(flat(cyl(1.72, 1.72, .26, at(0, .13, 0, ry=pi / 8), segs=8, bevel=0)), M["concrete"])
    skirt(p, lambda h, y: cyl(1.66, 1.66, h, at(0, y, 0, ry=pi / 8), segs=8, bevel=0), S)
    blk(p, (2.1, 1.86, 2.2), at(0, 1.19, 0), GRAPHITE, .1)
    for s in (-1, 1):
        blk(p, (.08, 1.2, 1.7), at(s * 1.07, 1.25, 0), ARMOR, .03)
        blk(p, (.03, .04, 1.5), at(s * 1.115, 1.78, 0), BLUE)
        for j in range(4):
            blk(p, (.05, .05, 1.1), at(s * 1.12, .85 + j * .12, 0), GRAPHITE)
        for z in (-1.05, 1.05):
            blk(p, (.16, 1.9, .16), at(s * 1.0, 1.19, z), TITAN, .02)
    mouth(p, inputs[0], pi, .5, S, "in", w=1.04, h=.74)
    mouth(p, outputs[0], 0, .5, S, "out", w=1.04, h=.74)
    screen = (0, 1.72, 1.17)
    bezel(p, screen, 0, S)
    ring(p, 1.2, .12, .09, at(0, 2.21, 0), TITAN, 24)
    tube(p, [(1.08, 2.12), (1.08, 2.5), (.98, 2.5), (.5, 2.34), (0, 2.31)], at(), SLATE, 24)
    ring(p, .8, .05, .012, at(0, 2.452, 0), BLUE, 24)
    p.add(cyl(.2, .2, .03, at(0, 2.33, 0), segs=12, bevel=0), VIOLET)
    ring(p, 1.1, .03, .012, at(0, 2.51, 0), HAZARD, 24)
    for deg in (60, 180, 300):
        a = radians(deg)
        blk(p, (.44, .3, .3), surf(a, 2.25, 1.24), GRAPHITE, .03)
        seg(p, a, (1.3, 2.3), (1.48, 3.3), .3, .2, ARMOR, .04)
        seg(p, a, (1.48, 3.28), (1.22, 3.95), .24, .18, SLATE, .03)
        blk(p, (.16, .1, .1), surf(a, 3.98, 1.17), BLUE)
        seg(p, a, (1.32, 2.5), (1.46, 3.2), .06, .03, VIOLET, off=-.11)
        seg(p, a, (1.33, 2.45), (1.47, 3.2), .12, .03, GRAPHITE, off=.11)
        pin(p, a, 3.3, 1.48, .14, .36, TITAN, 10, 0)
    for i in range(12):
        p.add(cyl(.035, .035, .05, at(*pt((i + .5) * tau / 12, 1.14, 2.31)), segs=6, bevel=0), GOLD if i % 4 == 0 else GRAPHITE)
    for sx in (-1, 1):
        for sz in (-1, 1):
            blk(p, (.3, .05, .3), at(sx * .9, 2.13, sz * .95), HAZARD)
        blk(p, (.5, .12, .03), at(sx * .72, .42, 1.105), HAZARD)
        blk(p, (.3, 1.1, .06), at(sx * .72, 1.2, -1.11), ARMOR, .02)
        for j in range(5):
            blk(p, (.24, .04, .05), at(sx * .72, .86 + j * .16, -1.15), GRAPHITE)
    for deg in (60, 180, 300):  # feeds from the body to each prong
        a = radians(deg)
        for s in (-1, 1):
            rod(p, surf(a, 2.0, 1.0) @ Vector((s * .1, 0, 0)), surf(a, 2.75, 1.42) @ Vector((s * .1, 0, 0)), .03, COPPER, 5)
    # cable bracket on -X, coolant canister on +X
    blk(p, (.36, .1, .3), at(-1.2, 1.55, 0), SLATE)
    rod(p, (-1.05, 1.2, 0), (-1.3, 1.52, 0), .03, TITAN, 6)
    insulator(p, *port)
    p.add(cyl(.2, .2, 1.1, at(1.27, .9, -.45), segs=12, bevel=.02), ARMOR)
    for y in (.5, .9, 1.3):
        p.add(cyl(.215, .215, .06, at(1.27, y, -.45), segs=12, bevel=0), TITAN)
    blk(p, (.03, .5, .06), at(1.475, .9, -.45), BLUE)
    rod(p, (1.27, 1.45, -.45), (1.27, 1.75, -.45), .05, COPPER, 6)
    rod(p, (1.27, 1.75, -.45), (1.05, 1.9, -.45), .05, COPPER, 6)
    # rotor: three focusing rings narrowing upward
    for r, y, w, h, body, lit, n in ((1.22, 3.2, .18, .09, TITAN, VIOLET, 6), (.96, 3.74, .14, .065, SLATE, BLUE, 6), (.7, 4.16, .11, .05, TITAN, VIOLET, 3)):
        ring(rotor, r, w, h, at(0, y, 0), body, 28 if r > 1 else 24)
        ring(rotor, r - w + .005, .03, h * .6, at(0, y, 0), lit, 24)
        for i in range(n):
            a = (i + (.5 if r < 1 else 0)) * tau / n
            blk(rotor, (.3 * r, h * 1.1, w * 1.15), surf(a, y + h + .03, r - w / 2), ARMOR)
            blk(rotor, (.05, .26 * r, w * .9), surf(a, y - h - .13 * r, r - w / 2), GOLD if r > .8 else TITAN)
    for i in range(3):
        blk(rotor, (.05, .34, .12), surf(i * tau / 3, 4.41, .65), GOLD, taper=(1, .4))
    return [p.build(name + "_body", .24, rays=8), rotor.build(name + "_rotor", .12, rays=6), display(name + "_screen", screen, 0, S)]


def grav_anchor(name, port):
    """A slender braced mast whose cup holds a levitating claw: the tip that pins something in the sky."""
    p, rotor = Part(), Part()
    p.add(flat(cyl(1.38, 1.38, .25, at(0, .125, 0), segs=6, bevel=0)), M["concrete"])
    skirt(p, lambda h, y: cyl(1.3, 1.3, h, at(0, y, 0), segs=6, bevel=0), S)
    tube(p, [(.62, .25), (.62, .5), (.46, .62), (.3, .62)], at(), GRAPHITE, 12)
    ring(p, .635, .03, .03, at(0, .4, 0), VIOLET, 12)
    p.add(flat(cyl(.44, .3, .95, at(0, 1.09, 0), segs=6, bevel=0)), GRAPHITE)
    p.add(flat(cyl(.27, .17, 2.75, at(0, 2.94, 0), segs=6, bevel=0)), ARMOR)
    for y, r in ((1.58, .33), (2.5, .275), (3.4, .24), (4.27, .21)):
        p.add(cyl(r, r, .1, at(0, y, 0), segs=12, bevel=0), TITAN)
    p.add(flat(cyl(.3, .29, .16, at(0, 1.78, 0), segs=6, bevel=0)), HAZARD)
    for deg in (30, 150, 270):
        a = radians(deg)
        seg(p, a, (.268, 1.9), (.19, 4.15), .05, .03, BLUE)
        seg(p, a, (.44, 4.6), (.62, 4.95), .1, .08, TITAN)
        blk(p, (.08, .06, .06), surf(a, 4.99, .63), BLUE)
    for deg in (90, 210, 330):
        a = radians(deg)
        blk(p, (.36, .14, .5), surf(a, .32, 1.05), GRAPHITE, .03)
        blk(p, (.38, .03, .2), surf(a, .4, 1.2), HAZARD)
        seg(p, a, (1.1, .38), (.3, 2.3), .14, .2, SLATE, .03)
        seg(p, a, (.95, .75), (.5, 1.85), .06, .03, ARMOR, off=.115)
        rod(p, pt(a, .9, .4), pt(a, .4, 1.3), .05, TITAN, 6)
    p.add(cyl(.34, .34, .14, at(0, 2.3, 0), segs=12, bevel=0), TITAN)
    ring(p, .5, .06, .025, at(0, 3.4, 0), TITAN, 16)  # service ring with warning lights, stayed to the feet
    for k in range(6):
        a = radians(30 + 60 * k)
        blk(p, (.04, .04, .26), surf(a, 3.4, .36), SLATE)
        if k % 2:
            blk(p, (.07, .05, .05), surf(a, 3.4, .52), VIOLET)
            rod(p, pt(a, 1.12, .42), pt(a, .5, 3.38), .014, TITAN, 4)
        else:
            blk(p, (.05, .22, .14), surf(a, 4.42, .32, -.8), SLATE)
    for k in range(6):
        p.add(cyl(.035, .035, .05, at(*pt(k * tau / 6, .54, .51)), segs=6, bevel=0), TITAN)
    blk(p, (.3, .3, .16), at(0, .42, .68), GRAPHITE, .02)
    blk(p, (.2, .05, .02), at(0, .47, .765), BLUE)
    blk(p, (.2, .1, .02), at(0, .37, .765), ARMOR)
    rod(p, pt(pi, .36, .62), pt(pi, .225, 4.2), .03, COPPER, 6)
    tube(p, [(.19, 4.3), (.46, 4.56), (.46, 4.66), (.36, 4.66), (.14, 4.46)], at(), GRAPHITE, 16)
    ring(p, .48, .04, .03, at(0, 4.62, 0), ARMOR, 16)
    p.add(cyl(.13, .13, .03, at(0, 4.47, 0), segs=10, bevel=0), VIOLET)
    power_post(p, port, foot=.34)
    # rotor: two rings, a spear and the open claw
    ring(rotor, .8, .09, .04, at(0, 4.98, 0), TITAN, 24)
    ring(rotor, .715, .02, .025, at(0, 4.98, 0), VIOLET, 24)
    r2 = at(0, 5.36, 0, rz=.3)
    ring(rotor, .58, .06, .03, r2, SLATE, 20)
    ring(rotor, .525, .015, .02, r2, BLUE, 20)
    diamond(rotor, at(0, 5.3, 0), .2, 1.1, GRAPHITE, 6, .3)
    ring(rotor, .235, .05, .03, at(0, 5.08, 0), VIOLET, 12)
    for deg in (90, 210, 330):
        a = radians(deg)
        blk(rotor, (.24, .12, .13), surf(a, 4.98, .8), ARMOR)
        blk(rotor, (.05, .3, .1), surf(a, 4.79, .76), TITAN, taper=(1, .4))
        seg(rotor, a, (.24, 5.42), (.52, 5.8), .11, .09, ARMOR)
        seg(rotor, a, (.52, 5.77), (.32, 5.96), .09, .07, GOLD)
        blk(rotor, (.05, .04, .05), surf(a, 5.965, .28), BLUE)
        diamond(rotor, at(*pt(a + pi / 3, 1.0, 5.2)), .07, .32, VIOLET, 5)
    return [p.build(name + "_body", .2, rays=8), rotor.build(name + "_rotor", .1, rays=6)]


def grav_lift(name, port):
    """The base emitter of the lift: a walk-in pad between three low horns (the game draws the column)."""
    p, rotor = Part(), Part()
    skirt(p, lambda h, y: cyl(1.62, 1.62, h, at(0, y, 0), segs=14, bevel=0), S)
    tube(p, [(1.66, 0), (1.66, .07), (1.44, .25), (1.32, .25), (1.32, .19)], at(), TITAN, 28)
    p.add(cyl(1.32, 1.32, .2, at(0, .1, 0), segs=28, bevel=0), SLATE)
    ring(p, 1.22, .05, .008, at(0, .204, 0), VIOLET)
    ring(p, .8, .03, .008, at(0, .204, 0), BLUE, 24)
    ring(p, .44, .12, .008, at(0, .204, 0), GRAPHITE, 20)
    p.add(cyl(.2, .2, .012, at(0, .206, 0), segs=12, bevel=0), DEEP)
    for i in range(12):
        blk(p, (.05, .012, .22), surf(i * tau / 12, .206, 1.0), GOLD if i % 2 else TITAN)
    for i in range(6):  # hazard marks on the ramp between the horns
        a = radians(60 * i)
        if i % 2 == 0:
            for t in (-.45, -.15, .15, .45):
                seg(p, a + t, (1.64, .085), (1.46, .235), .18, .02, HAZARD, off=.012)
    for deg in (60, 180, 300):
        a = radians(deg)
        blk(p, (.74, .3, .4), surf(a, .3, 1.47), GRAPHITE, .04)
        seg(p, a, (1.46, .4), (1.55, 1.05), .44, .3, GRAPHITE, .05)
        seg(p, a, (1.55, 1.0), (1.46, 1.7), .36, .26, ARMOR, .04)
        seg(p, a, (1.46, 1.66), (1.33, 2.08), .26, .2, TITAN, .03)
        blk(p, (.14, .08, .14), surf(a, 2.12, 1.31), BLUE)
        seg(p, a, (1.48, .6), (1.55, 1.0), .1, .03, VIOLET, off=-.16)
        seg(p, a, (1.55, 1.1), (1.47, 1.62), .08, .03, VIOLET, off=-.14)
        seg(p, a, (1.55, 1.12), (1.47, 1.6), .2, .03, GRAPHITE, off=.14)
        pin(p, a, 1.03, 1.53, .16, .52, TITAN, 12)
        pin(p, a, 1.03, 1.53, .175, .1, COPPER, 12, 0)
        for s in (-1, 1):
            p.add(cyl(.175, .175, .06, surf(a, 1.03, 1.53) @ at(s * .17, 0, 0) @ at(rz=pi / 2), segs=12, bevel=0), COPPER)
    power_post(p, port, foot=.3, ground=.1)
    ring(rotor, 1.5, .07, .03, at(0, 2.4, 0), TITAN)
    ring(rotor, 1.435, .02, .02, at(0, 2.4, 0), BLUE)
    for i in range(6):
        blk(rotor, (.22, .12, .05), surf((i + .5) * tau / 6, 2.4, 1.52), ARMOR)
    ring(rotor, 1.36, .04, .02, at(0, 2.72, 0), SLATE)
    ring(rotor, 1.325, .015, .014, at(0, 2.72, 0), VIOLET)
    ring(rotor, 1.2, .03, .02, at(0, 2.96, 0), TITAN)
    return [p.build(name + "_body", .2, rays=8), rotor.build(name + "_rotor", 0)]


COILS = [(sx * 1.55, sz * 1.75) for sx in (-1, 1) for sz in (-1, 1)]  # under the Hover Explorer's four pods


def hover_pad(name, port):
    """A low octagonal landing pad: an induction coil under each pod, beacons on the side corners."""
    p, rotor = Part(), Part()
    turn = at(ry=pi / 8)
    skirt(p, lambda h, y: cyl(3.05, 3.05, h, at(0, y, 0) @ turn, segs=8, bevel=0), S)
    p.add(flat(cyl(3.15, 3.15, .05, at(0, .025, 0) @ turn, segs=8, bevel=0)), SLATE)
    p.add(flat(cyl(3.15, 2.92, .19, at(0, .145, 0) @ turn, segs=8, bevel=0)), SLATE)
    p.add(flat(cyl(2.8, 2.8, .012, at(0, .244, 0) @ turn, segs=8, bevel=0)), GRAPHITE)
    ring(p, 2.55, .07, .006, at(0, .256, 0), ARMOR, 28, hard=False)
    for k in range(8):  # hazard stripes on every ramp
        a = k * pi / 4
        pose = surf(a, .145, 2.805, atan2(-.2125, .19))
        for t in (-.75, -.25, .25, .75):
            blk(p, (.22, .285, .02), pose @ at(t, 0, .006), HAZARD)
    for x, z in COILS:
        ring(p, .6, .12, .012, at(x, .262, z), COPPER, 20)
        ring(p, .42, .1, .012, at(x, .262, z), COPPER, 16)
        ring(p, .27, .035, .012, at(x, .262, z), BLUE, 14)
        p.add(cyl(.1, .1, .02, at(x, .262, z), segs=10, bevel=0), TITAN)
        a = atan2(x, z)
        for i in range(4):
            blk(p, (.05, .016, .2), at(x, .262, z, ry=a + i * pi / 2) @ at(0, 0, .72), GOLD)
        rod(p, (x, .262, z), (x * .55, .262, z * .55), .025, COPPER, 6)
    p.add(cyl(.5, .5, .03, at(0, .265, 0), segs=16, bevel=0), TITAN)
    p.add(cyl(.18, .18, .012, at(0, .286, 0), segs=12, bevel=0), BLUE)
    for k in range(3):  # approach chevrons toward the front
        for s in (-1, 1):
            p.add(box(.5, .012, .09, at(s * .2, .257, 2.05 + k * .2, ry=s * .6), bevel=0), ORANGE)
    blk(p, (1.2, .012, .09), at(0, .257, -2.2), ARMOR)
    for deg in (67.5, 112.5, 247.5, 292.5):
        a = radians(deg)
        blk(p, (.34, .1, .34), at(*pt(a, 2.86, .29), ry=a), GRAPHITE)
        p.add(cyl(.07, .055, .72, at(*pt(a, 2.86, .7)), segs=8, bevel=0), TITAN)
        p.add(cyl(.085, .085, .08, at(*pt(a, 2.86, .5)), segs=8, bevel=0), HAZARD)
        p.add(cyl(.09, .09, .12, at(*pt(a, 2.86, 1.115)), segs=10, bevel=0), BLUE)
        p.add(cyl(.1, .1, .03, at(*pt(a, 2.86, 1.185)), segs=10, bevel=0), GRAPHITE)
    # power conditioner behind the parking spot
    blk(p, (1.5, .6, .34), at(0, .54, -2.62), GRAPHITE, .05)
    blk(p, (1.54, .05, .38), at(0, .85, -2.62), TITAN)
    for j in range(9):
        blk(p, (.05, .44, .38), at(-.6 + j * .15, .54, -2.62), ARMOR)
    blk(p, (.9, .04, .02), at(0, .76, -2.445), BLUE)
    for s in (-1, 1):
        rod(p, (s * .5, .3, -2.5), (s * 1.3, .262, -2.1), .04, COPPER, 6)
    power_post(p, port, foot=.36)
    # rotor: a flush ring of charging emitters around the hub
    ring(rotor, 1.25, .32, .012, at(0, .268, 0), GRAPHITE)
    ring(rotor, 1.28, .03, .016, at(0, .272, 0), TITAN)
    ring(rotor, .93, .03, .016, at(0, .272, 0), TITAN, 24)
    for i in range(8):
        blk(rotor, (.2, .018, .24), surf(i * tau / 8, .289, 1.09), BLUE if i % 2 else VIOLET)
    return [p.build(name + "_body", .2, rays=8), rotor.build(name + "_rotor", 0)]
