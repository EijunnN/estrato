"""Robotics tower (Torre Robótica): a drone hive. An octagonal concrete pad carries a tapered eight-sided mast with
eight open hexagonal bays round it at two levels (four on the diagonals, four on the axes above them), each with a
glowing charging wall, a landing lip and a brace; a flat take-off deck tops the mast. The equipment cabinet with the
status display stands in front (+Z) and an insulator bracket takes the cable on the mast's back (-Z).

Origin at the pad center on the ground (Y up), authored at game size (SCALE 1). Animated / recolored parts:
`roboport_ring` (the scanner ring with its four antenna pods, authored around its own origin: the game puts it at
RING and turns it around Y while the tower works), `roboport_lamp` (status light on the cabinet) and
`roboport_screen` (status display). PORT is the cable attachment (top of the insulator), DOCK the center of the
take-off deck's top, where the construction bots (bot_model.py) take off and land. No item ports.
"""

import math

from kit import M, Part, at, lathe, mat

SCALE = (1.0, 1.0, 1.0)
PAD_R = 2.6  # octagon corner radius (the footprint)
DECK_Y = 8.7  # the take-off deck's top
DOCK = (0.0, DECK_Y, 0.0)  # where bots take off
RING = (0.0, 7.55, 0.0)  # the scanner ring's pivot (it turns around Y)
PORT = (0.0, 4.5, -1.05)  # cable attachment (top of the insulator)
CABIN = (-0.8, 0.8, 1.45, 2.05, 2.1)  # x0, x1, z0, z1, roof height
SCREEN = (0.0, 1.35, 2.12)  # front of the display frame on the cabinet, facing +Z
LAMP = (0.55, 2.16, 1.75)  # on the cabinet's roof
MAST = (0.52, 0.38, 0.3, 8.3)  # radius at the foot and under the deck, from, to
BAYS = [(math.pi / 4 + k * math.pi / 2, 3.1) for k in range(4)] + [
    (k * math.pi / 2, 5.5) for k in range(4)
]  # angle (0 = +Z), y
BAY_R, BAY_IN, BAY_LEN = 0.62, 0.52, 1.25  # hexagon corner radius outside and inside, depth from the mast axis out
OCT = math.pi / 8

TI = mat("#b8c0c8", rough=0.3, metal=0.9)
DECK = mat("#2a2e33", rough=0.7, metal=0.2)
MARK = mat("#f2efe6", rough=0.55)
EDGE = mat("#4fe0ff", glow=1.4, rough=0.2)
CHARGE = mat("#37d8ff", glow=0.8, rough=0.3)  # the bays' back walls


def lamp():
    p = Part()
    p.add(lathe([(0.08, 0.0), (0.08, 0.035), (0.06, 0.09), (0.0, 0.12)], at(*LAMP), 12, cap=True), M["white"])
    return p.build("roboport_lamp", 0, scale=SCALE)


def build_all():
    import sys
    from logistics.flight import hive

    return hive(sys.modules[__name__])
