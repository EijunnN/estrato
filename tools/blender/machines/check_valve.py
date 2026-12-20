"""Sockets of check_valve: written by tools/petro/ports.ts from src/shared/petro. Do not edit by hand."""
NAME = "check_valve"
R = 0.75
H = 1.7
IN_PORTS = []
OUT_PORTS = []
PIPE_PORT = (0, 1.2, -0.75)
# (x, y, z, yaw or None for a ring that takes pipes from any side, flow, lane)
PIPE_PORTS = [(0, 1.2, -0.75, 3.142, "any", 0), (0, 1.2, 0.75, 0, "any", 1)]
CABLE = None
PIVOT = (0, 0, 0)
GAUGE = None
PARTS = ["check_valve_body"]
ON_WATER = False
