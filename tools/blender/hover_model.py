"""Hover Explorer. Nose +Z, y = 0 is the surface it floats over: the hull's lowest point is at 0.55.

hover_body is the hull with its four magnetic suspension arms; hover_pod is one gravitational thruster nacelle with
its origin at its pivot centre. The game instances the pod at PODS and tilts it; nothing joins pod and arm but the field.
"""
from math import pi, tau
from random import Random

from common import decimate_to
from kit import Part, at, box, cyl, hull, lathe, mat, surf
from rover_model import ARMOR, BLACK, IVORY
from train_model import GLASS, ORANGE, TI, TI_DARK, rod

PODS = [(sx * 1.55, .75, sz * 1.75) for sx in (-1, 1) for sz in (-1, 1)]
LAMP = mat("#fff1d6", glow=2.6, rough=.2)
TAIL = mat("#ff3a30", glow=1.8, rough=.2)
NAV_RED = mat("#ff3a30", glow=2.4, rough=.2)
NAV_GREEN = mat("#3dff7a", glow=2.2, rough=.2)
GRAV = mat("#b48bff", glow=1.7, rough=.2)
FIELD = mat("#7fb4ff", glow=1.7, rough=.2)


def body(p):
    def panel(x, y, z, w, h, d, m, b=.035):
        p.add(box(w, h, d, at(x, y, z), bevel=b, segs=1), m)

    # keel with three antigravity plates, armoured tub, sills
    panel(0, .72, 0, 1.46, .34, 3.9, BLACK, .11)
    for z in (-1.15, 0, 1.15):
        panel(0, .556, z, .7, .012, .5, GRAV, 0)
        panel(0, .558, z, .9, .016, .7, TI_DARK, 0)
    panel(0, .64, 1.62, .9, .12, .7, TI_DARK, .03)
    pts = []
    for s in (-1, 1):
        pts += [(s * .94, .86, -2.22), (s * .94, 1.36, -2.22), (s * 1.0, .86, .5), (s * 1.0, 1.42, .5),
                (s * .62, .9, 2.3), (s * .66, 1.16, 2.3), (s * .9, 1.4, 1.5), (s * .8, .86, 1.9)]
    p.add(hull(pts, at(), bevel=.04), ARMOR)
    for s in (-1, 1):
        panel(s * .99, .93, -.85, .1, .2, 2.6, IVORY, .02)
        panel(s * 1.0, 1.27, -.85, .03, .06, 2.6, ORANGE, 0)
        rod(p, (s * 1.08, .8, -1.0), (s * 1.08, .8, .7), .035, TI)
        for z in (-.9, -.15, .6):
            panel(s * 1.03, .82, z, .12, .05, .08, TI_DARK, 0)
        panel(s * 1.0, 1.12, -.1, .04, .2, .62, BLACK, 0)
        for j in range(4):
            panel(s * 1.025, 1.06 + j * .04, -.1, .03, .018, .56, TI, 0)
    # nose: bumper, grille, headlamps
    panel(0, .93, 2.27, 1.34, .16, .12, TI_DARK, .03)
    for i in range(3):
        panel(0, 1.03 + i * .045, 2.31, .5, .025, .03, BLACK, 0)
    for s in (-1, 1):
        panel(s * .46, 1.07, 2.3, .3, .14, .08, BLACK, .02)
        panel(s * .46, 1.07, 2.345, .22, .075, .02, LAMP, 0)
        panel(s * .3, .82, 2.3, .1, .1, .12, ORANGE, 0)
    p.add(box(.7, .03, .52, at(0, 1.305, 1.9, rx=.29), bevel=0), TI_DARK)
    for i in range(4):
        p.add(box(.56, .02, .04, at(0, 1.33 - i * .034, 1.74 + i * .115, rx=.29), bevel=0), BLACK)
    # glazed cabin
    glass = []
    for s in (-1, 1):
        glass += [(s * .8, 1.4, 1.5), (s * .84, 1.4, -.35), (s * .6, 2.02, .72), (s * .64, 2.06, -.3)]
    p.add(hull(glass, at(), bevel=.03), GLASS)
    panel(0, 2.09, .2, 1.3, .07, 1.15, ARMOR, .03)
    panel(0, 1.72, -.42, 1.74, .72, .16, TI_DARK, .04)
    for s in (-1, 1):
        rod(p, (s * .81, 1.4, 1.51), (s * .61, 2.04, .72), .045, TI_DARK)
        rod(p, (s * .85, 1.4, -.34), (s * .65, 2.07, -.3), .045, TI_DARK)
        rod(p, (s * .62, 2.05, .72), (s * .65, 2.07, -.3), .035, TI)
        rod(p, (s * .83, 1.4, .58), (s * .63, 2.04, .22), .03, TI_DARK)
    panel(0, 2.16, .68, 1.0, .07, .1, BLACK, .02)
    for i in range(4):
        panel((i - 1.5) * .22, 2.16, .735, .14, .04, .02, LAMP, 0)
    rod(p, (.5, 2.12, -.2), (.5, 2.45, -.32), .012, TI, 5)
    p.add(cyl(.12, .09, .08, at(-.4, 2.165, -.12), segs=10, bevel=0), IVORY)
    panel(-.4, 2.215, -.12, .06, .03, .06, ORANGE, 0)
    # cargo trunk
    panel(0, 1.64, -1.38, 1.72, .58, 1.62, IVORY, .07)
    for i in range(4):
        panel(0, 1.945, -2.0 + i * .4, 1.6, .04, .08, TI_DARK, .01)
    for s in (-1, 1):
        rod(p, (s * .8, 1.98, -2.1), (s * .8, 1.98, -.7), .03, TI)
        for z in (-1.9, -.9):
            panel(s * .87, 1.64, z, .03, .52, .1, TI_DARK, 0)
        panel(s * .72, 1.5, -2.2, .16, .24, .05, TAIL, .01)
        panel(s * .3, 1.9, -2.2, .12, .05, .04, ORANGE, 0)
        panel(s * .97, 1.41, .95, .05, .05, .14, NAV_RED if s > 0 else NAV_GREEN, 0)
    panel(0, 1.62, -2.2, 1.1, .4, .04, BLACK, .01)
    panel(0, 1.62, -2.225, .3, .05, .02, TI, 0)
    panel(0, .96, -2.24, 1.7, .2, .14, TI_DARK, .03)
    # magnetic suspension arms: shoulder, boom and a coupling face hanging over each pod
    for sx in (-1, 1):
        for sz in (-1, 1):
            z = sz * 1.75
            panel(sx * .98, 1.14, z, .2, .36, .62, TI_DARK, .04)
            panel(sx * 1.03, 1.17, z, .34, .13, .3, TI, .03)
            panel(sx * 1.03, 1.245, z, .26, .03, .2, ORANGE, 0)
            p.add(cyl(.19, .17, .1, at(sx * 1.0, 1.07, z), segs=12, bevel=0), TI_DARK)
            p.add(cyl(.12, .12, .02, at(sx * 1.0, 1.012, z), segs=10, bevel=0), GRAV)
            rod(p, (sx * .96, .9, z - sz * .34), (sx * 1.05, 1.1, z - sz * .1), .03, TI, 6)


def pod(p, x=0.0, y=0.0, z=0.0, low=False):
    o = at(x, y, z)
    n = 12 if low else 20
    shroud = lathe([(.38, -.2), (.5, -.2), (.55, -.1), (.55, .08), (.47, .2), (.38, .2), (.38, -.2)], o, n)
    if not low:
        for e in shroud.data.edges:
            a, b = (shroud.data.vertices[i].co for i in e.vertices)
            if abs(a.y - b.y) < 1e-6:
                e.use_edge_sharp = True
    p.add(shroud, TI_DARK)
    p.add(cyl(.38, .38, .06, o @ at(0, -.12, 0), segs=n, bevel=0), BLACK)
    p.add(lathe([(.24, -.165), (.34, -.165), (.34, -.15), (.24, -.15), (.24, -.165)], o, n), GRAV)
    p.add(cyl(.1, .1, .02, o @ at(0, -.158, 0), segs=10, bevel=0), FIELD)
    p.add(lathe([(.38, .16), (.3, .23), (.14, .28), (0, .28)], o, n), IVORY)
    if low:
        return
    p.add(lathe([(.54, -.085), (.56, -.085), (.56, -.055), (.54, -.055), (.54, -.085)], o, n), ORANGE)
    p.add(lathe([(.17, -.165), (.2, -.165), (.2, -.152), (.17, -.152), (.17, -.165)], o, 12), FIELD)
    p.add(cyl(.1, .1, .04, o @ at(0, .29, 0), segs=10, bevel=0), TI)
    for i in range(3):
        p.add(box(.07, .04, .26, o @ surf(i * tau / 3, .225, .27) @ at(rx=.33), bevel=0), TI)
    for i in range(6):
        p.add(box(.16, .12, .03, o @ surf((i + .5) * tau / 6, .0, .548), bevel=0), TI)


def build_parts():
    b, w = Part(), Part()
    body(b)
    pod(w)
    return [b.build("hover_body", .25, rays=12), w.build("hover_pod", .1, rays=8)]


def build_item():
    p = Part()
    body(p)
    for x, y, z in PODS:
        pod(p, x, y, z, True)
    return decimate_to(p.build("item_hover", .16, rays=8, scale=(.1,) * 3), 2200, "item_hover")
