"""Sockets of fuel_gen: written by tools/petro/ports.ts from src/shared/petro. Do not edit by hand."""
NAME = "fuel_gen"
R = 4.8
H = 8.8
IN_PORTS = []
OUT_PORTS = []
PIPE_PORT = (-4.85, 1.2, 0)
# (x, y, z, yaw or None for a ring that takes pipes from any side, flow, lane)
PIPE_PORTS = [(-4.85, 1.2, 0, -1.571, "in", 0)]
CABLE = (-2.98, 5.4, -2.98)
PIVOT = (0, 3.1, 2.6)
GAUGE = None
PARTS = ["fuel_gen_body", "fuel_gen_rotor", "fuel_gen_lamp"]
ON_WATER = False
