"""Sockets of electrolyzer: written by tools/petro/ports.ts from src/shared/petro. Do not edit by hand."""
NAME = "electrolyzer"
R = 4.2
H = 7.2
IN_PORTS = []
OUT_PORTS = []
PIPE_PORT = (-4.25, 1.2, 0)
# (x, y, z, yaw or None for a ring that takes pipes from any side, flow, lane)
PIPE_PORTS = [(-4.25, 1.2, 0, -1.571, "in", 0), (4.25, 1.2, -1.1, 1.571, "out", 1), (4.25, 1.2, 1.1, 1.571, "out", 2)]
CABLE = (-2.6, 5.16, -2.6)
PIVOT = (0, 0, 0)
GAUGE = None
PARTS = ["electrolyzer_body", "electrolyzer_lamp"]
ON_WATER = False
