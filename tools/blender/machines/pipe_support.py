"""Pipe support: a hub on three splayed legs where water pipes meet. Up to four
pipes plug into the hub from any direction (it has no front), so a line can bend
or branch here.

Origin on the ground under the hub (Y up), authored at game size (SCALE 1). The
legs go SKIRT meters into the ground so it never floats on a slope. No item
ports; PIPE_PORT (the hub's center) is in game space as in src/shared/data/machines.ts.
"""

SCALE = (1.0, 1.0, 1.0)
PIPE_PORT = (0.0, 1.2, 0.0)  # hub center, pipes from any direction


def build_all():
    from logistics.routing import hub

    return hub(PIPE_PORT)
