from logistics.fields import grav_lift

PORT = (-1.3, 1.5, -0.75)


def build_all():
    return grav_lift("grav_lift", PORT)
