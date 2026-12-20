"""Sockets of packager: written by tools/petro/ports.ts from src/shared/petro. Do not edit by hand."""
NAME = "packager"
R = 3.4
H = 5.8
IN_PORTS = [(0, 0.9, -3.45)]
OUT_PORTS = [(0, 0.9, 3.45)]
PIPE_PORT = (-3.45, 1.2, 0)
# (x, y, z, yaw or None for a ring that takes pipes from any side, flow, lane)
PIPE_PORTS = [(-3.45, 1.2, 0, -1.571, "in", 0)]
CABLE = (-2.11, 4.39, -2.11)
PIVOT = (0, 2.3, 0.4)
GAUGE = None
PARTS = ["packager_body", "packager_rotor", "packager_lamp"]
ON_WATER = False
