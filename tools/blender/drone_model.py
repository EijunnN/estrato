"""The cargo drone: a titanium quadcopter with ducted rotors, orange accents, landing skids, a cargo pod slung under
its belly and navigation lights (red on the left, green on the right, a white strobe at the tail, a cyan spine).

Authored at game size with the skids' bottom at y = 0 and the nose toward +Z. In machines.glb it is four meshes the
game puts together (`drone_body`, `drone_rotor` authored around the origin and placed at each of ROTORS, spinning
around Y; `drone_pod`, shown while it carries something; `drone_lights`, emissive); in items.glb it is one small
mesh, `item_drone`, everything merged and scaled down. ROTORS is in src/client/drones/droneLibrary.ts.
"""

import math

from common import decimate_to
from kit import M, Part, at, box, cyl, lathe, mat, sphere

ROTORS = [(-0.68, 0.76, -0.68), (-0.68, 0.76, 0.68), (0.68, 0.76, -0.68), (0.68, 0.76, 0.68)]
ARM_Y = 0.66
TI = mat("#c6cdd5", rough=0.26, metal=0.92)
TI_DARK = mat("#59616a", rough=0.34, metal=0.85)
ORANGE = mat("#ff8a2a", glow=0.25, rough=0.4, metal=0.2)
BLADE = mat("#1b1e22", rough=0.45, metal=0.3)
CYAN = mat("#4fe0ff", glow=2.0, rough=0.2)
RED = mat("#ff3a30", glow=2.6, rough=0.2)
GREEN = mat("#3dff6a", glow=2.6, rough=0.2)
STROBE = mat("#ffffff", glow=3.0, rough=0.2)
POD = mat("#e4e0d4", rough=0.45, metal=0.2)


def frame(p, lo=False):
    """`lo`: the item's cheaper version (fewer segments, no slots or duct struts)."""
    ring = 14 if lo else 36
    for sx in (-1, 1):  # landing skids
        p.add(cyl(0.026, 0.026, 0.98, at(sx * 0.36, 0.03, 0, rx=math.pi / 2), segs=10, bevel=0.004), TI_DARK)
        for sz in (-1, 1):
            p.add(cyl(0.022, 0.022, 0.46, at(sx * 0.33, 0.25, sz * 0.3, rz=sx * 0.14), segs=8), TI_DARK)
        for sz in (-1, 1):
            p.add(sphere(0.03, at(sx * 0.36, 0.03, sz * 0.49), u=10, v=6), TI_DARK)
    p.add(box(0.62, 0.22, 0.86, at(0, 0.56, 0), bevel=0.07, segs=1 if lo else 3), TI)  # fuselage
    p.add(box(0.5, 0.12, 0.7, at(0, 0.72, -0.02), bevel=0.05, segs=1 if lo else 3, taper=(0.82, 0.86)), TI)  # canopy
    p.add(box(0.645, 0.04, 0.885, at(0, 0.48, 0), bevel=0.012), ORANGE)  # belly band
    for sx in (-1, 1):
        p.add(box(0.012, 0.08, 0.5, at(sx * 0.315, 0.58, 0.05), bevel=0.003), ORANGE)  # side stripes
        for k in range(0 if lo else 4):  # cooling slots
            p.add(box(0.01, 0.1, 0.03, at(sx * 0.316, 0.58, -0.3 + k * 0.05), bevel=0.0, segs=1), M["dark"])
    p.add(sphere(0.075, at(0, 0.53, 0.43, s=(1.0, 0.75, 0.9)), u=16, v=10), M["visor"])  # sensor ball
    p.add(box(0.2, 0.04, 0.12, at(0, 0.79, -0.18), bevel=0.01), TI_DARK)  # antenna base
    p.add(cyl(0.008, 0.004, 0.2, at(0.06, 0.88, -0.2), segs=6), M["steel"])
    for x, _, z in ROTORS:
        a = math.atan2(x, z)
        r = math.hypot(x, z)
        p.add(box(0.085, 0.06, r - 0.25, at(x * (0.5 + 0.12 / r), ARM_Y, z * (0.5 + 0.12 / r), ry=a), bevel=0.016), TI_DARK)
        p.add(cyl(0.078, 0.086, 0.14, at(x, ARM_Y + 0.02, z), segs=18, bevel=0.012), TI)  # motor can
        p.add(cyl(0.09, 0.09, 0.026, at(x, ARM_Y - 0.035, z), segs=18, bevel=0.0), ORANGE)
        p.add(lathe([(0.43, 0.0), (0.43, 0.08), (0.395, 0.08), (0.395, 0.0)], at(x, ARM_Y + 0.02, z), ring), TI)  # duct
        p.add(lathe([(0.435, 0.03), (0.435, 0.05), (0.43, 0.05), (0.43, 0.03)], at(x, ARM_Y + 0.02, z), ring), ORANGE)
        for b in () if lo else (a + math.pi / 2, a - math.pi / 2, a):  # struts from the motor to the duct
            p.add(box(0.02, 0.02, 0.32, at(x + math.sin(b) * 0.24, ARM_Y + 0.04, z + math.cos(b) * 0.24, ry=b), bevel=0.004), TI_DARK)


def rotor(p, x=0.0, y=0.0, z=0.0):
    p.add(cyl(0.045, 0.03, 0.04, at(x, y + 0.01, z), segs=12, bevel=0.006), TI)
    for s in (0.0, math.pi):
        p.add(box(0.36, 0.012, 0.07, at(x + math.cos(s) * 0.2, y, z - math.sin(s) * 0.2, ry=s, rx=0.12 * (1 if s else -1)), bevel=0.004, taper=(0.6, 1.0)), BLADE)
        p.add(box(0.04, 0.013, 0.071, at(x + math.cos(s) * 0.355, y, z - math.sin(s) * 0.355, ry=s), bevel=0.0, segs=1), ORANGE)


def pod(p):
    p.add(box(0.5, 0.24, 0.6, at(0, 0.3, 0), bevel=0.04, segs=2), POD)
    for z in (-0.18, 0.18):  # clamps up to the belly
        p.add(box(0.54, 0.04, 0.05, at(0, 0.3, z), bevel=0.008), TI_DARK)
        for sx in (-1, 1):
            p.add(box(0.03, 0.12, 0.05, at(sx * 0.25, 0.43, z), bevel=0.006), TI_DARK)
    p.add(box(0.505, 0.03, 0.605, at(0, 0.24, 0), bevel=0.01), ORANGE)
    for sx in (-1, 1):
        for k in range(6):
            m = M["hazard"] if k % 2 == 0 else M["dark"]
            p.add(box(0.008, 0.04, 0.06, at(sx * 0.252, 0.36, -0.15 + k * 0.06), bevel=0.0, segs=1), m)


def lights(p):
    for x, _, z in ROTORS:
        m = RED if x > 0 else GREEN  # red on the drone's left (+X when it faces +Z)
        p.add(sphere(0.05, at(x + math.copysign(0.31, x), ARM_Y + 0.05, z + math.copysign(0.31, z)), u=12, v=8), m)
    p.add(sphere(0.055, at(0, 0.62, -0.45), u=12, v=8), STROBE)
    p.add(box(0.05, 0.016, 0.56, at(0, 0.785, -0.02), bevel=0.0, segs=1), CYAN)
    p.add(box(0.56, 0.014, 0.035, at(0, 0.46, 0.4), bevel=0.0, segs=1), CYAN)
    p.add(cyl(0.11, 0.11, 0.012, at(0, 0.452, 0.05), segs=16, bevel=0.0), STROBE)  # landing light under the belly


def build_parts():
    body = Part()
    frame(body)
    r = Part()
    rotor(r)
    pd = Part()
    pod(pd)
    lt = Part()
    lights(lt)
    return [
        body.build("drone_body", 0.18, rays=14),
        r.build("drone_rotor", 0),
        pd.build("drone_pod", 0.08, rays=10),
        lt.build("drone_lights", 0),
    ]


def build_item(k=0.3):
    """The drone as an item (in the inventory, on belts): the whole quadcopter, `k` times its size."""
    p = Part()
    frame(p, lo=True)
    for x, y, z in ROTORS:
        rotor(p, x, y, z)
    lights(p)
    return decimate_to(p.build("item_drone", 0.05, rays=12, scale=(k, k, k)), 2400, "item_drone")
