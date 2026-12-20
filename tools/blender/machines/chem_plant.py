"""Sockets of chem_plant: written by tools/petro/ports.ts from src/shared/petro. Do not edit by hand."""
NAME = "chem_plant"
R = 4.8
H = 10.5
IN_PORTS = [(-0.8, 0.9, -4.85), (0.8, 0.9, -4.85)]
OUT_PORTS = [(0, 0.9, 4.85)]
PIPE_PORT = (-4.85, 1.2, -1.1)
# (x, y, z, yaw or None for a ring that takes pipes from any side, flow, lane)
PIPE_PORTS = [(-4.85, 1.2, -1.1, -1.571, "in", 0), (-4.85, 1.2, 1.1, -1.571, "in", 1), (4.85, 1.2, -1.1, 1.571, "out", 2), (4.85, 1.2, 1.1, 1.571, "out", 3)]
CABLE = (-2.98, 5.4, -2.98)
PIVOT = (-1.6, 5.2, 0.6)
GAUGE = None
PARTS = ["chem_plant_body", "chem_plant_rotor", "chem_plant_lamp"]
ON_WATER = False
