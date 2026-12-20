"""Sockets of booster2: written by tools/petro/ports.ts from src/shared/petro. Do not edit by hand."""
NAME = "booster2"
R = 2.1
H = 3.5
IN_PORTS = []
OUT_PORTS = []
PIPE_PORT = (0, 1.2, -2.1)
# (x, y, z, yaw or None for a ring that takes pipes from any side, flow, lane)
PIPE_PORTS = [(0, 1.2, -2.1, 3.142, "any", 0), (0, 1.2, 2.1, 0, "any", 1)]
CABLE = (-1.3, 3.13, -1.3)
PIVOT = (0, 2.3, 0)
GAUGE = None
PARTS = ["booster2_body", "booster2_rotor", "booster2_lamp"]
ON_WATER = False
