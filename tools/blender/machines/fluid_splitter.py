"""Sockets of fluid_splitter: written by tools/petro/ports.ts from src/shared/petro. Do not edit by hand."""
NAME = "fluid_splitter"
R = 1.3
H = 2.1
IN_PORTS = []
OUT_PORTS = []
PIPE_PORT = (0, 1.2, -1.3)
# (x, y, z, yaw or None for a ring that takes pipes from any side, flow, lane)
PIPE_PORTS = [(0, 1.2, -1.3, 3.142, "any", 0), (0, 1.2, 1.3, 0, "any", 1), (1.3, 1.2, 0, 1.571, "any", 2), (-1.3, 1.2, 0, -1.571, "any", 3)]
CABLE = None
PIVOT = (0, 0, 0)
GAUGE = None
PARTS = ["fluid_splitter_body"]
ON_WATER = False
