"""Sockets of fuel_refinery: written by tools/petro/ports.ts from src/shared/petro. Do not edit by hand."""
NAME = "fuel_refinery"
R = 5.2
H = 8.5
IN_PORTS = [(0, 0.9, -5.25)]
OUT_PORTS = []
PIPE_PORT = (-5.25, 1.2, -1.1)
# (x, y, z, yaw or None for a ring that takes pipes from any side, flow, lane)
PIPE_PORTS = [(-5.25, 1.2, -1.1, -1.571, "in", 0), (-5.25, 1.2, 1.1, -1.571, "in", 1), (5.25, 1.2, -1.1, 1.571, "out", 2), (5.25, 1.2, 1.1, 1.571, "out", 3)]
CABLE = (-3.22, 5.4, -3.22)
PIVOT = (-2.6, 2.1, 2.4)
GAUGE = None
PARTS = ["fuel_refinery_body", "fuel_refinery_rotor", "fuel_refinery_lamp"]
ON_WATER = False
