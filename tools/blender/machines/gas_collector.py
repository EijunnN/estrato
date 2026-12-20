"""EX3. The game places the impeller at ROTOR and supplies the screen texture."""

from extraction.process import collector

PIPE_PORT = (0.0, 1.2, 2.55)  # gas outlet flange, faces +Z
PORT = (0.62, 3.4, -1.55)  # cable attachment (top of the roof insulator)
ROTOR = (0.0, 5.5, 0.0)


def build_all():
    return collector(PORT, PIPE_PORT)
