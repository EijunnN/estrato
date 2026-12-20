"""Sockets of unpackager: written by tools/petro/ports.ts from src/shared/petro. Do not edit by hand."""
NAME = "unpackager"
R = 3.4
H = 5.4
IN_PORTS = [(0, 0.9, -3.45)]
OUT_PORTS = [(0, 0.9, 3.45)]
PIPE_PORT = (3.45, 1.2, 0)
# (x, y, z, yaw or None for a ring that takes pipes from any side, flow, lane)
PIPE_PORTS = [(3.45, 1.2, 0, 1.571, "out", 0)]
CABLE = (-2.11, 4.17, -2.11)
PIVOT = (0, 2.3, 0.4)
GAUGE = None
PARTS = ["unpackager_body", "unpackager_rotor", "unpackager_lamp"]
ON_WATER = False
