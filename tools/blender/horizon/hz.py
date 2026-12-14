"""Shared kit of the Horizonte line (G8): palette and hard-surface builders, in game metres, Y up.

Everything is authored in the exported glTF space (kit.Part converts to Blender and back): +Y up, a vehicle's nose
toward +Z. Builders return temporary objects for Part.add, or take the Part as their first argument.
"""
import os
import sys
from math import atan2, cos, hypot, pi, radians, sin, tau  # noqa: F401

HERE = os.path.dirname(os.path.abspath(__file__))
BLENDER = os.path.dirname(HERE)
for _d in (os.path.join(BLENDER, "machines"), BLENDER, HERE):
    if _d not in sys.path:
        sys.path.insert(0, _d)

import bmesh  # noqa: E402
from mathutils import Matrix, Vector  # noqa: E402

from gravity import blk as _blk  # noqa: E402
import bpy  # noqa: E402
import kit  # noqa: E402
from kit import M, _finish, at, box, flat, frame, hull, lathe, mat, surf  # noqa: E402,F401
from train_model import rod  # noqa: E402,F401

GRAPHITE = mat("#171a24", rough=.32, metal=.7)
DARK = mat("#0c0e13", rough=.5, metal=.4)
SLATE = mat("#39404f", rough=.38, metal=.75)
STEEL = mat("#6d7684", rough=.34, metal=.85)
TITAN = mat("#c3cad3", rough=.27, metal=.9)
ARMOR = mat("#dfe3e6", rough=.4, metal=.25)  # ceramic-white armour
CERAM = mat("#ece8de", rough=.3, metal=.05)
GOLD = mat("#e8a344", rough=.3, metal=.75)
COPPER = mat("#b65629", rough=.28, metal=.89)
HAZARD = M["hazard"]
GLASS = mat("#0b1218", glow=.04, rough=.06, metal=.7)
CELL = mat("#16234a", rough=.2, metal=.6)
MIRROR = mat("#aeb9c9", rough=.08, metal=1.0)
AMBER = mat("#ffb05a", glow=2.0, rough=.2)
AMBER_LOW = mat("#ffb05a", glow=.9, rough=.25)
HEAT = mat("#7d5230", glow=.3, rough=.45, metal=.4)  # radiator faces: faint, the client scales it with heat
EMBER = mat("#ff7a2e", glow=1.2, rough=.25)
HOT = mat("#ffe2b8", glow=2.4, rough=.2)
CYAN = mat("#8fe9ff", glow=1.8, rough=.2)
CYAN_LOW = mat("#8fe9ff", glow=.8, rough=.2)
NAV_RED = mat("#ff3a30", glow=2.2, rough=.2)
NAV_GREEN = mat("#3dff7a", glow=2.0, rough=.2)
LAMP = mat("#fff1d6", glow=2.4, rough=.2)
I = Matrix()


class Part(kit.Part):
    """kit.Part that can also build the far model: a Part named in Part.LOD leaves out every primitive smaller than
    its rule's size, or thinner than its thickness across the two smaller dimensions, so a _lod1 keeps whole masses
    and main members instead of the shards a blind collapse makes of a lattice."""

    LOD = None  # {mesh name: (size, thickness)} while far models are built

    def __init__(self, name=None):
        super().__init__()
        self.rule = Part.LOD.get(name) if Part.LOD and name else None
        self.force = False  # set around primitives a far model must keep (truss chords)

    def add(self, obj, material, mirror=False):
        if self.rule and not self.force:
            sc = obj.matrix_world.to_scale()
            co = [v.co for v in obj.data.vertices]
            dims = sorted((max(c[i] for c in co) - min(c[i] for c in co)) * abs(sc[i]) for i in range(3))
            if dims[2] < self.rule[0] or dims[1] < self.rule[1]:
                me = obj.data
                bpy.data.objects.remove(obj)
                bpy.data.meshes.remove(me)
                return self
        return super().add(obj, material, mirror)
CHAMFER = True  # False while a ship-scale family is built: a 5 cm chamfer on a 50 m structure only costs triangles


def blk(p, size, pose, m, bevel=None, taper=(1.0, 1.0)):
    """gravity.blk, except that a bar (two small dimensions) is always the smooth 8-vertex block: it reads as a
    rounded member and costs a third of the vertices of a flat-shaded box."""
    a, b, c = sorted(size)
    if bevel and 0 < bevel <= .08 and not CHAMFER:
        bevel = 0
    if bevel == 0 and (b < .17 or (b < .3 and c > 4 * b)):
        bevel = -1
    _blk(p, size, pose, m, bevel, taper)


def V(*p):
    return Vector(p[0] if len(p) == 1 else p)


def mesh(verts, faces, pose=None, sharp=.5, recalc=False):
    """Object from raw geometry; edges whose faces meet at more than sharp radians stay hard."""
    bm = bmesh.new()
    vs = [bm.verts.new(v) for v in verts]
    for f in faces:
        try:
            bm.faces.new([vs[i] for i in f])
        except ValueError:
            pass
    if recalc:
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    if sharp is not None:
        bm.normal_update()
        for e in bm.edges:
            if len(e.link_faces) == 2 and e.calc_face_angle(0) > sharp:
                e.smooth = False
    return _finish(bm, pose or Matrix())


def basis(a, b, up=(0, 1, 0)):
    a, b = Vector(a), Vector(b)
    d = b - a
    length = d.length
    d = d / length
    u = Vector(up)
    if abs(d.dot(u)) > .97:
        u = Vector((1, 0, 0)) if abs(d.x) < .9 else Vector((0, 0, 1))
    side = d.cross(u).normalized()
    return a, b, d, length, side, side.cross(d).normalized()


def ypose(a, b, up=(0, 1, 0)):
    """Pose whose local Y runs from a to b (origin at the middle) and its length."""
    a, b, d, length, side, _u = basis(a, b, up)
    return frame((a + b) / 2, side, d), length


def beam(p, a, b, w, d, m, up=(0, 1, 0), bevel=None):
    """Box member from a to b, w wide across and d deep along up."""
    pose, length = ypose(a, b, up)
    if bevel is None:
        bevel = 0 if min(w, d) >= .3 or length < 4 * max(w, d) else -1
    blk(p, (w, length, d), pose, m, bevel)


def stick(p, a, b, r, m, n=4, caps=False, r1=None, up=(0, 1, 0), spin=.5):
    """Light member: an n-sided prism (open-ended unless caps), smooth shaded."""
    a, b, d, _len, side, upn = basis(a, b, up)
    r1 = r if r1 is None else r1
    if Part.LOD:
        n, caps = min(n, 4), False
    verts = []
    for c, rr in ((a, r), (b, r1)):
        for i in range(n):
            t = (i + spin) / n * tau
            verts.append(c + (side * cos(t) + d.cross(side) * sin(t)) * rr)  # side x (d x side) = d
    faces = [(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(n)]
    if caps:
        faces += [tuple(range(n))[::-1], tuple(range(n, 2 * n))]
    p.add(mesh(verts, faces, None, 1.2 if caps else None), m)


def sweep(p, pts, r, m, n=6, caps=False, up=(0, 1, 0)):
    """Pipe or cable through pts with mitred joints."""
    pts = [Vector(q) for q in pts]
    if Part.LOD:
        n, caps = 3, False
    _a, _b, d0, _l, side, _u = basis(pts[0], pts[1], up)
    verts, faces = [], []
    for k, c in enumerate(pts):
        t = ((pts[min(k + 1, len(pts) - 1)] - c).normalized() + (c - pts[max(k - 1, 0)]).normalized() if 0 < k < len(pts) - 1
             else (pts[1] - pts[0]) if k == 0 else (pts[-1] - pts[-2])).normalized()
        side = (side - t * side.dot(t)).normalized()
        w = t.cross(side)
        verts += [c + (side * cos(i / n * tau) + w * sin(i / n * tau)) * r for i in range(n)]
        if k:
            o = (k - 1) * n
            faces += [(o + i, o + (i + 1) % n, o + n + (i + 1) % n, o + n + i) for i in range(n)]
    if caps:
        faces += [tuple(range(n))[::-1], tuple(range(len(verts) - n, len(verts)))]
    p.add(mesh(verts, faces, None, 1.3 if caps else None), m)


def arc_pts(c, r, a0, a1, n, plane="xy"):
    """Points on an arc around c: angle 0 = +X (xy, xz) or +Z (zy), turning toward +Y (or +Z for xz)."""
    out = []
    for i in range(n + 1):
        a = a0 + (a1 - a0) * i / n
        u, v = r * cos(a), r * sin(a)
        out.append(Vector(c) + (Vector((u, v, 0)) if plane == "xy" else Vector((u, 0, v)) if plane == "xz" else Vector((0, v, u))))
    return out


def truss(p, a, b, w, h, bays, m, chord=.09, web=.055, up=(0, 1, 0), tri=False, mw=None, diag=True, frames=True):
    """Lattice girder from a to b: longerons, a frame at every bay and alternating diagonals."""
    a, b, d, length, side, upn = basis(a, b, up)
    mw = mw or m
    offs = [(-w / 2, h / 2), (w / 2, h / 2), (0, -h / 2)] if tri else [(-w / 2, -h / 2), (w / 2, -h / 2), (w / 2, h / 2), (-w / 2, h / 2)]
    n = len(offs)

    def corner(i, t):
        return a + d * (length * t) + side * offs[i % n][0] + upn * offs[i % n][1]

    if getattr(p, "rule", None):  # far model: chords and every other frame, kept whatever their size
        p.force = True
        for i in range(n):
            stick(p, corner(i, 0), corner(i, 1), chord, m, 4, up=upn)
        for j in range(0, bays + 1, 2):
            for i in range(n):
                stick(p, corner(i, j / bays), corner(i + 1, j / bays), web, mw, 3)
        p.force = False
        return
    for i in range(n):
        stick(p, corner(i, 0), corner(i, 1), chord, m, 4, caps=True, up=upn)
    for j in range(bays + 1):
        t = j / bays
        if frames or j in (0, bays):
            for i in range(n):
                stick(p, corner(i, t), corner(i + 1, t), web, mw, 4)
        if diag and j < bays:
            t1 = (j + 1) / bays
            for i in range(n):
                if (i + j) % 2:
                    stick(p, corner(i, t), corner(i + 1, t1), web * .8, mw, 3)
                else:
                    stick(p, corner(i + 1, t), corner(i, t1), web * .8, mw, 3)


def octa(z, w, h, ct=None, cb=None, y=0.0, x=0.0):
    """Chamfered-rectangle hull section at z (half sizes w, h; top and bottom chamfers). Side k runs from point k:
    0 = +X flank, 1 = upper +X chamfer, 2 = roof, 3 = upper -X chamfer, 4 = -X flank, 5, 6 = belly, 7."""
    ct = min(w, h) * .3 if ct is None else ct
    cb = ct if cb is None else cb
    return [Vector((x + px, y + py, z)) for px, py in
            ((w, -h + cb), (w, h - ct), (w - ct, h), (-w + ct, h), (-w, h - ct), (-w, -h + cb), (-w + cb, -h), (w - cb, -h))]


def oval(z, w, h, n=12, y=0.0, x=0.0, e=1.0):
    """Superellipse section at z (e below 1 is squarer)."""
    out = []
    for i in range(n):
        t = (i + .5) / n * tau
        c, s = cos(t), sin(t)
        out.append(Vector((x + w * abs(c) ** e * (1 if c >= 0 else -1), y + h * abs(s) ** e * (1 if s >= 0 else -1), z)))
    return out


def loft(secs, pose=None, caps=True, sharp=.3):
    """Skin through equal-count closed sections."""
    n = len(secs[0])
    verts = [q for s in secs for q in s]
    faces = [(k * n + i, k * n + (i + 1) % n, (k + 1) * n + (i + 1) % n, (k + 1) * n + i) for k in range(len(secs) - 1) for i in range(n)]
    if caps:
        faces += [tuple(range(n)), tuple(range(len(verts) - n, len(verts)))]
    return mesh(verts, faces, pose, sharp, recalc=True)


def slab(p, pts, out, m, lift=.05, sink=.03, pose=None):
    """Raised plate over the flat polygon pts (looking along out), with skirts down to the surface under it."""
    pts = [Vector(q) for q in pts]
    n = (pts[1] - pts[0]).cross(pts[2] - pts[0])
    if n.dot(Vector(out)) < 0:
        pts = pts[::-1]
    o = Vector(out).normalized()
    k = len(pts)
    verts = [q + o * lift for q in pts] + [q - o * sink for q in pts]
    faces = [tuple(range(k))] + ([(i, k + i, k + (i + 1) % k, (i + 1) % k) for i in range(k)] if lift + sink > .09 else [])
    p.add(mesh(verts, faces, pose, .3), m)


def skin_panels(p, secs, sides, m, lift=.05, inset=.09, split=1, only=None, pose=None, alt=None):
    """Armour plates over the facets of a loft: one raised plate per side and bay (split = plates along a bay)."""
    n = len(secs[0])
    for k in range(len(secs) - 1):
        if only is not None and k not in only:
            continue
        s0, s1 = secs[k], secs[k + 1]
        mid = sum(s0 + s1, Vector()) / (2 * n)
        for side in sides:
            a, b, c, d = s0[side], s0[(side + 1) % n], s1[(side + 1) % n], s1[side]
            lu, lv = ((b - a).length + (c - d).length) / 2, ((d - a).length + (c - b).length) / 2
            if lu < inset * 2.6 or lv < inset * 2.6:
                continue
            iu = inset / lu

            def pt(u, v):
                return (a.lerp(b, u)).lerp(d.lerp(c, u), v)

            for j in range(split):
                v0, v1 = j / split + inset / lv, (j + 1) / split - inset / lv
                quad = [pt(iu, v0), pt(1 - iu, v0), pt(1 - iu, v1), pt(iu, v1)]
                nrm = (quad[1] - quad[0]).cross(quad[3] - quad[0])
                if nrm.dot(sum(quad, Vector()) / 4 - mid) < 0:
                    nrm = -nrm
                slab(p, quad, nrm, alt if alt is not None and (k + side + j) % 2 else m, lift, pose=pose)


def cyl(r0, r1, h, m, segs=16, bevel=0.002, bsegs=1):
    """kit.cyl; the far model gets about half the sides and no cap bevel."""
    if Part.LOD:
        segs, bevel = max(5, (segs * 5) // 9), 0
    return kit.cyl(r0, r1, h, m, segs=segs, bevel=bevel, bsegs=bsegs)


def sphere(r, m, u=20, v=12):
    if Part.LOD:
        u, v = max(6, u // 2), max(4, v // 2)
    return kit.sphere(r, m, u=u, v=v)


def rev(profile, pose=None, segs=24, a0=0.0, a1=tau, sharp=.5, flip=False):
    """Revolve (radius, y) pairs around Y with no segment cap; a0..a1 for a partial arc (0 = +Z, 90 deg = +X).
    Open profiles keep the metal on the left of the walk (going up looks out, going in looks up); a closed profile
    (first point repeated) becomes a solid ring or a capped arc."""
    full = abs(abs(a1 - a0) - tau) < 1e-6
    if Part.LOD and segs > 6:
        segs = max(6, (segs * 5) // 9) if full else segs if segs <= 12 else segs // 2
    closed = len(profile) > 2 and hypot(profile[0][0] - profile[-1][0], profile[0][1] - profile[-1][1]) < 1e-6
    prof = profile[:-1] if closed else profile
    n = segs if full else segs + 1
    verts = [(r * sin(a0 + (a1 - a0) * j / segs), y, r * cos(a0 + (a1 - a0) * j / segs)) for r, y in prof for j in range(n)]
    m = len(prof)
    faces = []
    for k in range(m if closed else m - 1):
        k2 = (k + 1) % m
        for j in range(segs):
            j2 = (j + 1) % n
            f = (k * n + j, k * n + j2, k2 * n + j2, k2 * n + j)
            faces.append(f[::-1] if flip else f)
    if closed and not full:
        faces += [tuple(k * n for k in range(m)), tuple(k * n + segs for k in range(m))]
    return mesh(verts, faces, pose, sharp, recalc=closed)


def band(p, r, w, h, pose, m, segs=24, a0=0.0, a1=tau):
    """Rectangular-section ring or arc: outer radius r, radial width w, half height h."""
    if getattr(p, "rule", None) and max(w, 2 * h) < .35:
        return  # straps and flanges are not part of a far model
    p.add(rev([(r - w, -h), (r, -h), (r, h), (r - w, h), (r - w, -h)], pose, segs, a0, a1, sharp=.5 if max(w, 2 * h) >= .2 else None), m)


def prism(poly, t, pose=None, sharp=.3):
    """Flat plate: the polygon poly (x, z pairs) extruded t along Y, centred."""
    k = len(poly)
    verts = [(x, -t / 2, z) for x, z in poly] + [(x, t / 2, z) for x, z in poly]
    faces = [tuple(range(k)), tuple(range(k, 2 * k))] + [(i, (i + 1) % k, k + (i + 1) % k, k + i) for i in range(k)]
    return mesh(verts, faces, pose, sharp, recalc=True)


def tank(p, a, b, r, m, segs=12, bands=None, up=(0, 1, 0)):
    """Capsule tank from a to b (cylinder ends; domes beyond), with optional strap bands."""
    pose, length = ypose(a, b, up)
    h = length / 2
    prof = [(0, -h - .6 * r), (.5 * r, -h - .48 * r), (.86 * r, -h - .2 * r), (r, -h + .08 * r), (r, h - .08 * r), (.86 * r, h + .2 * r), (.5 * r, h + .48 * r), (0, h + .6 * r)]
    p.add(rev(prof, pose, segs, sharp=None), m)
    if bands:
        for t in (-.62, .62):
            band(p, r * 1.04, r * .08, r * .07, pose @ at(0, h * t, 0), bands, segs)


def dish(p, pose, r, depth, m_back, m_front, segs=20, steps=4, thick=.06, r0=0.0, sharp=None):
    """Paraboloid opening toward the pose's +Y, its vertex at the pose origin."""
    ts = [i / steps for i in range(steps + 1)]
    back = [(r0 + (r - r0) * t, depth * t * t - thick) for t in ts] + [(r + thick * .3, depth - thick * .5), (r, depth)]
    front = [(r0 + (r - r0) * t, depth * t * t) for t in reversed(ts)]
    p.add(rev(back, pose, segs, sharp=sharp), m_back)
    p.add(rev(front, pose, segs, sharp=sharp), m_front)


def handrail(p, pts, up, m, h=1.0, r=.028, mid=True):
    """Rail through pts lifted h along up, a post at each point."""
    u = Vector(up).normalized()
    pts = [Vector(q) for q in pts]
    sweep(p, [q + u * h for q in pts], r, m, 4, up=u)
    if mid:
        sweep(p, [q + u * h * .5 for q in pts], r * .8, m, 3, up=u)
    for q in pts:
        stick(p, q, q + u * h, r, m, 3)


def navlight(p, pos, m, size=.12, out=(0, 1, 0), base=STEEL):
    """Small lamp on a collar."""
    o = Vector(out).normalized()
    pose, _l = ypose(Vector(pos), Vector(pos) + o)
    p.add(box(size * 1.3, size * .7, size * 1.3, pose @ at(0, -.5 + size * .35, 0), bevel=0), base)
    p.add(sphere(size * .6, pose @ at(0, -.5 + size * .8, 0), u=6, v=3), m)


def antenna(p, a, b, m=TITAN, r=.03, tip=None):
    stick(p, a, b, r, m, 3, r1=r * .4)
    if tip:
        p.add(sphere(r * 2.2, at(*b), u=6, v=4), tip)


def rcs(p, pose, m=SLATE, s=1.0):
    """Reaction-control quad: a block with four small bells (local +Z out of the hull)."""
    blk(p, (.5 * s, .34 * s, .3 * s), pose @ at(0, 0, .12 * s), m, 0)
    for dx, dy, rz in ((1, 0, -pi / 2), (-1, 0, pi / 2), (0, 1, 0), (0, -1, pi)):
        c = Vector((dx * .25 * s, dy * .18 * s, .14 * s))
        stick(p, pose @ c, pose @ (c + Vector((dx * .2 * s, dy * .2 * s, 0))), .07 * s, TITAN, 5, r1=.13 * s)
    stick(p, pose @ Vector((0, 0, .26 * s)), pose @ Vector((0, 0, .44 * s)), .07 * s, TITAN, 5, r1=.13 * s)


def axes(x, y, z, origin=(0, 0, 0)):
    """Pose whose local X, Y, Z are the given world directions."""
    m = Matrix((Vector(x), Vector(y), Vector(z))).transposed().to_4x4()
    m.translation = Vector(origin)
    return m


def bipyr(p, pose, r, h, mats, n=6, mid=.5, twist=0.0):
    """Cut bipyramid centred on the pose, h tall along Y; its facets cycle through mats so the cut reads when lit."""
    y = (mid - .5) * h
    rim = [(cos(i * tau / n + twist) * r, y, sin(i * tau / n + twist) * r) for i in range(n)]
    for i in range(n):
        a, b = rim[i], rim[(i + 1) % n]
        p.add(mesh([a, b, (0, h / 2, 0)], [(1, 0, 2)], pose, None), mats[i % len(mats)])
        p.add(mesh([a, b, (0, -h / 2, 0)], [(0, 1, 2)], pose, None), mats[(i + 1) % len(mats)])


def bolts(p, pose, r, n, m=TITAN, size=.05, a0=0.0):
    """Ring of bolt heads around the pose's Y axis."""
    for i in range(n):
        p.add(box(size * 1.6, size, size * 1.6, pose @ at(r * sin(a0 + i * tau / n), 0, r * cos(a0 + i * tau / n)), bevel=0), m)
