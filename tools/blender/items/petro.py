"""Loose items of G11 (petrochemistry), Y up, at belt scale: each reads by its outline and one color."""
from math import cos, pi, sin

from kit import Part, at, box, cyl, lathe, mat, sphere, surf


def m(c, metal=0.4, rough=0.42, glow=0.0):
    return mat("#" + c, metal=metal, rough=rough, glow=glow)


DARK, STEEL, COPPER = m("1c2530", 0.6), m("c3d0d8", 0.85, 0.3), m("d2763a", 1.0, 0.3)
PACKED = [("packed_naphtha", "ffd24a", 1), ("packed_heavy_oil", "8a4a1c", 2), ("packed_fuel", "ff7a2e", 3), ("packed_turbofuel", "ff3d6e", 4), ("packed_lubricant", "c9a227", 0), ("packed_acid", "d7ff3a", 5)]


def drum(p, body, band, marks=0, label=None, glow=None):
    """A 50 L container: ribbed drum with a bung, a colored belly band and `marks` pips on its lid."""
    p.add(cyl(0.115, 0.115, 0.3, at(y=0.15), segs=14, bevel=0), body)
    for y in (0.02, 0.1, 0.2, 0.285):
        p.add(cyl(0.122, 0.122, 0.018, at(y=y), segs=14, bevel=0), DARK if y in (0.02, 0.285) else STEEL)
    p.add(cyl(0.118, 0.118, 0.07, at(y=0.15), segs=14, bevel=0), band)
    p.add(cyl(0.03, 0.03, 0.02, at(0.06, 0.305, 0), segs=8, bevel=0), STEEL)
    for j in range(marks):
        a = j * 2 * pi / 5
        p.add(box(0.03, 0.008, 0.03, at(-0.03 + 0.05 * cos(a), 0.303, 0.05 * sin(a)), bevel=0, segs=1), band)
    if label:
        p.add(box(0.09, 0.07, 0.01, at(0, 0.15, 0.119), bevel=0, segs=1), label)
    if glow:
        p.add(box(0.02, 0.2, 0.008, at(0.09, 0.15, 0.082, ry=0.83), bevel=0, segs=1), glow)


def acid_canister(p):
    """Sealed cartridge, in the same conveyor envelope as the standard 50 L keg."""
    rubber = m("10161f", 0.08, 0.66)
    shell = m("273744", 0.5, 0.33)
    ceramic = m("b2c2c2", 0.18)
    lime = m("83d508", 0.08, 0.24)
    sight = m("baff21", 0.05, 0.23, 0.12)
    orange = m("ef4b0d", 0.16)

    def ring(profile, color, sides=16):
        p.add(lathe(profile, at(), segs=sides, cap=True), color)

    def tile(frame, xyz, size, color, bevel=0, angle=0):
        p.add(box(*size, frame @ at(*xyz, rz=angle), bevel=bevel, segs=1), color)

    # The original 14-sided rims set the maximum width. Recess the green liner.
    ring([(.111, 0), (.122, .009), (.122, .026), (.113, .033)], rubber, 14)
    ring([(.112, .026), (.112, .052), (.099, .068), (.099, .226),
          (.111, .239), (.111, .264), (.097, .276)], shell)
    ring([(.099, .061), (.104, .073), (.104, .216), (.099, .229)], lime)
    for y in (.075, .208):
        ring([(.104, y), (.109, y+.003), (.109, y+.009), (.104, y+.012)], rubber)
    for y in (.036, .243):
        ring([(.113, y), (.116, y+.003), (.116, y+.013), (.113, y+.016)], STEEL)
    ring([(.115, .26), (.122, .267), (.122, .279), (.111, .286)], rubber, 14)
    ring([(.1, .282), (.095, .29)], ceramic)

    # Four corner guards with replaceable ceramic wear strips and exposed fasteners.
    front = .19
    for i in range(4):
        f = surf(front + pi/4 + i*pi/2, 0, .106)
        tile(f, (0, .146, 0), (.046, .252, .021), shell, .005)
        tile(f, (0, .146, .011), (.029, .171, .007), ceramic, .003)
        tile(f, (0, .146, .015), (.008, .124, .002), DARK)
        for y in (.044, .249):
            p.add(cyl(.009, .008, .005, f @ at(y=y, z=.012, rx=pi/2), segs=6, bevel=0), STEEL)

    # Recessed sight gauges on the two service faces.
    for a in (front-pi/2, front+pi/2):
        f = surf(a, .146, .103)
        tile(f, (0, 0, 0), (.055, .156, .017), rubber, .005)
        tile(f, (0, 0, .009), (.042, .126, .006), shell)
        tile(f, (0, -.012, .012), (.02, .098, .003), sight)
        for i in range(7):
            tile(f, (.016, (i-3)*.016, .013), (.015 if i%3==0 else .008, .003, .003), ceramic)

    # Double-sided corrosion diamond. The vial, falling drop and etched plate are geometry.
    for a in (front, front+pi):
        f = surf(a, .147, .102)
        tile(f, (0, 0, -.007), (.09, .09, .019), shell, .004, pi/4)
        for width, z, color in ((.096, 0, rubber), (.089, .006, orange), (.077, .008, ceramic)):
            tile(f, (0, 0, z), (width, width, .01 if not z else .003), color, angle=pi/4)
        tile(f, (-.01, .014, .011), (.045, .014, .004), rubber, angle=-.49)
        tile(f, (.01, .004, .013), (.005, .021, .003), rubber, angle=-.49)
        tile(f, (-.008, .017, .014), (.029, .003, .002), ceramic, angle=-.49)
        p.add(cyl(.005, .0005, .012, f @ at(.015, -.009, .011), segs=6, bevel=0), rubber)
        tile(f, (0, -.022, .011), (.044, .008, .003), rubber)
        tile(f, (.014, -.017, .014), (.008, .006, .002), ceramic, angle=pi/4)

    # Quarter-turn pressure cap with radial locking lugs and a safety lever.
    ring([(.075, .289), (.075, .297), (.069, .301)], shell)
    ring([(.057, .3), (.053, .307)], orange, 12)
    ring([(.038, .306), (.035, .31)], rubber, 12)
    for j in range(8):
        tile(surf(front+j*pi/4, .299, .068), (0, 0, 0), (.021, .014, .018), STEEL)
    tile(at(ry=front), (0, .31, 0), (.082, .01, .017), orange, .002)

    # Keep the old 14-sided drum's X footprint and the label's 2 mm Z allowance.
    sx = .122 * cos(pi/14) / max(v.x for v in p.co)
    sz = .123 / max(v.z for v in p.co)
    for v, n in zip(p.co, p.no):
        v.x *= sx
        v.z = v.z * sz + .001
        n.x /= sx
        n.z /= sz
        n.normalize()


def build_all():
    out = []

    def done(p, name):
        out.append(p.build("item_" + name, 0.033, rays=4))

    def B(p, x, y, z, w, h, d, c, **kw):
        p.add(box(w, h, d, at(x, y, z, **kw), bevel=0.004, segs=1), c)

    def C(p, x, y, z, r, h, c, n=12, **kw):
        p.add(cyl(r, r, h, at(x, y, z, **kw), segs=n, bevel=0), c)

    p = Part()  # rubber: a rolled black sheet with a loose flap
    rub = m("2a2e34", 0.05, 0.75)
    C(p, 0, 0.1, 0, 0.1, 0.3, rub, 14, rx=pi / 2)
    for r in (0.035, 0.065, 0.09):
        C(p, 0, 0.1, 0.151, r, 0.004, m("4a5058", 0.05, 0.7), 12, rx=pi / 2)
    B(p, 0.1, 0.012, 0, 0.14, 0.02, 0.3, rub)
    done(p, "rubber")

    p = Part()  # carbon fiber: a woven plate over a spool
    cf, cf2 = m("1d232c", 0.5, 0.25), m("3a4656", 0.6, 0.2)
    for i in range(6):
        for j in range(4):
            B(p, -0.125 + i * 0.05, 0.03, -0.075 + j * 0.05, 0.048, 0.03 + 0.004 * ((i + j) % 2), 0.048, cf if (i + j) % 2 else cf2)
    C(p, 0, 0.12, 0, 0.07, 0.12, cf, 12)
    for y in (0.055, 0.185):
        C(p, 0, y, 0, 0.095, 0.012, STEEL, 12)
    done(p, "carbon_fiber")

    p = Part()  # insulated cable: an orange coil on a reel
    C(p, 0, 0.13, 0, 0.09, 0.2, m("ff9a3c", 0.1, 0.5), 14, rz=pi / 2)
    for j in range(7):
        C(p, -0.09 + j * 0.03, 0.13, 0, 0.095, 0.012, m("e07f22", 0.1, 0.5), 14, rz=pi / 2)
    for x in (-0.11, 0.11):
        C(p, x, 0.13, 0, 0.13, 0.02, DARK, 14, rz=pi / 2)
    C(p, 0, 0.13, 0, 0.03, 0.26, STEEL, 8, rz=pi / 2)
    p.add(cyl(0.014, 0.014, 0.12, at(0.06, 0.04, 0.1, rx=1.2), segs=6, bevel=0), COPPER)
    done(p, "insulated_cable")

    p = Part()  # bearing: two races and a ring of balls
    p.add(lathe([(0.1, 0.0), (0.14, 0.0), (0.14, 0.07), (0.1, 0.07)], at(), segs=18), STEEL)
    p.add(lathe([(0.1, 0.07), (0.1, 0.0)], at(), segs=18), STEEL)
    p.add(lathe([(0.045, 0.0), (0.075, 0.0), (0.075, 0.07), (0.045, 0.07)], at(), segs=14), m("9fb0bd", 0.9, 0.25))
    p.add(lathe([(0.045, 0.07), (0.045, 0.0)], at(), segs=14), DARK)
    for j in range(9):
        a = j * 2 * pi / 9
        p.add(sphere(0.02, at(0.0875 * sin(a), 0.04, 0.0875 * cos(a)), u=8, v=5), m("ffd27a", 0.9, 0.2))
    done(p, "bearing")

    p = Part()  # rotor: a laminated core with skewed bars on a shaft
    C(p, 0, 0.1, 0, 0.022, 0.34, STEEL, 8, rx=pi / 2)
    C(p, 0, 0.1, 0, 0.085, 0.18, m("8fa6b8", 0.8, 0.35), 16, rx=pi / 2)
    for j in range(10):
        a = j * pi / 5
        p.add(box(0.016, 0.012, 0.19, at(0.086 * sin(a), 0.1 + 0.086 * cos(a), 0, rz=-a, ry=0.12), bevel=0, segs=1), COPPER)
    for z in (-0.1, 0.1):
        C(p, 0, 0.1, z, 0.09, 0.016, DARK, 16, rx=pi / 2)
    done(p, "rotor")

    p = Part()  # stator: a ring of slots filled with copper windings
    p.add(lathe([(0.1, 0.0), (0.14, 0.0), (0.14, 0.13), (0.1, 0.13)], at(), segs=18), m("7c8894", 0.7, 0.4))
    p.add(lathe([(0.1, 0.13), (0.1, 0.0)], at(), segs=18), DARK)
    for j in range(9):
        a = j * 2 * pi / 9
        p.add(box(0.045, 0.17, 0.03, at(0.092 * sin(a), 0.065, 0.092 * cos(a), ry=a), bevel=0.008, segs=1), COPPER)
    done(p, "stator")

    p = Part()  # motor: finned body, shaft, terminal box and feet
    blue = m("3f9be8", 0.4, 0.4)
    C(p, 0, 0.12, 0, 0.1, 0.24, blue, 16, rx=pi / 2)
    for j in range(6):
        C(p, 0, 0.12, -0.09 + j * 0.036, 0.108, 0.012, DARK, 16, rx=pi / 2)
    C(p, 0, 0.12, 0.15, 0.022, 0.08, STEEL, 8, rx=pi / 2)
    C(p, 0, 0.12, -0.13, 0.085, 0.03, DARK, 14, rx=pi / 2)
    B(p, 0, 0.235, 0, 0.09, 0.05, 0.09, m("e6e2d6", 0.1))
    for x in (-0.08, 0.08):
        B(p, x, 0.012, 0, 0.05, 0.024, 0.2, DARK)
    done(p, "motor")

    p = Part()  # chemical filter: a pleated cartridge between two caps
    green = m("9ad36a", 0.1, 0.6)
    for j in range(12):
        a = j * pi / 6
        p.add(box(0.03, 0.22, 0.085, at(0.055 * sin(a), 0.14, 0.055 * cos(a), ry=a), bevel=0, segs=1), green)
    for y in (0.02, 0.26):
        C(p, 0, y, 0, 0.105, 0.035, DARK, 14)
    C(p, 0, 0.29, 0, 0.035, 0.03, STEEL, 8)
    done(p, "chem_filter")

    p = Part()  # composite: a sandwich panel, skins over a honeycomb core, one corner cut to show it
    skin, core = m("5f6f8f", 0.5, 0.3), m("d8c48a", 0.1, 0.7)
    for y in (0.012, 0.1):
        B(p, 0, y, 0, 0.3, 0.022, 0.22, skin)
    for i in range(7):
        B(p, -0.126 + i * 0.042, 0.056, 0, 0.012, 0.07, 0.2, core)
    B(p, 0, 0.056, -0.1, 0.28, 0.07, 0.012, core)
    B(p, 0.05, 0.145, 0.02, 0.3, 0.022, 0.22, skin, ry=0.5)
    done(p, "composite")

    p = Part()  # gasket: a flat red ring with bolt holes, another leaning on it
    red = m("c0392b", 0.1, 0.6)
    for y, s, rx in ((0.012, 1.0, 0.0), (0.08, 0.78, 1.05)):
        p.add(lathe([(0.085 * s, 0.0), (0.145 * s, 0.0), (0.145 * s, 0.022), (0.085 * s, 0.022)], at(0, y, 0.02 if rx else 0, rx=rx), segs=18), red)
        p.add(lathe([(0.085 * s, 0.022), (0.085 * s, 0.0)], at(0, y, 0.02 if rx else 0, rx=rx), segs=18), DARK)
    for j in range(8):
        a = j * pi / 4
        p.add(cyl(0.013, 0.013, 0.026, at(0.115 * sin(a), 0.014, 0.115 * cos(a)), segs=6, bevel=0), DARK)
    done(p, "gasket")

    p = Part()  # catalyst: a tray of glowing teal pellets
    B(p, 0, 0.03, 0, 0.26, 0.06, 0.2, DARK)
    B(p, 0, 0.066, 0, 0.23, 0.012, 0.17, m("2d3a48", 0.6))
    for j in range(14):
        a = j * 2.4
        rr = 0.03 + 0.05 * ((j * 7) % 5) / 5
        p.add(sphere(0.028, at(rr * 1.6 * cos(a), 0.085 + 0.02 * (j % 3), rr * sin(a)), u=8, v=5), m("7de0c4", 0.3, 0.3, 0.9 if j % 3 == 0 else 0.25))
    done(p, "catalyst")

    p = Part()  # fluid container: the empty drum
    drum(p, m("9aa7b3", 0.7, 0.4), m("5d6b78", 0.6))
    done(p, "fluid_container")

    for name, col, marks in PACKED:  # a full drum, in its fluid's color
        p = Part()
        if name == "packed_acid":
            acid_canister(p)
        else:
            drum(p, m("9aa7b3", 0.7, 0.4), m(col, 0.2, 0.4, 0.5), marks, m(col, 0.1, 0.5), m(col, 0.1, 0.3, 1.2))
        done(p, name)

    p = Part()  # tank wagon: a little cistern on its frame and wheels
    B(p, 0, 0.07, 0, 0.16, 0.03, 0.36, DARK)
    C(p, 0, 0.16, 0, 0.075, 0.28, m("dfe3e6", 0.75, 0.3), 14, rx=pi / 2)
    for z in (-0.14, 0.14):
        p.add(sphere(0.075, at(0, 0.16, z, s=(1, 1, 0.45)), u=14, v=6), m("dfe3e6", 0.75, 0.3))
    C(p, 0, 0.16, 0, 0.078, 0.06, m("7fd0ff", 0.3, 0.3, 0.6), 14, rx=pi / 2)
    C(p, 0, 0.245, 0, 0.03, 0.03, DARK, 8)
    for z in (-0.12, 0.12):
        C(p, 0, 0.03, z, 0.03, 0.2, STEEL, 10, rz=pi / 2)
        B(p, 0, 0.1, z * 0.75, 0.13, 0.04, 0.03, DARK)
    done(p, "tank_wagon")
    return out
