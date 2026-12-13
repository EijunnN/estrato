"""Gravity line cargo: graviton crystal, coil, stabilizer, antigravity core, warp engine, conduit, hoverpack and the
Hover Explorer kit. About 0.3 m tall, origin on the floor; what floats in them touches nothing."""
import os
import sys
from math import cos, pi, sin, tau  # noqa: F401

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "machines"))

import hover_model  # noqa: E402
from gravity import ARMOR, BLUE, COPPER, GOLD, GRAPHITE, SLATE, TITAN, VIOLET, blk, gem, ring, tube  # noqa: E402
from kit import Part, at, cyl, mat, sphere, surf  # noqa: E402
from train_model import rod  # noqa: E402

CORE = mat("#8f66ff", glow=1.25, rough=.12, metal=.2)
ORANGE = mat("#e9682a", rough=.42, metal=.4)
STRAP = mat("#22252b", rough=.9)


def cut_crystal(p, y, r, h, seed=0):
    """A cut gem hanging in the air: two facetted points sharing a girdle."""
    gem(p, at(0, y, 0), r, h * .62, 6, seed, waist=.3, hot=True)
    gem(p, at(0, y, 0, rx=pi), r, h * .38, 6, seed + 1, waist=.25)


def graviton():
    p = Part()
    p.add(cyl(.13, .145, .035, at(0, .0175, 0), segs=12, bevel=0), GRAPHITE)
    ring(p, .135, .03, .012, at(0, .045, 0), TITAN, 12)
    ring(p, .09, .02, .006, at(0, .04, 0), VIOLET, 10)
    for i in range(3):
        a = i * tau / 3
        blk(p, (.03, .15, .035), surf(a, .11, .125, -.22), TITAN)
        blk(p, (.02, .03, .03), surf(a, .185, .1), GOLD)
    cut_crystal(p, .205, .075, .26)
    return p.build("item_graviton", .04, rays=8)


def grav_coil():
    p = Part()
    for y in (.02, .3):
        p.add(cyl(.12, .12, .04, at(0, y, 0), segs=10, bevel=0), GRAPHITE)
        p.add(cyl(.07, .07, .05, at(0, y, 0), segs=8, bevel=0), TITAN)
    gem(p, at(0, .04, 0), .05, .15, 6, 3, waist=.9)
    gem(p, at(0, .28, 0, rx=pi), .05, .15, 6, 4, waist=.9)
    for j in range(8):
        ring(p, .11, .035, .011, at(0, .062 + j * .028, 0), COPPER if j % 4 else GOLD, 12, hard=False)
    for i in range(3):
        blk(p, (.022, .26, .022), surf(i * tau / 3 + .5, .16, .125), ARMOR)
    blk(p, (.05, .03, .03), at(.125, .3, 0), BLUE)
    return p.build("item_grav_coil", .04, rays=8)


def field_stabilizer():
    p = Part()
    p.add(cyl(.11, .13, .03, at(0, .015, 0), segs=10, bevel=0), GRAPHITE)
    for s in (-1, 1):
        blk(p, (.025, .13, .04), at(s * .145, .09, 0), TITAN)
        p.add(cyl(.022, .022, .03, at(s * .135, .165, 0, rz=pi / 2), segs=6, bevel=0), GOLD)
        blk(p, (.05, .02, .05), at(s * .13, .028, 0), SLATE)
    c = at(0, .165, 0)
    ring(p, .125, .018, .012, c @ at(rx=pi / 2), TITAN, 16)
    ring(p, .1, .015, .01, c @ at(rz=.5), SLATE, 14)
    ring(p, .078, .012, .009, c @ at(rx=pi / 2, ry=1.1), GOLD, 12)
    p.add(sphere(.042, c, u=10, v=6), BLUE)
    p.add(cyl(.012, .012, .15, c @ at(rz=.5 + pi / 2), segs=5, bevel=0), TITAN)
    return p.build("item_field_stabilizer", .04, rays=8)


def antigrav_core():
    p = Part()
    c = at(0, .17, 0)
    p.add(sphere(.088, c, u=12, v=8), CORE)
    ring(p, .15, .03, .018, c, TITAN, 16)
    ring(p, .12, .012, .008, c, VIOLET, 14)
    ring(p, .14, .022, .014, c @ at(rx=pi / 2), SLATE, 16)
    for i in range(4):
        a = (i + .5) * tau / 4
        blk(p, (.035, .05, .05), c @ surf(a, 0, .115), GOLD)
        blk(p, (.03, .07, .03), surf(a, .035, .11, .5), GRAPHITE)
    for s in (-1, 1):
        blk(p, (.05, .03, .04), c @ at(0, s * .112, 0), GRAPHITE)
    p.add(cyl(.1, .12, .02, at(0, .01, 0), segs=10, bevel=0), GRAPHITE)
    return p.build("item_antigrav_core", .04, rays=8)


def warp_engine():
    p = Part()
    p.add(cyl(.085, .095, .07, at(0, .035, 0), segs=10, bevel=0), GRAPHITE)
    for i in range(4):
        blk(p, (.05, .05, .04), surf(i * tau / 4, .04, .1), TITAN)
    p.add(cyl(.06, .045, .05, at(0, .095, 0), segs=10, bevel=0), COPPER)
    tube(p, [(.045, .12), (.075, .2), (.125, .29), (.14, .33), (.128, .33), (.11, .29), (.06, .2), (.03, .13)], at(), TITAN, 14, hard=False)
    p.add(cyl(.058, .058, .01, at(0, .2, 0), segs=10, bevel=0), VIOLET)
    ring(p, .083, .012, .008, at(0, .2, 0), GOLD, 12)
    ring(p, .175, .025, .014, at(0, .24, 0), SLATE, 16)
    ring(p, .152, .008, .008, at(0, .24, 0), BLUE, 14)
    for i in range(3):
        a = i * tau / 3 + .4
        blk(p, (.02, .02, .06), surf(a, .24, .125), GOLD)
    return p.build("item_warp_engine", .04, rays=8)


def grav_conduit():
    p = Part()
    c = at(0, .135, 0, rx=pi / 2)  # the conduit runs along Z
    for z in (-.17, 0, .17):
        ring(p, .13, .022, .016, c @ at(0, z, 0), TITAN if z else SLATE, 14)
        ring(p, .106, .008, .008, c @ at(0, z, 0), BLUE if z else VIOLET, 12)
    for i in range(4):
        a = (i + .5) * tau / 4
        blk(p, (.022, .022, .38), at(.123 * cos(a), .135 + .123 * sin(a), 0, rz=a), GRAPHITE)
    for s in (-1, 1):
        blk(p, (.05, .03, .08), at(s * .08, .015, 0), GRAPHITE)
    p.add(cyl(.014, .014, .36, c, segs=5, bevel=0), BLUE)
    return p.build("item_grav_conduit", .04, rays=8)


def hoverpack():
    p = Part()
    blk(p, (.2, .22, .09), at(0, .19, 0), GRAPHITE, .02)
    blk(p, (.15, .13, .03), at(0, .2, .05), ARMOR, .01)
    blk(p, (.09, .02, .012), at(0, .22, .068), VIOLET)
    blk(p, (.1, .03, .06), at(0, .315, 0), TITAN)
    for s in (-1, 1):
        blk(p, (.035, .23, .014), at(s * .06, .19, -.052, rz=s * .08), STRAP)
        blk(p, (.04, .03, .02), at(s * .065, .25, -.056), ORANGE)
        rod(p, (s * .09, .13, 0), (s * .15, .075, 0), .018, TITAN, 6)
        p.add(cyl(.062, .07, .035, at(s * .155, .06, 0), segs=10, bevel=0), SLATE)
        p.add(cyl(.045, .045, .012, at(s * .155, .038, 0), segs=10, bevel=0), BLUE)
        ring(p, .072, .012, .008, at(s * .155, .07, 0), GOLD, 10)
        p.add(cyl(.03, .02, .02, at(s * .155, .087, 0), segs=8, bevel=0), TITAN)
    blk(p, (.12, .025, .05), at(0, .085, -.01), TITAN)
    return p.build("item_hoverpack", .04, rays=8)


def build_all():
    return [graviton(), grav_coil(), field_stabilizer(), antigrav_core(), warp_engine(), grav_conduit(), hoverpack(), hover_model.build_item()]
