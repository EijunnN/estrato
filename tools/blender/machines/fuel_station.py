"""Sockets of fuel_station: written by tools/petro/ports.ts from src/shared/petro. Do not edit by hand."""
NAME = "fuel_station"
R = 2.2
H = 3.8
IN_PORTS = []
OUT_PORTS = []
PIPE_PORT = (0, 1.2, -2.25)
# (x, y, z, yaw or None for a ring that takes pipes from any side, flow, lane)
PIPE_PORTS = [(0, 1.2, -2.25, 3.142, "in", 0)]
CABLE = (-1.36, 3.29, -1.36)
PIVOT = (0, 0, 0)
GAUGE = None
PARTS = ["fuel_station_body", "fuel_station_lamp"]
ON_WATER = False
