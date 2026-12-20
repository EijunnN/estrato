"""Sockets of fluid_dock: written by tools/petro/ports.ts from src/shared/petro. Do not edit by hand."""
NAME = "fluid_dock"
R = 3.8
H = 7.5
IN_PORTS = []
OUT_PORTS = []
PIPE_PORT = (-2.722, 1.2, 2.722)
# (x, y, z, yaw or None for a ring that takes pipes from any side, flow, lane)
PIPE_PORTS = [(-2.722, 1.2, 2.722, -0.785, "any", 0), (2.722, 1.2, 2.722, 0.785, "any", 0)]
CABLE = (-2.36, 5.33, -2.36)
PIVOT = (2.2, 5.6, 0)
GAUGE = None
PARTS = ["fluid_dock_body", "fluid_dock_rotor", "fluid_dock_lamp"]
ON_WATER = False
