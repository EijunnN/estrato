"""Orbital research equipment, in metres. Shared service deck and six independent process heads."""
from math import pi, tau, sin, cos
from extractor import beam
from kit import surf
from kit import M, Part, at, box, cyl, lathe, mat, sphere
from smelter import mouth, insulator, skirt, bezel, display

ICE = mat("#66f6ff", glow=1.65, rough=.26)
ION = mat("#9335ff", glow=1.42, rough=.19)
COPPER = mat("#b65629", metal=.89, rough=.28)
BLACK = mat("#141724", metal=.68, rough=.28)
FROST = mat("#abe7fc", metal=.17, rough=.56)
LIME = mat("#cfff79", glow=1.05)
ORANGE = mat("#fd6524", metal=.42, rough=.4)
RUBBER = mat("#181e24", rough=.87)
WHITE = mat("#d0dbe2", metal=.58, rough=.35)
GOLD = mat("#e8a344", metal=.75, rough=.3)
ACCENTS = dict(deep_drill=ORANGE, accelerator=COPPER, containment=BLACK,
               quantum_fab=GOLD, cryostat=FROST, cooling_tower=WHITE)
STEEL, DARK = M["gunmetal"], M["dark"]
S = (1, 1, 1)


def build(name, height, inputs, outputs, pipe, port):
    p, rotor = Part(), Part()
    color = ION if name in ("accelerator", "containment", "quantum_fab") else ICE

    def drum(r, y, h, material, top=None, x=0, z=0, dest=p):
        dest.add(cyl(r, r if top is None else top, h, at(x, y, z), segs=12, bevel=0), material)

    def ring(r, y, w, h, material, dest=p):
        profile = [(r-w, y), (r, y), (r, y+h), (r-w, y+h), (r-w, y)]
        dest.add(lathe(profile, at(), 24), material)

    def blocks(n, r, y, size, material, dest=p):
        for i in range(n):
            dest.add(box(*size, at(ry=tau*(i+.5)/n) @ at(0, y, r), bevel=0), material)

    def panel(size, pose, material, dest=p):
        dest.add(box(*size, pose, bevel=0), material)

    accent = ACCENTS[name]
    # Two armored skids with rubber isolators and individual chevrons around the service hatch.
    for sign in (-1, 1):
        x = sign*1.72
        panel((.78,.22,4.5), at(x,.16,0), RUBBER)
        panel((.58,.11,4.55), at(x,.325,0), accent)
        for i in range(4):
            panel((.088,.18,.022), at(x-.21+.14*i,.16,2.26,rz=-.34), GOLD)
        panel((.12,.84,3.54), at(sign*2.18,.97,0), accent)
        for z in (-1.68,1.68):
            panel((.27,1.41,.2),at(sign*2.14,1,z), BLACK)
            panel((.29,.21,.23),at(sign*2.14,1.42,z), color)
    drum(2.42, .16, .32, M["concrete"])
    skirt(p, lambda h, y: cyl(2.38, 2.38, h, at(0, y, 0), segs=12, bevel=0), S)
    p.add(box(4.35, 1.36, 4.1, at(0, 1, 0), bevel=.12, segs=1), STEEL)
    p.add(box(4.46, .18, 4.16, at(0, 1.73, 0), bevel=.04, segs=1), WHITE)
    for x in (-1.63, 1.63):
        p.add(box(.66, 1.25, .24, at(x, 1, 2.1), bevel=.055, segs=1), accent)
        for y in (.8, 1, 1.2):
            p.add(box(.48, .07, .04, at(x, y, 2.23), bevel=0), DARK)
        if name in ("deep_drill","cooling_tower"):
            panel((.34,1.3,.28),at(x*.65,.98,2.1,rz=x*.13),STEEL)
            for j in range(4):
                panel((.25,.1,.06),at(x*.65,.61+j*.21,2.25,rz=-.32),ORANGE)
        elif name in ("cryostat","containment"):
            panel((.36,1.24,.15),at(x*.65,1,2.07),BLACK)
            for j in range(6):
                panel((.22,.076,.06),at(x*.65,.55+j*.16,2.17),color if j<4 else STEEL)
        else:
            panel((.2,1.24,.21),at(x*.67,1,2.09),accent)
            panel((.06,.96,.04),at(x*.67,1,2.21),color)
    for point in inputs:
        mouth(p, point, pi, .7, S, "in", w=1.04, h=.74)
    for point in outputs:
        mouth(p, point, 0, .7, S, "out", w=1.04, h=.74)
    for dx, r, length, material in [(-.23,.29,.48,STEEL),(-.09,.39,.15,WHITE),(-.01,.26,.02,DARK)]:
        p.add(cyl(r,r,length,at(*pipe,rz=pi/2) @ at(0,-dx,0),segs=12,bevel=0), material)
    insulator(p,*port)
    screen = (-1.57, 1.38, 2.33)
    bezel(p,screen,0,S)
    if name == "cooling_tower":
        p.add(lathe([(2,1.8),(2.12,2.4),(1.4,5.6),(1.55,7),(1.9,7.88),(1.6,7.88),(1.2,6)],at(),20),WHITE)
        ring(2.15,2.3,.12,.19,STEEL)
        ring(1.48,5.5,.12,.18,ICE)
        ring(1.95,7.75,.34,.25,STEEL)
        # External coolant risers terminate in a finned condenser crown.
        for i in range(10):
            a = i*tau/10
            panel((.13,3.24,.17),surf(a,3.97,1.78,-.22),STEEL)
            panel((.095,2.25,.04),surf(a,4.38,1.795,-.22),ICE if i%2 else FROST)
            panel((.3,.54,.24),surf(a,7.66,1.91),ORANGE)
            panel((.56,.84,.075),surf(a,2.87,2.04,-.22),BLACK)
            for y in (2.65,2.88,3.11):
                panel((.5,.055,.14),surf(a,y,2.12-(y-2.65)*.22),FROST)
        ring(1.71,6.83,.21,.14,STEEL)
        ring(1.69,6.73,.19,.076,ICE)
        blocks(8,.85,7.81,(.31,.1,1.44),GOLD,rotor)
        drum(.36,7.83,.24,DARK)
    elif name == "accelerator":
        # Eight copper resonators, ceramic pole caps and an exposed axial column.
        drum(.64,3.55,3.45,BLACK)
        for j in range(7):
            drum(.85,2.77+j*.26,.115,COPPER)
            drum(.67,2.86+j*.26,.046,ION)
        for i in range(8):
            a=tau*i/8
            panel((.22,.16,1.53),surf(a,5.23,1.48),STEEL)
            panel((.12,.05,1.36),surf(a,5.33,1.47),ION)
            for y in (2.42,5):
                panel((.74,.51,.21),surf(a,y,3.21),COPPER)
                panel((.48,.33,.23),surf(a,y,3.23),BLACK)
                panel((.32,.08,.24),surf(a,y,3.25),ICE)

        for y in (2.18,4.76):
            ring(3.21,y,.98,.46,STEEL)
            ring(3.24,y+.19,.08,.08,ION)
            blocks(12,2.7,y+.23,(.63,.88,1.19),WHITE)
        ring(3.12,3.46,.46,.12,ION,rotor)
        blocks(8,2.9,3.52,(.51,.44,.74),BLACK,rotor)
        blocks(8,3.28,3.52,(.39,.31,.05),GOLD,rotor)
        blocks(8,3.32,3.52,(.22,.11,.04),ICE,rotor)
        blocks(4,1.75,3.63,(.4,3.65,.43),M["paint"])
        drum(1.12,5.54,.48,WHITE,.76)
    elif name == "deep_drill":
        drum(.6,3.8,4,STEEL,dest=rotor)
        # Helical cutters and long-stroke hydraulic braces.
        for i in range(32):
            panel((.51,.12,.43),surf(i*.52,2.16+i*.113,.76) @ at(rz=.29),GOLD if i%4==0 else WHITE,rotor)
        for i in range(4):
            a = (i+.5)*pi/2
            panel((.72,4.08,.31),surf(a,4.15,1.95),ORANGE)
            panel((.46,3.56,.33),surf(a,4.15,2),BLACK)
            panel((.21,3.23,.35),surf(a,4.15,2.02),WHITE)
            for j in range(5):
                panel((.71,.14,.38),surf(a,2.35+j*.21,2.04),GOLD if j%2==0 else STEEL)
            beam(p,(2.3*sin(a),1.8,2.3*cos(a)),(1.77*sin(a),4.4,1.77*cos(a)),.21,.19,STEEL,0)
        blocks(4,1.7,4,(.5,4.5,.48),M["paint"])
        for y in (2.18,4.48,6.23):
            drum(1.96,y,.45,STEEL)
            drum(1.98,y,.08,ICE)
        drum(1.3,6.49,.22,GOLD)
    elif name == "cryostat":
        for x,z,h in [(-.9,.5,3.4),(.9,.5,2.7),(0,-.96,3.97)]:
            drum(.81,1.8+h/2,h,WHITE,x=x,z=z)
            for y in (2.1,1.8+h*.76,1.8+h-.12):
                drum(.84,y,.18,STEEL,x=x,z=z)
            drum(.85,1.8+h*.76+.14,.08,ICE,x=x,z=z)
            drum(.67,1.85+h,.18,FROST,.32,x,z)
            # Condensate gauges recessed into each cold canister.
            for a in (0,pi/2,-pi/2):
                front=at(x,1.8+h*.45,z) @ surf(a,0,.81)
                panel((.24,h*.51,.11),front,BLACK)
                panel((.09,h*.43,.14),front,ICE)
            drum(.34,h+1.96,.14,STEEL,x=x,z=z)
        for sign in (-1,1):
            for j in range(6):
                panel((.31,.1,1.42),at(1.86*sign,2.33+j*.23,-.27),FROST)
            panel((.15,2.94,.18),at(1.86*sign,3.2,-.89),COPPER)
            panel((1.1,.16,.18),at(1.38*sign,4.63,-.89),COPPER)
        blocks(8,1.92,2.4,(.32,.22,.21),ICE,rotor)
    else:
        fab = name == "quantum_fab"
        blocks(4,2,3.5,(.63,3.4,.51),STEEL)
        blocks(4,1.72,3.5,(.31,2.9,.05),color)
        for i in range(4):
            a=tau*(i+.5)/4
            if fab:
                # A floating die enclosed by four inverted gold precision arms.
                for side in (-1,1):
                    panel((.48,1.24,.54),surf(a,3.56+side*.97,2.17,-side*.39),GOLD)
                    panel((.33,.58,.41),surf(a,3.56+side*.42,2.34),BLACK)
                    panel((.21,.42,.45),surf(a,3.56+side*.42,2.34),LIME)
                panel((.21,2.46,.14),surf(a,3.56,2.56),WHITE)
            else:
                for side in (-1,1):
                    panel((.74,1.34,.62),surf(a,3.68+side*.76,2.21,-side*.4),BLACK)
                    panel((.48,1.17,.23),surf(a,3.68+side*.76,2.52,-side*.4),COPPER)
                for j in range(5):
                    panel((.82,.095,.47),surf(a,3.37+j*.15,2.52),WHITE if j%2==0 else ION)
        for y in ([2.03] if fab else [2.03,height-.24]):
            drum(2.23,y,.46,WHITE)
            drum(2.25,y,.1,GOLD)
        if fab:
            ring(1.38,2.26,.21,.08,LIME)
            for i in range(4):
                a=tau*(i+.5)/4
                panel((.74,.34,1.46),surf(a,5.16,1.63),GOLD)
                panel((.56,.12,1.23),surf(a,5.34,1.65),BLACK)
                panel((.29,.08,.91),surf(a,5.4,1.63),ICE)
                panel((.42,.51,.51),surf(a,4.92,1.1,-.38),STEEL)
                panel((.28,.19,.33),surf(a,4.65,.99,-.38),LIME)
            die=at(0,3.55,0,rx=.62,rz=.76)
            rotor.add(box(1.38,1.38,1.38,die,bevel=.08,segs=1),BLACK)
            for i in range(6):
                face=die @ (at(ry=i*pi/2) if i<4 else at(rx=(i-4.5)*pi))
                panel((1.12,1.12,.06),face @ at(0,0,.7),GOLD,rotor)
                panel((.96,.96,.08),face @ at(0,0,.73),BLACK,rotor)
                panel((.72,.72,.07),face @ at(0,0,.77),ICE,rotor)
                panel((.48,.48,.08),face @ at(0,0,.8),STEEL,rotor)
                panel((.31,.31,.12),face @ at(0,0,.83),LIME,rotor)
            blocks(8,1.46,3.58,(.28,.27,.25),GOLD,rotor)
        else:
            rotor.add(sphere(.79,at(0,3.6,0),u=18,v=10),BLACK)
            blocks(12,.87,3.6,(.22,.09,.13),ION,rotor)
            for i in range(3):
                rotor.add(lathe([(1.22,-.05),(1.29,-.05),(1.29,.05),(1.22,.05)],at(0,3.6,0,ry=i*pi/3,rz=.94),20),ION if i==0 else ICE)
    return [p.build(name+"_body",.22,rays=8),rotor.build(name+"_rotor",0),display(name+"_screen",screen,0,S)]
