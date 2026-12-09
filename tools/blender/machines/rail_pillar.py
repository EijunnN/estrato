"""Rail pillar: the pier that carries the track's box girder over water and gaps. A hammerhead cap beam across the
track (bearing plates, seismic stoppers, hazard ends and amber markers) on a square concrete column.

Origin at the pillar's placement point (Y up), authored at game size (SCALE 1). The cap's top (the bearing plates) is
at CAP_TOP = RAIL_Y - 0.82, under the girder of the rails passing over it (RAIL_PORTS: both at the pillar, port 0
faces +Z, port 1 faces -Z). `rail_pillar_body` is the cap and the column's head (the haunch and its collar reach
down to y = -0.6, over the top of the leg); `rail_pillar_leg` is a unit column segment from y = 0 to y = -1 (straight,
only vertical detail, open at both ends) that the game stretches on Y down to the terrain or the lakebed:
leg.scale.y = depth. No item ports.
"""

import bmesh

from kit import M, Part, _finish, at, box, cyl, mat

SCALE = (1.0, 1.0, 1.0)
RAIL_Y = 1.1
RAIL_PORTS = [(0.0, 1.1, 0.0), (0.0, 1.1, 0.0)]  # port 0 faces +Z, port 1 faces -Z
CAP_TOP = RAIL_Y - 0.82  # 0.28: the girder rests on the bearing plates here
HALF = 0.45  # half the column's cross-section (x and z)
CHAMFER = 0.06

TI_DARK = mat("#59616a", rough=0.34, metal=0.85)
PAD = mat("#1d1f22", rough=0.8)


def prism(points, y0, y1, material_matrix=None):
    """Side walls of a vertical prism over the (x, z) outline `points` (in outline()'s order), no caps."""
    bm = bmesh.new()
    lo = [bm.verts.new((x, y0, z)) for x, z in points]
    hi = [bm.verts.new((x, y1, z)) for x, z in points]
    n = len(points)
    for i in range(n):
        j = (i + 1) % n
        bm.faces.new((lo[j], lo[i], hi[i], hi[j]))  # wound so the normals face out
    return _finish(bm, material_matrix or at(), smooth=False)


def outline(h, c):
    return [(h, -h + c), (h, h - c), (h - c, h), (-h + c, h), (-h, h - c), (-h, -h + c), (-h + c, -h), (h - c, -h)]


def cap(p):
    top = CAP_TOP - 0.06  # concrete top, the bearings make up the rest
    p.add(box(3.0, 0.3, 1.0, at(0, top - 0.15, 0), bevel=0.03), M["concrete"])
    p.add(box(1.1, 0.4, 0.96, at(0, top - 0.5, 0), bevel=0.02, taper=(2.5, 1.0)), M["concrete"])  # hammerhead haunch
    for sz in (-1, 1):  # steel edge angles along the top
        p.add(box(3.0, 0.05, 0.05, at(0, top - 0.02, sz * 0.49), bevel=0.0, segs=1), TI_DARK)
    for sx in (-1, 1):
        # bearings: base plate, elastomer pad, top plate (its top at CAP_TOP), anchor bolts
        x = sx * 0.75
        p.add(box(0.5, 0.025, 0.44, at(x, top + 0.0125, 0), bevel=0.004), M["steel"])
        p.add(box(0.4, 0.02, 0.34, at(x, top + 0.035, 0), bevel=0.0, segs=1), PAD)
        p.add(box(0.46, 0.015, 0.4, at(x, CAP_TOP - 0.0075, 0), bevel=0.003), M["steel"])
        for bx in (-1, 1):
            for bz in (-1, 1):
                p.add(cyl(0.022, 0.022, 0.05, at(x + bx * 0.21, top + 0.03, bz * 0.18), segs=6), M["gunmetal"])
        # seismic stoppers outside the girder, rubber faces toward it
        p.add(box(0.16, 0.32, 0.5, at(sx * 1.32, top + 0.16, 0), bevel=0.015), M["gunmetal"])
        p.add(box(0.03, 0.2, 0.36, at(sx * 1.225, top + 0.18, 0), bevel=0.0, segs=1), PAD)
        p.add(box(0.2, 0.04, 0.54, at(sx * 1.32, top + 0.02, 0), bevel=0.006), M["steel"])
        # hazard chevrons on the cap's end faces, an amber marker
        p.add(box(0.012, 0.24, 0.92, at(sx * 1.503, top - 0.15, 0), bevel=0.0, segs=1), M["dark"])
        for k in range(6):
            p.add(box(0.012, 0.22, 0.08, at(sx * 1.508, top - 0.15, -0.375 + k * 0.15, rx=0.45), bevel=0.0, segs=1), M["hazard"])
        p.add(box(0.06, 0.1, 0.16, at(sx * 1.53, top - 0.15, 0.0), bevel=0.01), M["gunmetal"])
        p.add(box(0.02, 0.07, 0.13, at(sx * 1.565, top - 0.15, 0.0), bevel=0.0, segs=1), M["amber"])
    # collar where the haunch meets the column, bolted
    p.add(box(1.04, 0.12, 1.04, at(0, top - 0.76, 0), bevel=0.012), TI_DARK)
    for sx in (-1, 1):
        for k in range(3):
            z = -0.3 + k * 0.3
            p.add(cyl(0.022, 0.022, 0.03, at(sx * 0.525, top - 0.76, z, rz=1.5708), segs=6), M["steel"])
            p.add(cyl(0.022, 0.022, 0.03, at(z, top - 0.76, sx * 0.525, rx=1.5708), segs=6), M["steel"])


def leg(p):
    p.add(prism(outline(HALF, CHAMFER), -1.0, 0.0), M["concrete"])
    t, w = 0.014, 0.16
    for sx in (-1, 1):  # steel angles at the four corners (two plates each), a groove down each face
        for sz in (-1, 1):
            p.add(box(t, 1.0, w, at(sx * (HALF + t / 2), -0.5, sz * (HALF - CHAMFER - w / 2 + 0.07)), bevel=0.0, segs=1), M["steel"])
            p.add(box(w, 1.0, t, at(sx * (HALF - CHAMFER - w / 2 + 0.07), -0.5, sz * (HALF + t / 2)), bevel=0.0, segs=1), M["steel"])
        p.add(box(0.006, 1.0, 0.05, at(sx * (HALF + 0.002), -0.5, 0), bevel=0.0, segs=1), M["dark"])
        p.add(box(0.05, 1.0, 0.006, at(0, -0.5, sx * (HALF + 0.002)), bevel=0.0, segs=1), M["dark"])


def body():
    p = Part()
    cap(p)
    return p.build("rail_pillar_body", 0.25, rays=12, scale=SCALE)


def leg_part():
    p = Part()
    leg(p)
    return p.build("rail_pillar_leg", 0.12, rays=12, scale=SCALE)


def build_all():
    return [body(), leg_part()]
