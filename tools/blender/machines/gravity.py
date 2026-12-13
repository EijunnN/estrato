"""Gravity line (G6): shared kit and the two process machines, in game metres (+Z is the front).

Everything that floats is modelled detached on purpose: collars, caps and rings never touch their supports.
Rotor parts are balanced around the Y axis through the origin, the only axis the game spins and bobs them on.
`graviton_synth` keeps its core clear around CORE_SYNTH and `field_forge` its bay around BAY_FORGE: the game
floats the crystal / the piece being assembled there.
"""
from math import atan2, cos, hypot, pi, radians, sin, tau
from random import Random

from mathutils import Vector

import bmesh

from kit import M, Part, _finish, at, box, cyl, flat, hull, lathe, mat, surf
from smelter import bezel, display, insulator, mouth, skirt
from train_model import rod

VIOLET = mat("#b48bff", glow=2.1, rough=.2)
BLUE = mat("#7fb4ff", glow=1.9, rough=.2)
DEEP = mat("#7d55ff", glow=1.4, rough=.25)
C_DARK = mat("#3f1fa6", glow=.22, rough=.1, metal=.35)  # crystal facets, from the shadowed flank to the hot tip
C_DEEP = mat("#5b2fd6", glow=.5, rough=.1, metal=.3)
C_MID = mat("#8358f0", glow=.85, rough=.1, metal=.25)
C_TIP = mat("#b48bff", glow=1.45, rough=.08)
C_HOT = mat("#d9c2ff", glow=2.0, rough=.08)
GRAPHITE = mat("#171a24", rough=.3, metal=.7)
SLATE = mat("#39404f", rough=.38, metal=.75)
TITAN = mat("#c3cad3", rough=.27, metal=.9)
ARMOR = mat("#d9dee4", rough=.42, metal=.3)
GOLD = mat("#e8a344", rough=.3, metal=.75)
COPPER = mat("#b65629", rough=.28, metal=.89)
ORANGE = mat("#e9682a", rough=.42, metal=.4)
HAZARD = M["hazard"]
S = (1, 1, 1)
CORE_SYNTH = 4.0
BAY_FORGE = 2.75


def pt(a, r, y):
    """Point at angle a (0 = +Z, 90 deg = +X), radius r, height y."""
    return (r * sin(a), y, r * cos(a))


def crease(obj):
    """Hard profile corners on a lathed part: it stays round, its section stays crisp."""
    me = obj.data
    for e in me.edges:
        a, b = (me.vertices[i].co for i in e.vertices)
        if abs(a.y - b.y) < 1e-6 and abs(hypot(a.x, a.z) - hypot(b.x, b.z)) < 1e-6:
            e.use_edge_sharp = True
    return obj


def tube(dest, profile, pose, material, segs=24, hard=True):
    """Lathe (radius, y) pairs; walk the profile with the metal on the left (bottom outward, outside upward)."""
    obj = lathe(profile, pose, segs)
    dest.add(crease(obj) if hard else obj, material)


def ring(dest, r, w, h, pose, material, segs=28, hard=True):
    """Rectangular-section ring: outer radius r, radial width w, half height h."""
    tube(dest, [(r - w, -h), (r, -h), (r, h), (r - w, h), (r - w, -h)], pose, material, segs, hard)


def blk(dest, size, pose, material, bevel=None, taper=(1.0, 1.0)):
    """Box: chamfered when it is large, a smooth 8-vertex block when small; bevel=0 forces flat faces.
    taper scales X and Z at the +Y end."""
    if bevel is None:
        bevel = min(.035, min(size) * .18) if max(size) >= .45 and min(size) >= .06 else -1
    if bevel > 0:
        obj = box(*size, pose, bevel=bevel, segs=1, taper=taper)
    else:
        obj = box(*size, pose, bevel=0, taper=taper)
        if bevel == 0:
            flat(obj)
    dest.add(obj, material)


def strut_pose(a, p0, p1):
    (r0, y0), (r1, y1) = p0, p1
    return surf(a, (y0 + y1) / 2, (r0 + r1) / 2, atan2(r1 - r0, y1 - y0)), hypot(r1 - r0, y1 - y0)


def seg(dest, a, p0, p1, w, d, material, bevel=None, off=0.0, side=0.0, taper=(1.0, 1.0)):
    """Box strut in the radial plane at angle a between two (radius, y) points, w wide across it and d deep;
    off moves it along its outer normal, side along the tangent."""
    pose, length = strut_pose(a, p0, p1)
    blk(dest, (w, length, d), pose @ at(side, 0, off), material, bevel, taper)


def can(dest, a, p0, p1, rad0, rad1, material, segs=12):
    """Cylinder or cone in the radial plane at angle a from p0 to p1 ((radius, y) points)."""
    pose, length = strut_pose(a, p0, p1)
    dest.add(cyl(rad0, rad1, length, pose, segs=segs, bevel=0), material)


def rcan(dest, a, y, r_in, r_out, rad_in, rad_out, material, segs=12):
    """Cylinder whose axis points out of the Y axis at angle a."""
    dest.add(cyl(rad_in, rad_out, r_out - r_in, surf(a, y, (r_in + r_out) / 2) @ at(rx=pi / 2), segs=segs, bevel=0), material)


def pin(dest, a, y, r, rad, length, material, segs=14, bevel=.02):
    """Joint pin: a cylinder lying along the tangent."""
    dest.add(cyl(rad, rad, length, surf(a, y, r) @ at(rz=pi / 2), segs=segs, bevel=bevel), material)


def facet(dest, pts, pose, material):
    """One flat face through pts (wound either way: it is turned to look away from the pose's Y axis)."""
    a, b, c = (Vector(p) for p in pts[:3])
    mid = sum((Vector(p) for p in pts), Vector()) / len(pts)
    if (b - a).cross(c - a).dot(Vector((mid.x, mid.y * .15, mid.z))) < 0:
        pts = pts[::-1]
    bm = bmesh.new()
    bm.faces.new([bm.verts.new(p) for p in pts])
    dest.add(_finish(bm, pose, smooth=False), material)


def gem(dest, pose, r, h, n=6, seed=0, waist=.68, hot=False):
    """Cut crystal growing along the pose's +Y from its origin. Its facets alternate between shades of violet, so the
    cut still reads when it glows: a dim prism under a brighter tip (hot: the brightest tip, for small crystals)."""
    rng = Random(seed)
    ang = [(i + rng.uniform(-.2, .2)) / n * tau for i in range(n)]
    lo = [(cos(a) * r * .62, 0, sin(a) * r * .62) for a in ang]
    hi = [(cos(a) * r * rng.uniform(.88, 1.1), h * waist, sin(a) * r * rng.uniform(.88, 1.1)) for a in ang]
    apex = (rng.uniform(-.2, .2) * r, h, rng.uniform(-.2, .2) * r)
    tips = (C_TIP, C_HOT) if hot else (C_MID, C_TIP)
    for i in range(n):
        j = (i + 1) % n
        facet(dest, [lo[i], lo[j], hi[j], hi[i]], pose, (C_DEEP, C_MID, C_DARK)[i % 3] if n % 3 == 0 else (C_DEEP, C_MID)[i % 2])
        facet(dest, [hi[i], hi[j], apex], pose, tips[i % 2])
    dest.add(hull(lo + [(0, -r * .25, 0)], pose), C_DARK)


def diamond(dest, pose, r, h, material, n=6, mid=.5):
    """Bipyramid centred on the pose, h tall, its waist at mid of the height."""
    y = (mid - .5) * h
    pts = [(cos(i * tau / n) * r, y, sin(i * tau / n) * r) for i in range(n)] + [(0, -h / 2, 0), (0, h / 2, 0)]
    dest.add(hull(pts, pose), material)


def power_post(p, port, foot=.44, ground=0.0):
    """Mast under the cable insulator whose tip is at port, on a small transformer foot."""
    x, y, z = port
    yaw = atan2(x, z)
    base = ground
    if foot:
        blk(p, (foot, .5, foot), at(x, ground + .25, z, ry=yaw), GRAPHITE, .04)
        blk(p, (foot + .03, .05, foot + .03), at(x, ground + .5, z, ry=yaw), HAZARD)
        blk(p, (foot * .5, .05, .02), at(x, ground + .3, z, ry=yaw) @ at(0, 0, foot / 2 + .005), BLUE)
        base = ground + .5
    top = y - .3
    p.add(cyl(.07, .05, top - base, at(x, (top + base) / 2, z), segs=8, bevel=0), TITAN)
    p.add(cyl(.11, .11, .05, at(x, top - .02, z), segs=8, bevel=0), GRAPHITE)
    insulator(p, x, y, z)


def console(p, screen, yaw=0.0, depth=.42, y0=.3, w=1.56):
    """Cabinet behind a status display whose glass centre is at screen."""
    x, y, z = screen
    f = at(x, 0, z, ry=yaw)
    top = y + .47
    blk(p, (w, top - y0, depth), f @ at(0, (top + y0) / 2, -depth / 2 - .07), GRAPHITE, .04)
    blk(p, (w + .04, .05, depth + .04), f @ at(0, top, -depth / 2 - .07), TITAN)
    bezel(p, screen, yaw, S)
    for k in range(4):
        blk(p, (.08, .035, .03), f @ at(.38 + k * .1, y - .4, -.06), (BLUE, VIOLET, TITAN, HAZARD)[k])


def graviton_synth(name, inputs, outputs, port):
    """An open cradle of four magnetic pylons around an empty core, under a hovering pole cap."""
    p, rotor = Part(), Part()
    core = CORE_SYNTH
    p.add(cyl(2.3, 2.3, .3, at(0, .15, 0), segs=20, bevel=.03), M["concrete"])
    skirt(p, lambda h, y: cyl(2.25, 2.25, h, at(0, y, 0), segs=12, bevel=0), S)
    tube(p, [(2.12, .3), (2.12, 1.3), (1.96, 1.55), (1.18, 1.55), (1.18, 1.3)], at(), SLATE, 24)
    p.add(cyl(1.18, 1.18, .04, at(0, 1.3, 0), segs=20, bevel=0), GRAPHITE)
    ring(p, 2.14, .03, .03, at(0, 1.16, 0), BLUE, 24)
    ring(p, 2.15, .04, .07, at(0, .44, 0), HAZARD, 24)
    for deg in (70, 110, 250, 290):  # side armour with louvres
        a = radians(deg)
        blk(p, (.74, .56, .1), surf(a, .82, 2.13), ARMOR, .03)
        blk(p, (.54, .36, .04), surf(a, .82, 2.19), GRAPHITE)
        for j in range(3):
            blk(p, (.5, .04, .05), surf(a, .72 + j * .1, 2.2, -.5), TITAN)
    for point in inputs:
        mouth(p, point, pi, .75, S, "in", w=1.04, h=.74)
    for point in outputs:
        mouth(p, point, 0, .75, S, "out", w=1.04, h=.74)
    screen = (0, 1.78, 2.0)
    console(p, screen, 0, depth=.42, y0=1.3)
    power_post(p, port)
    # lower pole: a wound electromagnet in the deck well
    ring(p, 1.02, .06, .012, at(0, 1.33, 0), VIOLET, 24)
    tube(p, [(.86, 1.32), (.86, 1.44), (.64, 1.52), (.44, 1.52)], at(), GRAPHITE, 20)
    p.add(cyl(.44, .44, .46, at(0, 1.73, 0), segs=14, bevel=0), TITAN)
    for j in range(4):
        ring(p, .6, .16, .034, at(0, 1.58 + j * .09, 0), COPPER, 20)
    tube(p, [(0, 1.9), (.52, 1.9), (.52, 1.97), (.3, 2.06), (0, 2.06)], at(), ARMOR, 16)
    p.add(cyl(.2, .2, .03, at(0, 2.07, 0), segs=12, bevel=0), BLUE)
    for i in range(8):
        blk(p, (.05, .02, .22), surf(i * tau / 8, 1.33, .98 - .0) @ at(0, 0, .14), GOLD)
    for k in range(4):
        a = (k + .5) * pi / 2
        # outrigger foot
        blk(p, (.9, .7, 1.0), surf(a, .35, 2.32), GRAPHITE, .06)
        blk(p, (.94, .07, 1.04), surf(a, .6, 2.32), HAZARD)
        for sx in (-1, 1):
            for sz in (-1, 1):
                p.add(cyl(.055, .055, .06, surf(a, .73, 2.32) @ at(sx * .34, 0, sz * .38), segs=6, bevel=0), TITAN)
        # lower leg, knee, upper leg, horn
        seg(p, a, (2.38, .7), (2.55, 2.45), .7, .56, ARMOR, .05, taper=(.78, .86))
        for s in (-1, 1):  # feed cables from the drum to the knee
            rod(p, surf(a, 1.42, 1.98) @ Vector((s * .13, 0, 0)), surf(a, 2.42, 2.3) @ Vector((s * .13, 0, 0)), .045, COPPER, 6)
        seg(p, a, (2.41, 1.05), (2.53, 2.15), .32, .04, GRAPHITE, off=.255)
        seg(p, a, (2.44, 1.3), (2.51, 1.95), .06, .03, BLUE, off=.28)
        for s in (-1, 1):
            seg(p, a, (2.4, .95), (2.53, 2.25), .04, .3, GRAPHITE, side=s * .305)
        pin(p, a, 2.6, 2.55, .36, .84, TITAN, bevel=.03)
        pin(p, a, 2.6, 2.55, .2, .92, GOLD, 10, 0)
        seg(p, a, (2.55, 2.6), (2.08, 5.6), .5, .42, GRAPHITE, .04, taper=(.8, .9))
        seg(p, a, (2.52, 3.0), (2.16, 5.3), .56, .1, ARMOR, .03, off=.25, taper=(.78, 1))
        for j in range(4):
            seg(p, a, (2.46 - j * .08, 3.3 + j * .5), (2.44 - j * .08, 3.45 + j * .5), .3, .03, GRAPHITE, off=.31)
        seg(p, a, (2.5, 2.95), (2.14, 5.25), .07, .03, BLUE, off=-.212)
        seg(p, a, (2.08, 5.55), (1.42, 6.4), .42, .36, SLATE, .04, taper=(.62, .72))
        pin(p, a, 5.6, 2.08, .22, .56, TITAN, 10, 0)
        seg(p, a, (2.0, 5.7), (1.55, 6.28), .44, .08, ARMOR, .02, off=.2)
        can(p, a, (1.42, 6.4), (1.27, 6.59), .14, .085, TITAN, 10)
        can(p, a, (1.27, 6.59), (1.255, 6.61), .06, .06, VIOLET, 8)
        # magnet head aimed at the core
        blk(p, (.5, .5, .2), surf(a, core, 2.1), SLATE, .03)
        rcan(p, a, core, 1.78, 2.02, .3, .3, COPPER)
        rcan(p, a, core, 1.74, 1.78, .34, .34, TITAN)
        rcan(p, a, core, 1.99, 2.03, .34, .34, TITAN)
        rcan(p, a, core, 1.62, 1.74, .12, .2, TITAN, 10)
        rcan(p, a, core, 1.6, 1.62, .09, .09, VIOLET, 8)
        # hovering collars: square frames around the leg, touching nothing
        for t in (.3, .68):
            f = surf(a, 2.6 + 3.0 * t, 2.55 - .47 * t, atan2(-.47, 3.0)) @ at(0, 0, .05)
            for s in (-1, 1):
                blk(p, (.09, .14, .97), f @ at(s * .42, 0, 0), TITAN, 0)
                blk(p, (.93, .14, .09), f @ at(0, 0, s * .44), TITAN, 0)
            blk(p, (.6, .035, .02), f @ at(0, 0, .49), VIOLET)
    # hovering upper pole
    tube(p, [(0, 6.44), (.34, 6.44), (.95, 6.74), (1.08, 6.74), (1.08, 6.9), (.7, 6.9), (.36, 7.14), (0, 7.14)], at(), GRAPHITE, 24)
    ring(p, 1.1, .05, .05, at(0, 6.82, 0), ARMOR, 24)
    ring(p, .8, .05, .012, at(0, 6.648, 0), VIOLET, 20)
    p.add(cyl(.22, .22, .03, at(0, 6.428, 0), segs=12, bevel=0), BLUE)
    for i in range(8):
        blk(p, (.1, .05, .3), surf((i + .5) * tau / 8, 6.93, .78) @ at(rx=.0), TITAN)
    p.add(cyl(.06, .06, .06, at(0, 7.17, 0), segs=8, bevel=0), VIOLET)
    # rotor: three independent rings at their own tilts and six shards in orbit
    a_pose = at(0, core, 0, rz=.5)
    ring(rotor, 1.5, .12, .05, a_pose, TITAN)
    ring(rotor, 1.375, .025, .03, a_pose, VIOLET)
    for i in range(8):
        blk(rotor, (.32, .16, .16), a_pose @ surf(tau * i / 8, 0, 1.46), ARMOR, .02)
    b_pose = at(0, core, 0, ry=.6) @ at(rx=.95)
    ring(rotor, 1.22, .09, .04, b_pose, SLATE)
    ring(rotor, 1.125, .02, .025, b_pose, BLUE)
    for i in range(4):
        blk(rotor, (.2, .12, .14), b_pose @ surf(tau * i / 4, 0, 1.2), GOLD)
    c_pose = at(0, core, 0, ry=1.9) @ at(rz=-1.2)
    ring(rotor, .96, .07, .035, c_pose, GOLD, 24)
    ring(rotor, .885, .02, .02, c_pose, VIOLET, 24)
    for i in range(3):
        a = i * tau / 3
        gem(rotor, at(*pt(a, .95, 5.2), ry=a) @ at(rx=.25), .12, .56, seed=i)
        gem(rotor, at(*pt(a + pi / 3, 1.0, 2.9), ry=a + pi / 3) @ at(rx=pi - .25), .12, .56, seed=i + 3)
        gem(rotor, at(*pt(a + .5, 1.28, 4.95), ry=a) @ at(rx=.5), .065, .28, seed=i + 6, hot=True)
        gem(rotor, at(*pt(a + pi / 3 + .5, 1.3, 3.1), ry=a) @ at(rx=pi - .5), .065, .28, seed=i + 9, hot=True)
    return [p.build(name + "_body", .24, rays=8), rotor.build(name + "_rotor", .12, rays=6), display(name + "_screen", screen, 0, S)]


def field_forge(name, inputs, outputs, port):
    """A heavy bed under four articulated electromagnet arms reaching over the assembly bay."""
    p, rotor = Part(), Part()
    blk(p, (5.7, .3, 4.7), at(0, .15, 0), M["concrete"], .04)
    skirt(p, lambda h, y: box(5.5, h, 4.5, at(0, y, 0), bevel=0), S)
    blk(p, (5.3, 1.12, 4.3), at(0, .86, 0), GRAPHITE, .1)
    blk(p, (5.42, .14, 4.42), at(0, 1.49, 0), SLATE, .04)
    for s in (-1, 1):
        blk(p, (.1, .8, 3.2), at(s * 2.68, .9, 0), ARMOR, .03)
        for j in range(6):
            blk(p, (.04, .5, .12), at(s * 2.74, .9, -1.25 + j * .5), GRAPHITE)
        blk(p, (.03, .04, 3.0), at(s * 2.735, 1.36, 0), BLUE)
        blk(p, (5.44, .05, .14), at(0, 1.545, s * 2.1), HAZARD)
    blk(p, (1.3, .8, .1), at(1.75, .9, 2.17), ARMOR, .03)
    for i in range(5):
        p.add(box(.12, .7, .03, at(1.27 + i * .24, .9, 2.23, rz=-.5), bevel=0), ORANGE)
    for point in inputs:
        mouth(p, point, pi, .7, S, "in", w=1.04, h=.74)
    for point in outputs:
        mouth(p, point, 0, .7, S, "out", w=1.04, h=.74)
    screen = (-1.75, 1.05, 2.22)
    bezel(p, screen, 0, S)
    power_post(p, port, foot=.3, ground=.3)
    # platen of the assembly bay
    tube(p, [(1.5, 1.56), (1.5, 1.7), (1.36, 1.74), (1.28, 1.74), (1.28, 1.62)], at(), TITAN, 28)
    p.add(cyl(1.28, 1.28, .04, at(0, 1.62, 0), segs=24, bevel=0), GRAPHITE)
    ring(p, 1.1, .05, .012, at(0, 1.65, 0), VIOLET)
    ring(p, .62, .04, .012, at(0, 1.65, 0), BLUE, 20)
    tube(p, [(0, 1.64), (.3, 1.64), (.22, 1.74), (0, 1.74)], at(), TITAN, 12)
    p.add(cyl(.12, .12, .02, at(0, 1.75, 0), segs=10, bevel=0), VIOLET)
    for i in range(8):
        blk(p, (.05, .02, .3), surf(i * tau / 8, 1.65, .86), GOLD)
    for deg in (53, 127, 233, 307):
        a = radians(deg)
        r0 = 2.55
        p.add(cyl(.66, .62, .3, at(*pt(a, r0, 1.71)), segs=16, bevel=.03), TITAN)
        ring(p, .7, .08, .04, at(*pt(a, r0, 1.6)), HAZARD, 16)
        p.add(cyl(.5, .46, .34, at(*pt(a, r0, 2.02)), segs=14, bevel=.02), GRAPHITE)
        for s in (-1, 1):
            blk(p, (.14, .9, .7), surf(a, 2.55, r0) @ at(s * .42, 0, 0), SLATE, .03)
        pin(p, a, 2.6, r0, .3, 1.06, TITAN)
        pin(p, a, 2.6, r0, .16, 1.14, GOLD, 10, 0)
        # boom with its recessed flank, armour and long-stroke ram
        seg(p, a, (r0, 2.6), (2.95, 5.6), .6, .56, ORANGE, .06)
        seg(p, a, (2.6, 3.0), (2.9, 5.2), .64, .28, GRAPHITE, .02)
        seg(p, a, (2.62, 3.1), (2.9, 5.1), .4, .08, ARMOR, .02, off=.3)
        for j in range(3):
            seg(p, a, (2.66 + j * .08, 3.45 + j * .6), (2.69 + j * .08, 3.67 + j * .6), .42, .03, GRAPHITE, off=.35)
        rod(p, pt(a, 2.0, 1.75), pt(a, 2.32, 3.3), .12, GRAPHITE, 10)
        rod(p, pt(a, 2.32, 3.3), pt(a, 2.62, 4.75), .06, TITAN)
        p.add(cyl(.14, .14, .08, strut_pose(a, (2.31, 3.26), (2.33, 3.34))[0], segs=10, bevel=0), GOLD)
        blk(p, (.34, .26, .3), at(*pt(a, 2.0, 1.69), ry=a), SLATE)
        blk(p, (.34, .22, .22), surf(a, 4.75, 2.6), SLATE)
        pin(p, a, 5.75, 2.95, .38, .92, TITAN, bevel=.03)
        pin(p, a, 5.75, 2.95, .2, 1.0, GOLD, 10, 0)
        p.add(cyl(.04, .04, .26, at(*pt(a, 2.95, 6.22)), segs=6, bevel=0), GRAPHITE)
        blk(p, (.1, .08, .1), at(*pt(a, 2.95, 6.36)), VIOLET)
        # forearm, wrist and electromagnet head aimed at the bay
        seg(p, a, (1.62, 5.0), (2.95, 5.75), .5, .44, ARMOR, .05)
        seg(p, a, (1.75, 5.07), (2.8, 5.66), .08, .03, BLUE, off=.235)
        seg(p, a, (1.8, 5.1), (2.75, 5.63), .3, .05, GRAPHITE, off=-.24)
        pin(p, a, 5.0, 1.62, .26, .6, TITAN, 12)
        can(p, a, (1.56, 4.92), (1.25, 4.54), .36, .36, COPPER, 14)
        can(p, a, (1.59, 4.96), (1.56, 4.92), .42, .42, TITAN, 14)
        can(p, a, (1.25, 4.54), (1.22, 4.5), .42, .42, TITAN, 14)
        can(p, a, (1.22, 4.5), (1.12, 4.38), .26, .15, TITAN, 12)
        can(p, a, (1.12, 4.38), (1.105, 4.362), .11, .11, VIOLET, 10)
    for s in (-1, 1):  # transformer housings between the arms
        blk(p, (.9, .62, 1.3), at(s * 2.1, 1.87, 0), ARMOR, .05)
        for j in range(6):
            blk(p, (.94, .5, .05), at(s * 2.1, 1.88, -.5 + j * .2), GRAPHITE)
        blk(p, (.4, .03, .1), at(s * 2.1, 2.19, .45), VIOLET)
    blk(p, (1.6, .3, .4), at(0, 1.71, -1.9), SLATE, .04)
    for x in (-.5, 0, .5):
        rod(p, (x, 1.8, -1.7), (x * .7, 1.62, -1.3), .05, COPPER, 6)
    for i in range(5):
        p.add(box(.14, .02, .32, at(-.6 + i * .3, 1.57, 1.82, ry=.5), bevel=0), HAZARD)
    # rotor: a hovering carousel of magnet heads and clamps around the bay
    ring(rotor, 1.52, .2, .05, at(0, 1.98, 0), SLATE)
    ring(rotor, 1.5, .06, .012, at(0, 1.918, 0), BLUE)
    ring(rotor, 1.5, .1, .035, at(0, 3.02, 0), TITAN)
    y = BAY_FORGE
    for i in range(6):
        a = i * tau / 6
        blk(rotor, (.22, .95, .2), surf(a, 2.5, 1.42), TITAN, .03)
        blk(rotor, (.3, .08, .3), surf(a, 3.09, 1.44), ARMOR)
        if i % 2 == 0:
            rcan(rotor, a, y, .98, 1.3, .2, .2, COPPER, 10)
            rcan(rotor, a, y, .94, .98, .24, .24, TITAN, 10)
            rcan(rotor, a, y, 1.28, 1.33, .24, .24, TITAN, 10)
            rcan(rotor, a, y, .84, .94, .1, .16, TITAN, 8)
            rcan(rotor, a, y, .82, .84, .07, .07, VIOLET, 8)
        else:
            blk(rotor, (.2, .2, .36), surf(a, y, 1.2), GRAPHITE)
            for s in (-1, 1):
                blk(rotor, (.05, .3, .34), surf(a, y, .92) @ at(s * .1, 0, 0), GOLD)
                blk(rotor, (.03, .1, .04), surf(a, y, .74) @ at(s * .1, 0, 0), BLUE)
    return [p.build(name + "_body", .24, rays=8), rotor.build(name + "_rotor", .12, rays=6), display(name + "_screen", screen, 0, S)]
