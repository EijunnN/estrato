"""Gas collector: an atmospheric scrubber for the toxic zones. A squat octagonal compressor draws the poisoned air in
through louvers on seven of its sides and filter cartridges at its corners, a ducted fan in the shroud on top
exhausts it, and the gas it keeps leaves through the blue flange on the +Z front, under the status display.

Origin at the pad center on the ground (Y up), authored at game size (SCALE 1). Animated / recolored parts:
`gas_collector_rotor` (the fan in the shroud, authored around the origin, spins around Y; the game places it at
ROTOR), `gas_collector_lamp` (status light) and `gas_collector_screen` (status display facing +Z). No item ports;
PIPE_PORT and PORT are in game space as in src/shared/data/machines.ts and src/client/machines/machineLibrary.ts.
"""

import math

from extractor import beam, hazard_band
from fluid_tank import flange, stripe_ring
from kit import M, Part, at, box, cyl, lathe, mat
from smelter import bezel, display, insulator, skirt

SCALE = (1.0, 1.0, 1.0)
PIPE_PORT = (0.0, 1.2, 2.55)  # gas outlet flange, faces +Z
PORT = (0.62, 3.4, -1.55)  # cable attachment (top of the roof insulator)
ROTOR = (0.0, 5.5, 0.0)
LAMP = (-0.72, 2.8, 1.5)
OCT = math.pi / 8  # turns an 8-sided cylinder so its flats face the axes
BODY_R = 1.9  # corner radius of the compressor's octagon
APO = BODY_R * math.cos(OCT)  # its flats (the front one at z = APO)
TOP = 2.7  # top of the compressor
ROOF = TOP + 0.1
SCREEN = (0.0, 1.95, APO + 0.07)  # front of the display frame, facing +Z

ACID = mat("#a0ff2e", glow=1.0, rough=0.3)
FILTER = mat("#5a5f3c", rough=0.6, metal=0.2)
SHROUD = mat("#c9cfc0", rough=0.45, metal=0.25)


def compressor(p):
    p.add(cyl(2.5, 2.5, 0.3, at(0, 0.15, 0, ry=OCT), segs=8, bevel=0.03), M["concrete"])
    skirt(p, lambda h, y: cyl(2.5, 2.5, h, at(0, y, 0, ry=OCT), segs=8), SCALE)
    p.add(cyl(BODY_R + 0.1, BODY_R + 0.1, 0.12, at(0, 0.36, 0, ry=OCT), segs=8, bevel=0.015), M["gunmetal"])
    p.add(cyl(BODY_R, BODY_R, TOP - 0.42, at(0, (TOP + 0.42) / 2, 0, ry=OCT), segs=8, bevel=0.03), M["paint"])
    hazard_band(p, APO, 0.58, 0.2, start=0)
    p.add(cyl(BODY_R + 0.06, BODY_R + 0.06, 0.1, at(0, TOP + 0.05, 0, ry=OCT), segs=8, bevel=0.015), M["gunmetal"])
    for k in range(8):
        c = k * math.pi / 4 + OCT  # corner posts; the two front ones glow acid green
        glow = k in (0, 7)
        p.add(box(0.12, TOP - 0.42, 0.12, at(math.sin(c) * (BODY_R - 0.03), (TOP + 0.42) / 2, math.cos(c) * (BODY_R - 0.03), ry=c), bevel=0.015), ACID if glow else M["gunmetal"])
        f = at(ry=k * math.pi / 4) @ at(0, 0, APO)
        p.add(box(1.2, 0.035, 0.02, f @ at(0, TOP - 0.13, 0.012), bevel=0.0, segs=1), ACID)
        if k == 0:
            continue
        # intake louvers on every side but the front
        p.add(box(0.98, 1.34, 0.04, f @ at(0, 1.5, 0.0), bevel=0.006), M["dark"])
        for y in (0.81, 2.19):
            p.add(box(1.04, 0.06, 0.07, f @ at(0, y, 0.02), bevel=0.008), M["steel"])
        for s in (-1, 1):
            p.add(box(0.06, 1.44, 0.07, f @ at(s * 0.5, 1.5, 0.02), bevel=0.008), M["steel"])
        for j in range(7):
            p.add(box(0.93, 0.035, 0.17, f @ at(0, 0.92 + j * 0.19, 0.05, rx=0.75), bevel=0.004), M["gunmetal"])


def cartridges(p):
    """Six filter canisters standing at the back and side corners, piped into the body near the top."""
    for k in range(1, 7):
        c = k * math.pi / 4 + OCT
        s, co = math.sin(c), math.cos(c)
        x, z = s * 2.13, co * 2.13
        p.add(cyl(0.29, 0.29, 0.12, at(x, 0.36, z), segs=18, bevel=0.015), M["gunmetal"])
        p.add(cyl(0.24, 0.24, 1.72, at(x, 1.28, z), segs=18, bevel=0.02), FILTER)
        for y in (0.62, 0.86, 1.1):  # pleat bands
            p.add(cyl(0.246, 0.246, 0.05, at(x, y, z), segs=18, bevel=0.0), M["dark"])
        for y in (1.55, 1.95):
            p.add(cyl(0.247, 0.247, 0.06, at(x, y, z), segs=18, bevel=0.0), ACID)
        p.add(lathe([(0.255, 2.12), (0.255, 2.2), (0.19, 2.29), (0.08, 2.33), (0.0, 2.34)], at(x, 0, z), 18), M["steel"])
        beam(p, (x, 2.28, z), (s * 1.7, 2.48, co * 1.7), 0.11, 0.11, M["steel"], 0.01)


def front(p):
    """The gas outlet under the display: a pipe on a pedestal out to the flange, and the status lamp."""
    flange(p, PIPE_PORT, 0.0, PIPE_PORT[2] - 0.1 - (APO - 0.05))
    p.add(box(0.36, 0.72, 0.34, at(0, 0.3 + 0.36, 2.15), bevel=0.02), M["gunmetal"])
    p.add(box(0.44, 0.06, 0.4, at(0, 1.02, 2.15), bevel=0.01), M["steel"])
    p.add(cyl(0.21, 0.21, 0.16, at(0, PIPE_PORT[1], APO + 0.12, rx=math.pi / 2), segs=18, bevel=0.01), M["gunmetal"])
    bezel(p, SCREEN, 0.0, SCALE)
    for k in range(3):
        p.add(cyl(0.028, 0.028, 0.04, at(0.36 + k * 0.1, SCREEN[1] - 0.45, APO + 0.02, rx=math.pi / 2), segs=10), (M["amber"], ACID, M["rubber"])[k])
    p.add(cyl(0.085, 0.085, 0.05, at(LAMP[0], LAMP[1] - 0.025, LAMP[2]), segs=14, bevel=0.006), M["gunmetal"])


def shroud(p):
    """A neck up from the roof to the ducted fan's shroud on four struts, stator vanes and the motor inside."""
    p.add(lathe([(1.62, ROOF), (1.55, ROOF + 0.2), (1.3, 3.5), (1.22, 3.95)], at(), 32), M["gunmetal"])
    outer = [(1.22, 3.95), (1.5, 4.05), (1.56, 4.2), (1.56, 5.5), (1.64, 5.62), (1.7, 5.74), (1.66, 5.8)]
    inner = [(1.66, 5.8), (1.42, 5.78), (1.37, 5.62), (1.37, 4.25), (1.2, 4.08), (0.0, 4.0)]
    p.add(lathe(outer, at(), 40), SHROUD)
    p.add(lathe(inner, at(), 40), M["dark"])
    stripe_ring(p, 1.575, 5.2, 0.26, n=28)
    p.add(lathe([(1.572, 4.585), (1.572, 4.655)], at(), 40), ACID)  # open bands: the duct stays hollow
    p.add(lathe([(1.56, 4.27), (1.585, 4.28), (1.585, 4.32), (1.56, 4.33)], at(), 40), M["gunmetal"])
    for k in range(4):
        a = math.pi / 4 + k * math.pi / 2
        s, c = math.sin(a), math.cos(a)
        beam(p, (s * 1.66, ROOF, c * 1.66), (s * 1.5, 4.2, c * 1.5), 0.14, 0.14, M["gunmetal"], 0.015)
        p.add(box(0.3, 0.06, 0.3, at(s * 1.66, ROOF + 0.03, c * 1.66, ry=a), bevel=0.01), M["steel"])
    p.add(cyl(0.3, 0.26, ROTOR[1] - 0.08 - 4.0, at(0, (4.0 + ROTOR[1] - 0.08) / 2, 0), segs=18, bevel=0.015), M["gunmetal"])  # motor
    for k in range(3):  # stator vanes holding it
        a = k * math.tau / 3 + 0.3
        p.add(box(1.1, 0.05, 0.18, at(math.sin(a) * 0.82, ROTOR[1] - 0.3, math.cos(a) * 0.82, ry=a - math.pi / 2), bevel=0.006), M["gunmetal"])
    for k in range(3):  # guard bars over the opening
        a = k * math.tau / 3 + 1.0
        p.add(box(1.4, 0.03, 0.04, at(math.sin(a) * 0.7, 5.77, math.cos(a) * 0.7, ry=a - math.pi / 2), bevel=0.0, segs=1), M["steel"])
    # the cable mast with its insulator, at the back of the roof
    h = PORT[1] - 0.26 - ROOF
    p.add(cyl(0.06, 0.07, h, at(PORT[0], ROOF + h / 2, PORT[2]), segs=10), M["gunmetal"])
    p.add(box(0.3, 0.06, 0.3, at(PORT[0], ROOF + 0.03, PORT[2]), bevel=0.01), M["steel"])
    insulator(p, PORT[0], PORT[1], PORT[2])


def body():
    p = Part()
    compressor(p)
    cartridges(p)
    front(p)
    shroud(p)
    return p.build("gas_collector_body", 0.4, rays=16, scale=SCALE)


def rotor():
    """The fan: a hub with a spinner and nine pale blades with acid-green tips (around the origin, spins around Y)."""
    p = Part()
    p.add(cyl(0.27, 0.27, 0.16, at(), segs=18, bevel=0.015), M["gunmetal"])
    p.add(lathe([(0.2, 0.08), (0.17, 0.14), (0.09, 0.2), (0.0, 0.22)], at(), 16, cap=True), M["steel"])
    for k in range(9):
        a = k / 9 * math.tau
        p.add(box(1.0, 0.025, 0.28, at(math.cos(a) * 0.78, 0, -math.sin(a) * 0.78, rx=0.42, ry=a), bevel=0.006), SHROUD)
        p.add(box(0.1, 0.03, 0.26, at(math.cos(a) * 1.25, 0, -math.sin(a) * 1.25, rx=0.42, ry=a), bevel=0.0, segs=1), ACID)
    return p.build("gas_collector_rotor", 0.05, rays=8, scale=SCALE)


def lamp():
    p = Part()
    p.add(lathe([(0.07, 0.0), (0.07, 0.035), (0.055, 0.085), (0.0, 0.105)], at(*LAMP), 14, cap=True), M["white"])
    return p.build("gas_collector_lamp", 0, scale=SCALE)


def build_all():
    return [body(), rotor(), lamp(), display("gas_collector_screen", SCREEN, 0.0, SCALE)]
