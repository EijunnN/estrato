"""Rail pillar: the pier that carries the track's box girder over water and gaps. A hammerhead cap beam across the
track (bearing plates, seismic stoppers, hazard ends and amber markers) on a square concrete column.

Origin at the pillar's placement point (Y up), authored at game size (SCALE 1). The cap's top (the bearing plates) is
at CAP_TOP = RAIL_Y - 0.82, under the girder of the rails passing over it (RAIL_PORTS: both at the pillar, port 0
faces +Z, port 1 faces -Z). `rail_pillar_body` is the cap and the column's head (the haunch and its collar reach
down to y = -0.6, over the top of the leg); `rail_pillar_leg` is a unit column segment from y = 0 to y = -1 (straight,
only vertical detail, open at both ends) that the game stretches on Y down to the terrain or the lakebed:
leg.scale.y = depth. No item ports.
"""

from kit import mat

SCALE = (1.0, 1.0, 1.0)
RAIL_Y = 1.1
RAIL_PORTS = [(0.0, 1.1, 0.0), (0.0, 1.1, 0.0)]  # port 0 faces +Z, port 1 faces -Z
CAP_TOP = RAIL_Y - 0.82  # 0.28: the girder rests on the bearing plates here
HALF = 0.45  # half the column's cross-section (x and z)
CHAMFER = 0.06

TI_DARK = mat("#59616a", rough=0.34, metal=0.85)
PAD = mat("#1d1f22", rough=0.8)


def build_all():
    import sys
    from logistics.rail import pier

    return pier(sys.modules[__name__])
