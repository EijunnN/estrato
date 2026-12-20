"""Sockets of oil_pump: written by tools/petro/ports.ts from src/shared/petro. Do not edit by hand."""
NAME = "oil_pump"
R = 3.6
H = 7.2
IN_PORTS = []
OUT_PORTS = []
PIPE_PORT = (0, 1.2, 3.65)
# (x, y, z, yaw or None for a ring that takes pipes from any side, flow, lane)
PIPE_PORTS = [(0, 1.2, 3.65, 0, "out", 0)]
CABLE = (-2.23, 5.16, -2.23)
PIVOT = (0, 4.6, 0)
GAUGE = None
PARTS = ["oil_pump_body", "oil_pump_rotor", "oil_pump_lamp"]
ON_WATER = False
