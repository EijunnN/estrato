"""Sockets of pipe_cross: written by tools/petro/ports.ts from src/shared/petro. Do not edit by hand."""
NAME = "pipe_cross"
R = 1
H = 2.4
IN_PORTS = []
OUT_PORTS = []
PIPE_PORT = (0, 1.2, -1)
# (x, y, z, yaw or None for a ring that takes pipes from any side, flow, lane)
PIPE_PORTS = [(0, 1.2, -1, 3.142, "any", 0), (0, 1.2, 1, 0, "any", 0), (-1, 1.95, 0, -1.571, "any", 1), (1, 1.95, 0, 1.571, "any", 1)]
CABLE = None
PIVOT = (0, 0, 0)
GAUGE = None
PARTS = ["pipe_cross_body"]
ON_WATER = False
