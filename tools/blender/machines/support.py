"""Belt support: a short roller bed on two legs that carries a conveyor between spans.

Origin on the ground under the bed (Y up). Items come in at IN_PORT (the -Z end,
amber) and leave at OUT_PORT (+Z, cyan), both at belt height. The legs go SKIRT
meters into the ground so the stand never floats on a slope. Authored at game
size (SCALE 1); ports in game space as in src/shared/data/machines.ts.
"""

SCALE = (1.0, 1.0, 1.0)
IN_PORT = (0.0, 0.9, -0.25)  # faces -Z (game space, ports in src/shared/data/machines.ts)
OUT_PORT = (0.0, 0.9, 0.25)  # faces +Z
BED = 0.84  # roller axis height


def build_all():
    from logistics.routing import trestle

    return trestle((IN_PORT, OUT_PORT))
