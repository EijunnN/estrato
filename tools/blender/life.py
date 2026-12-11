"""World-space silhouettes. Profiles run from the roots to the tip in Blender Z."""
from math import cos, sin, tau
from random import Random

from mathutils import Matrix
from common import Solid, hex_linear, make_mesh


def pose(x, y, z, yaw, lean):
    return Matrix.Translation((x, y, z)) @ Matrix.Rotation(yaw, 4, "Z") @ Matrix.Rotation(lean, 4, "Y")


def stem(s, pos, profile, colors, sides, ribs=0, glow=0):
    palette = list(map(hex_linear, colors.split()))

    def ridge(a):
        return (1 + cos(a * sides / 2)) / 2
    def tint(a, i, p):
        return [c * (1 - ribs * (1 - ridge(a))) for c in palette[i]]
    rings = s.lathe(profile, pos, sides, tint,
                    lambda a, i, p: glow * ridge(a) if 0 < i < len(profile)-1 else 0)
    for ring in rings:
        for j in range(1, sides, 2):
            point = pos.inverted() @ s.co[ring[j]]
            point.x *= 1 - ribs * .38
            point.y *= 1 - ribs * .38
            s.co[ring[j]] = pos @ point


def plant(kind, v):
    s = Solid()
    rng = Random(380 + v)
    if kind == "reeds":
        for i in range(10):
            a = i * 2.4
            h = rng.uniform(.72, 1.65)
            x, y = .21*cos(a), .21*sin(a)
            m = pose(x, y, -.12, a, rng.uniform(.04, .35))
            if i % 3:
                stem(s, m, [(.018,0),(.044,h*.52),(.002,h)], "143c39 358574 bdd968", 3)
            else:
                stem(s, m, [(.021,0),(.014,h*.8),(.05,h*.82),(.037,h),(.002,h+.08)],
                     "254636 8acb76 965440 e2a849 ffeaaa", 5)
    elif kind == "cactus":
        for i in range(3+v):
            a = i*2.36
            h = 2.25-v*.51 if not i else rng.uniform(.52,1.18)
            r = .25 if not i else .14
            m = pose(.15*cos(a), .15*sin(a), -.18 if not i else .24+i*.14, a, .04 if not i else .51)
            stem(s, m, [(r*.58,0),(r,h*.44),(r*.88,h*.84),(r*.61,h*.93),(.024,h+.06)],
                 "27433a 56a58b 94bc6d e39039 ffd262", 14, .58)
            if i:
                for p in s.co[-42:]:
                    p.x -= cos(a)*.18*(p.z-.3)
                    p.y -= sin(a)*.18*(p.z-.3)
    elif kind == "frost_bulb":
        for i in range(6+v):
            a = i*2.4
            h = .97 if not i else rng.uniform(.31,.73)
            m = pose(.11*cos(a), .11*sin(a), -.09, a, .08 if not i else rng.uniform(.36,.98))
            stem(s, m, [(.064,0),(.145,h*.44),(.103,h*.77),(.001,h)],
                 "293563 4183be 88eaff edffff", 6, .37, .19)
    else:
        for i in range(3+v):
            a = i*2.4
            h = 1.15 if not i else rng.uniform(.42,.74)
            m = pose(.1*cos(a), .1*sin(a), -.12, a, .07 if not i else .61)
            stem(s, m, [(.11,0),(.055,h*.34),(.29*h,h*.59),(.26*h,h*.81),(.14*h,h),(.07*h,h*.87),(.001,h*.82)],
                 "291736 571b58 638a27 ade936 92dd11 50133f 190d28", 16, .89, .38)
            for j in range(5):
                t = tau*j/5
                pore = m @ pose(.249*h*cos(t),.249*h*sin(t),.76*h,t,1.22)
                stem(s, pore, [(.056*h,0),(.042*h,.04*h),(.001,.038*h)], "81952d 54184b 200d30", 5)
    obj = s.build(f"{kind}_{v}_lod0")
    if kind == "frost_bulb":
        obj.data.polygons.foreach_set("use_smooth", [False]*len(s.faces))
    return obj


def stone(arch):
    s = Solid()
    rng = Random(311)

    def tower(x, y, h, r, tilt, foot=-6):
        bands = ["54494e", "78625a", "967765", "655659", "a6826e", "7a6760"]
        profile = [(r, foot)]
        for j in range(8):
            z = foot + (h-foot)*(j+1)/8
            width = r * (1 - (j/9)**2 * (.39 if arch else .94)) * rng.uniform(.86,1.09)
            profile.extend([(width,z-.36),(width*.91,z)])
        profile.append((.01,h+.36))
        rings = s.lathe(profile, Matrix.Identity(4), 10,
                        lambda a,i,p: hex_linear(bands[(i//2)%6]), lambda *_: 0, .22, len(s.co))
        if foot > 0:
            s.faces.append(tuple(reversed(rings[0])))
        s.faces.append(tuple(rings[-1]))
        for ring in rings:
            for k in ring:
                p = s.co[k]
                p.x *= 1+.12*sin(3*k+len(s.co))+.07*cos(k*.37)
                p.y *= 1+.14*cos(1.9*k)
                p.x += x+tilt*p.z
                p.y += y
                p.z += .11*p.x + .21*sin(p.y*2) + .49*sin(p.x*.9+p.y*.6) + rng.uniform(-.12,.12)
    if arch:
        for sign in [-1,1]:
            tower(10*sign, 0, 18, 5.45, -.17*sign)
            tower(12.7*sign, 1, 10, 2.9, -.13*sign)
        for x in [-5,0,5]:
            tower(x,0,19.7-abs(x)*.24,4.65,0,13.6-abs(x)*.55)
        for p in s.co:
            p.x *= .94
    else:
        tower(0,0,24,5.2,.25)
        tower(-3,1,16,3,.21)
        tower(4,-1,9,2.9,.31)
        tower(-4,-2,7,2.6,.18)
        tower(1,-3,13,2.2,.19)
    name = "arch" if arch else "monolith"
    obj = make_mesh(name+"_0_lod0", s.co, s.faces, s.col)
    obj.data.polygons.foreach_set("use_smooth", [False]*len(s.faces))
    return obj


def build():
    for kind in ["reeds","cactus","frost_bulb","spore_pod"]:
        for v in range(2):
            yield plant(kind, v)
    yield stone(True)
    yield stone(False)
