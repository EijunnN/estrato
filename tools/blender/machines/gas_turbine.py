"""Sockets of gas_turbine: written by tools/petro/ports.ts from src/shared/petro. Do not edit by hand."""
NAME = "gas_turbine"
R = 5.6
H = 8.2
IN_PORTS = []
OUT_PORTS = []
PIPE_PORT = (-5.65, 1.2, 0)
# (x, y, z, yaw or None for a ring that takes pipes from any side, flow, lane)
PIPE_PORTS = [(-5.65, 1.2, 0, -1.571, "in", 0)]
CABLE = (-3.47, 5.4, -3.47)
PIVOT = (0, 3.3, 3.9)
GAUGE = None
PARTS = ["gas_turbine_body", "gas_turbine_rotor", "gas_turbine_lamp"]
ON_WATER = False
