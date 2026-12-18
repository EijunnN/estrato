"""Blender -b -P tools/blender/machines/build_storage.py -- [preview directory]"""
import math
import os
import sys
import bpy

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path[:0] = [HERE, os.path.dirname(HERE)]
import storage2, storage3, storage4
from common import decimate_to, tris
from compact import pack_surface
from kit import M, Part, at, box, cyl, mat, shell, export_glb
from extractor import rod
from smelter import mouth, bezel, display, skirt

ONE = (1, 1, 1)
pi = math.pi
gold = mat("#ffad21", metal=.32)
ivory = mat("#edf3ee", metal=.25)
jade = mat("#00dfbb", glow=1.3)
violet = mat("#8734ff", glow=.82)
navy = mat("#253657", metal=.48)
steel, dark, iron = M["steel"], M["dark"], M["gunmetal"]


def block(p, pos, size, material, b=0, **angles):
    p.add(box(*size, at(*pos, **angles), bevel=b, segs=1), material)


def drum(p, x, y, r, h, material, top=None):
    p.add(cyl(r, r if top is None else top, h, at(x, y, 0), segs=24, bevel=.014), material)


def freight_badge(p, x, y, z, s, color):
    # Three stacked cargo crates on enamel, readable on the approach.
    block(p,(x,y,z),(1.05,.94,.085),dark,.04)
    for u,v in [(0,.18),(-.21,-.18),(.21,-.18)]:
        block(p,(x+u,y+v,z+s*.055),(.36,.3,.04),color,.018)
        block(p,(x+u,y+v+.09,z+s*.08),(.072,.12,.02),iron)


def gantry(p):
    # Exposed container racks under a travelling yellow bridge crane.
    for j in range(2):
        for i in range(3):
            x, y = (i-1)*1.62, 2.45+j*1.22
            color = [navy, M["paint"], ivory, gold][(i+j*2)%4]
            block(p, (x,y,0), (1.51,1.14,3.45), color,.055)
            for s in (-1,1):
                for k in (-1,1):
                    block(p,(x+k*.47,y,s*1.75),(.055,.96,.06),steel)
                block(p,(x,y+.42,s*1.76),(.47,.1,.05),dark)
                block(p,(x,y-.35,s*1.76),(.3,.07,.05),M["lamp"])
    for s in (-1,1):
        for t in (-1,1):
            block(p,(2.57*s,3.27,t*1.95),(.33,3.54,.36),gold,.05)
            block(p,(2.57*s,4.85,t*1.95),(.45,.65,.51),iron,.04)
            block(p,(2.57*s,5.25,t*1.95),(.22,.15,.25),M["amber"])
            rod(p,(2.55*s,3.6,t*1.93),(1.6*s,4.72,t*1.93),.085,gold)
        block(p,(0,4.83,1.95*s),(5.9,.45,.32),gold,.04)
        block(p,(0,4.82,2.12*s),(3.8,.14,.035),dark)
        for k in range(9):
            block(p,(-1.6+k*.4,4.82,s*2.15),(.14,.14,.02),M["amber"],rz=-.45)
        for i in range(6):
            block(p,(s*2.39,3.14,(i-2.5)*.49),(.13,2.18,.075),iron)
    block(p,(.86,5.14,0),(1,.42,4.42),iron,.07)
    block(p,(.86,5.5,0),(.92,.56,1.66),gold,.09)
    for k in range(5):
        block(p,(.86,5.79,(k-2)*.24),(.64,.04,.12),dark)


def silos(p):
    # Twin automated carousels, staggered crowns and service bridge.
    for s in (-1,1):
        x = s*1.6
        drum(p,x,4.81,1.39,6.1,navy)
        for k in range(4):
            y=2.58+k*1.43
            drum(p,x,y,1.43,1.16,ivory)
            drum(p,x,y-.57,1.49,.12,iron)
            drum(p,x,y+.63,1.42,.065,jade)
            for n in range(8):
                a=n*pi/4
                block(p,(x+1.43*math.sin(a),y,1.43*math.cos(a)),(.32,1.13,.1),iron,ry=a)
                block(p,(x+1.49*math.sin(a),y,1.49*math.cos(a)),(.12,.67,.025),jade,ry=a)
        drum(p,x,7.99,1.55,.4,iron,1.13)
        drum(p,x,8.29,1.13,.27,steel,.95)
        drum(p,x,8.44,.86,.06,jade)
        drum(p,x,8.52,.68,.14,navy)
        freight_badge(p,0,5.67,1.96*s,s,jade)
        block(p,(0,5.4,s*1.6),(5.7,.22,.52),iron,.02)
        for i in range(9):
            block(p,((i-4)*.69,5.78,s*1.84),(.045,.6,.045),gold)
        block(p,(0,6.06,s*1.84),(5.64,.045,.045),gold)
        for t in (-1,1):
            rod(p,(s*3,1.8,t*2.5),(s*2.5,4.9,t*1.25),.15,steel)
    block(p,(0,4.9,0),(.59,6,1.9),iron,.06)


def vault(p, rotor):
    # Suspended octahedral storage core, orbiting broken halos and four magnetic prongs.
    for s in (-1,1):
        for t in (-1,1):
            x,z=s*3.18,t*3.18
            for y,r,h,c,r2 in [(2.4,.72,1.28,iron,.62),(3.22,.55,.44,violet,.53),
                               (4.38,.67,1.93,navy,.41),(5.45,.44,.28,gold,.4),(5.8,.33,.5,violet,.09)]:
                p.add(cyl(r,r2,h,at(x,y,z),segs=8),c)
            rod(p,(x,2,z),(x*.71,3.12,z*.71),.14,gold)
    for n in range(12):
        a=n*pi/6
        for r,w,c in [(3.38,.35,steel),(3.69,.13,violet)]:
            p.add(shell(r,1.82,1.93,a,a+.44,w,at(),segs_a=6,segs_y=1,bevel=0),c)
    for y,r,h,c,r2 in [(2,3.22,.5,iron,2.8),(2.32,2.65,.18,violet,2.65),(2.52,2.55,.28,steel,2.18),
                       (2.68,1.84,.12,dark,1.84),(2.8,1.63,.13,violet,1.63)]:
        drum(p,0,y,r,h,c,r2)
    for s in (-1,1):
        rotor.add(cyl(1.59,.05,1.78,at(0,5.96+s*1.03,0,rx=0 if s==1 else pi),segs=4,bevel=.06),navy)
        rotor.add(cyl(1.48,.04,1.58,at(0,5.96+s*.79,0,rx=0 if s==1 else pi),segs=4),violet)
        for n in range(4):
            a=n*pi/2
            rod(rotor,(1.59*math.sin(a),5.96+s*.16,1.59*math.cos(a)),(0,5.96+s*1.94,0),.06,gold)
    for i,(r,angle) in enumerate([(3.06,pi/2),(2.58,.88),(2.1,-.72)]):
        for n in range(6):
            a=n*pi/3
            frame=at(0,5.96,0,rx=angle)
            for radius,w,h,c in [(r,.23,.43,iron),(r+.12,.035,.15,violet),(r-.14,.065,.37,gold)]:
                rotor.add(shell(radius,-h/2,h/2,a,a+.94,w,frame,segs_a=8,segs_y=1,bevel=0),c)


def base(n, mod, x, z, color):
    p, fill, rotor = Part(), Part(), Part()
    name = f"storage{n}"
    skirt(p, lambda h,y: box(x*2,h,z*2,at(0,y,0),bevel=.04), ONE)
    block(p,(0,.91,0),(x*2,1.82,z*2),iron,.11)
    for y,h,c in [(.2,.2,dark),(.39,.075,color),(1.72,.14,steel)]:
        block(p,(0,y,0),(x*2+.08,h,z*2+.08),c,.025)
    for s,ports in [(-1,mod.IN_PORTS),(1,mod.OUT_PORTS)]:
        for i,port in enumerate(ports):
            mouth(p,port,s*pi/2,.7,ONE,"out" if s>0 else "in",1.04,.64)
            for k in range(i+1):
                block(p,(port[0]-.21*s,1.26,port[2]+(k-i/2)*.13),(.13,.04,.055),M["lamp"])
        for t in (-1,1):
            block(p,(s*(x-.22),1,t*z),(.34,1.46,.13),M["paint"],.04)
            block(p,(s*(x-.63),1,t*z),(.25,1.37,.11),dark)
            block(fill,(s*(x-.63),.62,t*(z+.067)),(.17,1.24,.025),M["white"])
        freight_badge(p,1.52*s,1,s*(z+.05),s,color)
        # Large seven-segment bay number, correct from either side.
        for j,digit in enumerate(("0",str(n))):
            for k,(u,v) in enumerate([(0,1),(1,.5),(1,-.5),(0,-1),(-1,-.5),(-1,.5),(0,0)]):
                if str(k) not in {"0":"012345","2":"01346","3":"01236","4":"1256"}[digit]:
                    continue
                size=(.32,.08,.04) if not u else (.08,.36,.04)
                block(p,(s*(-1.45+j*.54+u*.16),1+v*.39,s*(z+.066)),size,color)
        for t in range(6):
            block(p,(s*(x-.9),.43+t*.22,s*(z+.05)),(.15,.024,.04),ivory)
    screen=(.33,1,z+.13)
    bezel(p,screen,0,ONE,.15)
    if n==2: gantry(p)
    if n==3: silos(p)
    if n==4: vault(p,rotor)
    parts=[p.build(name+"_body",.55,rays=10),fill.build(name+"_fill",0),display(name+"_screen",screen,0,ONE)]
    if n==4: parts.append(rotor.build(name+"_rotor",.2,rays=8))
    return parts


bpy.ops.wm.read_factory_settings(use_empty=True)
groups=[base(2,storage2,2.77,2.21,M["amber"]),base(3,storage3,3.4,2.97,jade),base(4,storage4,4.12,4.17,violet)]
for group in groups:
    obj=group[0]
    low=obj.copy()
    low.name=obj.name+"_lod1"
    low.data=obj.data.copy()
    bpy.context.collection.objects.link(low)
    decimate_to(low,int(tris(obj)*.23),low.name)
    print(obj.name,tris(obj),tris(low))
path=os.path.normpath(os.path.join(HERE,"../../../assets/machines/storage.glb"))
export_glb(path)
pack_surface(path)
if "--" in sys.argv:
    from preview import setup_scene,place,shoot,suit_material
    scene,cam=setup_scene()
    material=suit_material()
    for obj in bpy.context.scene.objects:
        if obj.name.startswith("storage"): obj.hide_render=True
    for i,group in enumerate(groups):
        for obj in group:
            y=.38 if obj.name.endswith("_fill") else 0
            place(obj,at(i*32,y,0,ry=.35 if obj.name.endswith("_rotor") else 0),material)
        d=[10,13,16][i]
        shoot(scene,cam,os.path.join(sys.argv[-1],obj.name+".png"),(i*32+d*.64,d*.63,d),(i*32,d*.27,0),40,(720,720))
