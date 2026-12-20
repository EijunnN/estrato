"""Sockets of flow_meter: written by tools/petro/ports.ts from src/shared/petro. Do not edit by hand."""
NAME = "flow_meter"
R = 0.85
H = 2.3
IN_PORTS = []
OUT_PORTS = []
PIPE_PORT = (0, 1.2, -0.85)
# (x, y, z, yaw or None for a ring that takes pipes from any side, flow, lane)
PIPE_PORTS = [(0, 1.2, -0.85, 3.142, "any", 0), (0, 1.2, 0.85, 0, "any", 0)]
CABLE = None
PIVOT = (0, 0, 0)
GAUGE = None
PARTS = ["flow_meter_body", "flow_meter_lamp"]
ON_WATER = False
