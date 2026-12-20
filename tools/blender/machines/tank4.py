"""Sockets of tank4: written by tools/petro/ports.ts from src/shared/petro. Do not edit by hand."""
NAME = "tank4"
R = 12
H = 19
IN_PORTS = []
OUT_PORTS = []
PIPE_PORT = (0, 1.2, 12.05)
# (x, y, z, yaw or None for a ring that takes pipes from any side, flow, lane)
PIPE_PORTS = [(0, 1.2, 12.05, 0, "any", 0), (10.436, 1.2, 6.025, 1.047, "any", 0), (10.436, 1.2, -6.025, 2.094, "any", 0), (0, 1.2, -12.05, 3.142, "any", 0), (-10.436, 1.2, -6.025, 4.189, "any", 0), (-10.436, 1.2, 6.025, 5.236, "any", 0)]
CABLE = None
PIVOT = (0, 0, 0)
GAUGE = (2, 13.5)
PARTS = ["tank4_body", "tank4_level", "tank4_lamp"]
ON_WATER = False
