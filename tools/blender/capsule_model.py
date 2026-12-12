"""The crashed orbital capsule: an escape pod wreck, a world prop about 3.4 m across and 2.6 m tall. A gumdrop hull
of twelve facets on a scorched heat shield, tilted TILT back (its top toward -Z) and sunk into the ground on that
side (down to y = -0.8), so the +Z flank looks up at whoever walks to it. Dented off-white panels over a dark
pressure shell and its stringers, one panel torn open on the +X side, a hazard-striped frame ring above the shield, a
porthole, the black-box bay on the +Z flank, a power socket beside it and a short mast on the docking collar.

Authored at game size, origin at ground level in the middle (Y up), the tilt baked in. In machines.glb it is three
meshes: `capsule_body`; `capsule_hatch` (the black-box bay's door, authored around its own origin = its hinge
along X at the door's top edge: the game puts it at HATCH and swings it around X, 0 = closed, down to about -1.9 rad =
open, lifted like a canopy); `capsule_beacon` (the lens on the mast top, white so the game colors it, authored in
place at BEACON). SOCKET is the tip of the power socket, where the cable-like beam lands.
"""

import math
import random

from kit import M, Part, at, box, cyl, flat, frame, hull, lathe, mat
from mathutils import Vector

TILT = math.radians(18)  # the hull's axis leans back by this much (rotation -TILT around X)
BASE = at(0, -0.3, 0.35, rx=-TILT)  # the capsule's own frame: Y its axis, origin at the heat shield's rim plane
N = 12  # facets; facet k looks out at k * 30 degrees (0 = +Z)
RIM = 1.7  # the heat shield's radius
CONE = (1.6, 0.5, 0.75, 2.05)  # hull cone: radius and height at the foot, at the shoulder
SLOPE = math.atan2(CONE[0] - CONE[2], CONE[3] - CONE[1])  # the panels lean in by this much
ROWS = ((0.56, 1.27), (1.31, 2.01))  # the two courses of panels (heights along the axis)
BAY = (0.6, 0.56, 0.2)  # the black-box bay: width, height (along the slope), how far it stands out of the hull
DOOR = TILT + SLOPE  # the bay door leans back by this much when closed

SHIELD = mat("#231c18", rough=0.95)
CHAR = mat("#4a3a2e", rough=0.9)
HULL = mat("#d9d5c8", rough=0.55, metal=0.2)
SOOT = mat("#9b958a", rough=0.7, metal=0.15)
BURNT = mat("#4b4640", rough=0.8, metal=0.1)
SHELL = mat("#1a1c20", rough=0.6, metal=0.4)
RECORDER = mat("#ff6a1a", glow=0.12, rough=0.45, metal=0.1)
MARK_WHITE = mat("#efece2", rough=0.5)


def cone_r(y):
    r0, y0, r1, y1 = CONE
    return r0 + (r1 - r0) * (y - y0) / (y1 - y0)


def panel_frame(k, row, sink=0.0):
    """Frame of a hull panel: local X along the facet, Y up the slope, Z out of the hull."""
    y0, y1 = ROWS[row]
    ym = (y0 + y1) / 2
    return BASE @ at(ry=k * math.tau / N) @ at(0, ym, cone_r(ym) * math.cos(math.pi / N) - sink, rx=-SLOPE)


def panel_size(row, gap=0.035):
    y0, y1 = ROWS[row]
    w0, w1 = (2 * cone_r(y) * math.sin(math.pi / N) - gap for y in (y0, y1))
    return w0, (y1 - y0) / math.cos(SLOPE), w1 / w0


def _rod(p, a, b, r, material, segs=6):
    a, b = Vector(a), Vector(b)
    d = b - a
    perp = d.cross(Vector((0, 1, 0))) if abs(d.normalized().y) < 0.95 else Vector((1, 0, 0))
    p.add(cyl(r, r, d.length, frame((a + b) / 2, perp, d), segs=segs, bevel=0.0), material)


HATCH = (0.0, 1.332, 1.275)  # the bay door's hinge (game space), at the top edge of the bay's mouth
SOCKET = (0.571, 1.694, 0.742)  # tip of the power socket
BEACON = (0.26, 2.46, -0.208)  # the beacon lens' base, on the mast top
MAST = BASE @ Vector((0.26, 2.42, 0.2))  # the mast's foot on the docking collar
for _name, _point, _where in (("HATCH", HATCH, panel_frame(0, 0) @ Vector((0, BAY[1] / 2, BAY[2] + 0.02))), ("SOCKET", SOCKET, panel_frame(1, 1) @ Vector((0, 0, 0.24))),
                              ("BEACON", BEACON, Vector((MAST.x, 2.46, MAST.z)))):
    assert (Vector(_point) - _where).length < 2e-3, f"{_name} moved off the hull: {tuple(round(c, 3) for c in _where)}"


def shield(p):
    spin = BASE @ at(ry=math.pi / N)  # corners between the facets
    p.add(lathe([(0.0, -0.36), (0.7, -0.3), (1.3, -0.1), (1.66, 0.18), (RIM, 0.3)], spin, N), SHIELD)
    p.add(lathe([(0.9, -0.235), (1.2, -0.13)], spin, N), CHAR)  # a course of charred tiles
    # the frame ring above the shield, a hazard block on every other facet
    p.add(flat(lathe([(RIM, 0.3), (RIM - 0.02, 0.52), (CONE[0] - 0.06, 0.54)], spin, N)), M["dark"])
    w = 2 * RIM * math.sin(math.pi / N)
    for k in range(N):
        f = BASE @ at(ry=k * math.tau / N) @ at(0, 0.41, (RIM - 0.01) * math.cos(math.pi / N) + 0.004, rx=-0.09)
        p.add(flat(box(w / 2 - 0.02, 0.17, 0.02, f @ at(w / 4, 0, 0), bevel=0.0)), M["hazard"])


def hull_panels(p, rng):
    spin = BASE @ at(ry=math.pi / N)
    r0, y0, r1, y1 = CONE
    p.add(flat(lathe([(r0 - 0.06, y0), (r1 - 0.05, y1)], spin, N)), SHELL)  # the pressure shell under the panels
    for k in range(N):  # stringers between the facets
        a = (k + 0.5) * math.tau / N
        foot = BASE @ Vector((math.sin(a) * (r0 - 0.03), y0, math.cos(a) * (r0 - 0.03)))
        _rod(p, foot, BASE @ Vector((math.sin(a) * (r1 - 0.02), y1, math.cos(a) * (r1 - 0.02))), 0.035, M["gunmetal"])
    for row in (0, 1):
        w, length, taper = panel_size(row)
        for k in range(N):
            if (k, row) in ((0, 0), (2, 0)):  # the black-box bay and the torn panel
                continue
            dent = at(0, 0, 0, rx=rng.uniform(-0.05, 0.05), ry=rng.uniform(-0.04, 0.04), rz=rng.uniform(-0.015, 0.015))
            m = rng.choice((HULL, HULL, SOOT, SOOT, BURNT)) if 4 <= k <= 8 else rng.choice((HULL, HULL, HULL, HULL, SOOT))
            f = panel_frame(k, row, rng.uniform(0.0, 0.05)) @ dent
            p.add(flat(box(w, length, 0.035, f, bevel=0.0, taper=(taper, 1.0))), m)
            if m is HULL and rng.random() < 0.6:  # a soot streak up the panel
                p.add(box(rng.uniform(0.05, 0.12), length * rng.uniform(0.5, 0.9), 0.006, f @ at(rng.uniform(-0.12, 0.12), -length * 0.08, 0.019), bevel=0.0, segs=1), BURNT)
    # the torn panel: two shards still hanging on, peeled outward, a rib and a loose cable across the hole
    w, length, taper = panel_size(0)
    f = panel_frame(2, 0)
    p.add(hull([(-w / 2, -length / 2, 0), (-w / 2, length / 2, 0), (-0.02, length / 2, 0.02), (-0.22, 0.0, 0.1), (-0.05, -length / 2, 0.16),
                (-w / 2, -length / 2, 0.03), (-w / 2, length / 2, 0.03)], f), HULL)
    p.add(hull([(w * taper / 2, length / 2, 0), (0.12, length / 2, 0), (0.34, 0.05, 0.22), (w / 2 - 0.02, -0.02, 0.05), (w * taper / 2, length / 2, 0.03)], f), SOOT)
    p.add(flat(box(w - 0.1, 0.05, 0.05, f @ at(0, 0.02, -0.06), bevel=0.0)), M["steel"])
    p.add(flat(box(0.3, 0.26, 0.1, f @ at(0.02, -0.14, -0.08), bevel=0.0)), M["housing"])
    p.add(box(0.2, 0.03, 0.02, f @ at(0.02, -0.1, -0.025), bevel=0.0, segs=1), M["amber"])
    _rod(p, f @ Vector((0.1, 0.25, -0.05)), f @ Vector((0.18, -0.38, 0.14)), 0.016, M["rubber"])


def collar(p):
    spin = BASE @ at(ry=math.pi / N)
    r, y = CONE[2], CONE[3]
    p.add(flat(lathe([(r + 0.02, y - 0.04), (r, y + 0.25), (r - 0.2, y + 0.33)], spin, N)), M["gunmetal"])
    p.add(lathe([(r - 0.2, y + 0.33), (r - 0.2, y + 0.45), (r - 0.32, y + 0.45)], spin, N), M["steel"])
    p.add(cyl(r - 0.32, r - 0.32, 0.03, BASE @ at(0, y + 0.42, 0), segs=N, bevel=0.0), SHELL)
    # the mast (straight up, whatever the hull's tilt), its stay and a snapped whip aerial
    _rod(p, MAST - Vector((0, 0.12, 0)), Vector((BEACON[0], BEACON[1] - 0.03, BEACON[2])), 0.03, M["steel"])
    p.add(cyl(0.075, 0.075, 0.03, at(BEACON[0], BEACON[1] - 0.015, BEACON[2]), segs=8, bevel=0.0), M["gunmetal"])
    _rod(p, Vector((BEACON[0], BEACON[1] - 0.15, BEACON[2])), BASE @ Vector((0.0, 2.44, -0.2)), 0.012, M["steel"], 5)
    whip = BASE @ Vector((-0.3, 2.4, -0.1))
    _rod(p, whip, whip + Vector((-0.05, 0.3, -0.04)), 0.012, M["steel"], 5)
    _rod(p, whip + Vector((-0.05, 0.3, -0.04)), whip + Vector((-0.36, 0.2, -0.2)), 0.01, M["steel"], 5)


def fittings(p):
    """The porthole over the bay, the black-box bay (an open housing standing out of the +Z flank) and the socket."""
    f = panel_frame(0, 1)
    p.add(cyl(0.2, 0.2, 0.05, f @ at(0, 0.02, 0.02, rx=math.pi / 2), segs=10, bevel=0.0), M["gunmetal"])
    p.add(cyl(0.15, 0.15, 0.02, f @ at(0, 0.02, 0.04, rx=math.pi / 2), segs=10, bevel=0.0), M["visor"])
    f = panel_frame(0, 0)
    w, h, d = BAY
    pw, pl, pt = panel_size(0)
    p.add(flat(box(pw, pl, 0.03, f @ at(0, 0, -0.01), bevel=0.0, taper=(pt, 1.0))), SOOT)  # the hull behind the bay
    p.add(box(w - 0.04, h - 0.04, 0.02, f @ at(0, 0, 0.02), bevel=0.0, segs=1), SHELL)
    for s in (-1, 1):
        p.add(flat(box(0.035, h, d, f @ at(s * (w / 2 - 0.0175), 0, d / 2), bevel=0.0)), M["gunmetal"])
        p.add(flat(box(w - 0.07, 0.035, d, f @ at(0, s * (h / 2 - 0.0175), d / 2), bevel=0.0)), M["hazard"] if s < 0 else M["gunmetal"])
    for k in range(5):  # hazard stripe below the bay
        p.add(box(0.118, 0.07, 0.012, f @ at(-0.236 + k * 0.118, -h / 2 - 0.06, 0.012), bevel=0.0, segs=1), M["hazard"] if k % 2 == 0 else M["dark"])
    # the flight recorder in its cradle
    p.add(flat(box(0.36, 0.26, 0.13, f @ at(0, -0.04, 0.095), bevel=0.0)), RECORDER)
    p.add(box(0.365, 0.05, 0.135, f @ at(0, -0.04, 0.095), bevel=0.0, segs=1), MARK_WHITE)
    p.add(flat(box(0.16, 0.025, 0.03, f @ at(0, 0.12, 0.15), bevel=0.0)), M["steel"])  # its handle
    p.add(box(0.05, 0.03, 0.012, f @ at(0.12, 0.05, 0.164), bevel=0.0, segs=1), M["cyan"])
    for s in (-1, 1):  # hinge knuckles
        p.add(flat(box(0.07, 0.05, 0.05, f @ at(s * 0.2, h / 2 + 0.01, d), bevel=0.0)), M["steel"])
    # the power socket on the next facet's upper panel
    f = panel_frame(1, 1)
    p.add(flat(box(0.26, 0.26, 0.06, f @ at(0, 0, 0.03), bevel=0.0)), M["gunmetal"])
    for k in range(2):
        p.add(cyl(0.085, 0.07, 0.045, f @ at(0, 0, 0.085 + k * 0.06, rx=math.pi / 2), segs=10, bevel=0.0), M["ceramic"])
    p.add(cyl(0.035, 0.035, 0.18, f @ at(0, 0, 0.13, rx=math.pi / 2), segs=8, bevel=0.0), M["steel"])
    p.add(cyl(0.05, 0.03, 0.05, f @ at(0, 0, 0.215, rx=math.pi / 2), segs=8, bevel=0.0), M["copper"])
    p.add(box(0.2, 0.03, 0.012, f @ at(0, -0.17, 0.024), bevel=0.0, segs=1), M["amber"])



def hatch():
    """Around its own origin (the hinge along X, at its top edge): the bay door, leaning back by DOOR as the flank does."""
    w, h, _ = BAY
    f = at(rx=-DOOR)  # local -Y down the door, +Z out of it
    p = Part()
    p.add(box(w + 0.04, h + 0.03, 0.035, f @ at(0, -h / 2 - 0.005, 0), bevel=0.012), HULL)
    for k in range(5):
        p.add(box(0.118, 0.07, 0.008, f @ at(-0.236 + k * 0.118, -h + 0.07, 0.02), bevel=0.0, segs=1), M["hazard"] if k % 2 == 0 else M["dark"])
    p.add(box(0.2, 0.1, 0.01, f @ at(-0.14, -0.16, 0.02), bevel=0.0, segs=1), M["visor"])  # inspection window
    p.add(flat(box(0.16, 0.035, 0.045, f @ at(0.14, -h + 0.2, 0.035), bevel=0.0)), M["steel"])  # handle
    p.add(cyl(0.022, 0.022, 0.3, f @ at(0, 0, -0.005, rz=math.pi / 2), segs=6, bevel=0.0), M["steel"])  # hinge pin
    return p.build("capsule_hatch", 0.04, rays=8)


def beacon():
    p = Part()
    p.add(lathe([(0.065, 0.0), (0.065, 0.05), (0.048, 0.11), (0.0, 0.14)], at(*BEACON), 10, cap=True), M["white"])
    return p.build("capsule_beacon", 0)


def body():
    p = Part()
    shield(p)
    hull_panels(p, random.Random(18))
    collar(p)
    fittings(p)
    return p.build("capsule_body", 0.1, rays=12)


def build_parts():
    return [body(), hatch(), beacon()]
