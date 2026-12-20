"""Hall modules, in game metres. Keep the portal openings clear through both skins."""
import math
import architecture as a

from common import link
from kit import M, TO_BLENDER, Part, at, box, cyl, hull, lathe, mat

PANEL = a.ivory
DECK = mat("#485561", rough=0.68, metal=0.55)
EDGE = M["gunmetal"]
STEEL = M["steel"]
YELLOW = M["hazard"]


def bar(p, material, size, center, bevel=0, **rotation):
    a.block(p,material,center,size,b=bevel,**rotation)


def flange(p, x, y):
    # Fill the square corners around the bore with sixteen extruded wedges.
    def point(i, outside):
        a = i * math.tau / 16
        c, s = math.cos(a), math.sin(a)
        r = 0.8 / max(abs(c), abs(s)) if outside else 0.52
        return (x + c*r, y + s*r)

    for i in range(16):
        points = [(*point(j, outer), z) for j in (i, i+1) for outer in (True, False) for z in (-0.13, 0.13)]
        p.add(hull(points, at()), PANEL)
    # Closed profile, hollow all the way through, with a projecting rim at each face.
    profile = [(0.43, -0.17), (0.67, -0.17), (0.67, -0.13), (0.54, -0.13),
               (0.54, 0.13), (0.67, 0.13), (0.67, 0.17), (0.43, 0.17), (0.43, -0.17)]
    p.add(lathe(profile, at(x, y, 0, rx=math.pi/2), segs=16), EDGE)
    for i in range(8):
        a = math.tau*i/8
        p.add(cyl(0.052, 0.052, 0.4, at(x+0.56*math.cos(a), y+0.56*math.sin(a), 0, rx=math.pi/2), segs=6), STEEL)


def portal(pipe):
    p = Part()
    low, high = (0.4, 2) if pipe else (0.15, 1.65)
    bar(p, EDGE, (8, 0.2, 0.386), (0, 3.9, 0), 0.018)
    bar(p, EDGE, (8, low, 0.36), (0, low/2, 0))
    bar(p, PANEL, (7.6, 3.8-high, 0.26), (0, (3.8+high)/2, 0))
    for x, width in [(-3.3, 1), (0, 2.4), (3.3, 1)]:
        bar(p, PANEL, (width, high-low, 0.26), (x, (high+low)/2, 0))
    a.skin(p,"pipe_wall" if pipe else "belt_wall")
    for s in (-1, 1):
        bar(p, EDGE, (0.2, 3.8, 0.386), (s*3.9, 1.9, 0))
        x = 2*s
        if pipe:
            flange(p, x, 1.2)
        else:
            for side in (-1, 1):
                bar(p, EDGE, (0.1, 1.5, 0.4), (x+side*0.75, 0.9, 0), 0.012)
                bar(p, M["rubber"], (0.055, 1.25, 0.18), (x+side*0.681, 1, 0))
                for k in range(3):
                    bar(p, YELLOW, (0.11, 0.16, 0.4), (x+side*0.817, 0.34+0.46*k, 0))
            bar(p, EDGE, (1.94, 0.19, 0.38), (x, 1.745, 0), 0.02)
            bar(p, YELLOW, (1.68, 0.055, 0.4), (x, 1.75, 0))
        bar(p, a.ice if pipe else M["amber"], (0.6, 0.055, 0.37), (x, high+0.36, 0))
    return p.build("structure_pipe_wall" if pipe else "structure_belt_wall", 0.35, rays=12)


def roof(glazed):
    p = Part()
    if not glazed:
        bar(p, DECK, (7.6, 0.14, 7.6), (0, -0.07, 0))
        for i in range(-5, 6):
            bar(p, PANEL, (0.14, 0.1, 7.6), (i*0.66, -0.19, 0))
    for s in (-1, 1):
        bar(p, EDGE, (8, 0.488, 0.184), (0, -0.256, s*3.892), 0.02)
        bar(p, EDGE, (0.184, 0.488, 7.6), (s*3.892, -0.256, 0), 0.02)
        if glazed:
            bar(p, DECK, (7.6, 0.18, 1), (0, -0.11, s*3.3))
            bar(p, DECK, (1, 0.18, 5.6), (s*3.3, -0.11, 0))
            bar(p, STEEL, (5.68, 0.28, 0.11), (0, -0.14, s*2.8), 0.018)
            bar(p, STEEL, (0.11, 0.28, 5.5), (s*2.8, -0.14, 0), 0.018)
            bar(p, M["cyan"], (0.5, 0.02, 0.08), (0, -0.29, s*2.8))
        x = s*(3.32 if glazed else 2.4)
        bar(p, EDGE, (0.34, 0.14, 7.6), (x, -0.43, 0), 0.02)
        for i in range(10):
            bar(p, STEEL, (0.085, 0.075, 0.76), (x, -0.27, -3.42+i*0.76), rx=(-1)**i*0.30)
        if not glazed:
            bar(p, M["housing"], (0.43, 0.13, 6.5), (s*1.76, -0.30, 0), 0.025)
            bar(p, M["lamp"], (0.24, 0.04, 6.2), (s*1.76, -0.38, 0))
    a.roof_detail(p,glazed)
    return p.build("structure_skylight_roof" if glazed else "structure_roof", 0.35, rays=12)


def skylight_glass(window):
    # A linked GLB node: same mesh as the window, different local transform.
    pane = link(window.copy())
    pane.name = "structure_skylight_glass"
    fit = at(0, -0.02, 0, rx=math.pi/2, s=(1, 5.6/2.2, 1)) @ at(0, -2.1, 0)
    pane.matrix_world = TO_BLENDER @ fit @ TO_BLENDER.inverted()
    return pane


def stairs():
    p = Part()
    for i in range(20):
        y, z = (i+1)*0.2, -3.8+i*0.4
        bar(p, DECK, (2.76, 0.08, 0.4), (0, y-0.05, z))
        bar(p, YELLOW if i % 5 == 4 else STEEL, (2.74, 0.04, 0.09), (0, y-0.02, z-0.15))
        bar(p, M["rubber"], (2.54, 0.02, 0.12), (0, y-0.01, z))
    for side in (-1, 1):
        x = side*1.43
        for y, h, length, material in [(2.072, 0.24, 8.8, EDGE), (2.54, 0.065, 8.89, STEEL), (3.08, 0.08, 8.89, YELLOW)]:
            bar(p, material, (0.14, h, length), (x, y, 0), 0.009, rx=-math.atan(0.5))
        for k in range(6):
            z = -3.9+k*1.56
            bar(p, STEEL, (0.08, 1.1, 0.08), (x, 2.55+z*0.5, z))
    a.stair_detail(p)
    return p.build("structure_stairs", 0.3, rays=10)


def pillar():
    p = Part()
    bar(p, DECK, (0.72, 3.6, 0.72), (0, 2, 0), 0.035)
    for y in (0.1, 3.9):
        bar(p, EDGE, (1.174, 0.2, 1.174), (0, y, 0), 0.025)
    for y in (0.3, 3.7):
        bar(p, STEEL, (1, 0.2, 1), (0, y, 0), 0.025)
    for x in (-0.39, 0.39):
        for z in (-0.39, 0.39):
            bar(p, EDGE, (0.16, 3.2, 0.16), (x, 2, z), 0.018)
    for y in (0.55, 0.82):
        bar(p, YELLOW, (0.96, 0.13, 0.96), (0, y, 0), 0.012)
    for s in (-1, 1):
        bar(p, M["cyan"], (0.08, 0.64, 0.04), (0, 3.14, s*0.367))
        bar(p, M["cyan"], (0.04, 0.64, 0.08), (s*0.367, 3.14, 0))
    a.column_detail(p)
    return p.build("structure_pillar", 0.35, rays=12)
