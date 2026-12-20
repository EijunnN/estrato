"""Sockets of combined: written by tools/petro/ports.ts from src/shared/petro. Do not edit by hand."""
NAME = "combined"
R = 9.8
H = 27
IN_PORTS = []
OUT_PORTS = []
PIPE_PORT = (-9.85, 1.2, -1.1)
# (x, y, z, yaw or None for a ring that takes pipes from any side, flow, lane)
PIPE_PORTS = [(-9.85, 1.2, -1.1, -1.571, "in", 0), (-9.85, 1.2, 1.1, -1.571, "in", 1)]
CABLE = (-6.08, 5.4, -6.08)
PIVOT = (-4.2, 7.4, 4.6)
GAUGE = None
PARTS = ["combined_body", "combined_rotor", "combined_lamp"]
ON_WATER = False
