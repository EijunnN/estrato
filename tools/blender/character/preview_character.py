"""EEVEE previews of the character: third-person body (front/back) and first-person arms."""

import math
import os

from kit import at
from mathutils import Matrix
from preview import place, shoot, suit_material

MIRROR = Matrix.Diagonal((-1.0, 1.0, 1.0, 1.0))


def third_person(parts, mat, x):
    root = at(x, 0, 0)
    hips = root @ at(0, 0.98, 0)
    spine = hips @ at(0, 0.08, 0)
    place(parts["tp_pelvis"], hips, mat)
    place(parts["tp_torso"], spine, mat)
    place(parts["tp_jetpack"], spine, mat)
    place(parts["tp_head"], spine @ at(0, 0.62, 0), mat)
    for s in (-1, 1):
        m = MIRROR if s < 0 else Matrix()
        sh = spine @ at(0.26 * s, 0.5, 0, rz=0.12 * s)
        el = sh @ at(0, -0.3, 0, rx=0.3)  # elbows flex forward
        place(parts["tp_upperarm"], sh @ m, mat)
        place(parts["tp_forearm"], el @ m, mat)
        place(parts["tp_hand"], el @ m, mat)
        if s < 0:
            place(parts["tp_device"], el, mat)
        else:
            # the field tool in the fist, as avatarJoints.ts carries it (WRIST.CARRY)
            place(parts["fp_tool"], el @ at(0, -0.33, 0, rx=1.22 - math.pi) @ at(0, -0.091, -0.012), mat)
        hp = hips @ at(0.11 * s, -0.05, 0)
        place(parts["tp_thigh"], hp @ m, mat)
        place(parts["tp_shin"], hp @ at(0, -0.45, 0) @ m, mat)


def first_person(parts, mat, x):
    for s in (-1, 1):
        m = MIRROR if s < 0 else Matrix()
        fwd = at(x + 0.2 * s, 1.2, 0, rx=-math.pi / 2)
        place(parts["fp_upper"], fwd @ m, mat)
        fore = at(x + 0.2 * s, 1.2, -0.31, rx=-math.pi / 2)
        place(parts["fp_fore"], fore @ m, mat)
        if s < 0:
            place(parts["fp_device"], fore, mat)
            place(parts["fp_screen"], fore, mat)
        hand = at(x + 0.2 * s - 0.045 * s, 1.21, -0.31 - 0.29 - 0.085)
        place(parts["fp_hand"], hand @ m, mat)
        if s > 0:  # the tool as the right hand holds it (see ViewModel.solve)
            place(parts["fp_tool"], hand @ at(ry=0.25) @ at(rx=0.12) @ at(0, -0.091, -0.012), mat)


def render(directory, parts):
    import preview

    os.makedirs(directory, exist_ok=True)
    scene, cam = preview.setup_scene()
    mat = suit_material()
    for o in parts.values():
        o.hide_render = True
    third_person(parts, mat, 0.0)
    place(parts["fp_tool"], at(5.0, 1.0, 0.0), mat)  # the tool alone, upright
    first_person(parts, mat, 3.0)
    shoot(scene, cam, os.path.join(directory, "body_front.png"), (1.6, 1.5, -2.6), (0, 0.95, 0), 55)
    shoot(scene, cam, os.path.join(directory, "body_back.png"), (-1.7, 1.6, 2.4), (0, 1.0, 0), 55)
    shoot(scene, cam, os.path.join(directory, "head.png"), (0.45, 1.85, -0.75), (0, 1.75, 0), 60, (900, 900))
    shoot(scene, cam, os.path.join(directory, "arms.png"), (3.0, 1.62, 0.25), (3.0, 1.18, -0.5), 32, (1400, 900))
    shoot(scene, cam, os.path.join(directory, "tool.png"), (3.75, 1.75, -0.35), (3.15, 1.45, -0.75), 40, (1200, 900))
    shoot(scene, cam, os.path.join(directory, "tool_side.png"), (5.75, 1.62, 0.0), (5.0, 1.55, -0.06), 40, (1100, 900))
    shoot(scene, cam, os.path.join(directory, "tool_34.png"), (5.5, 1.85, -0.6), (5.0, 1.6, -0.08), 40, (1100, 900))
    shoot(scene, cam, os.path.join(directory, "grip_front.png"), (3.0, 1.3, -0.95), (3.15, 1.22, -0.68), 45, (1100, 900))
    shoot(scene, cam, os.path.join(directory, "grip.png"), (3.45, 1.25, -0.45), (3.15, 1.21, -0.7), 45, (1100, 900))
    shoot(scene, cam, os.path.join(directory, "device.png"), (2.62, 1.42, -0.2), (2.8, 1.25, -0.5), 45, (1200, 900))
