"""Water pump: a floating platform on two pontoons, moored over deep water. A
vertical pump draws through the intake pipe hanging under it and pushes the
water out of the blue flange at the +Z end, where the pipe to the shore starts.

Origin at the platform center on the water surface (Y up; the game places it at
sea level), authored at game size (SCALE 1). Animated / recolored parts:
`pump_rotor` (the motor's cooling fan, authored around the origin, spins around
Y; the game places it at ROTOR), `pump_lamp` (status light) and `pump_screen`
(status display facing +Z). No item ports; PIPE_PORT and PORT are in game space
as in src/shared/data/machines.ts and src/client/machines/machineLibrary.ts.
"""

import math

from kit import M, Part, at, box, cyl, lathe, sphere
from smelter import bezel, display, insulator

SCALE = (1.0, 1.0, 1.0)
PIPE_PORT = (0.0, 1.2, 2.25)  # water outlet flange, faces +Z
PORT = (-1.2, 3.05, -0.9)  # cable attachment (top of the insulator)
ROTOR = (0.0, 2.62, -0.45)
LAMP = (-0.45, 2.12, 0.75)
DECK = 0.7  # top of the deck
SCREEN = (-1.0, 1.5, 1.07)  # front of the display frame, facing +Z


def floats(p):
    """Two yellow pontoons half under water, rounded at both ends, with dark bands and cross beams."""
    for s in (-1, 1):
        x = s * 1.5
        p.add(cyl(0.45, 0.45, 3.6, at(x, 0.05, 0, rx=math.pi / 2), segs=24, bevel=0.02), M["hazard"])
        for z in (-1.8, 1.8):
            p.add(sphere(0.45, at(x, 0.05, z, s=(1, 1, 0.8)), u=20, v=10), M["hazard"])
        for z in (-1.1, 0.0, 1.1):
            p.add(cyl(0.465, 0.465, 0.12, at(x, 0.05, z, rx=math.pi / 2), segs=24, bevel=0.0), M["dark"])
        p.add(box(0.2, 0.2, 3.8, at(x, 0.5, 0), bevel=0.02), M["gunmetal"])
    for z in (-1.6, -0.4, 0.8, 1.9):
        p.add(box(3.2, 0.16, 0.18, at(0, 0.54, z), bevel=0.02), M["gunmetal"])


def deck(p):
    p.add(box(3.6, 0.12, 4.3, at(0, DECK - 0.06, 0), bevel=0.02), M["housing"])
    for k in range(11):  # grating slats
        p.add(box(3.4, 0.012, 0.05, at(0, DECK + 0.004, -1.95 + k * 0.39), bevel=0.0, segs=1), M["dark"])
    for sz in (-1, 1):  # hazard edges at the ends
        for k in range(12):
            mat = M["hazard"] if k % 2 == 0 else M["dark"]
            p.add(box(0.28, 0.014, 0.08, at(-1.62 + k * 0.295, DECK + 0.006, sz * 2.1), bevel=0.0, segs=1), mat)
    # railing on the long sides
    for sx in (-1, 1):
        for z in (-1.9, -0.6, 0.7, 1.9):
            p.add(cyl(0.03, 0.03, 1.0, at(sx * 1.72, DECK + 0.5, z), segs=8), M["steel"])
        for y in (0.55, 1.0):
            p.add(cyl(0.025, 0.025, 3.8, at(sx * 1.72, DECK + y, 0, rx=math.pi / 2), segs=8), M["steel"])


def pump(p):
    """Casing on the deck, motor over it (the fan on top), intake down into the lake, outlet to the flange."""
    x, z = ROTOR[0], ROTOR[2]
    p.add(cyl(0.62, 0.62, 0.7, at(x, DECK + 0.35, z), segs=28, bevel=0.03), M["gunmetal"])
    p.add(cyl(0.66, 0.66, 0.06, at(x, DECK + 0.68, z), segs=28, bevel=0.01), M["steel"])
    p.add(cyl(0.42, 0.42, 1.1, at(x, DECK + 1.25, z), segs=24, bevel=0.03), M["paint"])
    for k in range(8):  # cooling ribs
        a = k * math.pi / 4
        p.add(box(0.06, 0.95, 0.05, at(x + math.cos(a) * 0.43, DECK + 1.25, z + math.sin(a) * 0.43, ry=-a), bevel=0.005), M["gunmetal"])
    p.add(box(0.86, 0.04, 0.02, at(x, DECK + 1.62, z + 0.42), bevel=0.0, segs=1), M["accent"])
    # fan guard: a ring on three posts over the motor
    p.add(lathe([(0.46, ROTOR[1] - 0.08), (0.46, ROTOR[1] + 0.06), (0.42, ROTOR[1] + 0.06), (0.42, ROTOR[1] - 0.08)], at(x, 0, z), 28), M["gunmetal"])
    for k in range(3):
        a = k * 2 * math.pi / 3
        p.add(cyl(0.025, 0.025, 0.2, at(x + math.cos(a) * 0.44, ROTOR[1] - 0.12, z + math.sin(a) * 0.44), segs=6), M["steel"])
    # intake hanging into the lake, with a strainer basket at the bottom
    p.add(cyl(0.2, 0.2, 2.6, at(x, DECK - 1.3, z), segs=16), M["gunmetal"])
    p.add(cyl(0.4, 0.4, 0.55, at(x, DECK - 2.75, z), segs=20, bevel=0.02), M["dark"])
    for k in range(4):
        p.add(cyl(0.41, 0.41, 0.04, at(x, DECK - 2.95 + k * 0.14, z), segs=20, bevel=0.0), M["steel"])
    # outlet: along +Z to the flange
    length = PIPE_PORT[2] - 0.1 - (z + 0.5)
    p.add(cyl(0.17, 0.17, length, at(PIPE_PORT[0], PIPE_PORT[1], z + 0.5 + length / 2, rx=math.pi / 2), segs=18), M["steel"])
    p.add(cyl(0.3, 0.3, 0.12, at(PIPE_PORT[0], PIPE_PORT[1], PIPE_PORT[2] - 0.06, rx=math.pi / 2), segs=22, bevel=0.01), M["steel"])
    p.add(cyl(0.31, 0.31, 0.05, at(PIPE_PORT[0], PIPE_PORT[1], PIPE_PORT[2] - 0.15, rx=math.pi / 2), segs=22, bevel=0.0), M["water"])
    p.add(cyl(0.22, 0.22, 0.12, at(PIPE_PORT[0], PIPE_PORT[1] + 0.25, 0.9), segs=14), M["water"])  # gate valve wheel hub
    p.add(lathe([(0.2, 0.0), (0.2, 0.03), (0.17, 0.03), (0.17, 0.0)], at(PIPE_PORT[0], PIPE_PORT[1] + 0.36, 0.9), 20), M["gunmetal"])
    p.add(box(0.12, 0.22, 0.2, at(PIPE_PORT[0], PIPE_PORT[1] + 0.12, 0.9), bevel=0.01), M["gunmetal"])


def console(p):
    """Control cabinet with the status display, a cable mast and its insulator."""
    p.add(box(1.6, 1.4, 0.5, at(-1.0, DECK + 0.7, 0.75), bevel=0.03), M["paint"])
    p.add(box(1.64, 0.08, 0.54, at(-1.0, DECK + 1.42, 0.75), bevel=0.01), M["gunmetal"])
    bezel(p, SCREEN, 0.0, SCALE)
    for k in range(3):
        p.add(cyl(0.03, 0.03, 0.04, at(-1.4 + k * 0.12, DECK + 0.32, 1.02, rx=math.pi / 2), segs=10), (M["amber"], M["cyan"], M["rubber"])[k])
    p.add(cyl(0.08, 0.08, 0.05, at(LAMP[0], LAMP[1] - 0.02, LAMP[2]), segs=14, bevel=0.006), M["gunmetal"])
    p.add(cyl(0.06, 0.07, PORT[1] - 0.26 - DECK, at(PORT[0], DECK + (PORT[1] - 0.26 - DECK) / 2, PORT[2]), segs=10), M["gunmetal"])
    p.add(box(0.3, 0.06, 0.3, at(PORT[0], DECK + 0.03, PORT[2]), bevel=0.01), M["steel"])
    insulator(p, PORT[0], PORT[1], PORT[2])
    # cable from the mast down into the cabinet
    p.add(box(0.05, 0.05, 1.5, at(-1.2, DECK + 1.2, -0.15), bevel=0.01), M["rubber"])


def body():
    p = Part()
    floats(p)
    deck(p)
    pump(p)
    console(p)
    return p.build("pump_body", 0.3, rays=14, scale=SCALE)


def rotor():
    """The cooling fan: a hub and five blades (around the origin, spins around Y)."""
    p = Part()
    p.add(cyl(0.1, 0.1, 0.08, at(0, 0, 0), segs=14, bevel=0.01), M["steel"])
    for k in range(5):
        a = k * 2 * math.pi / 5
        p.add(box(0.3, 0.02, 0.1, at(math.cos(a) * 0.24, 0, math.sin(a) * 0.24, ry=-a, rx=0.35), bevel=0.005), M["gunmetal"])
    return p.build("pump_rotor", 0.0, scale=SCALE)


def lamp():
    p = Part()
    p.add(lathe([(0.065, 0.0), (0.065, 0.035), (0.05, 0.08), (0.0, 0.1)], at(LAMP[0], LAMP[1], LAMP[2]), 14, cap=True), M["white"])
    return p.build("pump_lamp", 0, scale=SCALE)


def build_all():
    return [body(), rotor(), lamp(), display("pump_screen", SCREEN, 0.0, SCALE)]
