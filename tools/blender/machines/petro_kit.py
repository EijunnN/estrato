"""Shared vocabulary of the G11 models: metals, primitives bound to a Part, and the sockets every machine shares.

Three.js space (Y up, yaw 0 = +Z, pi/2 = +X), metres. A flange, a belt mouth or an insulator is always modeled from
the machine's generated socket module, never from a number typed here.
"""
from math import atan2, cos, hypot, pi, sin

from mathutils import Vector

from kit import Part, at, box, cyl, frame, hull, lathe, mat, sphere

UP = Vector((0, 1, 0))


def metal(c, m=0.62, r=0.34):
    return mat("#" + c, metal=m, rough=r)


STEEL = metal("a9b4bf", 0.9, 0.28)
GALV = metal("8d99a3", 0.75, 0.42)
INK = metal("121a24", 0.5, 0.45)
IRON = metal("3a4654", 0.7, 0.4)
IVORY = metal("e6e2d6", 0.15, 0.5)
WHITE = metal("f4f2ec", 0.1, 0.42)
COPPER = metal("d2763a", 1.0, 0.3)
BRASS = metal("d9a441", 0.95, 0.3)
RUST = metal("7c4a2e", 0.35, 0.8)
CONCRETE = mat("#7d7a72", rough=0.93)
HAZARD = mat("#f0b81c", rough=0.45, metal=0.1)
RED = metal("c8322c", 0.3, 0.42)
ORANGE = metal("f07a1e", 0.3, 0.42)
BLUE = metal("2f7fd6", 0.35, 0.4)
GREEN = metal("3d9b5a", 0.3, 0.45)
TEAL = metal("1f8f96", 0.4, 0.38)
GLASS = mat("#0f4a63", rough=0.08, metal=0.7, glow=0.05)
ACCENT = mat("#ffffff", tint=1.0, rough=0.42, metal=0.15)  # the builder's suit color
LAMP = mat("#ffffff", rough=0.4)  # recolored by the game (status lamps, gauges)
WARM = mat("#ffe6b0", glow=3.2, rough=0.2)
CYAN = mat("#4fe0ff", glow=2.4, rough=0.2)
NAV_RED = mat("#ff2f28", glow=3.6, rough=0.2)
NAV_GREEN = mat("#36ff7a", glow=3.0, rough=0.2)
EMBER = mat("#ff6a1c", glow=2.8, rough=0.5)
FLAME = mat("#ffb347", glow=4.0, rough=0.5)
OILY = mat("#20141f", rough=0.12, metal=0.6)


class K:
    """A Part with terse primitives. All positions are centers."""

    def __init__(self):
        self.p = Part()

    def B(self, x, y, z, w, h, d, m, b=0.02, rx=0, ry=0, rz=0, taper=(1, 1)):
        self.p.add(box(w, h, d, at(x, y, z, rx, ry, rz), bevel=b, segs=1, taper=taper), m)

    def C(self, x, y, z, r, h, m, r2=None, rx=0, rz=0, ry=0, n=16):
        self.p.add(cyl(r, r if r2 is None else r2, h, at(x, y, z, rx, ry, rz), segs=n, bevel=0), m)

    def R(self, a, b, r, m, n=8):
        a, b = Vector(a), Vector(b)
        d = b - a
        if d.length < 1e-5:
            return
        perp = d.cross(UP) if abs(d.normalized().dot(UP)) < 0.95 else Vector((1, 0, 0))
        self.p.add(cyl(r, r, d.length, frame((a + b) / 2, perp, d), segs=n, bevel=0), m)

    def S(self, x, y, z, r, m, s=(1, 1, 1), u=18, v=10):
        self.p.add(sphere(r, at(x, y, z, s=s), u=u, v=v), m)

    def L(self, profile, m, x=0, y=0, z=0, n=20, rx=0, rz=0, cap=False):
        self.p.add(lathe(profile, at(x, y, z, rx, 0, rz), segs=n, cap=cap), m)

    def H(self, pts, m, bevel=0.0):
        self.p.add(hull(pts, at(), bevel=bevel), m)

    # ---------------------------------------------------------------- compound pieces
    def pipe(self, pts, r, m, n=8, elbow=True):
        """A pipe run through points, with ball elbows."""
        for a, b in zip(pts, pts[1:]):
            self.R(a, b, r, m, n)
        if elbow:
            for q in pts[1:-1]:
                self.S(*q, r * 1.02, m, u=n, v=5)

    def ring(self, x, y, z, r, n, w, h, d, m, a0=0.0):
        for j in range(n):
            a = a0 + j * 2 * pi / n
            self.B(x + sin(a) * r, y, z + cos(a) * r, w, h, d, m, 0, ry=a)

    def band(self, x, y, z, r, m=STEEL, h=0.09, n=20):
        self.C(x, y, z, r, h, m, n=n)

    def hoop(self, x, y, z, r, m=STEEL, h=0.09, t=0.05, n=22):
        """An open ring (a stiffener, a kerb, a walkway) of inner radius `r`, `t` wide and `h` tall."""
        self.L([(r, y - h / 2), (r + t, y - h / 2), (r + t, y + h / 2), (r, y + h / 2)], m, x, 0, z, n)
        self.L([(r, y + h / 2), (r, y - h / 2)], m, x, 0, z, n)

    def spiral(self, x, z, r, a0, a1, y0, y1, width=0.9, m=GALV, rail=True, rise=0.24):
        """A stair winding round a tank of radius `r` from angle a0 at y0 to a1 at y1, on brackets, with an outer rail."""
        n = max(2, round((y1 - y0) / rise))
        rm = r + width / 2 + 0.05
        prev = None
        for j in range(n):
            a = a0 + (a1 - a0) * (j + 0.5) / n
            y = y0 + (y1 - y0) * (j + 1) / n
            self.B(x + sin(a) * rm, y - 0.03, z + cos(a) * rm, abs(a1 - a0) / n * rm * 1.04, 0.06, width, m, 0, ry=a + pi / 2)
            if j % 3 == 0:
                self.R((x + sin(a) * r, y - 0.7, z + cos(a) * r), (x + sin(a) * (r + width), y - 0.08, z + cos(a) * (r + width)), 0.035, IRON, 4)
            q = Vector((x + sin(a) * (r + width + 0.02), y, z + cos(a) * (r + width + 0.02)))
            if rail and j % 2 == 0:
                self.R(q, q + UP * 1.0, 0.028, HAZARD, 4)
                if prev is not None:
                    self.R(prev + UP * 1.0, q + UP * 1.0, 0.034, HAZARD, 5)
                    self.R(prev + UP * 0.5, q + UP * 0.5, 0.024, HAZARD, 4)
                prev = q

    def bolts(self, c, r, n, axis, m=INK, s=0.05):
        """A bolt circle of radius `r` around `c`, in the plane normal to the unit vector `axis`."""
        ax = Vector(axis).normalized()
        u = ax.cross(UP) if abs(ax.dot(UP)) < 0.9 else Vector((1, 0, 0))
        u.normalize()
        v = ax.cross(u)
        for j in range(n):
            a = j * 2 * pi / n
            q = Vector(c) + u * (cos(a) * r) + v * (sin(a) * r)
            self.B(q.x, q.y, q.z, s, s, s, m, 0)

    def tank(self, x, y0, z, r, h, m, dome=0.3, n=24, bands=(), band_m=STEEL):
        """A vertical vessel from y0, with domed ends."""
        d = r * dome
        prof = [(0.01, y0), (r * 0.6, y0 + d * 0.35), (r, y0 + d), (r, y0 + h - d), (r * 0.6, y0 + h - d * 0.35), (0.01, y0 + h)]
        self.L(prof, m, x, 0, z, n)
        for t in bands:
            self.band(x, y0 + h * t, z, r + 0.025, band_m, n=n)

    def bullet(self, a, b, r, m, n=18, bands=2, band_m=STEEL):
        """A horizontal vessel between two points on its axis, with hemispherical heads and saddle bands."""
        a, b = Vector(a), Vector(b)
        self.R(a, b, r, m, n)
        d = (b - a).normalized()
        for q in (a, b):
            self.S(q.x, q.y, q.z, r, m, u=n, v=8)
        for j in range(bands):
            q = a + (b - a) * ((j + 0.5) / bands)
            self.R(q - d * 0.05, q + d * 0.05, r + 0.03, band_m, n)

    def legs(self, x, z, r, y1, n, m=IRON, rr=0.09, brace=True):
        for j in range(n):
            a = j * 2 * pi / n + pi / n
            px, pz = x + sin(a) * r, z + cos(a) * r
            self.R((px, 0, pz), (px, y1, pz), rr, m, 6)
            self.B(px, 0.04, pz, rr * 3.4, 0.08, rr * 3.4, INK, 0)
            if brace:
                a2 = a + 2 * pi / n
                self.R((px, y1 * 0.25, pz), (x + sin(a2) * r, y1 * 0.8, z + cos(a2) * r), rr * 0.45, m, 5)

    def rail(self, pts, m=HAZARD, h=1.05, step=1.3, r=0.03):
        """A handrail along a polyline of deck-level points."""
        for a, b in zip(pts, pts[1:]):
            a, b = Vector(a), Vector(b)
            n = max(1, round((b - a).length / step))
            for j in range(n + 1):
                q = a + (b - a) * (j / n)
                self.R(q, q + UP * h, r, m, 5)
            self.R(a + UP * h, b + UP * h, r * 1.15, m, 6)
            self.R(a + UP * h * 0.52, b + UP * h * 0.52, r * 0.8, m, 5)

    def stairs(self, a, b, width, m=GALV, solid=None, rise=0.25, rail=True):
        """Steps from a to b (centre line, tread tops). `solid`: a height the steps' body goes down to, so the game
        can stand on each of them (machines/shape/body.ts only walks on what starts under 2.2 m)."""
        a, b = Vector(a), Vector(b)
        n = max(1, round(abs(b.y - a.y) / rise))
        run = Vector((b.x - a.x, 0, b.z - a.z))
        yaw = atan2(run.x, run.z)
        side = Vector((cos(yaw), 0, -sin(yaw))) * (width / 2)
        depth = run.length / n
        for j in range(n):
            q = a + (b - a) * ((j + 0.5) / n)
            top = a.y + (b.y - a.y) * (j + 1) / n
            if solid is None:
                self.B(q.x, top - 0.03, q.z, width, 0.06, depth * 0.92, m, 0, ry=yaw)
            else:
                self.B(q.x, (top + solid) / 2, q.z, width, top - solid, depth, m, 0, ry=yaw)
                self.B(q.x, top + 0.006, q.z, width, 0.012, depth * 0.25, HAZARD, 0, ry=yaw)
        if solid is None:
            for s in (-1, 1):
                self.R(a + side * s - UP * 0.12, b + side * s - UP * 0.12, 0.05, IRON, 4)
        if rail:
            for s in (-1, 1):
                self.rail([a + side * s * 0.96, b + side * s * 0.96], step=1.6)

    def ladder(self, x, z, y0, y1, yaw, m=HAZARD, cage=True):
        dx, dz = cos(yaw) * 0.22, -sin(yaw) * 0.22
        ox, oz = sin(yaw) * 0.12, cos(yaw) * 0.12
        for s in (-1, 1):
            self.R((x + s * dx + ox, y0, z + s * dz + oz), (x + s * dx + ox, y1, z + s * dz + oz), 0.028, m, 5)
        n = int((y1 - y0) / 0.32)
        for j in range(n):
            y = y0 + 0.2 + j * 0.32
            self.R((x - dx + ox, y, z - dz + oz), (x + dx + ox, y, z + dz + oz), 0.018, m, 4)
        if cage and y1 - y0 > 4:
            k = 0
            y = y0 + 2.4
            while y < y1:
                self.p.add(cyl(0.36, 0.36, 0.04, at(x + sin(yaw) * 0.46, y, z + cos(yaw) * 0.46), segs=8, bevel=0), m)
                y += 1.1
                k += 1

    def stripes(self, x, y, z, w, h, n, yaw=0.0, vertical=False):
        """Black and yellow hazard chevrons on a plate facing `yaw`."""
        for j in range(n):
            t = (j + 0.5) / n - 0.5
            m = HAZARD if j % 2 == 0 else INK
            ox, oz = cos(yaw) * t * w, -sin(yaw) * t * w
            self.B(x + ox, y, z + oz, w / n, h, 0.02, m, 0, ry=yaw, rz=0 if vertical else 0.45)

    def sign(self, x, y, z, yaw, m=BLUE, w=0.6, h=0.42, bars=3):
        """A signboard: a colored plate with pale bars for text."""
        self.B(x, y, z, w, h, 0.03, m, 0.004, ry=yaw)
        for j in range(bars):
            self.B(x + sin(yaw) * 0.018, y + h * 0.28 - j * h * 0.28, z + cos(yaw) * 0.018, w * (0.75 - 0.15 * (j % 2)), h * 0.1, 0.01, WHITE, 0, ry=yaw)

    def light(self, x, y, z, m=WARM, r=0.09, pole=0.0):
        if pole:
            self.R((x, y - pole, z), (x, y, z), 0.03, IRON, 5)
        self.C(x, y + 0.03, z, r * 1.2, 0.05, INK, n=8)
        self.S(x, y + 0.11, z, r, m, u=8, v=5)

    def flood(self, x, y, z, yaw, m=WARM):
        self.B(x, y, z, 0.42, 0.26, 0.16, INK, 0.02, ry=yaw, rx=0.35)
        self.B(x + sin(yaw) * 0.08, y - 0.03, z + cos(yaw) * 0.08, 0.34, 0.18, 0.02, m, 0, ry=yaw, rx=0.35)

    # ---------------------------------------------------------------- sockets
    def flange(self, port, back=0.6, r=0.3, m=STEEL):
        """A pipe stub ending in a bolted flange exactly at `port` (x, y, z, yaw, flow, lane), reaching `back` m in."""
        x, y, z, yaw, flow = port[:5]
        collar = {"in": HAZARD, "out": CYAN, "any": BRASS}[flow]
        if yaw is None:  # a ring that takes pipes from any side
            self.C(x, y, z, r * 1.5, 0.16, m, n=14)
            self.C(x, y, z, r * 1.62, 0.05, collar, n=14)
            self.bolts((x, y + 0.09, z), r * 1.25, 8, (0, 1, 0))
            return
        d = Vector((sin(yaw), 0, cos(yaw)))
        tip = Vector((x, y, z))
        self.R(tip - d * back, tip - d * 0.04, r, m, 12)
        self.R(tip - d * 0.1, tip, r * 1.5, m, 14)
        self.R(tip - d * 0.2, tip - d * 0.13, r * 1.22, collar, 12)
        self.bolts(tip - d * 0.11, r * 1.28, 8, d)
        self.R(tip - d * 0.012, tip + d * 0.004, r * 0.8, INK, 12)  # the bore

    def mouth(self, port, kind, m=IRON, back=0.7):
        """A belt mouth whose lip is at `port` (x, y, z), on the back (-Z, in) or front (+Z, out) face."""
        x, y, z = port
        s = 1 if z > 0 else -1
        self.B(x, y + 0.02, z - s * back / 2, 1.34, 1.2, back, m, 0.08)
        self.B(x, y, z - s * 0.03, 1.2, 0.98, 0.08, ACCENT, 0.04)
        self.B(x, y, z, 1.0, 0.74, 0.044, INK, 0.01)
        self.B(x, y + 0.48, z + s * 0.005, 1.02, 0.045, 0.03, CYAN if kind == "out" else HAZARD, 0)
        self.B(x, y - 0.42, z + s * 0.03, 1.1, 0.06, 0.14, GALV, 0)

    def post(self, cable, m=IRON):
        """The cable post: a mast from the ground to the insulator whose top is at `cable`."""
        if not cable:
            return
        x, y, z = cable
        self.R((x, 0, z), (x, y - 0.42, z), 0.085, m, 8)
        self.B(x, 0.06, z, 0.4, 0.12, 0.4, INK, 0.02)
        for j in range(4):
            self.C(x, y - 0.38 + j * 0.09, z, 0.15 - 0.012 * j, 0.05, IVORY, n=10)
        self.C(x, y - 0.03, z, 0.07, 0.06, COPPER, n=8)

    def pad(self, r, h=0.22, n=12, m=CONCRETE):
        self.C(0, h / 2, 0, r, h, m, n=n)

    def slab(self, w, d, h=0.22, x=0, z=0, m=CONCRETE):
        self.B(x, h / 2, z, w, h, d, m, 0.03)

    def build(self, name, ao=0.4, rays=6):
        return self.p.build(name, ao, rays=rays)


def sockets(k, mod, back=0.6, mouth_back=0.7, r=0.3):
    """Model every socket of the machine's generated module: flanges, belt mouths and the cable post."""
    for port in mod.PIPE_PORTS:
        k.flange(port, back, r)
    for port in mod.IN_PORTS:
        k.mouth(port, "in", back=mouth_back)
    for port in mod.OUT_PORTS:
        k.mouth(port, "out", back=mouth_back)
    k.post(mod.CABLE)


def inward(port, d):
    """The point `d` metres inside the machine from a flange."""
    x, y, z, yaw = port[:4]
    return (x - sin(yaw) * d, y, z - cos(yaw) * d)


def lattice(k, half0, half1, y0, y1, bays, m=GALV, leg=0.09, brace=0.045, sides=4, ox=0.0, oz=0.0):
    """A tapering lattice tower: `sides` legs from half-width half0 at y0 to half1 at y1, X-braced in `bays`."""
    def corner(j, t):
        h = half0 + (half1 - half0) * t
        a = j * 2 * pi / sides + pi / sides
        r = h / cos(pi / sides)
        return Vector((ox + sin(a) * r, y0 + (y1 - y0) * t, oz + cos(a) * r))

    for j in range(sides):
        k.R(corner(j, 0), corner(j, 1), leg, m, 6)
        for b in range(bays):
            # bays get shorter toward the top, like a real derrick
            t0 = 1 - (1 - b / bays) ** 1.35
            t1 = 1 - (1 - (b + 1) / bays) ** 1.35
            a, b2 = corner(j, t0), corner((j + 1) % sides, t0)
            c, d = corner(j, t1), corner((j + 1) % sides, t1)
            k.R(a, b2, brace, m, 4)
            k.R(a, d, brace * 0.85, m, 4)
            k.R(b2, c, brace * 0.85, m, 4)
    top = [corner(j, 1) for j in range(sides)]
    for j in range(sides):
        k.R(top[j], top[(j + 1) % sides], brace, m, 4)


__all__ = [n for n in dir() if not n.startswith("_")] + ["pi", "sin", "cos", "hypot", "atan2", "Vector", "Part", "at", "mat"]
