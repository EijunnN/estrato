"""Stellar power stations. Animation pivots are in plant-local metres."""
from math import pi, tau
from kit import M, Part, at, box, cyl, lathe, mat, sphere, surf
from science import BLACK, GOLD, WHITE, STEEL, COPPER, ICE, ION, S
from smelter import mouth, insulator, bezel, display

SUN = mat("#ff8b21", glow=2.6)
HOT = mat("#ffe6a4", glow=2.2)
VIOLET = mat("#e37bff", glow=2.2)


def build(name, inlet, pipe, port):
    solar = name == "fusion"
    p, rotor = Part(), Part()
    color, trim = (SUN, COPPER) if solar else (ION, WHITE)

    def tile(size, pose, material, dest=p):
        dest.add(box(*size, pose, bevel=0), material)

    def disc(r, y, h, material, top=None, dest=p):
        dest.add(cyl(r, top or r, h, at(0,y,0), segs=16, bevel=0), material)

    def ring(r, w, h, pose, material, dest=p):
        profile = [(r-w,-h),(r,-h),(r,h),(r-w,h),(r-w,-h)]
        dest.add(lathe(profile, pose, 32), material)

    disc(3.55,.18,.36,M["concrete"])
    disc(3.33,1.14,1.6,STEEL,3.06)
    disc(3.38,1.87,.17,BLACK)
    disc(3.39,1.94,.07,color)
    disc(3.35,2.1,.25,trim,3.16)
    for i in range(12):
        a = (i+.5)*tau/12
        tile((.84,1.42,.32),surf(a,1.06,3.2,-.14),trim)
        tile((.67,1.07,.23),surf(a,1.07,3.32,-.14),BLACK)
        for j in range(4):
            tile((.56,.087,.13),surf(a,.75+j*.21,3.49-.03*j),STEEL if j else color)
    mouth(p,inlet,pi,.7,S,"in",w=1.16,h=.84)
    for r,x,h,material in [(.42,-.22,.44,STEEL),(.48,-.1,.15,WHITE),(.32,-.02,.04,BLACK)]:
        p.add(cyl(r,r,h,at(*pipe,rz=pi/2) @ at(0,-x,0),segs=12,bevel=0),material)
    insulator(p,*port)
    screen = (0,1.19,3.51)
    bezel(p,screen,0,S)
    if solar:
        # Toroidal plasma raceway, interrupted by separate radial copper windings.
        disc(1.42,3.68,3,BLACK,.78)
        for i in range(8):
            disc(1.42-i*.077,2.51+i*.33,.12,GOLD)
        ring(3.34,.88,.26,at(0,4.27,0),SUN,rotor)
        for j in range(3):
            ring(3.39,.14,.035,at(0,4.11+j*.16,0),HOT,rotor)
        for i in range(12):
            a = tau*i/12
            frame = surf(a,4.27,2.81)
            ring(1.05,.34,.27,frame @ at(rz=pi/2),COPPER)
            for k in (-1,1):
                ring(1.08,.24,.055,frame @ at(.27*k,0,0,rz=pi/2),STEEL)
            tile((.63,1.18,.54),surf(a,2.78,2.76),WHITE)
            tile((.41,.84,.13),surf(a,2.78,3.05),BLACK)
            tile((.52,.38,.15),surf(a,4.27,3.88),BLACK)
            tile((.38,.09,.16),surf(a,4.27,3.91),HOT)
            tile((.51,.22,.21),surf(a,4.28,3.37),HOT,rotor)
        disc(1.6,5.25,.44,STEEL,1.23)
        disc(.82,6.32,1.8,SUN,.36,rotor)
        for i in range(6):
            tile((.28,2.21,.33),surf(i*tau/6,6.38,1.01,-.21),WHITE)
        ring(1.11,.36,.15,at(0,7.36,0),GOLD)
        ring(1.12,.19,.04,at(0,7.49,0),HOT)
    else:
        # Split obelisk around a levitating eclipse. Clear view between the four fins.
        disc(2.42,2.71,1,BLACK,1.21)
        for j in range(3):
            ring(1.67-j*.22,.19,.07,at(0,3.02+j*.27,0),VIOLET)
        for i in range(4):
            a = (i+.5)*pi/2
            tile((1.17,6.21,.91),surf(a,5.13,2.98,.09),BLACK)
            tile((.81,5.78,.23),surf(a,5.3,3.48,.09),WHITE)
            tile((.21,5.55,.27),surf(a,5.29,3.5,.09),ION)
            tile((1.18,2.32,.93),surf(a,8.84,2.45,-.76),STEEL)
            tile((.64,2.03,.22),surf(a,9.1,2.78,-.76),GOLD)
            for j in range(6):
                tile((1.4,.15,1.16),surf(a,2.52+j*.31,2.82),COPPER if j%2 else STEEL)
            tile((.44,4.33,.23),surf(a,5.63,2.5,.09),ICE)
        rotor.add(sphere(1.13,at(0,5.86,0),u=24,v=14),BLACK)
        for j in (-1,1):
            pose=at(0,5.86,0,rz=.54*j)
            ring(2.23,.32,.052,pose,ION,rotor)
            ring(1.78,.09,.044,pose,VIOLET,rotor)
            for i in range(10):
                tile((.4,.16,.3),pose @ surf(tau*i/10,0,2.18),WHITE,rotor)
        # The energy axis is drawn by the game (PlantFx): it only exists while the plant has fuel.
        disc(1.44,8.62,.31,BLACK,1.88)
        ring(1.89,.38,.07,at(0,8.81,0),ICE)
        disc(1.88,9.32,.89,WHITE,.89)
        disc(.89,9.86,.19,ION)
    return [p.build(name+"_body",.24,rays=8),rotor.build(name+"_rotor",0),display(name+"_screen",screen,0,S)]
