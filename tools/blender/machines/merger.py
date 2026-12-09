"""Merger: up to three belts in (back -Z, right +X, left -X), taken in turn,
one out at the front (+Z). The splitter's body (splitter.router) with the
mouths swapped and a square hopper on the roof: three amber arrows converge on
it and one cyan arrow leaves to the front, so it reads as "joins" from afar.

Origin at the pad center on the ground (Y up), authored at game size (SCALE 1).
Ports in game space, as in src/shared/data/machines.ts (all at belt height).
"""

from kit import M, at, box
from splitter import ROOF, arrow, router, yaw_of

IN_PORTS = [(0.0, 0.9, -1.2), (1.2, 0.9, 0.0), (-1.2, 0.9, 0.0)]  # face -Z, +X, -X
OUT_PORTS = [(0.0, 0.9, 1.2)]  # faces +Z


def roof(p):
    # hopper: a tapered square funnel with an amber collar; arrows converge on it, one leaves to the front
    p.add(box(0.7, 0.26, 0.7, at(0, ROOF + 0.13, 0), bevel=0.02, taper=(1.25, 1.25)), M["steel"])
    p.add(box(0.8, 0.04, 0.8, at(0, ROOF + 0.24, 0), bevel=0.006), M["amber"])
    p.add(box(0.5, 0.06, 0.5, at(0, ROOF + 0.29, 0), bevel=0.012), M["gunmetal"])
    for port in IN_PORTS:
        arrow(p, yaw_of(port), 0.86, 0.46, M["amber"])
    arrow(p, yaw_of(OUT_PORTS[0]), 0.46, 0.86, M["cyan"])


def body():
    return router("merger_body", IN_PORTS, OUT_PORTS, roof)


def build_all():
    return [body()]
