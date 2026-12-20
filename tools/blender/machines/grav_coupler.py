from logistics.fields import grav_coupler

IN_PORTS = [(0, 0.9, -1.5)]
OUT_PORTS = [(0, 0.9, 1.5)]
PORT = (-1.25, 1.9, 0)


def build_all():
    return grav_coupler("grav_coupler", IN_PORTS, OUT_PORTS, PORT)
