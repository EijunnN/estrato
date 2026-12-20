"""Sockets of pipe_rack: written by tools/petro/ports.ts from src/shared/petro. Do not edit by hand."""
NAME = "pipe_rack"
R = 1.1
H = 3.6
IN_PORTS = []
OUT_PORTS = []
PIPE_PORT = (0, 1.2, 0)
# (x, y, z, yaw or None for a ring that takes pipes from any side, flow, lane)
PIPE_PORTS = [(0, 1.2, 0, None, "any", 0), (0, 1.2, 0, None, "any", 0), (0, 2.1, 0, None, "any", 1), (0, 2.1, 0, None, "any", 1), (0, 3, 0, None, "any", 2), (0, 3, 0, None, "any", 2)]
CABLE = None
PIVOT = (0, 0, 0)
GAUGE = None
PARTS = ["pipe_rack_body"]
ON_WATER = False
