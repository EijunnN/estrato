"""Shared interface fixtures. Ports are supplied by the machine definitions."""

from math import pi
from .hardware import Rig, Q, iron
from .physics import accelerator, containment, quantum_fab
from .process import cryostat
from .seam import excavator, deep_drill
from .drills import twin, core


def lab(name, inputs, outputs, pipe, port):
    p, r = Rig(), Rig()
    p.base()
    for x, y, z in inputs:
        p.gate((x, y, z), pi)
    for out in outputs:
        p.gate(out)
    p.port(pipe[0], pipe[2], Q, iron)
    p.b(iron, -1.91, 0.713, -1.78, 0.454, 1.434, 0.452, 0.086)
    p.post(*port)
    p.b(iron, -1.47, 1.039, 1.767, 1.532, 1.346, 0.689, 0.106)
    lcd = p.lcd(name, (-1.57, 1.38, 2.336))
    dict(
        accelerator=accelerator,
        containment=containment,
        cryostat=cryostat,
        deep_drill=deep_drill,
        quantum_fab=quantum_fab,
    )[name](p, r)
    return [p.build(name + "_body", 0.38, rays=8), r.build(name + "_rotor", 0.144, rays=6), lcd]


def mill(name, out):
    if name not in ("excavator", "extractor2", "extractor3"):
        from workshop.line import production

        return production(name, out)
    p, r, l = Rig(), Rig(), Rig()
    p.base(2.29, 0.703)
    p.b(iron, 0, 0.945, 2.056, 1.859, 1.569, 1.012, 0.121)
    p.gate(out)
    p.post(2.2, 3.55, -1.9)
    p.b(iron, 2.037, 0.51, -1.754, 0.744, 0.651, 0.746, 0.079)
    dict(excavator=excavator, extractor2=twin, extractor3=core)[name](p, r, l)
    return [
        p.build(name + "_body", 0.36, rays=7),
        r.build(name + "_rotor", 0.148, rays=5),
        l.build(name + "_lamp", 0),
    ]
