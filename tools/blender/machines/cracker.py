"""Sockets of cracker: written by tools/petro/ports.ts from src/shared/petro. Do not edit by hand."""
NAME = "cracker"
R = 4.8
H = 12
IN_PORTS = [(0, 0.9, -4.85)]
OUT_PORTS = []
PIPE_PORT = (-4.85, 1.2, -1.1)
# (x, y, z, yaw or None for a ring that takes pipes from any side, flow, lane)
PIPE_PORTS = [(-4.85, 1.2, -1.1, -1.571, "in", 0), (-4.85, 1.2, 1.1, -1.571, "in", 1), (4.85, 1.2, -2.2, 1.571, "out", 2), (4.85, 1.2, 0, 1.571, "out", 3), (4.85, 1.2, 2.2, 1.571, "out", 4)]
CABLE = (-2.98, 5.4, -2.98)
PIVOT = (2.2, 9.2, -1.6)
GAUGE = None
PARTS = ["cracker_body", "cracker_rotor", "cracker_lamp"]
ON_WATER = False
