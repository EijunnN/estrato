"""Three inputs converge on a single discharge mouth."""

IN_PORTS = [(0.0, 0.9, -1.2), (1.2, 0.9, 0.0), (-1.2, 0.9, 0.0)]  # face -Z, +X, -X
OUT_PORTS = [(0.0, 0.9, 1.2)]  # faces +Z


def build_all():
    from logistics.routing import junction

    return junction("merger", IN_PORTS, OUT_PORTS)
