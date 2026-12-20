"""Sockets of tank2: written by tools/petro/ports.ts from src/shared/petro. Do not edit by hand."""
NAME = "tank2"
R = 3.6
H = 8.4
IN_PORTS = []
OUT_PORTS = []
PIPE_PORT = (0, 1.2, 3.65)
# (x, y, z, yaw or None for a ring that takes pipes from any side, flow, lane)
PIPE_PORTS = [(0, 1.2, 3.65, 0, "any", 0), (3.65, 1.2, 0, 1.571, "any", 0), (0, 1.2, -3.65, 3.142, "any", 0), (-3.65, 1.2, 0, 4.712, "any", 0)]
CABLE = None
PIVOT = (0, 0, 0)
GAUGE = (1.4, 5.6)
PARTS = ["tank2_body", "tank2_level", "tank2_lamp"]
ON_WATER = False
