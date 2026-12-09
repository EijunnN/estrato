"""Smart splitter: the splitter's body (splitter.router: one belt in at the back -Z, three out at the front +Z,
+X and -X) in dark gunmetal with violet and cyan neon, so it reads at a glance as "not the plain one". Each output
has a rule (any item, one item, the overflow or nothing), picked on its wrist-menu page; on the roof a glass
"brain" dome with a violet lens points three cyan arrows at the outputs, and each output has a small rule lamp.

Origin at the pad center on the ground (Y up), authored at game size (SCALE 1).
Ports in game space, as in src/shared/data/machines.ts (all at belt height).
"""

from kit import M, at, box, cyl, mat, sphere
from splitter import ROOF, arrow, router, yaw_of

IN_PORTS = [(0.0, 0.9, -1.2)]  # faces -Z
OUT_PORTS = [(0.0, 0.9, 1.2), (1.2, 0.9, 0.0), (-1.2, 0.9, 0.0)]  # face +Z, +X, -X
VIOLET = mat("#b06cff", glow=1.1, rough=0.25)
SHELL = mat("#2a2d36", rough=0.38, metal=0.6)


def neon(p):
    """Dark armor over the paint, violet strips up the corners and a cyan band round the waist."""
    for side in range(4):
        f = at(0, 0, 0, ry=side * 1.5707963)
        p.add(box(1.5, 1.0, 0.03, f @ at(0, 0.98, 0.962), bevel=0.01), SHELL)
        p.add(box(1.3, 0.035, 0.01, f @ at(0, 0.62, 0.98), bevel=0.0, segs=1), M["cyan"])
    for sx in (-1, 1):
        for sz in (-1, 1):
            p.add(box(0.05, 1.1, 0.05, at(sx * 0.99, 0.95, sz * 0.99), bevel=0.0, segs=1), VIOLET)


def roof(p):
    neon(p)
    p.add(cyl(0.36, 0.4, 0.14, at(0, ROOF + 0.07, 0), segs=24, bevel=0.02), M["gunmetal"])
    p.add(cyl(0.41, 0.41, 0.03, at(0, ROOF + 0.1, 0), segs=24, bevel=0.0), VIOLET)
    p.add(sphere(0.26, at(0, ROOF + 0.14, 0), u=20, v=10), M["visor"])  # glass dome, half sunk in the collar
    p.add(cyl(0.09, 0.09, 0.05, at(0, ROOF + 0.41, 0), segs=16, bevel=0.01), VIOLET)
    for port in OUT_PORTS:
        arrow(p, yaw_of(port), 0.46, 0.86, M["cyan"])
        x, _, z = port  # a rule lamp above each output mouth
        p.add(box(0.14, 0.06, 0.14, at(x * 0.72, ROOF + 0.03, z * 0.72), bevel=0.01), VIOLET)
    arrow(p, yaw_of(IN_PORTS[0]), 0.86, 0.46, M["amber"])


def body():
    return router("smart_splitter_body", IN_PORTS, OUT_PORTS, roof)


def build_all():
    return [body()]
