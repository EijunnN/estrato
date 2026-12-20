"""DV-01 rotary splitter. Legacy router and arrow are shared by other routers."""

import math
import os
import sys
import bpy

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path[:0] = [HERE, os.path.dirname(HERE)]
from common import tris, decimate_to
from compact import pack_surface
from kit import M, Part, at, box, cyl, mat, hull, export_glb, flat
from smelter import mouth, skirt

steel = mat("#a6a6a7", metal=0.84, rough=0.27)
graphite = mat("#393d48", metal=0.65, rough=0.36)
iron = mat("#22252f", metal=0.56, rough=0.4)
black = mat("#0e1016", metal=0.18, rough=0.61)
ivory = mat("#c9b9a7", metal=0.22, rough=0.42)

gold = mat("#ee7900", metal=0.29, rough=0.37)
sand = mat("#ad9c8b", metal=0.31)
hot = mat("#ff5300", glow=0.85, metal=0.55)
ice = mat("#008bbd", glow=0.95, metal=0.8)
roller = mat("#737981", metal=0.94, rough=0.32)
white = mat("#edf6ff", glow=0.62)

SCALE = (1.0, 1.0, 1.0)
IN_PORTS = [(0.0, 0.9, -1.2)]  # faces -Z (game space, ports in src/shared/data/machines.ts)
OUT_PORTS = [(0.0, 0.9, 1.2), (1.2, 0.9, 0.0), (-1.2, 0.9, 0.0)]  # face +Z, +X, -X
ROOF = 1.6


def yaw_of(port):
    """The way a mouth at `port` faces: straight out from the center (0 = +Z, π/2 = +X)."""
    return math.atan2(port[0], port[2])


def arrow(p, yaw, start, end, mat, y=ROOF + 0.012):
    """A flat arrow on the roof from radius `start` to `end` along `yaw` (head at `end`)."""
    f = at(0, y, 0, ry=yaw - math.pi / 2)  # local +X points along yaw
    a, b = min(start, end), max(start, end)
    p.add(box(b - a, 0.02, 0.09, f @ at((a + b) / 2, 0, 0), bevel=0.0, segs=1), mat)
    tip, back = (end, -1) if end > start else (end, 1)
    for s in (-1, 1):  # head: two bars swept back from the tip
        p.add(
            box(
                0.3,
                0.02,
                0.08,
                f @ at(tip + back * 0.1, 0, s * 0.1, ry=-s * back * math.pi / 4),
                bevel=0.0,
                segs=1,
            ),
            mat,
        )


def router(name, ins, outs, roof):
    """The shared splitter/merger body: pad, buried skirt, armored box, a mouth on each port, `roof(p)` on top."""
    p = Part()
    p.add(box(2.3, 0.2, 2.3, at(0, 0.1, 0), bevel=0.03), M["concrete"])
    skirt(p, lambda h, y: box(2.3, h, 2.3, at(0, y, 0), bevel=0.01), SCALE)
    for side in range(4):  # hazard stripes along the pad's top edge
        f = at(0, 0.2, 0, ry=side * math.pi / 2)
        for k in range(8):
            mat = M["hazard"] if k % 2 == 0 else M["dark"]
            p.add(box(0.27, 0.012, 0.1, f @ at(-0.945 + k * 0.27, 0, 1.08), bevel=0.0, segs=1), mat)
    p.add(box(1.9, 1.3, 1.9, at(0, 0.88, 0), bevel=0.06, segs=2), M["paint"])
    for sx in (-1, 1):  # corner posts
        for sz in (-1, 1):
            p.add(box(0.16, 1.36, 0.16, at(sx * 0.93, 0.88, sz * 0.93), bevel=0.02), M["gunmetal"])
    p.add(box(1.84, 0.08, 1.84, at(0, ROOF - 0.04, 0), bevel=0.015), M["gunmetal"])
    for port in ins:
        mouth(p, port, yaw_of(port), 0.3, SCALE, "in")
    for port in outs:
        mouth(p, port, yaw_of(port), 0.3, SCALE, "out")
    roof(p)
    return p.build(name, 0.2, rays=12, scale=SCALE)


class Cell(Part):
    def c(self, xyz, radius, length, color, frame=at(), sides=12, **rot):
        self.add(cyl(radius, radius, length, frame @ at(*xyz, **rot), segs=sides, bevel=0), color)

    def b(self, xyz, whd, color, bevel=0.012, frame=at(), **rot):
        obj = box(*whd, frame @ at(*xyz, **rot), bevel=bevel, segs=1)
        self.add(obj if bevel else flat(obj), color)


def plate(p, f, x, y, z, w, h, d, cut, color):
    # A chamfered sheet in the local XY plane.
    a, b = w / 2, h / 2
    pts = [
        (x + i * u, y + j * v, z + k * d / 2)
        for i in (-1, 1)
        for j in (-1, 1)
        for k in (-1, 1)
        for u, v in [(a - cut, b), (a, b - cut)]
    ]
    p.add(hull(pts, f), color)


def frame(p, f, y, z, w, h, cut, t, d, color):
    # Open, eight-sided bezel. Leave a real tunnel through its centre.
    def outline(r):
        a, b = w / 2 - r, h / 2 - r
        c = cut - r * 0.58
        return [
            (-a + c, b),
            (a - c, b),
            (a, b - c),
            (a, -b + c),
            (a - c, -b),
            (-a + c, -b),
            (-a, -b + c),
            (-a, b - c),
        ]

    outer, inner = outline(0), outline(t)
    for i in range(8):
        pts = [
            (x, y + v, z + dz)
            for ring in [outer, inner]
            for x, v in [ring[i - 1], ring[i]]
            for dz in [-d / 2, d / 2]
        ]
        p.add(hull(pts, f), color)


def vent(p, f, x, y, z, w, h, n, back=black):
    plate(p, f, x, y, z, w, h, 0.025, 0.024, steel)
    plate(p, f, x, y, z + 0.014, w - 0.027, h - 0.027, 0.019, 0.016, back)
    for i in range(n):
        p.b(
            (x, y + (i - (n - 1) / 2) * (h - 0.03) / n, z + 0.031),
            (w - 0.041, 0.014, 0.028),
            graphite,
            0,
            f,
            rx=-0.25,
        )


def bolt(p, f, x, y, z, r=0.016):
    p.c((x, y, z), r, 0.012, iron, f, 6, rx=math.pi / 2)
    p.c((x, y, z + 0.007), r * 0.54, 0.008, steel, f, 6, rx=math.pi / 2)


def arrows(p, f, x, y, z, inlet, space=0.064):
    for i in [-1, 0, 1]:
        for s in [-1, 1]:
            p.b(
                (x + i * space, y + s * 0.031, z),
                (0.078, 0.02, 0.008),
                hot if inlet else ice,
                0,
                f,
                rz=s * (1 if inlet else -1) * 0.92,
            )


def tunnel(p, f, inlet):
    frame(p, f, 0.94, 0.927, 0.954, 0.804, 0.105, 0.118, 0.377, iron)
    frame(p, f, 0.94, 1.144, 0.897, 0.76, 0.092, 0.071, 0.112, steel)
    frame(p, f, 0.94, 1.169, 0.76, 0.622, 0.055, 0.022, 0.054, graphite)
    p.b((0, 1.166, 1.163), (0.727, 0.166, 0.059), black, 0.014, f)
    arrows(p, f, 0, 1.166, 1.195, inlet)
    p.b((0, 0.909, 0.726), (0.803, 0.626, 0.04), black, 0, f)
    for i in range(4):
        p.b((0, 0.791 + i * 0.076, 0.752), (0.717, 0.022, 0.021), iron, 0, f)
    p.b((0, 0.665, 0.969), (0.744, 0.06, 0.432), iron, 0, f)
    for i in range(6):
        p.c((0, 0.731, 1.143 - i * 0.069), 0.032, 0.66, roller, f, 12, rz=math.pi / 2)
    p.b((0, 1.322, 1.062), (0.704, 0.036, 0.115), graphite, 0.008, f)
    p.b((0, 1.346, 1.075), (0.696, 0.021, 0.06), gold, 0, f)
    for s in (-1, 1):
        p.b((s * 0.311, 1.337, 1.088), (0.078, 0.049, 0.18), gold, 0.009, f)
        p.b((s * 0.414, 0.931, 1.201), (0.021, 0.235, 0.009), white, 0, f)
        p.b((s * 0.359, 0.922, 0.987), (0.022, 0.338, 0.37), graphite, 0, f)
        p.b((s * 0.345, 0.987, 1.062), (0.014, 0.026, 0.097), hot, 0, f)
        for y in (0.673, 1.207):
            bolt(p, f, s * 0.411, y, 1.202)


def casing(p, f):
    # Independent armor panels around the central aperture.
    plate(p, f, 0, 0.298, 1.05, 0.926, 0.338, 0.021, 0.029, sand)
    plate(p, f, 0, 0.298, 1.064, 0.909, 0.32, 0.017, 0.024, ivory)
    for s in [-1, 1]:
        bolt(p, f, s * 0.423, 0.418, 1.074, 0.012)
        bolt(p, f, s * 0.423, 0.177, 1.074, 0.012)
    p.b((0, 1.402, 0.927), (1.72, 0.217, 0.234), ivory, 0.027, f)
    p.b((0, 0.355, 0.927), (1.72, 0.502, 0.234), ivory, 0.024, f)
    vent(p, f, 0, 1.421, 1.048, 0.338, 0.136, 3)
    vent(p, f, 0.278, 0.279, 1.083, 0.311, 0.152, 3)
    for k in range(4):
        p.b((-0.313 + k * 0.078, 0.301, 1.08), (0.043, 0.078, 0.009), gold, 0, f, rz=-0.58)
    for s in (-1, 1):
        x = s * 0.669
        p.b((x, 0.908, 0.912), (0.384, 1.164, 0.242), ivory, 0.026, f)
        plate(p, f, x, 0.93, 1.037, 0.369, 1.132, 0.033, 0.075, ivory)
        plate(p, f, s * 0.763, 0.846, 1.059, 0.122, 0.42, 0.019, 0.02, sand)
        for y in (0.689, 1.003):
            p.b((s * 0.74, y, 1.076), (0.017, 0.056, 0.017), gold, 0, f)
        vent(p, f, s * 0.618, 1.291, 1.059, 0.153, 0.191, 4, gold)
        for y in (0.526, 1.119, 1.44):
            bolt(p, f, s * 0.521, y, 1.058)
        p.b((s * 0.926, 0.844, 0.969), (0.148, 1.41, 0.148), graphite, 0.022, f)
        p.b((s * 0.909, 0.368, 1.047), (0.137, 0.411, 0.059), iron, 0.012, f)
        vent(p, f, s * 0.909, 0.397, 1.076, 0.116, 0.229, 5, gold)
        p.b((s * 0.909, 0.211, 1.087), (0.119, 0.062, 0.041), graphite, 0.006, f)
        p.b((s * 0.909, 0.211, 1.109), (0.092, 0.022, 0.017), hot, 0, f)


def corner(p, f):
    plate(p, f, 0, 1.244, 1.391, 0.245, 0.242, 0.043, 0.066, graphite)
    plate(p, f, 0, 1.267, 1.422, 0.168, 0.192, 0.025, 0.048, black)
    bolt(p, f, 0, 1.264, 1.44, 0.029)
    for s in (-1, 1):
        p.b((s * 0.062, 1.154, 1.444), (0.164, 0.045, 0.04), graphite, 0.008, f, rz=s * 0.654)
    p.b((0, 0.836, 1.308), (0.252, 1.417, 0.201), iron, 0.028, f)
    p.b((0, 0.84, 1.412), (0.151, 1.053, 0.046), graphite, 0.021, f)
    p.b((0, 0.048, 1.36), (0.387, 0.078, 0.294), steel, 0.029, f)
    for y, h in ((0.194, 0.239), (1.472, 0.247)):
        p.b((0, y, 1.361), (0.276, h, 0.196), gold, 0.035, f)
        p.b((0, y, 1.457), (0.028, h * 0.54, 0.016), iron, 0.006, f)
        for s in (-1, 1):
            bolt(p, f, s * 0.093, y, 1.462)
    p.b((0, 1.591, 1.291), (0.257, 0.061, 0.296), gold, 0.019, f)
    p.b((0, 1.616, 1.176), (0.276, 0.029, 0.064), graphite, 0.006, f)
    for s in (-1, 1):
        p.c((s * 0.092, 1.634, 1.177), 0.016, 0.009, steel, f, 6)
    p.b((0, 0.504, 1.437), (0.086, 0.016, 0.009), hot, 0, f)
    for s in (-1, 1):
        p.c((s * 0.152, 0.093, 1.44), 0.022, 0.017, iron, f, 6)


def lane(p, f, inlet):
    p.b((0, 1.509, 0.584), (0.316, 0.047, 0.618), iron, 0.009, f)
    p.b((0, 1.537, 0.58), (0.267, 0.014, 0.593), graphite, 0, f)
    for s in (-1, 1):
        p.b((s * 0.151, 1.562, 0.581), (0.041, 0.082, 0.611), steel, 0.007, f)
        p.b((s * 0.171, 1.56, 0.566), (0.01, 0.039, 0.423), gold, 0, f)
        for z in (0.329, 0.804):
            p.b((s * 0.151, 1.563, z), (0.063, 0.116, 0.071), graphite, 0.008, f)
            p.c((s * 0.151, 1.627, z), 0.018, 0.014, steel, f, 6)
    arrows(p, f @ at(0, 1.55, 0.6, rx=-math.pi / 2) @ at(rz=-math.pi / 2), 0, 0, 0, inlet)
    # Large directional glyph on the outer sill.
    for s in (-1, 1):
        p.b(
            (s * 0.031, 1.617, 1.013 if not inlet else 0.994),
            (0.026, 0.009, 0.083),
            hot if inlet else white,
            0,
            f,
            ry=s * (1 if inlet else -1) * 0.81,
        )
    p.b((0, 1.617, 1.001), (0.035, 0.009, 0.114), hot if inlet else white, 0, f)


def turntable(p):
    for radius, y, h, color in [
        (0.854, 1.391, 0.027, steel),
        (0.821, 1.411, 0.026, iron),
        (0.777, 1.428, 0.016, steel),
        (0.748, 1.44, 0.012, graphite),
        (0.679, 1.45, 0.013, black),
        (0.626, 1.46, 0.01, graphite),
    ]:
        p.c((0, y, 0), radius, h, color, sides=48)
    for i in range(64):
        f = at(ry=i * math.tau / 64)
        p.b((0, 1.42, 0.84), (0.037, 0.048, 0.052), graphite, 0, f)
        if i % 4 == 0:
            p.c((0, 1.451, 0.716), 0.016, 0.016, steel, f, 6)
            p.b((0, 1.449, 0.754), (0.082, 0.009, 0.012), ice, 0, f)
    for i in range(8):
        f = at(ry=(i + 0.5) * math.pi / 4)
        p.b((0, 1.494, 0.88), (0.203, 0.129, 0.072), iron, 0.009, f)
        p.b((0, 1.507, 0.837), (0.111, 0.014, 0.021), hot, 0, f)


def rotor():
    p = Cell()
    for i in range(8):
        f = at(ry=i * math.pi / 4)
        p.b((0, 1.475, 0.44), (0.074, 0.018, 0.387), steel, 0, f)
        p.b((0, 1.475, 0.59), (0.126, 0.018, 0.082), gold, 0, f)
    for y, h, r1, r2, color in [
        (1.533, 0.134, 0.249, 0.249, iron),
        (1.634, 0.096, 0.313, 0.313, graphite),
        (1.69, 0.019, 0.312, 0.312, hot),
        (1.717, 0.035, 0.311, 0.301, steel),
        (1.756, 0.046, 0.301, 0.238, graphite),
        (1.784, 0.014, 0.236, 0.236, steel),
        (1.806, 0.032, 0.183, 0.16, iron),
        (1.83, 0.019, 0.16, 0.14, steel),
        (1.842, 0.008, 0.113, 0.113, black),
        (1.849, 0.007, 0.084, 0.084, hot),
    ]:
        p.add(cyl(r1, r2, h, at(0, y, 0), segs=36, bevel=0), color)
    for i in range(24):
        f = at(ry=i * math.tau / 24)
        p.b((0, 1.634, 0.312), (0.022, 0.048, 0.012), black, 0, f)
        if i % 3 == 0:
            p.c((0, 1.793, 0.211), 0.012, 0.011, iron, f, 6)
    for i in range(8):
        f = at(ry=i * math.pi / 4)
        p.b((0, 1.715, 0.302), (0.009, 0.049, 0.017), iron, 0, f)
    p.b((0, 1.795, 0.21), (0.079, 0.012, 0.026), gold, 0)
    return p.build("splitter_rotor", 0.08, rays=8)


def body():
    p = Cell()
    skirt(p, lambda h, y: box(2.15, h, 2.15, at(0, y, 0), bevel=0.009), SCALE)
    top = at(rx=-math.pi / 2)
    plate(p, top, 0, 0, 0.072, 2.191, 2.191, 0.13, 0.177, graphite)
    plate(p, top, 0, 0, 0.115, 2.206, 2.206, 0.023, 0.174, steel)
    p.b((0, 0.772, 0), (1.44, 1.19, 1.44), black)
    plate(p, top, 0, 0, 1.337, 1.98, 1.98, 0.067, 0.38, iron)
    # Chamfered corner infills bridge the square shoulder to the octagonal rim.
    for i in range(4):
        f = at(ry=i * math.pi / 2)
        pts = [
            (x, y, z)
            for x, z in [(0.29, 0.98), (0.98, 0.29), (0.98, 0.948), (0.948, 0.98)]
            for y in (1.395, 1.601)
        ]
        p.add(hull(pts, f), iron)
        p.c((0.718, 1.609, 0.794), 0.019, 0.017, steel, f, 6)
    frame(p, top, 0, 1.548, 2.16, 2.16, 0.228, 0.177, 0.12, graphite)
    frame(p, top, 0, 1.565, 1.947, 1.947, 0.564, 0.063, 0.133, steel)
    frame(p, top, 0, 1.619, 1.836, 1.836, 0.531, 0.011, 0.014, ice)
    turntable(p)
    for port in IN_PORTS + OUT_PORTS:
        f = at(ry=yaw_of(port))
        inlet = port in IN_PORTS
        casing(p, f)
        corner(p, f @ at(ry=math.pi / 4))
        tunnel(p, f, inlet)
        lane(p, f, inlet)
        for s in (-1, 1):
            p.c((s * 0.371, 1.638, 0.939), 0.019, 0.011, iron, f, 6)
        p.b((0, 1.563, 0.959), (0.354, 0.083, 0.162), iron, 0.009, f)
        for s in (-1, 1):
            p.b((s * 0.516, 1.543, 1.08), (0.024, 0.095, 0.011), iron, 0, f)
            p.c((s * 0.261, 1.61, 0.993), 0.015, 0.009, steel, f, 6)
    return p.build("splitter_body", 0.165, rays=12)


def build_all():
    glass = Cell()
    # Annular glazing around the hub.
    frame(glass, at(rx=-math.pi / 2), 0, 1.644, 1.862, 1.862, 0.536, 0.591, 0.006, steel)
    return [body(), rotor(), glass.build("splitter_glass", 0)]


def export_splitter():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    for obj in build_all():
        print(obj.name, tris(obj))
        if tris(obj) < 650:
            continue
        low = obj.copy()
        low.name = obj.name + "_lod1"
        low.data = obj.data.copy()
        bpy.context.collection.objects.link(low)
        decimate_to(low, int(tris(obj) * 0.21), low.name)
    path = os.path.join(HERE, "../../../assets/machines/splitter.glb")
    export_glb(path)
    pack_surface(path)


if __name__ == "__main__":
    export_splitter()
