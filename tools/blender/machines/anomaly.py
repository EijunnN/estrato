"""Gravitational anomalies: a boulder torn loose from the ground with graviton crystals growing under it
(anomaly_rock, origin at its centre) and the harvestable crystal cluster (anomaly_crystal, origin on the ground)."""
from math import cos, pi, sin, tau
from random import Random

from gravity import gem
from kit import Part, at, hull, mat

ROCK = mat("#5d5866", rough=.95)
ROCK_DARK = mat("#37333f", rough=.95)


def unit(rng):
    while True:
        v = (rng.uniform(-1, 1), rng.uniform(-1, 1), rng.uniform(-1, 1))
        n = (v[0] ** 2 + v[1] ** 2 + v[2] ** 2) ** .5
        if .2 < n < 1:
            return tuple(c / n for c in v)


def lump(p, rng, center, rx, up, down, rz, n, material):
    """Facetted chunk: flattened above, tapering to a root below."""
    pts = []
    for _ in range(n):
        x, y, z = unit(rng)
        k = 1 - .5 * max(0.0, -y) ** 1.4
        j = rng.uniform(.84, 1.06)
        pts.append((center[0] + x * rx * k * j, center[1] + y * (up if y > 0 else down) * j, center[2] + z * rz * k * j))
    p.add(hull(pts, at()), material)


LIFT = .6  # the boulder hangs lower than it rises: this brings its origin to mid height


def rock():
    rng = Random(7)
    p = Part()
    o = LIFT
    lump(p, rng, (0, o + .1, 0), 1.45, .55, 1.2, 1.25, 54, ROCK)
    lump(p, rng, (.75, o + .22, .45), .78, .42, .7, .7, 26, ROCK)
    lump(p, rng, (-.8, o + .12, -.35), .7, .45, .8, .75, 26, ROCK_DARK)
    lump(p, rng, (-.2, o + .3, .8), .6, .36, .55, .5, 20, ROCK)
    lump(p, rng, (.3, o - .35, -.5), .8, .3, .95, .8, 26, ROCK_DARK)
    for a, r, y, s in ((.6, 1.75, .25, .2), (2.9, 1.7, -.5, .26), (4.6, 1.6, .55, .16), (5.5, 1.85, -.25, .13)):  # debris held in orbit
        lump(p, rng, (r * sin(a), o + y, r * cos(a)), s, s * .8, s, s, 12, ROCK_DARK)
    for i in range(11):  # crystals growing down from the root
        a = i * 2.4 + rng.uniform(-.3, .3)
        r = .15 + .085 * i
        y = -.45 - .75 * (1 - (r / 1.2) ** 2) + .25
        lean = .15 + r * .55 + rng.uniform(-.1, .1)
        size = rng.uniform(.55, 1.0) * (1.25 - r * .45)
        gem(p, at(r * sin(a), o + y, r * cos(a), ry=a) @ at(rx=pi - lean), .09 + size * .1, .45 + size * .62, 5 + i % 3, seed=i)
    for a, r in ((1.0, .5), (3.6, .75)):  # two small ones break through the top
        gem(p, at(r * sin(a), o + .35, r * cos(a), ry=a) @ at(rx=.35), .07, .42, 5, seed=int(a * 10), hot=True)
    return p.build("anomaly_rock", .5, rays=10)


def crystal():
    rng = Random(4)
    p = Part()
    for a, r, s in ((.3, .32, .42), (2.3, .36, .36), (4.4, .3, .4), (5.5, .5, .24)):
        lump(p, rng, (r * sin(a), .08, r * cos(a)), s, s * .55, .12, s, 16, ROCK_DARK if s > .38 else ROCK)
    gem(p, at(0, -.05, 0, rz=.07, rx=-.05), .27, 1.65, 6, seed=1)
    for i in range(7):
        a = i * tau / 7 + rng.uniform(-.25, .25)
        r = rng.uniform(.2, .42)
        h = rng.uniform(.45, 1.1)
        gem(p, at(r * sin(a), .0, r * cos(a), ry=a) @ at(rx=rng.uniform(.3, .7)), .07 + h * .1, h, 5 + i % 2, seed=i + 20, hot=h < .6)
    return p.build("anomaly_crystal", .3, rays=10)


def build_all():
    return [rock(), crystal()]
