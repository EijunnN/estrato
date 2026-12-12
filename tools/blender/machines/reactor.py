"""Nuclear reactor (3 MW): a concrete containment with a ring of thick windows round its middle, the core glowing
blue through them, under a white dome; a hyperboloid cooling tower behind it over a cooling basin. Fuel rods come in
by belt through the fuel hall on -X, cooling water through the blue flange on the pump house (+X), whose front
carries the status display. Nuclear waste leaves by belt from the waste vault, a low shielded cask house behind the
fuel hall (beside the cooling tower), through its own mouth on -X. Hazard stripes and radiation trefoils all round.

Origin at the pad center on the ground (Y up), authored at game size (SCALE 1). Animated / recolored parts:
`reactor_core` (the core seen through the windows, light vertex color with glow: the game gives it a pulsing
Cherenkov material and a light at CORE), `reactor_lamp` (status light) and `reactor_screen` (status display facing
+Z). STEAM is the center of the cooling tower's top lip (where the game emits the steam). Ports in game space, as in
src/shared/data/machines.ts; PORT is the cable attachment.
"""

import math

from mathutils import Vector

from extractor import hazard_band, rod
from fluid_tank import flange, stripe_ring
from kit import M, Part, at, box, cyl, hull, lathe, mat, sphere
from smelter import bezel, display, insulator, mouth, skirt

SCALE = (1.0, 1.0, 1.0)
IN_PORT = (-4.3, 0.9, 1.2)  # fuel rod mouth, faces -X (game space, ports in src/shared/data/machines.ts)
OUT_PORT = (-4.3, 0.9, -1.2)  # nuclear waste mouth, faces -X
PIPE_PORT = (4.3, 1.2, 1.2)  # cooling water flange, faces +X
TOWER = (0.0, -1.85)  # cooling tower center (x, z)
STEAM = (0.0, 9.2, -1.85)  # center of the cooling tower's top lip
VESSEL = (0.0, 2.0)  # containment center (x, z)
GLASS = (1.72, 2.92)  # bottom and top of the window band
CORE = (0.0, 2.32, 2.0)  # center of the core
PORT = (3.05, 2.98, 0.6)  # cable attachment (top of the insulator on the pump house)
LAMP = (-2.95, 2.53, 1.75)
SCREEN = (2.7, 1.75, 2.22)  # front of the display frame, on the pump house, facing +Z
ANNEX = (1.95, 3.5, 0.25, 2.15, 2.4)  # annexes: |x| from, to; z from, to; roof
VAULT = (-3.5, -2.4, -1.75, -0.65, 1.6)  # waste vault: x from, to; z from, to; lid top
OCT = math.pi / 8

CORE_GLOW = mat("#dff4ff", glow=1.0, rough=0.2)  # the game drives the core's color
ROD_GLOW = mat("#ffffff", glow=1.0, rough=0.2)
CHERENKOV = mat("#4fc3ff", glow=1.2, rough=0.2)
HEAVY = mat("#5a6068", rough=0.3, metal=0.9)
BASIN = mat("#2f78a8", glow=0.25, rough=0.15, metal=0.2)  # cooling water in the tower's basin
SEEP = mat("#a6ff3a", glow=0.9, rough=0.25)  # the waste's glow at the vault's lid seam
LIFT = mat("#66625b", rough=0.95)
DOME = mat("#e6e2d8", rough=0.45, metal=0.1)
def _spline(points, steps=3):
    """Catmull-Rom through (r, y) points: a smooth lathe profile."""
    pts = [points[0], *points, points[-1]]
    out = []
    for i in range(1, len(pts) - 2):
        p0, p1, p2, p3 = pts[i - 1], pts[i], pts[i + 1], pts[i + 2]
        for s in range(steps):
            t = s / steps
            out.append(tuple(0.5 * (2 * b + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (-a + 3 * b - 3 * c + d) * t ** 3) for a, b, c, d in zip(p0, p1, p2, p3)))
    return out + [points[-1]]


TOWER_SHELL = _spline([(2.18, 1.0), (2.0, 1.8), (1.84, 2.7), (1.7, 3.8), (1.58, 5.0), (1.5, 6.2), (1.47, 7.1), (1.5, 7.9), (1.57, 8.6), (1.66, 9.2)])


def shell_r(y):
    """Outer radius of the cooling tower at height y."""
    for (r0, y0), (r1, y1) in zip(TOWER_SHELL, TOWER_SHELL[1:]):
        if y0 <= y <= y1:
            return r0 + (r1 - r0) * (y - y0) / (y1 - y0)
    return TOWER_SHELL[-1][0]


def trefoil(p, f, r):
    """Radiation sign in frame `f` (local +Z out of the sign): black rim, yellow disc, three black blades and a hub."""
    p.add(cyl(r * 1.1, r * 1.1, 0.03, f @ at(0, 0, -0.02, rx=math.pi / 2), segs=28, bevel=0.0), M["dark"])
    p.add(cyl(r, r, 0.03, f @ at(0, 0, 0.0, rx=math.pi / 2), segs=28, bevel=0.0), M["hazard"])
    p.add(cyl(r * 0.17, r * 0.17, 0.03, f @ at(0, 0, 0.01, rx=math.pi / 2), segs=16, bevel=0.0), M["dark"])
    for c in (30, 150, 270):
        pts = []
        for j in range(7):
            a = math.radians(c - 30 + j * 10)
            for rr in (0.27 * r, 0.86 * r):
                for z in (0.012, 0.025):
                    pts.append(Vector((rr * math.cos(a), rr * math.sin(a), z)))
        p.add(hull(pts, f), M["dark"])


def pad(p):
    p.add(cyl(4.15, 4.15, 0.3, at(0, 0.15, 0, ry=OCT), segs=8, bevel=0.03), M["concrete"])
    skirt(p, lambda h, y: cyl(4.15, 4.15, h, at(0, y, 0, ry=OCT), segs=8), SCALE)
    hazard_band(p, 4.15 * math.cos(OCT), 0.15, 0.12, per_side=10, start=0)


def tower_bands(p, distant=False):
    x, z = TOWER
    for y in (8.3, 8.75):  # checkered band near the lip, thin steel rings
        p.add(cyl(shell_r(y) + 0.012, shell_r(y) + 0.012, 0.05, at(x, y - 0.025, z), segs=48, bevel=0.0), M["steel"])
    for row, y in enumerate((8.43, 8.62)):
        r = shell_r(y) + 0.02
        n = 32
        for k in range(n):
            a = (k + 0.5) * math.tau / n
            m = M["hazard"] if (k + row) % 2 == 0 else M["dark"]
            p.add(box(math.tau * r / n * 1.02, 0.19, 0.03, at(x + r * math.sin(a), y, z + r * math.cos(a), ry=a), bevel=0.0, segs=1), m)
    for y in (2.2, 3.4, 4.6, 5.8, 7.0):  # construction lifts: faint rings in the concrete
        if distant:
            profile = [(shell_r(h) + 0.018, h) for h in (y - 0.02, y + 0.02)]
            p.add(lathe(profile, at(x, 0, z), 32), LIFT)
            continue
        r = shell_r(y) + 0.006
        p.add(cyl(r, r, 0.04, at(x, y, z), segs=48, bevel=0.0), LIFT)


def tower(p, trim):
    """The hyperboloid cooling tower on a ring of V legs over its basin, a checkered band near the lip."""
    x, z = TOWER
    p.add(lathe(TOWER_SHELL, at(x, 0, z), 48), M["concrete"])
    p.add(lathe([(r - 0.14, y) for r, y in reversed(TOWER_SHELL)], at(x, 0, z), 48), M["dark"])
    top = STEAM[1]
    p.add(lathe([(1.64, top - 0.16), (1.7, top - 0.12), (1.7, top), (1.5, top), (1.5, top - 0.1)], at(x, 0, z), 48), HEAVY)
    if trim:
        tower_bands(p)
    # ring beam and V legs at the foot, the basin under them
    p.add(lathe([(2.02, 0.92), (2.26, 0.92), (2.26, 1.08), (2.02, 1.08), (2.02, 0.92)], at(x, 0, z), 48), M["concrete"])
    n = 20
    for k in range(n):
        a = k * math.tau / n
        foot = Vector((x + 2.12 * math.sin(a), 0.32, z + 2.12 * math.cos(a)))
        for d in (-1, 1):
            b = a + d * math.tau / (2 * n)
            rod(p, foot, Vector((x + 2.14 * math.sin(b), 0.95, z + 2.14 * math.cos(b))), 0.055, M["concrete"], 6)
    p.add(lathe([(1.98, 0.3), (2.22, 0.3), (2.22, 0.46), (1.98, 0.46), (1.98, 0.3)], at(x, 0, z), 48), M["concrete"])
    p.add(cyl(2.0, 2.0, 0.05, at(x, 0.4, z), segs=48, bevel=0.0), BASIN)
    # a big trefoil on the front of the shell, on a bracket
    y = 6.0
    r = shell_r(y)
    p.add(box(0.3, 0.9, 0.2, at(x, y, z + r + 0.02), bevel=0.02), HEAVY)
    trefoil(p, at(x, y, z + r + 0.14), 0.62)


def containment(p):
    """Concrete drum, the window band (heavy steel piers between thick panes), a white dome with a hatch."""
    x, z = VESSEL
    g0, g1 = GLASS
    p.add(cyl(1.82, 1.86, g0 - 0.4, at(x, 0.3 + (g0 - 0.4) / 2, z), segs=48, bevel=0.03), M["concrete"])
    for k in range(12):  # buttress ribs
        a = (k + 0.5) * math.tau / 12
        p.add(box(0.18, g0 - 0.5, 0.14, at(x + math.sin(a) * 1.86, 0.3 + (g0 - 0.5) / 2, z + math.cos(a) * 1.86, ry=a), bevel=0.02), M["concrete"])
    stripe_ring(p, 1.9, 0.52, 0.2, n=40)
    p.add(cyl(1.88, 1.88, 0.12, at(x, g0 - 0.04, z), segs=48, bevel=0.015), HEAVY)  # sill ring
    p.add(cyl(1.88, 1.88, 0.14, at(x, g1 + 0.07, z), segs=48, bevel=0.015), HEAVY)  # head ring
    p.add(cyl(1.6, 1.6, 0.012, at(x, g0 + 0.023, z), segs=40, bevel=0.0), M["dark"])  # floor and ceiling inside
    p.add(cyl(1.6, 1.6, 0.012, at(x, g1 - 0.006, z), segs=40, bevel=0.0), M["dark"])
    for y in (g0 + 0.035, g1 - 0.02):  # glowing seals of the panes
        p.add(cyl(1.84, 1.84, 0.03, at(x, y, z), segs=48, bevel=0.0), CHERENKOV)
    n = 10
    for k in range(n):  # piers between the windows (a window faces straight +Z)
        a = (k + 0.5) * math.tau / n
        f = at(x, 0, z, ry=a)
        p.add(box(0.3, g1 - g0, 0.42, f @ at(0, (g0 + g1) / 2, 1.62), bevel=0.03), HEAVY)
        p.add(box(0.12, g1 - g0 - 0.1, 0.03, f @ at(0, (g0 + g1) / 2, 1.84), bevel=0.0, segs=1), M["hazard"])
        for y in (g0 + 0.2, g1 - 0.2):
            p.add(cyl(0.035, 0.035, 0.04, f @ at(0, y, 1.85, rx=math.pi / 2), segs=8, bevel=0.0), M["steel"])
        # Removable skirt segments and recessed coolant strips below the glass.
        p.add(box(.985,.72,.155,f @ at(0,1.17,1.865),bevel=.028), M["paint"])
        p.add(box(.91,.18,.035,f @ at(0,1.34,1.95),bevel=.009), HEAVY)
        p.add(box(.73,.047,.018,f @ at(0,1.34,1.974),bevel=0), M["cell"])
        for j in (-1,0,1):
            p.add(box(.1,.175,.026,f @ at(j*.19,1.012,1.952,rz=-.45),bevel=0), M["hazard"])
        p.add(box(.85,.055,.05,f @ at(0,g1+.07,1.885),bevel=0), M["water"])
    dome = [(1.88, g1 + 0.14), (1.84, g1 + 0.3), (1.72, g1 + 0.62), (1.5, g1 + 1.0), (1.16, g1 + 1.35), (0.65, g1 + 1.6), (0.0, g1 + 1.7)]
    p.add(lathe(dome, at(x, 0, z), 48), DOME)
    p.add(cyl(1.8, 1.8, 0.06, at(x, g1 + 0.33, z), segs=48, bevel=0.0), M["accent"])
    for (r0, y0), (r1, y1) in ((dome[2], dome[3]), (dome[4], dome[5])):  # steel rings round the dome's panel courses
        r, y = (r0 + r1) / 2 + 0.012, (y0 + y1) / 2
        p.add(lathe([(r + 0.03, y - 0.03), (r - 0.04 * (r1 < r0), y + 0.03)], at(x, 0, z), 48), HEAVY)
    p.add(cyl(0.38, 0.42, 0.22, at(x, g1 + 1.75, z), segs=24, bevel=0.02), HEAVY)  # top hatch
    p.add(cyl(0.3, 0.3, 0.05, at(x, g1 + 1.88, z), segs=24, bevel=0.01), M["gunmetal"])
    # radiation sign on the drum's front, the steam duct out the back into the tower
    trefoil(p, at(x, 1.08, z + 1.88), 0.32)
    ty = 3.6
    rod(p, (x, ty, z - 1.2), (x, ty, TOWER[1] + shell_r(ty) - 0.3), 0.24, M["steel"], segs=20)
    for zz in (z - 1.72, TOWER[1] + shell_r(ty) + 0.08):
        p.add(cyl(0.32, 0.32, 0.1, at(x, ty, zz, rx=math.pi / 2), segs=20, bevel=0.01), HEAVY)


def annex(p, s):
    """A low hall either side of the containment: s = -1 the fuel hall (belt mouth), +1 the pump house (flange)."""
    x0, x1, z0, z1, top = ANNEX
    cx, cz, w, d = s * (x0 + x1) / 2, (z0 + z1) / 2, x1 - x0, z1 - z0
    p.add(box(w + 0.1, 0.12, d + 0.1, at(cx, 0.36, cz), bevel=0.015), M["gunmetal"])
    p.add(box(w, top - 0.42, d, at(cx, (0.42 + top) / 2, cz), bevel=0.04, segs=2), M["paint"])
    p.add(box(w + 0.1, 0.1, d + 0.1, at(cx, top + 0.03, cz), bevel=0.015), M["gunmetal"])
    p.add(box(w + 0.02, 0.06, d + 0.02, at(cx, top - 0.3, cz), bevel=0.0, segs=1), M["accent"])
    for sz in (-1, 1):
        p.add(box(0.14, top - 0.42, 0.14, at(s * (x1 - 0.05), (0.42 + top) / 2, cz + sz * (d / 2 - 0.05)), bevel=0.015), M["gunmetal"])
    n = int(w / 0.2)
    for k in range(n):  # hazard stripe at the foot of the front
        m = M["hazard"] if k % 2 == 0 else M["dark"]
        p.add(box(w / n * 0.98, 0.12, 0.012, at(s * (x0 + (k + 0.5) * w / n), 0.52, z1 + 0.003), bevel=0.0, segs=1), m)
    if s < 0:
        # fuel hall: a shielded door, a trefoil over it, the belt mouth on -X and the lamp on the roof
        p.add(box(1.0, 1.2, 0.06, at(cx + 0.2, 1.18, z1 + 0.02), bevel=0.01), HEAVY)
        for k in range(6):
            p.add(box(0.94, 0.025, 0.02, at(cx + 0.2, 0.68 + k * 0.2, z1 + 0.055), bevel=0.0, segs=1), M["gunmetal"])
        p.add(box(1.1, 0.06, 0.1, at(cx + 0.2, 1.81, z1 + 0.04), bevel=0.01), M["hazard"])
        trefoil(p, at(cx + 0.2, 2.07, z1 + 0.02), 0.2)
        mouth(p, IN_PORT, -math.pi / 2, -IN_PORT[0] - x1 + 0.04, SCALE, "in", w=0.66, h=0.48)
        p.add(box(0.8, 0.3, 0.9, at(cx - 0.2, top + 0.23, cz - 0.1), bevel=0.03), M["housing"])  # crane housing
        p.add(cyl(0.085, 0.085, 0.05, at(LAMP[0], LAMP[1] - 0.025, LAMP[2]), segs=14, bevel=0.006), M["gunmetal"])
    else:
        # pump house: the display, the cooling water inlet on +X, two coolant pumps and their lines into the vessel
        bezel(p, SCREEN, 0.0, SCALE)
        for k in range(3):
            p.add(cyl(0.028, 0.028, 0.04, at(SCREEN[0] + 0.4 + k * 0.1, SCREEN[1] - 0.47, z1 + 0.01, rx=math.pi / 2), segs=10), (M["amber"], M["cyan"], M["rubber"])[k])
        flange(p, PIPE_PORT, math.pi / 2, PIPE_PORT[0] - 0.1 - x1 + 0.04)
        p.add(box(0.3, 0.72, 0.36, at(3.95, 0.66, PIPE_PORT[2]), bevel=0.02), M["gunmetal"])
        for k, pz in enumerate((0.75, 1.55)):
            px = 2.35
            p.add(cyl(0.24, 0.24, 0.5, at(px, top + 0.33, pz), segs=18, bevel=0.02), M["water"])
            p.add(cyl(0.2, 0.2, 0.36, at(px, top + 0.75, pz), segs=18, bevel=0.02), M["paint"])
            p.add(cyl(0.21, 0.21, 0.04, at(px, top + 0.62, pz), segs=18, bevel=0.0), M["gunmetal"])
            a = (Vector((px, top + 0.4, pz)), Vector((px - 0.55, top + 0.4, pz)), Vector((px - 0.55, 3.3, pz + 0.05 * (1 - 2 * k))))
            end = Vector((0.9, 3.3, pz + 0.05 * (1 - 2 * k)))
            for u, v in zip((*a,), (*a[1:], end)):
                rod(p, u, v, 0.11, M["steel"], segs=14)
            p.add(sphere(0.125, at(*a[1]), u=14, v=8), M["steel"])
            p.add(sphere(0.125, at(*a[2]), u=14, v=8), M["steel"])
        h = PORT[1] - 0.26 - top - 0.08
        p.add(cyl(0.06, 0.07, h, at(PORT[0], top + 0.08 + h / 2, PORT[2]), segs=10), M["gunmetal"])
        p.add(box(0.3, 0.06, 0.3, at(PORT[0], top + 0.11, PORT[2]), bevel=0.01), M["steel"])
        insulator(p, PORT[0], PORT[1], PORT[2])
        p.add(box(0.5, 0.55, 0.42, at(3.0, top + 0.36, 1.55), bevel=0.02), M["housing"])  # transformer
        for k in range(5):
            p.add(box(0.03, 0.45, 0.46, at(2.8 + k * 0.1, top + 0.36, 1.55), bevel=0.0, segs=1), M["gunmetal"])
        trefoil(p, at(s * x1 + 0.03, 1.95, 0.75, ry=math.pi / 2), 0.25)


def vault(p):
    """The waste vault behind the fuel hall: a heavy shielded box under a striped lid, a transfer duct from the hall,
    trefoils on its lid and back and the waste mouth on -X."""
    x0, x1, z0, z1, top = VAULT
    cx, cz, w, d = (x0 + x1) / 2, (z0 + z1) / 2, x1 - x0, z1 - z0
    p.add(box(w, 0.14, d, at(cx, 0.37, cz), bevel=0.015), M["concrete"])
    p.add(box(w - 0.1, top - 0.6, d - 0.1, at(cx, (0.44 + top - 0.16) / 2, cz), bevel=0.04, segs=2), HEAVY)
    for sx in (-1, 1):  # corner posts
        for sz in (-1, 1):
            p.add(box(0.12, top - 0.62, 0.12, at(cx + sx * (w / 2 - 0.07), (0.44 + top - 0.18) / 2, cz + sz * (d / 2 - 0.07)), bevel=0.0, segs=1), M["gunmetal"])
    p.add(box(w - 0.14, 0.03, d - 0.14, at(cx, top - 0.175, cz), bevel=0.0, segs=1), SEEP)  # the seam under the lid
    p.add(box(w, 0.16, d, at(cx, top - 0.08, cz), bevel=0.025), HEAVY)  # lid
    n = 6
    for k in range(n):  # hazard blocks round the lid's edge
        m = M["hazard"] if k % 2 == 0 else M["dark"]
        t = (k + 0.5) / n - 0.5
        for sz in (-1, 1):
            p.add(box(w / n * 0.98, 0.11, 0.012, at(cx + t * w, top - 0.08, cz + sz * (d / 2 + 0.003)), bevel=0.0, segs=1), m)
        for sx in (-1, 1):
            p.add(box(0.012, 0.11, d / n * 0.98, at(cx + sx * (w / 2 + 0.003), top - 0.08, cz + t * d), bevel=0.0, segs=1), m)
    for sz in (-1, 1):  # lifting lugs
        p.add(box(0.3, 0.1, 0.06, at(cx, top + 0.04, cz + sz * 0.36), bevel=0.0, segs=1), M["steel"])
    trefoil(p, at(cx, top + 0.005, cz, rx=-math.pi / 2), 0.24)
    trefoil(p, at(cx, 0.98, z0 + 0.05 - 0.02, ry=math.pi), 0.26)
    # the transfer duct from the fuel hall's back wall
    az = ANNEX[2]
    p.add(box(0.44, 0.4, az - z1 + 0.1, at(cx, 1.05, (az + z1) / 2), bevel=0.02), HEAVY)
    for k in range(3):
        p.add(box(0.47, 0.43, 0.07, at(cx, 1.05, z1 + 0.16 + k * 0.29), bevel=0.0, segs=1), M["hazard"] if k % 2 == 0 else M["gunmetal"])
    mouth(p, OUT_PORT, -math.pi / 2, -OUT_PORT[0] + x0 + 0.04, SCALE, "out", w=0.66, h=0.48)


def body(trim=True):
    p = Part()
    pad(p)
    tower(p, trim)
    containment(p)
    annex(p, -1)
    annex(p, 1)
    vault(p)
    return p.build("reactor_body", 0.55, rays=16, scale=SCALE)


def core():
    """The core: a glowing drum ringed by fuel assemblies, centered on CORE (game space)."""
    x, y, z = CORE
    g0, g1 = GLASS
    p = Part()
    p.add(cyl(0.98, 0.98, g1 - g0 - 0.02, at(x, y, z), segs=32, bevel=0.0), CORE_GLOW)
    for k in range(16):
        a = k * math.tau / 16
        p.add(cyl(0.075, 0.075, g1 - g0 - 0.02, at(x + math.sin(a) * 1.08, y, z + math.cos(a) * 1.08), segs=8, bevel=0.0), ROD_GLOW)
    return p.build("reactor_core", 0, scale=SCALE)


def lamp():
    p = Part()
    p.add(lathe([(0.075, 0.0), (0.075, 0.04), (0.06, 0.095), (0.0, 0.12)], at(*LAMP), 14, cap=True), M["white"])
    return p.build("reactor_lamp", 0, scale=SCALE)


def build_all():
    return [body(), core(), lamp(), display("reactor_screen", SCREEN, 0.0, SCALE)]
