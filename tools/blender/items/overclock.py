"""The Núcleo Estrático item: the faceted violet crystal with its gold rings, lying along +Z like the other items
(origin at the bottom center, about 0.32 m long). Shares its geometry with the world model (../crystal.py)."""

import bmesh
from mathutils import Matrix, Vector

import crystal
from kit import Part, _finish, hull, mat

SCALE = 0.32

CRYSTAL = mat("#5a22c8", glow=0.45, rough=0.15, metal=0.0)
CRYSTAL_TIP = mat("#c7a4ff", glow=0.8, rough=0.15, metal=0.0)
RING = mat("#ffcc55", glow=1.0, rough=0.3, metal=0.9)


def _lift():
    """Y shift that rests the lowest point (crystal or ring) on y = 0."""
    low = min(p.y for piece in crystal.pieces(True) for p in piece["pts"]) * SCALE
    co, _ = crystal.ring_geometry(scale=SCALE)
    return -min(low, min(p.y for p in co))


def overclock_core():
    p = Part()
    lift = Vector((0, _lift(), 0))
    for piece in crystal.pieces(split=True):
        m = CRYSTAL_TIP if piece["role"] == "cap" else CRYSTAL
        p.add(hull([q * SCALE + lift for q in piece["pts"]], Matrix.Identity(4)), m)
    co, faces = crystal.ring_geometry(u=16, v=6, scale=SCALE, bead_r=0.04)
    bm = bmesh.new()
    verts = [bm.verts.new(c + lift) for c in co]
    for f in faces:
        bm.faces.new([verts[i] for i in f])
    p.add(_finish(bm, Matrix.Identity(4), 0.0), RING)
    return p.build("item_overclock_core", 0.04, rays=12)


def build_all():
    return [overclock_core()]
