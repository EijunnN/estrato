"""The manufacturing items: heavy frame, quantum processor, orbital module and propulsion core, in the same format and
conventions as models.py (origin at the bottom center, long side along +Z, a few hundred triangles each), each with an
emissive accent so it stands out on a belt and in the hotbar."""

import math

from mathutils import Vector

from kit import Part, at, box, cyl, frame, lathe, mat, sphere

TITANIUM = mat("#9aa1a9", rough=0.3, metal=0.95)
TITANIUM_DARK = mat("#5f666e", rough=0.36, metal=0.9)
BOLT = mat("#d6dbe2", rough=0.2, metal=1.0)
MARK = mat("#37d8ff", glow=1.0, rough=0.25)
HAZARD = mat("#e8b21e", rough=0.45, metal=0.1)
SUBSTRATE = mat("#141a2a", rough=0.45, metal=0.25)
GOLD = mat("#d8a740", rough=0.25, metal=1.0)
SPREADER = mat("#a9afb8", rough=0.26, metal=1.0)
DIE = mat("#07090b", rough=0.12, metal=0.3)
CORE_VIOLET = mat("#a45cff", glow=1.4, rough=0.2)
CORE_CYAN = mat("#37e8ff", glow=1.2, rough=0.2)
CORE_GLASS = mat("#8a5cff", glow=0.45, rough=0.04, metal=0.3)
TRACE = mat("#6fd8ff", glow=0.6, rough=0.3)
SMD = mat("#3d4249", rough=0.36, metal=0.8)
HULL = mat("#e8e8ec", rough=0.35, metal=0.25)
SILVER = mat("#c4cad2", rough=0.22, metal=1.0)
WINDOW = mat("#5fe6ff", glow=1.2, rough=0.1)
PV = mat("#1d3466", glow=0.08, rough=0.2, metal=0.5)
GUNMETAL = mat("#3d4249", rough=0.36, metal=0.8)
COPPER = mat("#c8743c", rough=0.3, metal=1.0)
THRUST = mat("#3dffd0", glow=1.3, rough=0.2)
THRUST_DIM = mat("#1fa7a0", glow=0.7, rough=0.25)
BELL_DARK = mat("#22262c", rough=0.4, metal=0.7)


def strut(p, a, b, w, h, m, bevel=0.003, segs=1):
    """A square bar from a to b (its height h along the side normal that stays nearest +Y)."""
    a, b = Vector(a), Vector(b)
    d = b - a
    up = Vector((0, 1, 0)) if abs(d.normalized().y) < 0.95 else Vector((1, 0, 0))
    p.add(box(d.length, h, w, frame((a + b) / 2, d, up), bevel=bevel, segs=segs), m)


def heavy_frame():
    """A box-truss segment along Z: four titanium chords, Warren lacing on the sides, X bracing on top, bolted gussets at
    the end nodes, a hazard band and a glowing cyan serial plate."""
    p = Part()
    length, hw, y0, y1, t = 0.42, 0.1, 0.018, 0.17, 0.036
    for sx in (-1, 1):
        for y in (y0, y1):
            p.add(box(t, t, length, at(sx * hw, y, 0), bevel=0.004, segs=1), TITANIUM)
    for z in (-length / 2 + t / 2, length / 2 - t / 2):  # end frames
        for y in (y0, y1):
            p.add(box(2 * hw, t * 0.9, t * 0.9, at(0, y, z), bevel=0.004, segs=1), TITANIUM)
        for sx in (-1, 1):
            p.add(box(t * 0.9, y1 - y0, t * 0.9, at(sx * hw, (y0 + y1) / 2, z), bevel=0.004, segs=1), TITANIUM)
    zs = (-0.19, -0.095, 0.0, 0.095, 0.19)
    for sx in (-1, 1):  # Warren lacing on each side
        for k in range(4):
            ya, yb = (y0, y1) if k % 2 == 0 else (y1, y0)
            strut(p, (sx * hw, ya, zs[k]), (sx * hw, yb, zs[k + 1]), 0.02, 0.022, TITANIUM_DARK)
    for s in (-1, 1):  # X bracing on top
        strut(p, (-hw, y1, s * -0.17), (hw, y1, s * 0.17), 0.018, 0.016, TITANIUM_DARK)
    for sx in (-1, 1):  # gussets with three bolts at the end nodes
        for z in (-0.17, 0.17):
            for y in (y0 + 0.01, y1 - 0.01):
                x = sx * (hw + t / 2 + 0.003)
                p.add(box(0.006, 0.06, 0.07, at(x, y + (0.02 if y < 0.1 else -0.02), z), bevel=0.0, segs=1), TITANIUM_DARK)
                for dz in (-0.022, 0.022):
                    p.add(cyl(0.006, 0.006, 0.008, at(x + sx * 0.005, y + (0.02 if y < 0.1 else -0.02) + 0.0, z + dz, rz=math.pi / 2), segs=6, bevel=0.0), BOLT)
    for k in range(4):  # hazard band round one top chord
        p.add(box(t + 0.004, 0.006, 0.02, at(hw, y1 + t / 2 + 0.002, -0.06 + k * 0.025), bevel=0.0, segs=1), HAZARD if k % 2 == 0 else GUNMETAL)
    p.add(box(0.09, 0.006, 0.026, at(0, y1 + t / 2 * 0.9 + 0.003, length / 2 - t / 2), bevel=0.0, segs=1), MARK)  # serial plate
    p.add(box(0.006, 0.026, 0.08, at(-(hw + t / 2 + 0.002), (y0 + y1) / 2, 0.0), bevel=0.0, segs=1), MARK)
    return p.build("item_heavy_frame", 0.04, rays=12)


def quantum_cpu():
    """A processor module: a dark substrate with gold contacts, a steel heat spreader round a glass dome over a glowing
    violet core ringed in cyan, cyan traces and a few capacitors."""
    p = Part()
    s, th = 0.3, 0.03
    p.add(box(s, th, s, at(0, th / 2, 0), bevel=0.005, segs=1), SUBSTRATE)
    n = 9
    for k in range(n):  # gold contacts along the edges
        c = -s / 2 + 0.03 + k * (s - 0.06) / (n - 1)
        for sx in (-1, 1):
            p.add(box(0.03, 0.004, 0.014, at(sx * (s / 2 - 0.02), th + 0.002, c), bevel=0.0, segs=1), GOLD)
            p.add(box(0.014, 0.004, 0.03, at(c, th + 0.002, sx * (s / 2 - 0.02)), bevel=0.0, segs=1), GOLD)
    for k in range(4):  # glowing traces from the spreader toward the contacts
        a = k * math.pi / 2 + math.pi / 4
        f = at(0, th + 0.002, 0, ry=a)
        p.add(box(0.006, 0.003, 0.06, f @ at(0, 0, 0.13), bevel=0.0, segs=1), TRACE)
    sp, sh = 0.17, 0.03  # heat spreader frame
    for sx in (-1, 1):
        p.add(box(0.03, sh, sp, at(sx * (sp / 2 - 0.015), th + sh / 2, 0), bevel=0.004, segs=1), SPREADER)
        p.add(box(sp - 0.06, sh, 0.03, at(0, th + sh / 2, sx * (sp / 2 - 0.015)), bevel=0.004, segs=1), SPREADER)
    p.add(box(sp - 0.05, 0.02, sp - 0.05, at(0, th + 0.01, 0), bevel=0.002), DIE)
    p.add(cyl(0.05, 0.05, 0.02, at(0, th + 0.025, 0), segs=20, bevel=0.0), CORE_VIOLET)
    p.add(lathe([(0.056, th + 0.022), (0.064, th + 0.022), (0.064, th + 0.034), (0.056, th + 0.034), (0.056, th + 0.022)], at(), 20), CORE_CYAN)
    dome = [(0.056, th + 0.034), (0.052, th + 0.05), (0.04, th + 0.066), (0.022, th + 0.076), (0.0, th + 0.079)]
    p.add(lathe(dome, at(), 24, cap=False), CORE_GLASS)
    for k in range(4):  # corner screws of the spreader
        a = k * math.pi / 2 + math.pi / 4
        p.add(cyl(0.008, 0.008, 0.006, at(math.sin(a) * 0.084, th + sh + 0.003, math.cos(a) * 0.084), segs=8, bevel=0.0), GUNMETAL)
    for x, z, ry in ((0.11, 0.1, 0.0), (-0.11, 0.1, 0.0), (0.11, -0.1, 1.57), (-0.1, -0.11, 1.57), (0.0, -0.115, 0.0)):  # capacitors
        p.add(box(0.022, 0.012, 0.012, at(x, th + 0.006, z, ry=ry), bevel=0.0, segs=1), SMD)
    p.add(box(0.03, 0.004, 0.012, at(-0.105, th + 0.002, -0.105), bevel=0.0, segs=1), CORE_VIOLET)  # pin-1 marker
    return p.build("item_quantum_cpu", 0.04, rays=12)


def orbital_module():
    """A compact space-station module along Z: white hull in panel courses, a docking ring at the front with a glowing
    guide ring, a domed aft end, cyan windows down both flanks and two short solar wings."""
    p = Part()
    r, length = 0.09, 0.28
    y = r + 0.004
    along = lambda z, **kw: at(0, y, z, rx=math.pi / 2, **kw)  # noqa: E731 - local Y runs along +Z
    p.add(cyl(r, r, length, along(0.0), segs=20, bevel=0.004), HULL)
    for z in (-0.09, 0.0, 0.09):  # panel seams
        p.add(cyl(r + 0.003, r + 0.003, 0.008, along(z), segs=20, bevel=0.0), SILVER)
    # front: neck, docking ring and its glowing guide
    p.add(cyl(0.062, 0.062, 0.04, along(length / 2 + 0.02), segs=20, bevel=0.003), SILVER)
    p.add(lathe([(0.05, 0.0), (0.078, 0.0), (0.078, 0.022), (0.05, 0.022), (0.05, 0.0)], along(length / 2 + 0.035), 20), SILVER)
    p.add(cyl(0.05, 0.05, 0.006, along(length / 2 + 0.058), segs=20, bevel=0.0), GUNMETAL)
    p.add(lathe([(0.056, 0.0), (0.066, 0.0), (0.066, 0.006), (0.056, 0.006), (0.056, 0.0)], along(length / 2 + 0.056), 20), WINDOW)
    # aft: a dome and a small thruster block
    p.add(lathe([(r, 0.0), (0.084, -0.02), (0.065, -0.04), (0.035, -0.055), (0.0, -0.06)], along(-length / 2), 20), HULL)
    p.add(cyl(0.025, 0.035, 0.03, along(-length / 2 - 0.07), segs=12, bevel=0.003), GUNMETAL)
    # windows down both flanks and a row along the top
    for a in (math.pi / 2, -math.pi / 2, 0.0):
        for k in range(4 if a else 3):
            z = -0.1 + k * (0.2 / 3 if a else 0.1)
            if a == 0.0:
                z = -0.08 + k * 0.08
            pos = (math.sin(a) * (r + 0.001), y + math.cos(a) * (r + 0.001), z)
            p.add(box(0.026, 0.006, 0.03, at(*pos, rz=-a), bevel=0.0, segs=1), WINDOW)
    # solar wings on short struts, a little behind the middle
    for sx in (-1, 1):
        p.add(cyl(0.008, 0.008, 0.05, at(sx * (r + 0.02), y, -0.03, rz=math.pi / 2), segs=8, bevel=0.0), SILVER)
        p.add(box(0.1, 0.006, 0.1, at(sx * (r + 0.095), y, -0.03), bevel=0.002), SILVER)
        p.add(box(0.092, 0.008, 0.092, at(sx * (r + 0.095), y, -0.03), bevel=0.0, segs=1), PV)
        p.add(box(0.004, 0.009, 0.09, at(sx * (r + 0.095), y, -0.03), bevel=0.0, segs=1), SILVER)
    # cradle under the hull so it sits on a belt
    for z in (-0.08, 0.08):
        p.add(box(0.1, 0.03, 0.02, at(0, 0.015, z), bevel=0.003), GUNMETAL)
    return p.build("item_orbital_module", 0.04, rays=12)


def propulsion_core():
    """A thruster core along Z: a dark nozzle bell glowing teal inside at the back, a titanium chamber ringed by three
    glowing green-blue bands, an injector dome with copper feed lines, a cradle under it."""
    p = Part()
    y = 0.122
    along = lambda z, **kw: at(0, y, z, rx=math.pi / 2, **kw)  # noqa: E731 - local Y runs along +Z
    # bell: outer skin, glowing inner skin, copper lip
    outer = [(0.12, -0.21), (0.108, -0.17), (0.085, -0.12), (0.06, -0.075), (0.05, -0.05)]
    p.add(lathe([(r, z) for r, z in outer], along(0.0), 20), BELL_DARK)
    p.add(lathe([(r - 0.01, z) for r, z in reversed(outer)], along(0.0), 20), THRUST_DIM)
    p.add(lathe([(0.11, -0.212), (0.124, -0.212), (0.124, -0.2), (0.11, -0.2), (0.11, -0.212)], along(0.0), 20), COPPER)
    p.add(cyl(0.04, 0.04, 0.004, along(-0.055), segs=16, bevel=0.0), THRUST)  # the throat, seen down the bell
    for k in range(3):  # cooling bands on the bell
        z = -0.18 + k * 0.045
        rr = 0.112 - k * 0.017
        p.add(cyl(rr + 0.004, rr + 0.004, 0.008, along(z), segs=20, bevel=0.0), GUNMETAL)
    # throat and chamber
    p.add(cyl(0.05, 0.05, 0.04, along(-0.035), segs=20, bevel=0.003), GUNMETAL)
    p.add(cyl(0.082, 0.082, 0.16, along(0.06), segs=20, bevel=0.005), TITANIUM)
    for z in (0.005, 0.06, 0.115):
        p.add(cyl(0.087, 0.087, 0.018, along(z), segs=20, bevel=0.0), THRUST)
        for dz in (-0.014, 0.014):
            p.add(cyl(0.085, 0.085, 0.006, along(z + dz), segs=20, bevel=0.0), GUNMETAL)
    # injector dome and feed lines
    p.add(lathe([(0.082, 0.14), (0.078, 0.16), (0.06, 0.18), (0.03, 0.195), (0.0, 0.2)], along(0.0), 20), GUNMETAL)
    p.add(cyl(0.022, 0.022, 0.012, along(0.203), segs=12, bevel=0.0), THRUST)
    for a in (0.6, -0.6, math.pi):
        off = Vector((math.sin(a) * 0.095, math.cos(a) * 0.095, 0))
        pts = [Vector((off.x, y + off.y, 0.15)), Vector((off.x, y + off.y, -0.03)), Vector((off.x * 0.62, y + off.y * 0.62, -0.06))]
        for u, v in zip(pts, pts[1:]):
            d = v - u
            p.add(cyl(0.008, 0.008, d.length, frame((u + v) / 2, d.orthogonal(), d), segs=8, bevel=0.0), COPPER)
    # cradle
    for z in (0.02, 0.1):
        p.add(box(0.12, 0.045, 0.025, at(0, 0.0225, z), bevel=0.004), GUNMETAL)
    p.add(box(0.03, 0.004, 0.05, at(0.0, 0.046, 0.06), bevel=0.0, segs=1), HAZARD)
    return p.build("item_propulsion_core", 0.04, rays=12)


def build_all():
    return [heavy_frame(), quantum_cpu(), orbital_module(), propulsion_core()]
