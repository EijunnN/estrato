"""EEVEE previews of the machines (status parts lit as if running)."""

import os

from generator import FLYWHEEL
from kit import at
from preview import place, setup_scene, shoot, suit_material


def render(directory, parts):
    os.makedirs(directory, exist_ok=True)
    scene, cam = setup_scene()
    mat = suit_material()
    for o in parts.values():
        o.hide_render = True
    for name in ("extractor_base", "extractor_drill", "extractor_head", "extractor_beacon"):
        place(parts[name], at(0, 0, 0), mat)
    place(parts["extractor_fill"], at(0, 0.55, 0, s=(1, 0.6, 1)), mat)
    for name in ("generator_body", "generator_fire", "generator_coils"):
        place(parts[name], at(4.5, 0, 0.5), mat)
    place(parts["generator_flywheel"], at(4.5 + FLYWHEEL[0], FLYWHEEL[1], 0.5 + FLYWHEEL[2]), mat)
    for name in ("pole_body", "pole_lamp"):
        place(parts[name], at(-4.0, 0, 0), mat)
    shoot(scene, cam, os.path.join(directory, "pole.png"), (-1.2, 3.2, -4.2), (-4.0, 2.8, 0), 45, (900, 1200))
    shoot(scene, cam, os.path.join(directory, "pole_top.png"), (-2.6, 5.4, -1.6), (-4.0, 4.6, 0), 40, (1000, 1000))
    shoot(scene, cam, os.path.join(directory, "extractor.png"), (5.0, 3.4, -5.6), (0, 1.5, 0), 40, (1200, 1200))
    shoot(scene, cam, os.path.join(directory, "extractor_back.png"), (-4.6, 3.0, 5.4), (0, 1.5, 0), 40, (1200, 1200))
    shoot(scene, cam, os.path.join(directory, "generator.png"), (1.2, 2.6, -3.6), (4.5, 1.0, 0.5), 38, (1200, 900))
    shoot(scene, cam, os.path.join(directory, "generator_back.png"), (8.3, 2.6, 3.8), (4.5, 1.0, 0.5), 38, (1200, 900))
