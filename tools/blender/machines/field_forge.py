from workshop.fields import field_forge

IN_PORTS = [(-1.6, 0.9, -2.6), (0, 0.9, -2.6), (1.6, 0.9, -2.6)]
OUT_PORTS = [(0, 0.9, 2.6)]
PORT = (-2.8, 2.4, -1.6)


def build_all():
    return field_forge("field_forge", IN_PORTS, OUT_PORTS, PORT)
