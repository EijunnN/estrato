"""Storage: a reinforced container on a steel skid, shared by the whole team.
Items go in through the mouth on -X and come out of the one on +X.

Origin at the skid center on the ground (Y up). `storage_fill` is the level
gauge behind the window (1 m tall from y = 0; the game places it at FILL_Y and
scales it in Y). Authored at design size and exported SCALE times larger; port
constants are in game space.
"""

SCALE = (1.65, 1.65, 1.65)
IN_PORT = (-2.39, 0.9, 0.0)  # faces -X (game space, ports in src/shared/data/machines.ts)
OUT_PORT = (2.39, 0.9, 0.0)  # faces +X
GAUGE_X = 0.62
FILL_Y = 0.66
SCREEN = (-0.05, 1.091, 0.95)  # front of the status display, on +Z beside the level gauge (design space)


def build_all():
    import sys
    from logistics.depots import chest

    return chest(sys.modules[__name__])
