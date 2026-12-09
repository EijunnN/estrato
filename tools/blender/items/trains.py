"""The railway's items: a bundle of rails on sleepers and the train (train_model.py), in the same format and
conventions as models.py (origin at the bottom center, long side along +Z, a few hundred triangles each)."""

import train_model

from kit import Part, at, box, mat

RAIL = mat("#a9afb8", rough=0.26, metal=1.0)
RAIL_TOP = mat("#d6dbe2", rough=0.18, metal=1.0)
SLEEPER = mat("#5d5a53", rough=0.9)
CLIP = mat("#ff8a2a", glow=0.25, rough=0.4, metal=0.2)
STRAP = mat("#16191f", rough=0.6, metal=0.1)


def rails():
    """Two short rail lengths along +Z on three concrete sleepers, orange clips, a strap around the bundle."""
    p = Part()
    length, half = 0.44, 0.11  # rails at x = ±half
    for z in (-0.15, 0.0, 0.15):
        p.add(box(0.36, 0.035, 0.07, at(0, 0.0175, z), bevel=0.006), SLEEPER)
    y = 0.035
    for sx in (-1, 1):
        x = sx * half
        p.add(box(0.05, 0.008, length, at(x, y + 0.004, 0), bevel=0.0, segs=1), RAIL)
        p.add(box(0.012, 0.028, length, at(x, y + 0.022, 0), bevel=0.0, segs=1), RAIL)
        p.add(box(0.026, 0.014, length, at(x, y + 0.043, 0), bevel=0.003), RAIL_TOP)
        for z in (-0.15, 0.0, 0.15):
            for dx in (-0.024, 0.024):
                p.add(box(0.014, 0.012, 0.03, at(x + dx, y + 0.008, z), bevel=0.0, segs=1), CLIP)
    for z in (-0.075, 0.075):  # a strap over the rails
        p.add(box(0.3, 0.006, 0.02, at(0, y + 0.053, z), bevel=0.0, segs=1), STRAP)
    return p.build("item_rail", 0.04, rays=12)


def build_all():
    return [rails(), train_model.build_item()]
