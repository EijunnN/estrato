"""Sockets of oil_derrick: written by tools/petro/ports.ts from src/shared/petro. Do not edit by hand."""
NAME = "oil_derrick"
R = 4.4
H = 24
IN_PORTS = []
OUT_PORTS = []
PIPE_PORT = (-0.665, 1.2, 4.4)
# (x, y, z, yaw or None for a ring that takes pipes from any side, flow, lane)
PIPE_PORTS = [(-0.665, 1.2, 4.4, -0.15, "out", 0), (0.665, 1.2, 4.4, 0.15, "out", 0)]
CABLE = (-2.73, 5.4, -2.73)
PIVOT = (0, 6, 0)
GAUGE = None
PARTS = ["oil_derrick_body", "oil_derrick_rotor", "oil_derrick_lamp"]
ON_WATER = False
