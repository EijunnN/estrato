"""The construction bot: a chunky mini quadcopter the robotics tower (machines/roboport.py) sends out in swarms.
About 0.7 m across and 0.3 m tall: a titanium hull with an amber belly band, four ducted rotors on stub arms, four
feet, a cyan welding emitter under its belly between two prongs and tiny navigation lights (red on its left, green
on its right, a white strobe at the tail, a cyan visor and spine).

Authored at game size with the feet's bottom at y = 0, its center on the Y axis and the nose toward +Z. In
machines.glb it is two meshes: `constructor_bot_body` (everything static, lights included: it is instanced in
swarms, so it stays under 900 triangles) and `constructor_bot_rotor` (one rotor around its own origin, spinning
around Y: the game puts one at each of ROTORS). In items.glb it is one small mesh, `item_constructor_bot`,
everything merged and scaled down.
"""

import math

from common import decimate_to
from kit import M, Part, at, box, cyl, flat, lathe, mat

ROTORS = [(-0.22, 0.2, -0.22), (-0.22, 0.2, 0.22), (0.22, 0.2, -0.22), (0.22, 0.2, 0.22)]
DUCT_R = 0.125
TI = mat("#c6cdd5", rough=0.26, metal=0.92)
TI_DARK = mat("#59616a", rough=0.34, metal=0.85)
AMBER = mat("#ffae34", glow=0.45, rough=0.35, metal=0.1)
BLADE = mat("#1b1e22", rough=0.45, metal=0.3)
CYAN = mat("#4fe0ff", glow=2.0, rough=0.2)
RED = mat("#ff3a30", glow=2.6, rough=0.2)
GREEN = mat("#3dff6a", glow=2.6, rough=0.2)
STROBE = mat("#ffffff", glow=3.0, rough=0.2)


def frame(p):
    p.add(box(0.24, 0.13, 0.32, at(0, 0.155, 0), bevel=0.035), TI)  # hull
    p.add(box(0.19, 0.07, 0.23, at(0, 0.25, -0.015), bevel=0.022, taper=(0.72, 0.78)), TI)  # canopy
    p.add(box(0.248, 0.032, 0.328, at(0, 0.125, 0), bevel=0.0, segs=1), AMBER)  # belly band
    p.add(box(0.12, 0.012, 0.1, at(0, 0.287, -0.07), bevel=0.0, segs=1), TI_DARK)  # top vent
    for x, _, z in ROTORS:
        a = math.atan2(x, z)
        p.add(flat(box(0.055, 0.04, 0.2, at(x * 0.6, 0.17, z * 0.6, ry=a), bevel=0.0)), TI_DARK)  # arm
        p.add(cyl(0.04, 0.045, 0.075, at(x, 0.155, z), segs=6, bevel=0.0), TI_DARK)  # motor
        p.add(lathe([(DUCT_R - 0.022, 0.0), (DUCT_R, 0.0), (DUCT_R, 0.075), (DUCT_R - 0.022, 0.075), (DUCT_R - 0.022, 0.0)], at(x, 0.135, z), 10), TI)  # duct
        p.add(flat(box(0.035, 0.09, 0.035, at(x * 0.5, 0.045, z * 0.62), bevel=0.0)), TI_DARK)  # foot
    # the welding emitter under the belly, between two prongs
    p.add(cyl(0.035, 0.055, 0.05, at(0, 0.07, 0.03), segs=8, bevel=0.0), M["housing"])
    for s in (-1, 1):
        p.add(flat(box(0.022, 0.03, 0.13, at(s * 0.06, 0.1, 0.2), bevel=0.0)), TI_DARK)
        p.add(box(0.024, 0.032, 0.03, at(s * 0.06, 0.1, 0.27), bevel=0.0, segs=1), AMBER)


def lights(p):
    p.add(cyl(0.012, 0.03, 0.035, at(0, 0.03, 0.03), segs=8, bevel=0.0), CYAN)  # welding emitter
    p.add(box(0.15, 0.04, 0.012, at(0, 0.175, 0.162), bevel=0.0, segs=1), CYAN)  # visor
    p.add(box(0.03, 0.01, 0.14, at(0, 0.287, 0.03), bevel=0.0, segs=1), CYAN)  # spine
    for sx, m in ((1, RED), (-1, GREEN)):  # red on the bot's left (+X when it faces +Z)
        p.add(flat(box(0.03, 0.03, 0.03, at(sx * (0.22 + DUCT_R), 0.19, 0.22), bevel=0.0)), m)
    p.add(box(0.04, 0.03, 0.02, at(0, 0.19, -0.165), bevel=0.0, segs=1), STROBE)


def rotor(p, x=0.0, y=0.0, z=0.0):
    p.add(cyl(0.022, 0.016, 0.03, at(x, y + 0.005, z), segs=6, bevel=0.0), TI)
    for s in (0.0, math.pi):
        p.add(box(0.085, 0.006, 0.032, at(x + math.cos(s) * 0.052, y, z - math.sin(s) * 0.052, ry=s, rx=0.2 * (1 if s else -1)), bevel=0.0, segs=1), BLADE)
        p.add(box(0.014, 0.007, 0.033, at(x + math.cos(s) * 0.094, y, z - math.sin(s) * 0.094, ry=s), bevel=0.0, segs=1), AMBER)


def build_parts():
    body = Part()
    frame(body)
    lights(body)
    r = Part()
    rotor(r)
    return [body.build("constructor_bot_body", 0.06, rays=12), r.build("constructor_bot_rotor", 0)]


def build_item(k=0.5):
    """The bot as an item (in the inventory, on belts): the whole quadcopter with its rotors, `k` times its size."""
    p = Part()
    frame(p)
    lights(p)
    for x, y, z in ROTORS:
        rotor(p, x, y, z)
    return decimate_to(p.build("item_constructor_bot", 0.04, rays=12, scale=(k, k, k)), 1200, "item_constructor_bot")
