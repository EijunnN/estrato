"""The electric train: an articulated locomotive and armored cargo wagons riding on two-axle bogies.

Authored at game size with y = 0 at the rail head top, centered on the track, the nose toward +Z. In machines.glb it is
six meshes the game puts together: `train_loco` (the locomotive body without bogies), `train_loco_lights` (its emissive
parts: headlights and light bar at the front, cyan side strips and pantograph core, red tail lights at the rear),
`train_wagon` (the cargo car body without bogies), `train_wagon_fill` (the cyan cargo gauge on both sides of the
container, z from FILL_Z0 to FILL_Z1: the game scales it along z from its rear end by the load fraction) and
`train_bogie` (one bogie, origin at its center on the rail top; two per car at LOCO_BOGIES / WAGON_BOGIES, turned
with the track). In items.glb it is `item_train`: the locomotive on its bogies, merged and scaled down.
"""

import math

from mathutils import Vector

from common import decimate_to
from kit import M, Part, at, box, cyl, frame, hull, lathe, mat

GAUGE = 1.5  # between rail centers: wheels at x = ±0.75
WHEEL_R = 0.42
AXLES = (-0.9, 0.9)  # axle z in the bogie
LOCO_LEN = 7.2
LOCO_COUPLER = 3.75  # coupler face, ±z
WAGON_LEN = 6.8
WAGON_COUPLER = 3.65
LOCO_BOGIES = (-2.25, 2.25)
WAGON_BOGIES = (-2.2, 2.2)
COUPLER_Y = 1.0
FILL_Y = 1.9  # cargo gauge center height
FILL_Z0, FILL_Z1 = -2.9, 2.9
FILL_X = 1.37

TI = mat("#c6cdd5", rough=0.26, metal=0.92)
TI_DARK = mat("#59616a", rough=0.34, metal=0.85)
ORANGE = mat("#ff8a2a", glow=0.25, rough=0.4, metal=0.2)
CYAN = mat("#4fe0ff", glow=1.8, rough=0.2)
CORE = mat("#7ff0ff", glow=2.0, rough=0.15)
CORE_WINDOW = mat("#2fc8ff", glow=1.4, rough=0.15)
HEAD = mat("#fff1d6", glow=3.6, rough=0.2)
RED = mat("#ff3a30", glow=2.6, rough=0.2)
GLASS = mat("#0b1218", glow=0.04, rough=0.06, metal=0.7)
WALL = mat("#d8d3c6", rough=0.5, metal=0.15)  # container: industrial off-white like the machines
UP = Vector((0, 1, 0))


def rod(p, a, b, r, material, segs=8):
    a, b = Vector(a), Vector(b)
    d = b - a
    perp = d.cross(UP) if abs(d.normalized().dot(UP)) < 0.95 else Vector((1, 0, 0))
    p.add(cyl(r, r, d.length, frame((a + b) / 2, perp, d), segs=segs, bevel=0.0), material)


def slab(y0, z0, y1, z1, x=0.0, out=0.0):
    """Frame on the facet through (y0, z0)-(y1, z1) of the YZ profile: local Y along it, local Z out of it (toward +Z)."""
    d = Vector((0, y1 - y0, z1 - z0))
    m = frame((x, (y0 + y1) / 2, (z0 + z1) / 2), (1, 0, 0), d)
    n = Vector((1, 0, 0)).cross(d.normalized())
    m.translation += n * out
    return m, d.length


# ---------------------------------------------------------------- locomotive

B = 1.35  # half width
LOW = 1.32  # bottom of the body shell (the underframe is below)
NOSE = [(LOW, 3.58), (2.0, 3.58), (2.3, 3.41), (3.25, 2.62), (3.5, 2.3)]  # (y, z) of the nose's center line
SIDE_TOP = 3.05
ROOF = 3.5


def loco_shell(p):
    pts = []
    for s in (-1, 1):
        pts += [(s * B, LOW, -3.55), (s * B, SIDE_TOP, -3.55), (s * 1.02, ROOF, -3.32)]
        for y, z in NOSE:
            if y <= SIDE_TOP:
                pts += [(s * 1.02, y, z), (s * B, y, z - 0.3)]
            else:
                pts += [(s * 0.9, y, z)]
        pts += [(s * B, SIDE_TOP, NOSE[2][1] - 0.3 - (SIDE_TOP - 2.3) * 0.83), (s * 1.02, ROOF, 2.05)]
    p.add(hull(pts, at(), bevel=0.035), TI)


def underframe(p, half, end, coupler, lo=False):
    """Frame, end beams with hazard chevrons, buffers and couplers (both ends) for a car of half length `end`."""
    p.add(box(2.5, 0.3, 2 * end - 0.1, at(0, 1.16, 0), bevel=0.02), M["gunmetal"])
    for sx in (-1, 1):
        p.add(box(0.12, 0.36, 2 * end - 0.2, at(sx * (half - 0.08), 1.13, 0), bevel=0.012), TI_DARK)
    for sz in (-1, 1):
        z = sz * end
        p.add(box(2.6, 0.42, 0.16, at(0, 1.1, z - sz * 0.08), bevel=0.015), M["gunmetal"])
        for k in range(0 if lo else 8):
            x = -1.05 + k * 0.3
            m = M["hazard"] if k % 2 == 0 else M["dark"]
            p.add(box(0.3, 0.2, 0.012, at(x, 1.17, z + sz * 0.004, rz=0.5), bevel=0.0, segs=1), m)
        # coupler: shank and knuckle head, its face at ±coupler
        p.add(cyl(0.07, 0.07, coupler - end + 0.05, at(0, COUPLER_Y, sz * (end + (coupler - end) / 2 - 0.05), rx=math.pi / 2), segs=10), M["steel"])
        p.add(box(0.32, 0.24, 0.1, at(0, COUPLER_Y, sz * (coupler - 0.05)), bevel=0.02), M["dark"])
        p.add(box(0.12, 0.08, 0.04, at(0.08, COUPLER_Y + 0.05, sz * (coupler - 0.02)), bevel=0.006), ORANGE)
        for sx in (-1, 1):  # buffers just shy of the coupler face
            bx = sx * 0.85
            p.add(cyl(0.08, 0.08, coupler - end - 0.06, at(bx, 1.1, sz * (end + (coupler - end - 0.06) / 2), rx=math.pi / 2), segs=10), M["steel"])
            p.add(cyl(0.17, 0.17, 0.04, at(bx, 1.1, sz * (coupler - 0.07), rx=math.pi / 2), segs=14 if not lo else 8, bevel=0.008), M["gunmetal"])


def loco_sides(p, lo=False):
    for s in (-1, 1):
        x = s * (B + 0.012)
        p.add(box(0.03, 0.3, 6.6, at(x, LOW + 0.15, -0.28), bevel=0.008), TI_DARK)  # lower armor strip
        p.add(box(0.03, 0.09, 6.6, at(x, LOW + 0.36, -0.28), bevel=0.004, segs=1), ORANGE)  # orange band
        p.add(box(0.02, 0.05, 6.2, at(s * (B + 0.006), 2.98, -0.45), bevel=0.0, segs=1), M["dark"])  # track of the cyan strip
        for z in (() if lo else (-2.45, -0.95, 0.95, 1.95)):  # panel lines
            p.add(box(0.012, 1.15, 0.016, at(s * (B + 0.004), 2.3, z), bevel=0.0, segs=1), M["dark"])
        # louvered vents
        for z0, z1 in ((-2.25, -1.15), (1.15, 1.75)):
            zc, zl = (z0 + z1) / 2, z1 - z0
            p.add(box(0.03, 0.62, zl + 0.08, at(s * (B + 0.008), 2.25, zc), bevel=0.006), M["gunmetal"])
            p.add(box(0.03, 0.54, zl, at(s * (B + 0.014), 2.25, zc), bevel=0.0, segs=1), M["dark"])
            for k in range(0 if lo else 7):
                p.add(box(0.05, 0.03, zl - 0.04, at(s * (B + 0.02), 2.02 + k * 0.075, zc, rz=s * 0.5), bevel=0.0, segs=1), TI_DARK)
        # energy core window between the vents: glass in a heavy frame (the glow inside is in train_loco_lights)
        p.add(box(0.04, 0.7, 2.0, at(s * (B + 0.01), 2.25, 0.0), bevel=0.012), M["gunmetal"])
        p.add(box(0.02, 0.56, 1.86, at(s * (B + 0.028), 2.25, 0.0), bevel=0.0, segs=1), GLASS)
        for z in (-0.47, 0.0, 0.47):
            p.add(box(0.03, 0.56, 0.05, at(s * (B + 0.036), 2.25, z), bevel=0.0, segs=1), M["gunmetal"])
        # front cab: door, side window, handrails and steps
        p.add(box(0.016, 1.55, 0.62, at(s * (B + 0.006), 2.2, 1.62), bevel=0.004), M["dark"])
        p.add(box(0.02, 1.47, 0.54, at(s * (B + 0.012), 2.2, 1.62), bevel=0.004), TI)
        p.add(box(0.02, 0.38, 0.36, at(s * (B + 0.02), 2.6, 1.62), bevel=0.0, segs=1), GLASS)
        p.add(box(0.03, 0.5, 0.62, at(s * (B + 0.01), 2.72, 2.42), bevel=0.008), M["gunmetal"])
        p.add(box(0.02, 0.42, 0.54, at(s * (B + 0.025), 2.72, 2.42), bevel=0.0, segs=1), GLASS)
        # rear cab door and window
        p.add(box(0.016, 1.55, 0.62, at(s * (B + 0.006), 2.2, -3.0), bevel=0.004), M["dark"])
        p.add(box(0.02, 1.47, 0.54, at(s * (B + 0.012), 2.2, -3.0), bevel=0.004), TI)
        p.add(box(0.02, 0.38, 0.36, at(s * (B + 0.02), 2.6, -3.0), bevel=0.0, segs=1), GLASS)
        for z in (1.2, 2.04, -2.62, -3.38):
            rod(p, (s * (B + 0.09), 1.55, z), (s * (B + 0.09), 2.85, z), 0.022, M["steel"], 6 if lo else 8)
            for y in (1.6, 2.8):
                rod(p, (s * B, y, z), (s * (B + 0.09), y, z), 0.016, M["steel"], 6)
        for zc in (1.62, -3.0):
            for y, dx in ((0.92, 0.0), (0.62, 0.0)):
                p.add(box(0.18, 0.03, 0.5, at(s * (B - 0.05 + dx), y, zc), bevel=0.006), M["steel"])
            for zz in (zc - 0.27, zc + 0.27):
                p.add(box(0.04, 0.5, 0.03, at(s * (B - 0.05), 0.82, zz), bevel=0.005), TI_DARK)


def loco_nose(p, lo=False):
    # windshield: glass on the raked facet, a center mullion, a wiper
    (y0, z0), (y1, z1) = NOSE[2], NOSE[3]
    m, length = slab(y0, z0, y1, z1, out=0.012)
    p.add(box(1.84, length - 0.2, 0.03, m, bevel=0.01), M["gunmetal"])
    m2, _ = slab(y0, z0, y1, z1, out=0.028)
    p.add(box(1.74, length - 0.3, 0.012, m2, bevel=0.0, segs=1), GLASS)
    p.add(box(0.05, length - 0.3, 0.02, m2, bevel=0.0, segs=1), M["gunmetal"])
    p.add(box(0.02, 0.5, 0.012, m2 @ at(0.45, -0.1, 0.012, rz=0.5), bevel=0.0, segs=1), M["dark"])
    # brow above the glass (the light bar sits on it), sun visor ribs
    (y2, z2) = NOSE[4]
    mb, lb = slab(y1, z1, y2, z2, out=0.01)
    p.add(box(1.9, lb - 0.04, 0.03, mb, bevel=0.008), M["gunmetal"])
    # lower nose: orange armor plate, headlight housings, hazard chevrons, number plate
    p.add(box(2.06, 0.66, 0.03, at(0, 1.66, 3.59), bevel=0.01), ORANGE)
    for sx in (-1, 1):
        p.add(box(0.46, 0.28, 0.05, at(sx * 0.66, 1.82, 3.6), bevel=0.014), M["dark"])
    hm, hl = slab(2.0, 3.58, 2.3, 3.41, out=0.008)
    p.add(box(2.0, hl - 0.04, 0.02, hm, bevel=0.0, segs=1), M["gunmetal"])
    for k in range(0 if lo else 6):
        x = -0.75 + k * 0.3
        m = M["hazard"] if k % 2 == 0 else M["dark"]
        p.add(box(0.14, hl - 0.08, 0.012, hm @ at(x, 0, 0.012, rz=0.35), bevel=0.0, segs=1), m)
    p.add(box(0.42, 0.14, 0.02, at(0, 1.5, 3.61), bevel=0.004), M["paint"])
    p.add(box(0.36, 0.03, 0.01, at(0, 1.5, 3.622), bevel=0.0, segs=1), M["dark"])
    # rear face: two small windows, tail light housings, a ladder
    for sx in (-1, 1):
        p.add(box(0.62, 0.48, 0.04, at(sx * 0.52, 2.72, -3.565), bevel=0.01), M["gunmetal"])
        p.add(box(0.54, 0.4, 0.02, at(sx * 0.52, 2.72, -3.59), bevel=0.0, segs=1), GLASS)
        p.add(box(0.26, 0.16, 0.05, at(sx * 0.9, 1.72, -3.57), bevel=0.01), M["dark"])
    p.add(box(2.4, 0.24, 0.03, at(0, 1.45, -3.565), bevel=0.008), ORANGE)
    for y in (() if lo else (1.75, 2.0, 2.25)):
        rod(p, (-0.18, y, -3.62), (0.18, y, -3.62), 0.016, M["steel"], 6)


def roof(p, lo=False):
    p.add(box(1.9, 0.05, 5.4, at(0, ROOF + 0.02, -0.55), bevel=0.01), M["gunmetal"])
    for x in (-0.75, 0.75):  # walkway grating strips
        p.add(box(0.3, 0.02, 5.0, at(x, ROOF + 0.055, -0.55), bevel=0.0, segs=1), TI_DARK)
    # energy core: a hexagonal canister along Z on insulated saddles, TI end caps, cyan rings (lights mesh)
    zc = 0.75
    p.add(cyl(0.3, 0.3, 1.5, at(0, ROOF + 0.38, zc, rx=math.pi / 2), segs=6, bevel=0.02), M["housing"])
    for z in (zc - 0.78, zc + 0.78):
        p.add(cyl(0.24, 0.24, 0.08, at(0, ROOF + 0.38, z, rx=math.pi / 2), segs=12, bevel=0.01), TI)
    for z in (zc - 0.5, zc + 0.5):
        p.add(box(0.5, 0.14, 0.14, at(0, ROOF + 0.12, z), bevel=0.01), TI_DARK)
        for x in (-0.24, 0.24):
            for k in range(3):
                p.add(cyl(0.06, 0.06, 0.025, at(x, ROOF + 0.06 + k * 0.045, z), segs=10, bevel=0.004), M["ceramic"])
    # roof insulators and the bus bar to the pantograph
    for z in (-0.55, -0.15):
        for k in range(3):
            p.add(cyl(0.07, 0.07, 0.03, at(0, ROOF + 0.08 + k * 0.05, z), segs=12, bevel=0.005), M["ceramic"])
    rod(p, (0, ROOF + 0.24, -0.6), (0, ROOF + 0.24, zc - 0.82), 0.025, M["copper"], 6)
    rod(p, (0, ROOF + 0.24, -0.6), (0, ROOF + 0.24, -1.2), 0.025, M["copper"], 6)
    # folded diamond pantograph: base frame on four insulators, two flattened diamonds, the pan head across
    zp, half = -1.9, 0.75
    for x in (-0.5, 0.5):
        for z in (zp - 0.6, zp + 0.6):
            p.add(cyl(0.06, 0.06, 0.16, at(x, ROOF + 0.13, z), segs=10, bevel=0.004), M["ceramic"])
    p.add(box(1.16, 0.06, 1.36, at(0, ROOF + 0.24, zp), bevel=0.01), TI_DARK)
    p.add(box(1.0, 0.03, 1.2, at(0, ROOF + 0.275, zp), bevel=0.0, segs=1), M["dark"])
    top = ROOF + 0.48
    for x in (-0.42, 0.42):
        a, b, c = (x, ROOF + 0.3, zp - half), (x, top, zp), (x, ROOF + 0.3, zp + half)
        rod(p, a, b, 0.024, M["steel"], 6)
        rod(p, b, c, 0.024, M["steel"], 6)
        rod(p, (x, ROOF + 0.3, zp - half * 0.5), (x, top - 0.02, zp + half * 0.55), 0.016, M["steel"], 6)
        rod(p, (x, ROOF + 0.3, zp + half * 0.5), (x, top - 0.02, zp - half * 0.55), 0.016, M["steel"], 6)
    rod(p, (-0.42, top, zp), (0.42, top, zp), 0.02, M["steel"], 6)
    p.add(cyl(0.07, 0.07, 0.2, at(0, ROOF + 0.32, zp, rz=math.pi / 2), segs=10), M["gunmetal"])  # spring drum
    for z in (zp - 0.09, zp + 0.09):  # the pan head: two carbon strips with bent horns
        p.add(box(1.2, 0.04, 0.06, at(0, top + 0.06, z), bevel=0.008), M["dark"])
        for sx in (-1, 1):
            rod(p, (sx * 0.6, top + 0.06, z), (sx * 0.82, top - 0.04, z), 0.018, M["steel"], 6)
    for x in (-0.3, 0.3):
        rod(p, (x, top, zp), (x, top + 0.06, zp), 0.02, M["steel"], 6)
    # horns, antenna, roof hatch
    p.add(box(0.6, 0.12, 0.5, at(0, ROOF + 0.1, 1.95), bevel=0.02), M["gunmetal"])
    for sx in (-1, 1):
        p.add(cyl(0.05, 0.08, 0.22, at(sx * 0.18, ROOF + 0.2, 1.98, rx=-math.pi / 2), segs=10), M["steel"])
    p.add(cyl(0.012, 0.006, 0.4, at(0.6, ROOF + 0.25, -3.0), segs=6), M["steel"])
    p.add(box(0.7, 0.06, 0.7, at(0, ROOF + 0.06, -3.0), bevel=0.012), TI_DARK)


def equipment(p, lo=False):
    """Battery and transformer boxes slung under the frame between the bogies."""
    p.add(box(2.1, 0.42, 2.0, at(0, 0.8, 0), bevel=0.03), M["housing"])
    for sx in (-1, 1):
        for k in range(0 if lo else 5):
            p.add(box(0.02, 0.3, 0.06, at(sx * 1.055, 0.8, -0.6 + k * 0.3), bevel=0.0, segs=1), M["dark"])
        p.add(box(0.02, 0.06, 1.9, at(sx * 1.058, 0.98, 0), bevel=0.0, segs=1), ORANGE)


def loco(p, lo=False):
    loco_shell(p)
    underframe(p, B, 3.6, LOCO_COUPLER, lo)
    loco_sides(p, lo)
    loco_nose(p, lo)
    roof(p, lo)
    equipment(p, lo)


def loco_lights(p):
    for sx in (-1, 1):  # headlights in their housings, red tail lights at the back
        p.add(box(0.36, 0.17, 0.02, at(sx * 0.66, 1.82, 3.632), bevel=0.0, segs=1), HEAD)
        p.add(box(0.2, 0.1, 0.02, at(sx * 0.9, 1.72, -3.6), bevel=0.0, segs=1), RED)
        p.add(box(0.012, 0.03, 6.16, at(sx * (B + 0.018), 2.98, -0.45), bevel=0.0, segs=1), CYAN)  # side strips
        p.add(box(0.01, 0.42, 1.8, at(sx * (B + 0.043), 2.25, 0.0), bevel=0.0, segs=1), CORE_WINDOW)  # the core seen through the window
        p.add(box(0.012, 0.025, 6.2, at(sx * (B + 0.03), LOW + 0.36, -0.28), bevel=0.0, segs=1), mat("#4fe0ff", glow=1.5, rough=0.2))
    (y1, z1), (y2, z2) = NOSE[3], NOSE[4]
    mb, _ = slab(y1, z1, y2, z2, out=0.03)
    p.add(box(1.6, 0.06, 0.02, mb, bevel=0.0, segs=1), HEAD)  # light bar on the brow
    zc = 0.75
    for z in (zc - 0.45, zc, zc + 0.45):
        p.add(cyl(0.305, 0.305, 0.08, at(0, ROOF + 0.38, z, rx=math.pi / 2), segs=6, bevel=0.0), CORE)
    p.add(cyl(0.05, 0.05, 0.21, at(0, ROOF + 0.32, -1.9, rz=math.pi / 2), segs=10), CORE)  # pantograph core


# ---------------------------------------------------------------- wagon

WH = 1.3  # container half width
CT, CB = 3.1, 1.42  # container top / bottom
CZ = 3.05  # container half length


def wagon(p, lo=False):
    underframe(p, B, 3.4, WAGON_COUPLER, lo)
    p.add(box(2.66, 0.06, 6.7, at(0, 1.35, 0), bevel=0.012), TI_DARK)  # deck
    for sx in (-1, 1):  # orange sole bars and hazard stripes along the deck edge
        p.add(box(0.04, 0.12, 6.4, at(sx * 1.335, 1.24, 0), bevel=0.006), ORANGE)
    for sz in (-1, 1):
        for k in range(0 if lo else 8):
            x = -1.05 + k * 0.3
            m = M["hazard"] if k % 2 == 0 else M["dark"]
            p.add(box(0.3, 0.008, 0.22, at(x, 1.384, sz * 3.25, ry=0.5), bevel=0.0, segs=1), m)
    # the container: off-white walls, gunmetal corner posts and rails, steel ribs, armored lower corners
    p.add(box(2 * WH, CT - CB, 2 * CZ, at(0, (CT + CB) / 2, 0), bevel=0.02), WALL)
    for sx in (-1, 1):
        for sz in (-1, 1):
            p.add(box(0.14, CT - CB + 0.04, 0.14, at(sx * (WH - 0.05), (CT + CB) / 2, sz * (CZ - 0.05)), bevel=0.012), M["gunmetal"])
            # twistlock clamps and tie-down straps at each corner
            p.add(box(0.22, 0.1, 0.22, at(sx * (WH - 0.06), CB - 0.02, sz * (CZ - 0.06)), bevel=0.01), M["dark"])
            p.add(box(0.06, 0.06, 0.1, at(sx * (WH + 0.04), CB + 0.02, sz * (CZ - 0.06)), bevel=0.008), ORANGE)
        for y in (CB + 0.04, CT - 0.04):
            p.add(box(0.06, 0.1, 2 * CZ, at(sx * (WH + 0.01), y, 0), bevel=0.01), M["gunmetal"])
        p.add(box(0.06, 0.1, 2 * WH, at(0, CT - 0.04, sx * (CZ + 0.01), ry=math.pi / 2), bevel=0.01), M["gunmetal"])  # end top rails
        # armored lower skirt plate
        p.add(box(0.05, 0.22, 2 * CZ - 0.3, at(sx * (WH + 0.02), CB + 0.2, 0), bevel=0.01), TI_DARK)
        # ribs, broken around the cargo gauge track
        n = 13
        for k in range(n):
            z = -CZ + 0.3 + k * (2 * CZ - 0.6) / (n - 1)
            for y0, y1 in ((CB + 0.31, FILL_Y - 0.12), (FILL_Y + 0.12, CT - 0.1)):
                p.add(box(0.05, y1 - y0, 0.08, at(sx * (WH + 0.015), (y0 + y1) / 2, z), bevel=0.0, segs=1), M["steel"])
        # the dark recessed track for the cyan gauge bar (train_wagon_fill) and its end caps
        p.add(box(0.05, 0.2, FILL_Z1 - FILL_Z0 + 0.14, at(sx * (WH + 0.02), FILL_Y, 0), bevel=0.006), M["gunmetal"])
        p.add(box(0.02, 0.15, FILL_Z1 - FILL_Z0 + 0.04, at(sx * (WH + 0.04), FILL_Y, 0), bevel=0.0, segs=1), M["glossy"])
        for z in (FILL_Z0 - 0.06, FILL_Z1 + 0.06):
            p.add(box(0.06, 0.2, 0.04, at(sx * (WH + 0.05), FILL_Y, z), bevel=0.006), M["steel"])
        # tie-down straps over the container sides
        for z in (-1.6, 1.6):
            p.add(box(0.02, CT - CB - 0.3, 0.1, at(sx * (WH + 0.045), (CT + CB) / 2 + 0.05, z), bevel=0.0, segs=1), ORANGE)
            p.add(box(0.12, 0.12, 0.16, at(sx * (WH + 0.05), CB + 0.08, z), bevel=0.01), M["steel"])
    # roof ribs and a hazard panel on top
    for k in range(0 if lo else 7):
        p.add(box(2 * WH - 0.2, 0.04, 0.08, at(0, CT + 0.02, -2.4 + k * 0.8), bevel=0.006), M["steel"])
    # rear end: two door leaves with locking bars, the front end: a hazard panel
    zr = -(CZ + 0.012)
    for sx in (-1, 1):
        p.add(box(1.22, CT - CB - 0.2, 0.02, at(sx * 0.63, (CT + CB) / 2, zr), bevel=0.004), M["paint"])
        for x in (0.25, 0.95):
            rod(p, (sx * x, CB + 0.12, zr - 0.04), (sx * x, CT - 0.12, zr - 0.04), 0.022, M["steel"], 6)
            p.add(box(0.1, 0.08, 0.05, at(sx * x, (CT + CB) / 2, zr - 0.05), bevel=0.008), ORANGE)
    p.add(box(0.03, CT - CB - 0.2, 0.03, at(0, (CT + CB) / 2, zr - 0.01), bevel=0.0, segs=1), M["dark"])
    zf = CZ + 0.012
    p.add(box(1.6, 0.6, 0.02, at(0, 2.3, zf), bevel=0.004), M["gunmetal"])
    for k in range(0 if lo else 5):
        m = M["hazard"] if k % 2 == 0 else M["dark"]
        p.add(box(0.26, 0.56, 0.012, at(-0.6 + k * 0.3, 2.3, zf + 0.012, rz=0.5), bevel=0.0, segs=1), m)


def wagon_fill(p):
    for sx in (-1, 1):
        p.add(box(0.02, 0.12, FILL_Z1 - FILL_Z0, at(sx * FILL_X, FILL_Y, (FILL_Z0 + FILL_Z1) / 2), bevel=0.0, segs=1), CYAN)


# ---------------------------------------------------------------- bogie


def bogie(p, lo=False, z0=0.0):
    ws = 12 if lo else 18
    for az in AXLES:
        z = z0 + az
        p.add(cyl(0.075, 0.075, 1.84, at(0, WHEEL_R, z, rz=math.pi / 2), segs=10), M["steel"])  # axle
        for sx in (-1, 1):
            x = sx * GAUGE / 2
            p.add(cyl(WHEEL_R, WHEEL_R, 0.12, at(x, WHEEL_R, z, rz=math.pi / 2), segs=ws, bevel=0.0), M["steel"])
            p.add(cyl(WHEEL_R + 0.035, WHEEL_R + 0.035, 0.025, at(x - sx * 0.07, WHEEL_R, z, rz=math.pi / 2), segs=ws, bevel=0.0), M["steel"])  # flange
            p.add(cyl(0.3, 0.3, 0.13, at(x, WHEEL_R, z, rz=math.pi / 2), segs=ws, bevel=0.0), TI_DARK)  # web (dark disc between the hub and the tread)
            p.add(cyl(0.11, 0.11, 0.16, at(x, WHEEL_R, z, rz=math.pi / 2), segs=12, bevel=0.0), M["gunmetal"])  # hub
            # axle box outside the wheel, a coil spring above it
            p.add(box(0.16, 0.22, 0.26, at(sx * 0.93, WHEEL_R, z), bevel=0.012, segs=1), M["gunmetal"])
            p.add(cyl(0.06, 0.06, 0.04, at(sx * 1.02, WHEEL_R, z, rz=math.pi / 2), segs=10), ORANGE)
            for k in range(0 if lo else 3):
                p.add(cyl(0.085, 0.085, 0.03, at(sx * 0.93, WHEEL_R + 0.14 + k * 0.05, z), segs=8, bevel=0.0), ORANGE)
            # brake shoes on the inner side of each wheel's tread, hung from the frame
            zb = z - math.copysign(WHEEL_R + 0.03, az)
            p.add(box(0.12, 0.3, 0.06, at(x, WHEEL_R, zb), bevel=0.0, segs=1), M["dark"])
            rod(p, (x, WHEEL_R + 0.15, zb), (sx * 0.98, 0.72, z0 + az * 0.6), 0.018, M["steel"], 6)
        # brake beam across
        zb = z - math.copysign(WHEEL_R + 0.05, az)
        rod(p, (-0.75, WHEEL_R, zb), (0.75, WHEEL_R, zb), 0.03, TI_DARK, 8)
    for sx in (-1, 1):
        # angular side frame (outside the wheels), a top plate and the bolster seat
        x = sx * 1.0
        pts = []
        for xx in (x - 0.06, x + 0.06):
            pts += [(xx, 0.55, z0 - 1.32), (xx, 0.78, z0 - 1.32), (xx, 0.78, z0 + 1.32), (xx, 0.55, z0 + 1.32), (xx, 0.3, z0 + 0.42), (xx, 0.3, z0 - 0.42)]
        p.add(hull(pts, at(), bevel=0.015), M["gunmetal"])
        p.add(box(0.2, 0.03, 2.5, at(x, 0.795, z0), bevel=0.006), TI_DARK)
        p.add(box(0.03, 0.08, 0.9, at(x + sx * 0.065, 0.42, z0), bevel=0.0, segs=1), ORANGE)
        # brake cylinder
        p.add(cyl(0.09, 0.09, 0.3, at(sx * 0.55, 0.62, z0, rx=math.pi / 2), segs=10, bevel=0.0), TI_DARK)
    # bolster with the center pivot plate the car body rests on
    p.add(box(2.1, 0.16, 0.5, at(0, 0.8, z0), bevel=0.02), M["gunmetal"])
    p.add(cyl(0.34, 0.34, 0.06, at(0, 0.91, z0), segs=20, bevel=0.008), M["steel"])
    for sx in (-1, 1):
        for k in range(0 if lo else 3):
            p.add(cyl(0.1, 0.1, 0.03, at(sx * 0.7, 0.92 + k * 0.03, z0), segs=10), ORANGE)
    # cross transoms
    for zz in (z0 - 0.3, z0 + 0.3):
        p.add(box(1.9, 0.1, 0.12, at(0, 0.66, zz), bevel=0.012), TI_DARK)


def build_parts():
    lo, lt, wg, wf, bg = Part(), Part(), Part(), Part(), Part()
    loco(lo)
    loco_lights(lt)
    wagon(wg)
    wagon_fill(wf)
    bogie(bg)
    return [
        lo.build("train_loco", 0.3, rays=12),
        lt.build("train_loco_lights", 0),
        wg.build("train_wagon", 0.3, rays=12),
        wf.build("train_wagon_fill", 0),
        bg.build("train_bogie", 0.12, rays=10),
    ]


def build_item(k=0.06):
    """The train as an item: the locomotive on its two bogies, `k` times its size, decimated."""
    p = Part()
    loco(p, lo=True)
    loco_lights(p)
    for z in LOCO_BOGIES:
        bogie(p, lo=True, z0=z)
    return decimate_to(p.build("item_train", 0.2, rays=8, scale=(k, k, k)), 2400, "item_train")
