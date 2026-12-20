"""Sockets of booster: written by tools/petro/ports.ts from src/shared/petro. Do not edit by hand."""
NAME = "booster"
R = 1.5
H = 2.7
IN_PORTS = []
OUT_PORTS = []
PIPE_PORT = (0, 1.2, -1.5)
# (x, y, z, yaw or None for a ring that takes pipes from any side, flow, lane)
PIPE_PORTS = [(0, 1.2, -1.5, 3.142, "any", 0), (0, 1.2, 1.5, 0, "any", 1)]
CABLE = (-0.93, 2.69, -0.93)
PIVOT = (0, 1.75, 0)
GAUGE = None
PARTS = ["booster_body", "booster_rotor", "booster_lamp"]
ON_WATER = False
