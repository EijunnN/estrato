"""Production cell assemblies for the original mills bundle."""

from math import pi
from extraction.hardware import iron
from .fittings import Cell
from .mills import wire_mill, rolling_mill, crusher
from .plants import foundry, mixer, concrete_plant
from .precision import electronics, press


def production(name, out):
    p, r, l = Cell(), Cell(), Cell()
    build = dict(
        chip_fab=electronics,
        press=press,
        mixer=mixer,
        crusher=crusher,
        wire_mill=wire_mill,
        rolling_mill=rolling_mill,
        foundry=foundry,
        concrete_plant=concrete_plant,
    )[name]
    extra = build(p, r, l)
    for point in __import__(name).IN_PORTS:
        p.gate(point, pi)
    p.gate(out)
    p.post(2.2, 3.55, -1.9)
    p.b(iron, 2.2, 0.524, -1.9, 0.587, 0.767, 0.584, 0.069)
    return [
        p.build(name + "_body", 0.38, rays=7),
        r.build(name + "_rotor", 0.164, rays=6),
        l.build(name + "_lamp", 0),
    ] + ([extra] if extra else [])
