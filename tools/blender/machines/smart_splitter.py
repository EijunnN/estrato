"""ATLAS diverter with a recessed inspection disc and three independent output markers."""

IN_PORTS = [(0.0, 0.9, -1.2)]  # faces -Z
OUT_PORTS = [(0.0, 0.9, 1.2), (1.2, 0.9, 0.0), (-1.2, 0.9, 0.0)]  # face +Z, +X, -X


def build_all():
    from logistics.routing import junction

    return junction("smart_splitter", IN_PORTS, OUT_PORTS)
