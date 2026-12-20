"""Belt lift: a 5.5 m steel tower that carries items one floor (4 m) between its two mouths, the bottom one at
belt height facing -Z and the top one 4 m higher facing +Z (in at the bottom and out at the top; a reversed lift
the other way round). A window on the +X side shows the bucket chain inside, `lift_belt`, which the game slides
up or down the way the items go; `lift_lamp` on the roof is the status light. A ladder runs up the -X side.

Origin at the pad center on the ground (Y up), authored at game size (SCALE 1). The footing goes SKIRT below y = 0.
Ports in game space, as in src/shared/data/machines.ts; BELT_* as in src/client/machines/machineLibrary.ts.
"""

from kit import M, Part, at, box, cyl

SCALE = (1.0, 1.0, 1.0)
IN_PORTS = [(0.0, 0.9, -0.95)]  # faces -Z (the bottom mouth)
OUT_PORTS = [(0.0, 4.9, 0.95)]  # faces +Z (the top mouth)
W = 1.5  # tower width (X and Z)
TOP = 5.3  # roof of the shaft (the lamp and cap reach 5.5)
WIN = (1.35, 4.35)  # window, bottom and top, on the +X face
BELT_X = 0.6  # the bucket chain's plane, behind the window
BELT_PITCH = 1.0  # spacing of its buckets: the game slides it by up to one pitch, then wraps
LAMP = (0.0, TOP + 0.12, 0.0)
RECESS = 0.34  # the shaft's back wall behind the window (x); the chain runs in the open recess in front of it


def chain():
    """Buckets on the chain behind the window, authored centered on its height; slid by up to BELT_PITCH."""
    p = Part()
    for i in range(4):
        y = 0.5 + i * BELT_PITCH
        p.add(box(0.32, 0.095, 0.59, at(0.576, y, 0), bevel=0.009), M["gunmetal"])
        p.add(box(0.055, 0.107, 0.63, at(0.75, y, 0), bevel=0.008), M["hazard"])
        for z in (-0.33, 0.33):
            p.add(box(0.34, 0.127, 0.065, at(0.595, y, z), bevel=0.01), M["hazard"])
            for j in range(5):
                p.add(box(0.055, 0.182, 0.075, at(0.668, y + 0.1 + 0.2 * j, z), bevel=0), M["steel"])
    return p.build("lift_belt", 0.0, scale=SCALE)


def lamp():
    p = Part()
    p.add(cyl(0.1, 0.1, 0.1, at(*LAMP), segs=16, bevel=0.01), M["white"])
    return p.build("lift_lamp", 0, scale=SCALE)


def build_all():
    import sys
    from logistics.routing import elevator

    return elevator(sys.modules[__name__])
