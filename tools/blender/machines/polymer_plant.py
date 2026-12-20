"""Sockets of polymer_plant: written by tools/petro/ports.ts from src/shared/petro. Do not edit by hand."""
NAME = "polymer_plant"
R = 4.6
H = 9.5
IN_PORTS = [(-0.8, 0.9, -4.65), (0.8, 0.9, -4.65)]
OUT_PORTS = [(0, 0.9, 4.65)]
PIPE_PORT = (-4.65, 1.2, -1.1)
# (x, y, z, yaw or None for a ring that takes pipes from any side, flow, lane)
PIPE_PORTS = [(-4.65, 1.2, -1.1, -1.571, "in", 0), (-4.65, 1.2, 1.1, -1.571, "in", 1), (4.65, 1.2, 0, 1.571, "out", 2)]
CABLE = (-2.85, 5.4, -2.85)
PIVOT = (0, 3.4, 2.2)
GAUGE = None
PARTS = ["polymer_plant_body", "polymer_plant_rotor", "polymer_plant_lamp"]
ON_WATER = False
