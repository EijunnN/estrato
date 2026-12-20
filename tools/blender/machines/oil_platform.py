"""Sockets of oil_platform: written by tools/petro/ports.ts from src/shared/petro. Do not edit by hand."""
NAME = "oil_platform"
R = 11
H = 30
IN_PORTS = []
OUT_PORTS = []
PIPE_PORT = (-4.806, 1.2, 9.95)
# (x, y, z, yaw or None for a ring that takes pipes from any side, flow, lane)
PIPE_PORTS = [(-4.806, 1.2, 9.95, -0.45, "out", 0), (-1.651, 1.2, 10.926, -0.15, "out", 0), (1.651, 1.2, 10.926, 0.15, "out", 0), (4.806, 1.2, 9.95, 0.45, "out", 0)]
CABLE = (-6.82, 5.4, -6.82)
PIVOT = (-4.5, 13.5, 3.5)
GAUGE = None
PARTS = ["oil_platform_body", "oil_platform_rotor", "oil_platform_lamp"]
ON_WATER = True
