"""Gravity building pieces, in game metres: the floating foundation and the energy railing.

structure_grav_foundation is an 8 x 8 m deck, top at y 0 and 1 m deep, with no footing: under the plate hang a girder
grid, four antigravity emitter discs and a light band all round, what a player sees from below at night.
structure_energy_rail runs 8 m along X on y 0, 1.1 m tall: slim posts every 2 m joined by two bands of energy.
"""
import architecture as a
import os
import sys
from math import pi, tau

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "machines"))

from gravity import BLUE, COPPER, GOLD, GRAPHITE, SLATE, TITAN, blk, ring, tube  # noqa: E402
from kit import M, Part, at, box, cyl, mat, surf  # noqa: E402

G, H = 8.0, 4.0
DECK = mat("#8f98a3", rough=.7, metal=.35)
JOINT = mat("#4a4d52", rough=.7, metal=.3)
VIOLET = mat("#760cff",glow=.67,metal=.72)
CYAN = mat("#0094c7",glow=.86,metal=.75)
BAND = mat("#008bbd",glow=.87,metal=.81)


def grav_foundation():
    p = Part()
    blk(p, (G, .3, G), at(0, -.15, 0), SLATE, .04)
    p.add(box(G - .5, .02, G - .5, at(0, -.004, 0), bevel=0), DECK)
    for k in (-2, 0, 2):
        blk(p, (.06, .025, G - .5), at(k, .0, 0), JOINT)
        blk(p, (G - .5, .025, .06), at(0, .0, k), JOINT)
    for sx in (-1, 1):
        for sz in (-1, 1):
            blk(p, (.3, .02, .3), at(sx * (H - .55), .002, sz * (H - .55)), M["hazard"])
            blk(p, (.1, .014, .1), at(sx * (H - .55), .008, sz * (H - .55)), VIOLET)
    for s in (-1, 1):
        # edge girders with the light band, then the grid under the plate
        blk(p, (G, .42, .3), at(0, -.5, s * (H - .15)), GRAPHITE, .04)
        blk(p, (.3, .42, G - .6), at(s * (H - .15), -.5, 0), GRAPHITE, .04)
        blk(p, (G - .8, .05, .02), at(0, -.42, s * (H - .004)), VIOLET)
        blk(p, (.02, .05, G - .8), at(s * (H - .004), -.42, 0), VIOLET)
        blk(p, (G - .7, .02, .1), at(0, -.716, s * (H - .15)), CYAN)
        blk(p, (.1, .02, G - .7), at(s * (H - .15), -.716, 0), CYAN)
        for t in (-2, 2):
            blk(p, (.5, .3, .04), at(t, -.5, s * (H - .01)), TITAN)
            blk(p, (.04, .3, .5), at(s * (H - .01), -.5, t), TITAN)
    for k in (-2, 0, 2):
        blk(p, (.22, .3, G - .6), at(k, -.44, 0), SLATE if k else GRAPHITE, .03)
        blk(p, (G - .6, .3, .22), at(0, -.44, k), SLATE if k else GRAPHITE, .03)
    for sx in (-1, 1):
        for sz in (-1, 1):
            c = at(sx * 2, 0, sz * 2)
            # emitter disc: housing, wound coil, lit rings and a lens, all facing the ground
            tube(p, [(.3, -.86), (1.02, -.86), (1.3, -.72), (1.3, -.58)], c, GRAPHITE, 16)
            ring(p, .98, .22, .02, c @ at(0, -.875, 0), COPPER, 16, hard=False)
            ring(p, 1.16, .07, .012, c @ at(0, -.80, 0), CYAN, 16)
            ring(p, .62, .05, .014, c @ at(0, -.872, 0), VIOLET, 12)
            tube(p, [(0, -1.0), (.22, -1.0), (.34, -.9), (.34, -.86)], c, TITAN, 10)
            p.add(cyl(.16, .16, .01, c @ at(0, -.995, 0), segs=8, bevel=0), VIOLET)
            for i in range(4):
                blk(p, (.09, .1, .26), c @ surf((i + .5) * tau / 4, -.76, 1.2, .45), GOLD)
    # hub where the four feeds meet
    tube(p, [(0, -.8), (.42, -.8), (.55, -.7), (.55, -.58)], at(), TITAN, 12)
    ring(p, .4, .06, .012, at(0, -.805, 0), CYAN, 12)
    p.add(cyl(.14, .14, .03, at(0, -.81, 0), segs=10, bevel=0), VIOLET)
    for i in range(4):
        angle = (i + .5) * tau / 4
        blk(p, (.1, .08, 1.3), surf(angle, -.66, 1.15), COPPER)
    for f in a.sides():
        for side in (-1,1):
            a.bar(p,a.gold,f,side*3.662,-.488,3.98,.644,.524,.043)
            a.bar(p,a.iron,f,side*1.871,-.504,3.999,2.185,.238,.012)
            a.bar(p,VIOLET,f,side*1.871,-.48,4.007,2.045,.039,.008)
        a.bar(p,a.ivory,f,0,-.496,3.983,1.31,.362,.048)
        a.stripes(p,f,0,-.489,4.012)
        for side in [-1,1]:
            a.bar(p,CYAN,f,side*1.798,-.723,3.906,3.269,.014,.047)
        c=f@at(2,0,2)
        ring(p,.446,.09,.024,c@at(y=-.94),VIOLET,20)
        ring(p,.745,.148,.037,c@at(y=-.89),TITAN,24)
        for i in range(12):
            blk(p,(.09,.038,.112),c@surf(i*tau/12,-.918,.698),GRAPHITE)
            blk(p,(.063,.043,.039),c@surf(i*tau/12,-.96,.417),CYAN)
        for side in [-1,1]:
            blk(p,(.046,.06,1.37),f@surf(pi/4,-.746,1.147)@at(x=.123*side),COPPER)
    return p.build("structure_grav_foundation", .5, rays=12)


def energy_rail():
    p = Part()
    for k in range(5):
        x = max(-H + .11, min(H - .11, -H + k * 2.0))
        blk(p, (.22, .03, .18), at(x, .015, 0), GRAPHITE)
        blk(p, (.07, 1.02, .07), at(x, .54, 0), TITAN, 0)
        blk(p, (.1, .1, .1), at(x, 1.05, 0), GRAPHITE, 0)
        blk(p, (.04, .012, .04), at(x, 1.094, 0), CYAN)
        for y in (.55, .98):
            blk(p, (.1, .07, .1), at(x, y, 0), SLATE)
        blk(p, (.075, .12, .075), at(x, .12, 0), M["hazard"])
    for y in (.55, .98):
        blk(p, (G - .1, .034, .016), at(0, y, 0), BAND)
    blk(p, (G - .1, .02, .03), at(0, .06, 0), SLATE)
    for x in [-3.88,-2,0,2,3.88]:
        p.add(box(.231,.161,.196,at(x,.091,0),taper=(.69,.67),bevel=.012,segs=1),GRAPHITE)
        a.block(p,a.gold,(x,.209,0),(.137,.063,.133))
        a.block(p,a.ivory,(x,.603,0),(.096,.71,.089))
        for y in [.55,.98]:
            a.block(p,a.iron,(x,y,0),(.131,.137,.129),b=.011)
            a.block(p,CYAN,(x,y,0),(.152,.028,.049))
        for s in [-1,1]:
            a.block(p,a.black,(x,.761,s*.046),(.029,.265,.008))
    a.block(p,a.trim,(0,.054,0),(7.81,.108,.085))
    for f in (at(),at(ry=pi)):
        for x in [-3,-1,1,3]:
            a.bar(p,a.black,f,x,.052,.044,.791,.049,.008)
            a.stripes(p,f,x+.601,.059,.044,.045)
    return p.build("structure_energy_rail", .2, rays=8)
