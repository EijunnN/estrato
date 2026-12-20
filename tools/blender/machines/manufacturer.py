"""EX16: the client sweeps the entire torch about ARM."""

from workshop.classic import welder

IN_PORTS = [(-3.9, 0.9, -1.6), (-3.9, 0.9, 0.0), (-3.9, 0.9, 1.6)]
OUT_PORTS = [(3.9, 0.9, 0.0)]  # faces +X
ARM = (1.02, 0.63, 0.6)
PORT = (-2.1, 4.89, 1.5)
STACK = (1.85, 6.4, -1.45)


def build_all():
    return welder(IN_PORTS, OUT_PORTS, PORT, ARM, STACK)
