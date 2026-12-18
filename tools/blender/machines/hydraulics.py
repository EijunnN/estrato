"""Rebuild the four industrial plants with Blender -b -P hydraulics.py."""
import os, sys, bpy
from math import sin, cos, pi, ceil
here = os.path.dirname(__file__)
sys.path[:0] = [here,os.path.dirname(here)]
from kit import Part, at, box, cyl, mat, shell, export_glb
from common import decimate_to, tris
from compact import pack_surface
from extractor import rod
from mathutils import Vector

bpy.ops.wm.read_factory_settings(use_empty=True)
iron,black,steel,white,orange,blue,red,brass,gold,glass = [
    mat("#"+c,metal=.55,rough=.34) for c in
    "414952 161e29 b4c2ca e4e4da ff7011 1264ce a73826 db732c ffb718 08445a".split()]
led=mat("#38faff",glow=2)
hot=mat("#ff6309",glow=2.6)
I=at()

def ladder(f,h):
    for x in (-.31,.31): B(f,x,h/2,0,.052,h,.07,gold)
    for i in range(int(h/.29)): B(f,0,i*.29+.08,0,.62,.045,.093,steel)

def vent(f,w,h):
    B(f,0,0,0,w,h,.14,black,.05)
    for i in range(7): B(f,0,h*((i-3)/8),.085,w*.9,h*.042,.075,steel)

def B(f,x,y,z,w,h,d,c,b=0):
    body.add(box(w,h,d,f@at(x,y,z),bevel=b,segs=1),c)

def C(f,y,r,h,c,n=20,r2=None):
    body.add(cyl(r,r2 or r,h,f@at(y=y),segs=n,bevel=0),c)

def line(f,a,b,r,c):
    rod(body,f@Vector(a),f@Vector(b),r,c,8)

def rail(f,w):
    n=ceil(w/1.3)
    for i in range(n+1):
        B(f,w*(i/n-.5),.44,0,.045,.88,.045,gold)
    for y in (.4,.87): B(f,0,y,0,w,.045,.045,gold)

def flange(f,r,c):
    C(f,0,r,.12,c,24)
    C(f,.067,r*.76,.03,black)
    C(f,.088,r*.63,.018,led)
    C(f,.1,r*.55,.02,black)
    for i in range(10):
        a=i*pi/5
        C(f@at(.86*r*sin(a),0,.86*r*cos(a)),.067,.035,.068,steel,6)

def motor(f,r,c):
    # Axial stack with exposed winding pack, eight ribs and cast end caps.
    for y,d,h,m in [(0,1,.29,iron),(.26,1.08,.24,c),(.5,1,.25,steel),(1.2,.81,1.3,black),
                     (1.95,1,.26,c),(2.14,.91,.12,steel),(2.26,.78,.16,iron)]:
        C(f,y*r,r*d,h*r,m,24)
    for i in range(11): C(f,(.68+.103*i)*r,.85*r,.055*r,brass)
    for i in range(12):
        g=f@at(ry=i*pi/6)
        B(g,0,1.2*r,.91*r,.09*r,1.34*r,.12*r,steel)
        C(g@at(z=.94*r),.407*r,.045*r,.1*r,black,6)
    flange(f@at(y=2.36*r),.75*r,c)

def elbow(f,r):
    # Swept steel intake, from horizontal suction to a vertical drop.
    for i in range(9):
        a=i*pi/16
        C(f@at(0,1.6*r*cos(a),1.6*r*sin(a),rx=pi/2+a),0,r,.36*r,steel,20)
    C(f@at(z=1.6*r),-1,r,2,steel)
    for y in (-.15,-1,-1.9): C(f@at(z=1.6*r),y,1.14*r,.12,orange)

def bridge(f,w):
    B(f,0,0,0,w+.5,.27,2.4,iron,.09)
    B(f,0,1,0,w,1.9,2,white,.21)
    B(f,0,1.1,0,w+.03,1.04,2.04,glass,.17)
    for i in range(5): B(f,(i-2)*w*.22,1.1,1.04,.075,1.12,.1,iron)
    for i in (-1,1): B(f,i*w*.27,1.13,1.04,w*.21,.05,.04,led)
    B(f,0,2,0,w+.32,.23,2.23,white,.08)
    for i in (-1,0,1):
        g=f@at(i*.73,2,0)
        C(g,.6,.046,1.2,steel,8)
        C(g,1.2,.078,.13,hot,8)

def crane(f):
    C(f,.28,.45,.56,iron)
    C(f,.69,.32,.54,gold)
    line(f,(0,.6,0),(.48,2.6,0),.19,gold)
    line(f,(0,.63,.1),(.1,2.1,.1),.065,steel)
    B(f,.48,2.6,0,.48,.48,.45,black,.07)
    B(f,-.76,2.51,0,2.56,.28,.3,gold,.04)
    line(f,(-1.95,2.5,0),(-1.95,.89,0),.034,black)
    B(f,-1.95,.87,0,.27,.39,.28,gold,.05)

def mast(x,y,z):
    f=at(x,0,z)
    B(f,0,y/2,0,.29,y,.29,iron,.03)
    B(f,0,y-.65,0,1.1,.15,.45,steel)
    for s in (-.38,.38):
        g=f@at(s,y-.3,0)
        C(g,0,.09,.63,black)
        for k in range(5): C(g,k*.1-.18,.155,.05,brass)
    B(f,0,y,0,.91,.08,.09,steel)
    for t in range(int(y)):
        B(f,0,t+.43,.17,.08,.42,.04,led)
        B(f,0,t+.2,0,.42,.08,.42,steel)

def platform(w,d,c):
    B(I,0,.54,0,w,.32,d,iron,.08)
    for s in (-1,1):
        f=at(s*(w/2-.65),0,0)
        B(f,0,.02,0,1.4,.95,d+.18,black,.21)
        B(f,0,.26,0,1.44,.45,d+.22,c,.11)
        rail(at(s*(w/2-.12),.7,0,ry=pi/2),d-.3)
        for t in [-1,1]:
            g=f@at(0,.7,t*(d/2-.22))
            C(g,.44,.073,.88,black,10)
            C(g,.98,.11,.25,hot,10)
        for j in range(5):
            B(f,s*.722,.2,(j-2)*d/5,.04,.067,.53,led)
    for s in (-1,1):
        for i in range(int(d*5)):
            B(I,s*(w/2-.62),.71,i/5-d/2,.87,.016,.047,black)
        ladder(at(s*(w/2-.65),-.56,d/2+.18),1.29)
        for t in range(3):
            B(I,s*(w/2-.65),.37+t*.06,d/2+.126,.88,.03,.016,iron)
        rail(at(s*(w/2-1.42),.7,d/2-.18),.76)
    for j in range(int(w)):
        B(I,j-w/2+.5,.7,0,.032,.012,d,steel)

def outlets(xs,z):
    for x in xs:
        f=at(x,1.2,z,rx=pi/2)
        C(f,-.52,.31,1,iron)
        flange(f,.41,steel)
        C(at(x,1.67,z-.58),0,.06,.55,steel)
        f=at(x,1.94,z-.58)
        body.add(shell(.25,-.028,.028,0,pi*2,.044,f,segs_a=16,segs_y=1,bevel=0),orange)
        for i in range(3): B(f@at(ry=i*pi/3),0,0,0,.46,.035,.038,orange)
        C(at(x,1.2,z-.38,rx=pi/2),0,.38,.093,blue)

import pump2,pump3,pump4,thermal as station

def twin():
    platform(8,6,orange)
    for s in [-1,1]:
        f=at(1.43*s,1.9,.15,rx=-pi/2)
        motor(f,.93,orange)
        C(f,-.25,1.06,.53,orange,32,.92)
        C(f,-.55,.8,.13,steel,24)
        C(f,-.92,.52,.76,orange)
        elbow(at(1.43*s,1.18,1.44),.45)
        for i in range(10):
            B(f@at(ry=pi*i/5),0,-.3,.91,.09,.45,.25,orange)
        B(I,s*1.43,.95,-.57,1.5,.5,2.9,iron,.07)
        B(I,s*1.43,2.94,-1,.89,.34,.77,steel,.07)
        B(I,s*1.43,2.96,-.6,.59,.056,.06,led)
        for j in (-1,1):
            x=s*1.43+j*.76
            line(I,(x,2,.8),(x,2.87,.63),.072,black)
            line(I,(x,2.87,.63),(s*1.43,2.87,.63),.072,black)
    for s in (-1,1):
        for i in range(14):
            a=i*pi/7
            C(at(1.43*s+.7*sin(a),1.9+.7*cos(a),.805,rx=pi/2),0,.047,.09,iron,6)
        for i in range(5): B(I,s*1.43,1.96,1.02+i*.09,1.13,.052,.044,black)
    vent(at(3,1.17,1.75),.57,.54)
    line(I,(-1.3,1.23,1.85),(1.3,1.23,1.85),.19,steel)
    outlets(pump2.XS,pump2.PIPE_PORT[2])
    mast(3.21,3.54,-2)
    B(I,3,1.5,1.45,.78,1.6,.55,iron,.08)
    B(I,3,1.98,1.74,.65,.49,.05,glass)
    for i in range(4): B(I,3,1.85+i*.08,1.78,.44-i*.06,.035,.02,led)

def quad():
    platform(12,10,blue)
    for x in (-3.22,3.22):
        for z in (-2.44,2.44):
            f=at(x,0,z)
            C(f,.35,1,3.9,steel)
            for y in (.9,2.65,3.25): C(f,y,1.25,.25,blue)
            for i in range(8): B(f@at(ry=i*pi/4),0,1.98,1.12,.14,2,.13,white)
            motor(f@at(y=3.37),1.19,blue)
            C(f,5.75,1.25,.26,white)
            line(f,(0,2,0),(-x,2,0),.31,steel)
    for x in (-.94,.94):
        C(at(x,0,2.8),2.1,.52,2.68,steel)
        for y in (1,2.57,3.3): C(at(x,0,2.8),y,.57,.11,blue)
    for x in (-1.6,1.6):
        B(I,x,2.1,0,.32,3,1.45,iron,.03)
        line(I,(x,.71,0),(-x,3.31,0),.09,steel)
    ladder(at(0,.71,1.4),2.82)
    rail(at(0,3.42,1.35),3.7)
    for x in pump3.XS:
        C(at(x,1.7,3.86),0,.21,1.06,steel)
        C(at(x,2.22,3.62,rz=pi/2),0,.316,.11,steel)
    for x in (-3.22,3.22):
        for z in (-2.44,2.44):
            for i in range(4):
                g=at(x,0,z,ry=i*pi/2)
                B(g,0,4.76,1.12,.32,1.75,.15,blue,.04)
                B(g,0,4.76,1.21,.084,.95,.04,led)
                line(g,(0,1.73,1.21),(.73,2.61,1.18),.076,white)
    bridge(at(0,3.33,0),3.76)
    mast(5,5,-2)
    crane(at(-5,.7,0))
    line(I,(-3,2.22,3.6),(3,2.22,3.6),.26,blue)
    outlets(pump3.XS,pump3.PIPE_PORT[2])

def ring():
    for i in range(32):
        a=i*pi/16
        g=at(ry=a)
        for r,y,h,t,c in [(9.9,-.6,1,5.4,iron),(10,.38,.32,5.55,steel),(9.99,-.48,.5,.5,black),(4.74,.65,.59,.31,iron)]:
            body.add(shell(r,y,y+h,a,a+pi/16,t,I,segs_a=2,segs_y=1,bevel=0),c)
        B(g,0,.96,4.76,.54,.07,.07,led)
        B(g,0,.02,9.87,1.63,.65,.44,white if i%2 else orange,.08)
        if i not in (0,16): rail(g@at(0,.7,9.8),1.94)
        if i%4==0:
            C(g@at(z=9),.61,.12,1.72,black)
            C(g@at(z=9),1.54,.15,.25,hot)
        B(g,0,.709,7.37,.043,.026,4.84,iron)
        for j in range(5): B(g,0,.718,9.52-.112*j,1.48,.027,.05,iron)
        B(g,0,.76,4.91,.73,.11,.44,white,.035)
        if i%2==0:
            B(g,0,.22,9.99,1.47,.53,.42,iron,.1)
            B(g,0,.22,10.22,.81,.065,.037,led)
    for i in range(4):
        g=at(ry=pi/4+i*pi/2)
        motor(g@at(0,1.48,5.67,rx=.66),1.39,white)
        elbow(g@at(0,1.33,5.65,ry=pi),.68)
        for s in (-1,1):
            line(g,(s*1.35,.72,8.48),(s*1.35,3.8,7.44),.17,white)
            line(g,(s*1.35,.72,5.54),(s*1.35,3.8,7.44),.12,orange)
    for s in (-1,1): crane(at(s*8,.7,0,ry=pi if s>0 else 0))
    B(I,0,1.75,-6.6,4,2.1,2.5,iron,.15)
    bridge(at(0,2.8,-6.6),5)
    ladder(at(0,-.8,10.29),1.54)
    ladder(at(0,.7,-5.24),2.28)
    rail(at(0,2.87,-5.22),5)
    for s in (-1,1):
        for i in range(3):
            g=at(s*(.87+.66*i),0,7.77)
            C(g,1.64,.3,1.88,steel,14)
            for y in (1,2.33): C(g,y,.33,.111,orange,14)
        line(I,(s*3,1.4,7.75),(s*.9,1.4,7.75),.12,steel)
    mast(3.55,5.95,-6.83)
    for k in range(6):
        g=at(ry=(k-2.5)*.39)
        C(g@at(z=8.77),1.35,.5,1.6,steel)
        flange(g@at(0,1.2,pump4.PIPE_PORT[2],rx=pi/2),.5,steel)
        C(g@at(0,1.2,9.51,rx=pi/2),0,.38,1.3,iron)

def thermal():
    B(I,0,.18,0,16,.36,14,iron,.1)
    B(I,0,4,-1,10,7.4,6,red,.3)
    for s in (-1,1):
        f=at(s*4.8,0,-4.88)
        C(f,4.3,1.79,8.25,iron,28,1.26)
        for i in range(8):
            C(f,9.39+1.9*i,1.26-i*.05,1.91,red if i%2 else white,32,1.21-i*.05)
            C(f,8.5+1.9*i,1.32-i*.05,.15,steel)
        C(f,23.74,.98,.3,black)
        for y in (8,15.9,22.58):
            C(f,y,1.57,.14,iron)
            for i in range(10):
                rail(f@at(0,y,0,ry=i*pi/5)@at(z=1.5),.98)
        C(f@at(z=1),23.78,.13,.35,hot)
        for i in range(33): B(f,-1.35,i*.7+.7,0,.45,.055,.12,gold)
        B(f,-1.55,11.55,0,.056,23,.075,gold)
        x=s*2.35
        B(I,x,1.04,4.52,3.5,1.53,4.33,black,.19)
        motor(at(x,3.14,3.38,rx=pi/2),1.36,red)
        elbow(at(x,4.28,1.8),.54)
        line(I,(x,5.14,1.86),(x,5.14,4.6),.54,steel)
        line(I,(x,5.14,4.6),(x,4,4.6),.5,steel)
        B(I,x,8,0,4.36,1.86,4.32,iron,.14)
        flange(at(x,8.03,2.19,rx=pi/2),.9,black)
        for i in range(3): C(at(x+1.2*(i-1),0,-.4),9.33,.5,1.03,steel)
    for i in range(5):
        x=(i-2)*1.76
        B(I,x,5.9,2,1.56,2.66,.25,black,.08)
        B(I,x,5.9,2.14,1.24,2.35,.06,hot)
        for j in range(6): B(I,x-.57+j*.23,5.9,2.2,.044,2.41,.08,iron)
        B(I,x-.87,4,2.14,.18,7.4,.4,steel)
    for y in (3.4,7.3,9.1):
        B(I,0,y,2.38,10,.21,1.45,iron)
        rail(at(0,y,3.08),10)
    for s in (-1,1):
        x=s*2.35
        vent(at(x,.99,6.74),2.91,1.19)
        for k in (-1,1):
            B(I,x+1.57*k,2.04,4.53,.34,.24,4.57,iron)
            rail(at(x+1.62*k,2.16,4.58,ry=pi/2),4.47)
            line(I,(5.5,.4,.6),(7.2,6.49,.6),.136,steel)
            line(I,(7.2,.4,.6),(5.5,6.49,.6),.136,steel)
        ladder(at(x+1.51,0,6.89),2.26)
        for z in (2.43,3.8,4.45): C(at(x,5.14,z,rx=pi/2),0,.61,.16,red)
    for x in (-4.65,4.65): ladder(at(x,.4,3.21),8.94)
    for i in range(4):
        line(I,(4.24+i*.22,1,1.5),(4.24+i*.22,7,1.5),.09,brass)
    for x in (-7,-5.3):
        for j in range(5): B(I,x,1.6+j*.29,5.86-j*.33,1.21,.09,.38,black)
        for s in (-1,1):line(I,(x+s*.63,1.52,6.25),(x+s*.63,3.5,4.45),.06,gold)
    crane(at(1,9.73,0))
    bridge(at(5.9,6.6,.6),3.42)
    for x in (5.5,7.2):
        B(I,x,3.4,.6,.35,6.5,.4,steel)
        B(I,x,1.7,-2.5,1.4,3,2,black,.09)
        for i in range(9): B(I,x-.62+i*.15,1.7,-1.5,.053,2.7,.3,steel)
    mast(6.32,5.8,-2.6)
    for x,_,_ in station.IN_PORTS:
        B(I,x,3,3,1.65,3.9,3,red,.12)
        for i in range(11): B(I,x+.47*sin(i*2),5,3+.81*cos(i),.65,.65,.65,black,.15)
        B(I,x,.9,5.52,1.46,1.22,3,steel,.1)
        B(I,x,.9,7.04,1.23,.94,.13,black)
        B(I,x,1.49,7.1,1.15,.06,.08,hot)
    outlets(station.XS,station.PIPE_PORT[2])

for name,build in [('pump2',twin),('pump3',quad),('pump4',ring),('thermal',thermal)]:
    body=Part()
    build()
    obj=body.build(name+'_body',.42,rays=6)
    low=obj.copy()
    low.name=obj.name+'_lod1'
    low.data=obj.data.copy()
    bpy.context.collection.objects.link(low)
    decimate_to(low,int(tris(obj)*.23),low.name)
    print(name,tris(obj),tris(low))
path=os.path.normpath(os.path.join(here,'../../../assets/machines/hydraulics.glb'))
export_glb(path)
pack_surface(path)

if "--" in sys.argv:
    from preview import setup_scene,place,shoot,suit_material
    parts=[o for o in bpy.context.scene.objects if o.name.endswith("_body")]
    for obj in bpy.context.scene.objects: obj.hide_render=True
    scene,cam=setup_scene()
    scene.render.engine="CYCLES"
    scene.cycles.samples=4
    scene.cycles.use_denoising=True
    material=suit_material()
    scene.world.node_tree.nodes["Background"].inputs[1].default_value=.55
    for obj in parts:
        name=obj.name.split("_")[0]
        placed=place(obj,at(),material)
        d,y={"pump2":(11,1.3),"pump3":(17,2.4),"pump4":(26,2),"thermal":(46,11)}[name]
        shoot(scene,cam,os.path.join(sys.argv[-1],name+".png"),(d*.5,d*.47,d),(0,y,0),42,(680,490))
        placed.hide_render=True
