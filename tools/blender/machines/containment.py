from science import build

IN_PORTS = [(0.0, 0.9, -2.6)]
OUT_PORTS = [(0, 0.9, 2.6)]
PIPE_PORT = (2.6, 1.2, 0)
PORT = (-1.91, 2.24, -1.78)


def build_all():
    return build("containment", 5.6, IN_PORTS, OUT_PORTS, PIPE_PORT, PORT)
