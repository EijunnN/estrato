"""EX20. Keep the rear pipe and both side mouths at the game anchors."""

from workshop.chemical import refinery

IN_PORT = (-3.5, 0.9, 0.0)  # feedstock mouth, faces -X (game space, ports in src/shared/data/machines.ts)
OUT_PORT = (3.5, 0.9, 0.0)  # product chute, faces +X
PIPE_PORT = (0.0, 1.2, -3.45)  # fluid inlet flange, faces -Z
PORT = (1.85, 3.12, 1.3)  # cable attachment (top of the roof insulator)
STACK = (1.7, 6.4, -0.05)  # center of the flue stack's lip


def build_all():
    return refinery(IN_PORT, OUT_PORT, PIPE_PORT, PORT, STACK)
