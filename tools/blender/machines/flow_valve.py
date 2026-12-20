"""Sockets of flow_valve: written by tools/petro/ports.ts from src/shared/petro. Do not edit by hand."""
NAME = "flow_valve"
R = 0.85
H = 2.1
IN_PORTS = []
OUT_PORTS = []
PIPE_PORT = (0, 1.2, -0.85)
# (x, y, z, yaw or None for a ring that takes pipes from any side, flow, lane)
PIPE_PORTS = [(0, 1.2, -0.85, 3.142, "any", 0), (0, 1.2, 0.85, 0, "any", 1)]
CABLE = None
PIVOT = (0, 1.95, 0)
GAUGE = None
PARTS = ["flow_valve_body", "flow_valve_rotor"]
ON_WATER = False
