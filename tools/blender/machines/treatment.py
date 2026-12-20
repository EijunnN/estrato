"""Sockets of treatment: written by tools/petro/ports.ts from src/shared/petro. Do not edit by hand."""
NAME = "treatment"
R = 5
H = 6.4
IN_PORTS = [(0, 0.9, -5.05)]
OUT_PORTS = [(0, 0.9, 5.05)]
PIPE_PORT = (-5.05, 1.2, 0)
# (x, y, z, yaw or None for a ring that takes pipes from any side, flow, lane)
PIPE_PORTS = [(-5.05, 1.2, 0, -1.571, "in", 0), (5.05, 1.2, 0, 1.571, "out", 1)]
CABLE = (-3.1, 4.72, -3.1)
PIVOT = (0, 2.9, 0)
GAUGE = None
PARTS = ["treatment_body", "treatment_rotor", "treatment_lamp"]
ON_WATER = False
