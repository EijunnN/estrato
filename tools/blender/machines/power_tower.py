"""High-voltage tower: a 16 m steel lattice on four concrete footings, tapering from a 2.6 m base to a narrow waist,
with a wide crossarm, a short top arm and strings of glass insulators where the cables land.

Origin at the center of the four footings on the ground (Y up), authored at game size (SCALE 1). Recolored part:
`power_tower_insulators` (the glass discs of every string: lit cyan while the line carries power, dark when not).
Cables attach at PORT (bottom of the middle string, under the top arm), in game space as in
src/client/machines/machineLibrary.ts. No item ports.
"""

from extractor import beam, hazard_band, rod
from kit import M, Part, at, box, cyl, sphere
from smelter import skirt

SCALE = (1.0, 1.0, 1.0)
PORT = (0.0, 14.21, 0.0)  # cable attachment: the clamp under the middle insulator string
BASE = 1.25  # half the width between the legs at the ground
WAIST = 0.42  # half the width at the top of the lattice
TOP = 13.4  # height of the main crossarm
CAP = 15.6  # top of the peak
LEVELS = (0.35, 2.6, 4.9, 7.0, 8.9, 10.6, 12.1, TOP)  # bracing levels up the lattice
STRINGS = [(-3.1, TOP), (3.1, TOP), (-1.55, CAP - 0.27), (0.0, CAP - 0.27), (1.55, CAP - 0.27)]


def half(y):
    """Half the lattice's width at height `y` (a straight taper from BASE to WAIST)."""
    return BASE + (WAIST - BASE) * min(1.0, y / TOP)


def corners(y):
    h = half(y)
    return [(-h, y, -h), (h, y, -h), (h, y, h), (-h, y, h)]


def footings(p):
    for sx in (-1, 1):
        for sz in (-1, 1):
            x, z = sx * BASE, sz * BASE
            p.add(box(0.7, 0.4, 0.7, at(x, 0.12, z), bevel=0.04), M["concrete"])
            skirt(p, lambda h, y, x=x, z=z: box(0.7, h, 0.7, at(x, y, z), bevel=0.01), SCALE)
            p.add(box(0.42, 0.05, 0.42, at(x, 0.34, z), bevel=0.01), M["gunmetal"])
            for bx in (-1, 1):
                for bz in (-1, 1):
                    p.add(cyl(0.025, 0.025, 0.07, at(x + bx * 0.15, 0.38, z + bz * 0.15), segs=6), M["steel"])


def lattice(p):
    """Four angle-iron legs, horizontal ties at every level and X bracing on each face between them."""
    for k in range(4):
        rod_ends = [corners(y)[k] for y in (LEVELS[0], TOP)]
        beam(p, rod_ends[0], rod_ends[1], 0.13, 0.13, M["gunmetal"], bevel=0.01)
    for i, y in enumerate(LEVELS):
        c = corners(y)
        for k in range(4):
            beam(p, c[k], c[(k + 1) % 4], 0.07, 0.07, M["gunmetal"], bevel=0.006)
        if i == 0:
            continue
        lo = corners(LEVELS[i - 1])
        for k in range(4):
            a, b = lo[k], lo[(k + 1) % 4]
            rod(p, a, c[(k + 1) % 4], 0.03, M["steel"], 6)
            rod(p, b, c[k], 0.03, M["steel"], 6)
    hazard_band(p, half(1.4) + 0.08, 1.4, 0.3, sides=4, per_side=6, start=45)


def arms(p):
    """The wide crossarm (two beams with a truss), the short top arm and the peak."""
    for z in (-WAIST, WAIST):
        beam(p, (-3.3, TOP, z), (3.3, TOP, z), 0.12, 0.16, M["gunmetal"])
        for s in (-1, 1):
            rod(p, (s * WAIST, TOP - 1.2, z), (s * 3.0, TOP - 0.06, z), 0.035, M["steel"], 6)
            rod(p, (s * 1.6, TOP, z), (s * 1.6, TOP - 0.6, z), 0.03, M["steel"], 6)
    for s in (-1, 1):
        p.add(box(0.1, 0.06, 1.0, at(s * 3.25, TOP + 0.02, 0), bevel=0.01), M["hazard"])
        p.add(box(0.12, 0.12, 2 * WAIST + 0.1, at(s * 3.1, TOP, 0), bevel=0.01), M["steel"])
    # the peak: a small pyramid of legs up to the top arm
    for k in range(4):
        x, _, z = corners(TOP)[k]
        beam(p, (x, TOP, z), (x * 0.45, CAP - 0.2, z * 0.45), 0.08, 0.08, M["gunmetal"], bevel=0.006)
    beam(p, (-1.75, CAP - 0.2, 0), (1.75, CAP - 0.2, 0), 0.12, 0.14, M["gunmetal"])
    p.add(box(0.5, 0.2, 0.5, at(0, CAP - 0.05, 0), bevel=0.02), M["steel"])
    p.add(cyl(0.05, 0.03, 0.9, at(0, CAP + 0.4, 0), segs=8), M["steel"])  # lightning rod
    p.add(sphere(0.07, at(0, CAP + 0.88, 0), 10, 8), M["amber"])  # aviation light
    # climbing ladder up one leg, and the owner's color plate
    for y in [0.8 + k * 0.45 for k in range(26)]:
        h = half(y)
        rod(p, (-0.18, y, h + 0.06), (0.18, y, h + 0.06), 0.015, M["steel"], 6)
    p.add(box(0.5, 0.3, 0.03, at(0, 2.2, half(2.2) + 0.06), bevel=0.006), M["paint"])
    p.add(box(0.44, 0.06, 0.02, at(0, 2.3, half(2.2) + 0.08), bevel=0.003, segs=1), M["accent"])


def clamps(p):
    """Steel caps and cable clamps of each insulator string (the glass discs are power_tower_insulators)."""
    for x, y in STRINGS:
        p.add(cyl(0.05, 0.05, 0.12, at(x, y - 0.08, 0), segs=8), M["steel"])
        p.add(cyl(0.035, 0.035, 0.95, at(x, y - 0.6, 0), segs=8), M["steel"])
        p.add(box(0.14, 0.12, 0.14, at(x, y - 1.12, 0), bevel=0.02), M["copper"])


def body():
    p = Part()
    footings(p)
    lattice(p)
    arms(p)
    clamps(p)
    return p.build("power_tower_body", 0.4, rays=10, scale=SCALE)


def insulators():
    p = Part()
    for x, y in STRINGS:
        for k in range(6):
            p.add(cyl(0.16, 0.16, 0.05, at(x, y - 0.25 - k * 0.14, 0), segs=16, bevel=0.012), M["white"])
    return p.build("power_tower_insulators", 0, scale=SCALE)


def build_all():
    return [body(), insulators()]
