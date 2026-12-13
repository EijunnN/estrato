from stellar import build

IN_PORTS = [(0, 0.9, -3.6)]
PIPE_PORT = (3.6, 1.2, 0)
PORT = (-2.32, 2.45, -1.67)


def build_all():
    return build("annihilator", IN_PORTS[0], PIPE_PORT, PORT)
