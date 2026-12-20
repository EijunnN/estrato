"""Drone port: an octagonal landing pad on a concrete base, with helipad markings and edge lights, a control tower
at the back (the status display facing the pad, the cable insulator and a beacon on its mast) and two belt mouths
under the deck: items for the drone go in on -X, what drones bring comes out on +X.

Origin at the pad center on the ground (Y up), authored at game size (SCALE 1). Recolored parts: `drone_port_lamp`
(the beacon on the mast) and `drone_port_screen` (status display on the tower, facing +Z). The deck is at PAD_Y
(DRONE.PAD_Y in src/shared/drones/flight.ts): the drone lands there. PORT is the cable attachment, as in
src/client/machines/machineLibrary.ts.
"""

import math

from kit import M, Part, at, lathe, mat

SCALE = (1.0, 1.0, 1.0)
IN_PORT = (-2.85, 0.9, 0.6)  # faces -X (game space, ports in src/shared/data/machines.ts)
OUT_PORT = (2.85, 0.9, 0.6)  # faces +X
PAD_Y = 1.2
PAD_R = 2.6  # octagon corner radius
TOWER = (0.0, -2.8)  # tower center (x, z)
TOWER_TOP = 4.3
PORT = (0.55, 4.66, -2.8)  # cable attachment (top of the roof insulator)
LAMP = (-0.45, 5.0, -2.8)  # the beacon atop the mast
SCREEN = (0.0, 2.35, -2.47)  # front of the display frame, on the tower, facing +Z

DECK = mat("#2a2e33", rough=0.7, metal=0.2)
MARK = mat("#f2efe6", rough=0.55)
EDGE = mat("#4fe0ff", glow=1.4, rough=0.2)
TI = mat("#b8c0c8", rough=0.3, metal=0.9)
OCT = math.pi / 8  # turns an 8-sided cylinder so its flats face the axes


def lamp():
    p = Part()
    p.add(
        lathe([(0.09, 0.0), (0.09, 0.05), (0.07, 0.12), (0.0, 0.16)], at(LAMP[0], LAMP[1], LAMP[2]), 16, cap=True),
        M["white"],
    )
    return p.build("drone_port_lamp", 0, scale=SCALE)


def build_all():
    import sys
    from logistics.flight import port

    return port(sys.modules[__name__])
