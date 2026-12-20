from workshop.fields import graviton_synth

IN_PORTS = [(-0.8, 0.9, -2.6), (0.8, 0.9, -2.6)]
OUT_PORTS = [(0, 0.9, 2.6)]
PORT = (-2.3, 2.4, -1.3)


def build_all():
    return graviton_synth("graviton_synth", IN_PORTS, OUT_PORTS, PORT)
