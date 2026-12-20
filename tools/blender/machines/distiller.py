"""Sockets of distiller: written by tools/petro/ports.ts from src/shared/petro. Do not edit by hand."""
NAME = "distiller"
R = 5.2
H = 24
IN_PORTS = []
OUT_PORTS = []
PIPE_PORT = (-5.25, 1.2, 0)
# (x, y, z, yaw or None for a ring that takes pipes from any side, flow, lane)
PIPE_PORTS = [(-5.25, 1.2, 0, -1.571, "in", 0), (5.25, 1.2, -2.2, 1.571, "out", 1), (5.25, 1.2, 0, 1.571, "out", 2), (5.25, 1.2, 2.2, 1.571, "out", 3)]
CABLE = (-3.22, 5.4, -3.22)
PIVOT = (0, 0, 0)
GAUGE = None
PARTS = ["distiller_body", "distiller_lamp"]
ON_WATER = False
