"""Sockets of tank3: written by tools/petro/ports.ts from src/shared/petro. Do not edit by hand."""
NAME = "tank3"
R = 6.8
H = 14.5
IN_PORTS = []
OUT_PORTS = []
PIPE_PORT = (0, 1.2, 6.85)
# (x, y, z, yaw or None for a ring that takes pipes from any side, flow, lane)
PIPE_PORTS = [(0, 1.2, 6.85, 0, "any", 0), (6.85, 1.2, 0, 1.571, "any", 0), (0, 1.2, -6.85, 3.142, "any", 0), (-6.85, 1.2, 0, 4.712, "any", 0)]
CABLE = None
PIVOT = (0, 0, 0)
GAUGE = (1.8, 10.5)
PARTS = ["tank3_body", "tank3_level", "tank3_lamp"]
ON_WATER = False
