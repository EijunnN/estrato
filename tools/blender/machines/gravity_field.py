from logistics.fields import gravity_field

PORT = (-1.5, 1.9, -0.9)


def build_all():
    return gravity_field("gravity_field", PORT)
