"""Proyecto Horizonte cargo (G8): the field probe, its data cartridge, the deep-space navigator and the collector core.
About 0.3 m tall, origin on the floor. Amber is the disc's light, cyan the instruments'."""
import os
import sys
from math import pi, tau

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "machines"))

from gravity import ARMOR, COPPER, GOLD, GRAPHITE, SLATE, TITAN, blk, ring, tube  # noqa: E402
from kit import Part, at, cyl, mat, sphere, surf  # noqa: E402
from train_model import rod  # noqa: E402

AMBER = mat("#ffb05a", glow=2.0, rough=.2)
EMBER = mat("#ff7a2e", glow=1.3, rough=.25)
CYAN = mat("#8fe9ff", glow=1.8, rough=.2)
MINT = mat("#7dffd0", glow=1.6, rough=.2)
CELL = mat("#1b2a55", rough=.22, metal=.6)


def deep_probe():
    """A hexagonal bus on a stand: dish forward, two cell wings, a sensor boom with a lit head."""
    p = Part()
    p.add(cyl(.1, .12, .025, at(0, .0125, 0), segs=6, bevel=0), GRAPHITE)
    rod(p, (0, .02, 0), (0, .1, 0), .014, SLATE)
    p.add(cyl(.062, .062, .13, at(0, .165, 0, rx=pi / 2), segs=6, bevel=0), ARMOR)
    for z in (-.05, .05):
        ring(p, .068, .012, .009, at(0, .165, z, rx=pi / 2), GOLD, 6)
    tube(p, [(.012, 0), (.05, .012), (.082, .04), (.078, .043), (.046, .018), (.012, .008)], at(0, .165, .066, rx=pi / 2), TITAN, 14, hard=False)
    rod(p, (0, .165, .07), (0, .165, .125), .005, SLATE, 5)
    p.add(sphere(.011, at(0, .165, .127), u=6, v=4), AMBER)
    for s in (-1, 1):
        rod(p, (s * .06, .165, 0), (s * .085, .165, 0), .008, SLATE, 5)
        blk(p, (.11, .008, .085), at(s * .14, .165, 0, rz=s * .12), CELL, bevel=0)
        blk(p, (.112, .003, .004), at(s * .14, .17, 0, rz=s * .12), CYAN, bevel=0)
        blk(p, (.004, .003, .087), at(s * .14, .17, 0, rz=s * .12), CYAN, bevel=0)
    rod(p, (0, .225, -.03), (0, .3, -.075), .006, TITAN, 5)
    p.add(sphere(.017, at(0, .305, -.078), u=8, v=5), CYAN)
    p.add(cyl(.03, .042, .03, at(0, .165, -.08, rx=-pi / 2), segs=8, bevel=0), GRAPHITE)
    p.add(cyl(.022, .03, .006, at(0, .165, -.097, rx=-pi / 2), segs=8, bevel=0), EMBER)
    return p.build("item_deep_probe", .04, rays=8)


def field_data():
    """A rack of four memory wafers standing in a cradle, each with a lit edge."""
    p = Part()
    blk(p, (.21, .03, .13), at(0, .015, 0), GRAPHITE)
    blk(p, (.19, .012, .11), at(0, .036, 0), SLATE)
    for s in (-1, 1):
        blk(p, (.014, .2, .1), at(s * .098, .135, 0), TITAN)
        blk(p, (.016, .012, .104), at(s * .098, .24, 0), GOLD)
    for i in range(4):
        x = -.06 + i * .04
        blk(p, (.022, .17, .084), at(x, .13, 0), CELL)
        blk(p, (.024, .01, .086), at(x, .218, 0), MINT if i != 2 else AMBER, bevel=0)
        blk(p, (.024, .12, .004), at(x, .13, .043), MINT if i != 2 else AMBER, bevel=0)
    rod(p, (-.098, .255, 0), (.098, .255, 0), .008, ARMOR, 6)
    return p.build("item_field_data", .04, rays=8)


def deep_nav():
    """A gyrocompass: three gimbal rings at odd tilts around a lit core, on a keyed base."""
    p = Part()
    p.add(cyl(.12, .14, .03, at(0, .015, 0), segs=8, bevel=0), GRAPHITE)
    ring(p, .13, .02, .008, at(0, .036, 0), GOLD, 8)
    for i in range(4):
        blk(p, (.03, .02, .02), surf(i * tau / 4 + .4, .04, .125), CYAN if i == 0 else SLATE)
    for s in (-1, 1):
        blk(p, (.02, .15, .03), at(s * .128, .11, 0), TITAN, taper=(.7, .8))
        p.add(cyl(.014, .014, .03, at(s * .122, .18, 0, rz=pi / 2), segs=6, bevel=0), GOLD)
    c = (0, .18, 0)
    ring(p, .112, .012, .008, at(*c, rx=pi / 2), TITAN, 20, hard=False)
    ring(p, .094, .01, .007, at(*c, rx=pi / 2, ry=.9, rz=.5), COPPER, 18, hard=False)
    ring(p, .078, .009, .006, at(*c, rz=.45, rx=.3), ARMOR, 16, hard=False)
    p.add(sphere(.04, at(*c), u=12, v=8), AMBER)
    ring(p, .05, .006, .003, at(*c, rz=.45, rx=.3), EMBER, 12, hard=False)
    rod(p, (0, .245, 0), (0, .31, 0), .004, SLATE, 5)
    p.add(sphere(.01, at(0, .315, 0), u=6, v=4), CYAN)
    return p.build("item_deep_nav", .04, rays=8)


def collector_core():
    """A slice of the corona: an open amber throat held by three clawed ribs, lens up front."""
    p = Part()
    p.add(cyl(.13, .15, .03, at(0, .015, 0), segs=12, bevel=0), GRAPHITE)
    tube(p, [(.05, .03), (.1, .03), (.125, .1), (.118, .21), (.09, .27), (.07, .27), (.095, .205), (.1, .11), (.08, .05), (.05, .05)], at(), SLATE, 18)
    tube(p, [(.079, .052), (.099, .11), (.094, .2), (.07, .262)], at(), EMBER, 18, hard=False)
    for i in range(3):
        a = i * tau / 3
        blk(p, (.028, .27, .04), surf(a, .15, .135, -.1), TITAN, taper=(.8, .6))
        blk(p, (.02, .03, .06), surf(a, .29, .1, .5), GOLD)
        blk(p, (.012, .16, .01), surf(a, .16, .152), AMBER, bevel=0)
    p.add(sphere(.045, at(0, .15, 0), u=12, v=8), AMBER)
    ring(p, .072, .008, .004, at(0, .15, 0), COPPER, 14, hard=False)
    ring(p, .09, .012, .006, at(0, .285, 0), ARMOR, 14)
    return p.build("item_collector_core", .04, rays=8)


def build_all():
    return [deep_probe(), field_data(), deep_nav(), collector_core()]
