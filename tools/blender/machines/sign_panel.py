"""Programmable LED panel (Panel LED programable): an industrial billboard. Two steel legs on small concrete feet
carry a wide dark frame with a sun visor; the flat screen (2.4 m x 1.2 m, facing +Z) sits inside its rim. Cooling
ribs on the back, a service box on the right leg with its conduit up to the frame.

Origin on the ground midway between the feet (Y up), authored at game size (SCALE 1). `sign_panel_screen` is the
display (UV 0..1, v up): the game draws the programmed text on it. SCREEN is the screen's center. No item ports and
no cable attachment of its own.
"""

from extractor import beam, rod
from kit import M, Part, at, box, cyl, flat, flat_screen
from smelter import skirt

SCALE = (1.0, 1.0, 1.0)
SCREEN_W, SCREEN_H = 2.4, 1.2
SCREEN = (0.0, 2.3, 0.09)  # the screen's center, facing +Z
LEG_X = 0.95
LEG_Z = -0.06
TOP = SCREEN[1] + SCREEN_H / 2 + 0.1  # the frame's top


def legs(p):
    for sx in (-1, 1):
        x = sx * LEG_X
        p.add(box(0.44, 0.16, 0.56, at(x, 0.08, 0), bevel=0.02), M["concrete"])
        skirt(p, lambda h, y: flat(box(0.44, h, 0.56, at(x, y, 0), bevel=0.0)), SCALE)
        p.add(flat(box(0.3, 0.04, 0.3, at(x, 0.18, LEG_Z), bevel=0.0)), M["steel"])
        p.add(box(0.14, TOP - 0.2, 0.14, at(x, (TOP + 0.2) / 2, LEG_Z), bevel=0.015), M["gunmetal"])
        p.add(flat(box(0.15, 0.36, 0.15, at(x, 0.52, LEG_Z), bevel=0.0)), M["hazard"])
        for y in (0.43, 0.61):
            p.add(flat(box(0.154, 0.06, 0.154, at(x, y, LEG_Z), bevel=0.0)), M["dark"])
        beam(p, (x, 0.2, -0.22), (x, 1.45, LEG_Z - 0.05), 0.06, 0.06, M["steel"], 0.0)  # back strut
    p.add(flat(box(2 * LEG_X, 0.08, 0.08, at(0, 1.2, LEG_Z), bevel=0.0)), M["gunmetal"])
    rod(p, (-LEG_X, 0.3, LEG_Z), (LEG_X, 1.16, LEG_Z), 0.022, M["steel"], 6)
    rod(p, (LEG_X, 0.3, LEG_Z), (-LEG_X, 1.16, LEG_Z), 0.022, M["steel"], 6)


def frame(p):
    x, y, z = SCREEN
    w, h = SCREEN_W + 0.2, SCREEN_H + 0.2
    p.add(box(w, h, 0.16, at(x, y, 0.0), bevel=0.03), M["housing"])
    for s in (-1, 1):  # the rim the screen sits in
        p.add(flat(box(w, 0.09, 0.03, at(x, y + s * (SCREEN_H / 2 + 0.055), 0.095), bevel=0.0)), M["dark"])
        p.add(flat(box(0.09, SCREEN_H + 0.02, 0.03, at(x + s * (SCREEN_W / 2 + 0.055), y, 0.095), bevel=0.0)), M["dark"])
    p.add(flat(box(w + 0.06, 0.03, 0.24, at(x, TOP + 0.03, 0.09, rx=0.14), bevel=0.0)), M["gunmetal"])  # visor
    p.add(box(1.0, 0.02, 0.008, at(x - 0.6, y - SCREEN_H / 2 - 0.06, 0.112), bevel=0.0, segs=1), M["accent"])
    for k, m in enumerate((M["cyan"], M["amber"], M["rubber"])):  # service buttons under the screen
        p.add(box(0.04, 0.03, 0.012, at(x + 0.9 + k * 0.08, y - SCREEN_H / 2 - 0.06, 0.114), bevel=0.0, segs=1), m)
    for k in range(7):  # cooling ribs and the driver box on the back
        p.add(flat(box(0.04, SCREEN_H - 0.1, 0.05, at(-0.66 + k * 0.22, y, -0.1), bevel=0.0)), M["gunmetal"])
    p.add(flat(box(0.7, 0.4, 0.1, at(0, y - 0.25, -0.16), bevel=0.0)), M["paint"])
    for sx in (-1, 1):  # a marker light on each top corner
        p.add(box(0.07, 0.06, 0.07, at(sx * (w / 2 - 0.08), TOP + 0.03, -0.03), bevel=0.0, segs=1), M["amber"])
    rod(p, (w / 2 - 0.3, TOP, -0.05), (w / 2 - 0.3, TOP + 0.24, -0.05), 0.012, M["steel"], 6)


def service_box(p):
    x = LEG_X
    p.add(box(0.36, 0.46, 0.2, at(x, 1.0, 0.1), bevel=0.02), M["paint"])
    p.add(flat(box(0.28, 0.34, 0.012, at(x, 0.98, 0.204), bevel=0.0)), M["housing"])
    p.add(flat(box(0.38, 0.03, 0.22, at(x, 1.245, 0.1), bevel=0.0)), M["gunmetal"])
    p.add(box(0.05, 0.03, 0.012, at(x + 0.08, 1.1, 0.212), bevel=0.0, segs=1), M["amber"])
    p.add(box(0.03, 0.1, 0.02, at(x - 0.1, 0.98, 0.214), bevel=0.0, segs=1), M["steel"])
    rod(p, (x + 0.1, 1.26, 0.12), (x + 0.1, SCREEN[1] - SCREEN_H / 2 - 0.08, 0.04), 0.025, M["dark"], 6)


def body():
    p = Part()
    legs(p)
    frame(p)
    service_box(p)
    return p.build("sign_panel_body", 0.25, rays=12, scale=SCALE)


def build_all():
    return [body(), flat_screen("sign_panel_screen", SCREEN_W, SCREEN_H, SCREEN, 0.0)]
