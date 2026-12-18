"""Floating tidal plant. Blender -b -P tools/blender/machines/hydro.py -- [preview directory]"""
import math
import os
import sys
import bpy

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path[:0] = [HERE, os.path.dirname(HERE)]
from common import decimate_to, tris
from compact import pack_surface
from kit import M, Part, at, box, cyl, mat, shell, export_glb
from extractor import rod
from smelter import bezel, display, insulator
from kit import _finish
import bmesh

bpy.ops.wm.read_factory_settings(use_empty=True)
pi = math.pi
orange = mat("#ff6418",metal=.23)
enamel = mat("#ebf3ee",metal=.3)
jade = mat("#17ffdc",glow=1.5)
navy = mat("#1d354a",metal=.45)
iron,steel,dark = M["gunmetal"],M["steel"],M["dark"]
body, wheel = Part(),Part()


def block(p,pos,size,c,b=0,**angles):
    p.add(box(*size,at(*pos,**angles),bevel=b,segs=1),c)


def axle(p,y,z,r,h,c,n=32):
    p.add(cyl(r,r,h,at(0,y,z,rx=pi/2),segs=n,bevel=.012),c)


copper=mat("#e86a25",metal=.65)
gold=mat("#ffaf18",metal=.25)
silver=mat("#a7b2bf",metal=.6)

# Pressed scoops: a concave cross-section with a shallow V along the span.
axle(wheel,0,0,.62,3.54,iron)
for i in range(16):
    a=i*pi/8
    frame=at(rz=a)
    bm=bmesh.new()
    rows=[]
    for z in [-1.34,-.88,0,.88,1.34]:
        row=[]
        for j in range(7):
            u=j/6
            row.append(bm.verts.new((.52*u*u-.22+.12*abs(z),2.79+.86*u-.09*abs(z),z)))
        if rows:
            for j in range(6):
                bm.faces.new([rows[-1][j],rows[-1][j+1],row[j+1],row[j]])
        rows.append(row)
    bmesh.ops.solidify(bm,geom=list(bm.faces),thickness=.048)
    wheel.add(_finish(bm,frame),silver)
    for sign in (-1,1):
        wheel.add(box(.09,.086,1.37,frame @ at(.39,3.59,.67*sign,rx=.09*sign,ry=.12*sign),bevel=.012,segs=1),enamel)
        for r,w,z,h,c in [(3.12,.28,1.36,.18,iron),(3.1,.12,1.46,.06,silver),(2.86,.08,1.38,.14,orange)]:
            wheel.add(shell(r,z*sign-h/2,z*sign+h/2,a,a+pi/8,w,at(rx=pi/2),segs_a=4,segs_y=1,bevel=0),c)
        for y,z,w,h,l,c in [(2.96,1.51,.23,.42,.1,steel),(3,1.58,.1,.1,.05,dark)]:
            wheel.add(box(w,h,l,frame @ at(0,y,sign*z),bevel=.018,segs=1),c)
        if i%2==0:
            for z,w,l,c in [(1.26,.32,.25,iron),(1.4,.15,.06,steel),(1.44,.05,.03,orange)]:
                wheel.add(box(w,2.52,l,frame @ at(.13,1.67,sign*z,rz=.11),bevel=.015,segs=1),c)

def beam(a,b,z,w,d,c):
    x,y=a
    dx,dy=b[0]-x,b[1]-y
    block(body,(x+dx/2,y+dy/2,z),(w,math.hypot(dx,dy)+.035,d),c,.035,rz=-math.atan2(dx,dy))

for s in (-1,1):
    z=s*3
    for y,h,w,l,c,b in [(-.09,1,10.5,2.64,navy,.23),(.38,.17,10.52,2.7,iron,.05),
                         (.61,.18,10.65,2.8,steel,.045)]:
        block(body,(0,y,z),(w,h,l),c,b)
    for i in range(8):
        x=(i-3.5)*1.31
        block(body,(x,.703,s*3.77),(1.28,.018,1.07),navy)
        for j in range(7):
            block(body,(x+.155*(j-3),.716,s*3.77),(.045,.018,.96),steel)
    for k in (-1,1):
        for j in range(5):
            block(body,(k*(.74+j*.53),.025,s*4.31),(.088,.69,.085),steel)
        for x in [3.88,4.35,4.82]:
            block(body,(k*x,.19,s*4.43),(.069,.07,.026),iron,.008)
        block(body,(k*5.44,.14,z),(.12,.21,1.34),dark,.03)
        block(body,(k*5.51,.14,z),(.02,.068,1.08),jade)
        block(body,(k*4.44,.06,z),(2.05,1.15,2.84),orange,.25)
        block(body,(k*4.44,.42,z),(1.89,.43,2.84),enamel,.16)
        block(body,(k*1.95,.14,s*4.32),(1.09,.18,.045),dark)
        block(body,(k*1.95,.14,s*4.36),(.81,.072,.045),jade)
        for j in range(6):
            block(body,(k*(.74+j*.86),1.1,s*4.31),(.045,.8,.045),gold)
        for y in (1.13,1.5):
            block(body,(k*2.89,y,s*4.31),(4.36,.045,.045),gold)
        for y,r,h,c in [(1.02,.105,.64,iron),(1.47,.102,.26,M["amber"]),(1.63,.12,.06,dark)]:
            body.add(cyl(r,r,h,at(k*5.04,y,4.27*s),segs=10),c)
        beam((k*1.48,.76),(0,2.8),s*2.88,.41,.35,enamel)
        beam((k*1.48,.76),(0,2.8),s*3.07,.15,.07,iron)
        block(body,(k*1.48,.92,s*2.88),(.74,.44,.67),iron,.08)
        beam((k*.56,.08),(k*.56,.71),s*4.68,.065,.09,steel)
    for j in range(5):
        block(body,(0,.07+j*.15,s*(5.03-j*.15)),(1.09,.07,.22),steel)
    for k in [-1,1]:
        rod(body,(k*.54,.76,s*5.06),(k*.54,1.49,s*4.31),.027,gold)
        rod(body,(k*.54,.1,s*5.06),(k*.54,.76,s*5.06),.027,gold)
    # Boarding stringers and bow access rail.
    for k in (-1,1):
        rod(body,(k*.51,.035,s*5.08),(k*.51,.66,s*4.38),.052,iron)
    for i in range(5):
        block(body,(-5.18,1.09,s*(1.71+i*.59)),(.052,.79,.052),gold)
    for y in [1.09,1.49]:
        block(body,(-5.18,y,s*2.9),(.055,.055,2.44),gold)
    for x in [-4.62,-3.77,-2.92,-2.07]:
        block(body,(x,.726,s*2.36),(.81,.048,1.31),iron,.018)
        for j in range(6):
            block(body,(x,.754,s*(1.87+.2*j)),(.6,.025,.048),steel)
    for i in range(5):
        block(body,(-4.99+i*.87,1.08,s*1.72),(.055,.8,.055),gold)
    for y in [1.08,1.48]:
        block(body,(-3.25,y,s*1.72),(3.54,.052,.052),gold)
    # Laminated truss, hydraulic suspension and bolted outer fairing.
    path=[(3.38,.72),(3.32,2.9),(2.85,4.14),(1.76,5.63),(.84,6.18),(0,6.18)]
    for j,(a,b) in enumerate(zip(path,path[1:])):
        beam(a,b,s*2.31,.54,.87,iron)
        for dz in [1.84,2.78]:
            beam(a,b,s*dz,.62,.14,[enamel,orange,enamel,enamel,orange][j])
            for t in [.14,.86]:
                block(body,(a[0]*(1-t)+b[0]*t,a[1]*(1-t)+b[1]*t,s*(dz+(.08 if dz>2 else -.08))),(.087,.087,.05),iron)
        beam(a,b,s*2.31,.59,.19,steel)
        if j==2:
            beam((2.61,4.46),(2.05,5.25),s*2.87,.23,.06,dark)
            for i in range(6):
                block(body,(2.53-i*.078,4.56+i*.108,s*2.91),(.13,.05,.025),gold,rz=.18)
        if j==4:
            block(body,(0,6.18,s*2.9),(.45,.28,.14),navy,.04)
            block(body,(0,6.18,s*2.98),(.32,.08,.04),M["lamp"])
    for y,h,r,c in [(4.75,2.79,.15,steel),(4.39,1.27,.23,navy),(5,.16,.26,orange),(5.93,.32,.29,iron)]:
        body.add(cyl(r,r,h,at(0,y,2.03*s),segs=12),c)
    block(body,(0,4.44,2.26*s),(.062,.78,.04),jade)
    for depth,r,l,c in [(1.95,1.16,.64,iron),(2.17,1.18,.21,enamel),(2.51,.62,.63,dark),
                         (2.81,.99,.14,steel),(2.91,.73,.11,navy),(3.04,.48,.28,steel),(3.19,.32,.09,dark),(3.25,.18,.05,jade)]:
        axle(body,2.8,s*depth,r,l,c)
    for i in range(24):
        a=i*pi/12
        block(body,(1.152*math.sin(a),2.8+1.152*math.cos(a),s*2.02),(.096,.096,.43),steel,rz=-a)
    block(body,(-1.18,2.8,s*2.02),(.16,.67,.47),iron,.035)
    for i in range(6):
        block(body,(-1.268,2.58+.086*i,s*2.02),(.03,.047,.29),jade)
    for j in range(12):
        a=j*pi/6
        x,y=.89*math.sin(a),2.8+.89*math.cos(a)
        body.add(cyl(.184,.184,.5,at(x,y,s*2.52,rx=pi/2),segs=16),dark)
        for n in range(10):
            body.add(cyl(.216,.216,.042,at(x,y,s*(2.31+.048*n),rx=pi/2),segs=18,bevel=.008),copper)
        block(body,(x,y,2.9*s),(.105,.105,.07),dark,.018)
    # Rear transformer cabinets and cable looms
    block(body,(4.34,1.58,s*2.43),(1.47,1.76,1.39),iron,.09)
    block(body,(4.34,2.49,s*2.43),(1.55,.14,1.46),orange,.05)
    for n in range(10):
        block(body,(3.74+.133*n,1.58,s*3.14),(.058,1.44,.16),silver)
    for n in range(10):
        block(body,(5.09,1.58,s*(1.84+.13*n)),(.15,1.42,.054),silver)
    for n in range(3):
        points=[(.72,2.64+n*.15,2.62*s),(2,2.64+n*.15,2.62*s),(2.58,2+n*.15,2.62*s),(3.86,2+n*.15,2.62*s)]
        for a,b in zip(points,points[1:]): rod(body,a,b,.073,dark,8)

block(body,(4.36,.61,0),(1.56,.18,3.3),steel)
block(body,(4.36,3.37,0),(1.53,.21,2.19),iron,.06)
for s in [-1,1]:
    block(body,(4.36,3.41,s*.67),(.29,5.46,.26),steel,.02)
    block(body,(4.36,6.04,s*.67),(.48,.46,.54),navy,.04)
    block(body,(4.1,6.04,s*.67),(.04,.18,.34),jade)
    for j in range(8):
        body.add(cyl(.2,.15,.104,at(4.36,6.3+.105*j,s*.67),segs=12),copper)
    insulator(body,4.36,7.34,s*.67)
    for dz in [-.46,.46]:
        rod(body,(4.36,1.43,s*.67),(4.36+dz,3.34,s*.67),.081,steel)
    for i in range(3):
        x=4.04+.3*i
        rod(body,(x,2.52,s*1.95),(x,2.97,s*1.63),.072,dark)
        rod(body,(x,2.97,s*1.63),(x,2.97,s*.68),.072,dark)
        block(body,(x,2.56,s*1.95),(.18,.15,.18),gold,.03)
    for y in [3.86,4.22]:
        block(body,(4.36,y,s*1.05),(1.54,.045,.045),gold)
        block(body,(3.61,y,0),(.045,.045,2.11),gold)
    for k in [-1,1]:
        block(body,(4.36+.75*k,3.84,s*1.05),(.048,.81,.048),gold)
    block(body,(4.38,1.25,s*1.39),(1.34,1.1,.37),steel,.05)
    for i in range(4):
        block(body,(4.38,1.02+i*.17,s*1.17),(1.07,.08,.08),iron)
    for i in range(6):
        block(body,(4.36,3.98+.31*i,s*.67),(.35,.07,.36),iron)
    for i in range(2):
        rod(body,(4.42,.83+i*.6,s*1.1),(4.42,1.43+i*.6,s*.26),.072,orange)
    for k in [-1,1]:
        block(body,(1.47*k,1.13,s*2.87),(.58,.47,.45),orange,.07)
        block(body,(1.47*k,1.13,s*3.11),(.34,.21,.03),iron)
        for x in [-.11,.11]:
            block(body,(1.47*k+x,1.13,s*3.14),(.049,.049,.04),silver)
screen=(-.07,1.68,3.16)
block(body,(-.07,1.41,2.88),(1.57,1.43,.34),iron,.07)
block(body,(-.07,2.17,2.96),(1.68,.12,.78),orange,.05)
block(body,(-.07,2.09,3.28),(1.29,.041,.045),jade)
block(body,(-.07,1.28,3.24),(1.52,.11,.44),enamel,.04,rx=.24)
for k in [-1,1]:
    block(body,(-.07+.77*k,1.68,3.06),(.094,.94,.18),enamel,.025)
bezel(body,screen,0,(1,1,1),.16)
parts=[body.build("hydro_body",.52,rays=10),wheel.build("hydro_rotor",.34,rays=8),
       display("hydro_screen",screen,0,(1,1,1))]
for obj in parts[:2]:
    low=obj.copy()
    low.name=obj.name+"_lod1"
    low.data=obj.data.copy()
    bpy.context.collection.objects.link(low)
    decimate_to(low,int(tris(obj)*.23),low.name)
    print(obj.name,tris(obj),tris(low))
path=os.path.normpath(os.path.join(HERE,"../../../assets/machines/hydro.glb"))
export_glb(path)
pack_surface(path)
if "--" in sys.argv:
    from preview import setup_scene,place,shoot,suit_material
    scene,cam=setup_scene()
    water=bpy.data.materials["groundmat"].node_tree
    bs=next(n for n in water.nodes if n.type=="BSDF_PRINCIPLED")
    bs.inputs["Base Color"].default_value=(.018,.14,.21,1)
    bs.inputs["Roughness"].default_value=.21
    noise=water.nodes.new("ShaderNodeTexNoise")
    noise.inputs["Scale"].default_value=480
    bump=water.nodes.new("ShaderNodeBump")
    bump.inputs["Strength"].default_value=.32
    bump.inputs["Distance"].default_value=.11
    water.links.new(noise.outputs["Fac"],bump.inputs["Height"])
    water.links.new(bump.outputs["Normal"],bs.inputs["Normal"])
    sun=bpy.data.objects["sun"]
    sun.rotation_euler=(1.03,-.52,-.72)
    sun.data.color=(1,.76,.53)
    sun.data.energy=5
    scene.world.node_tree.nodes["Background"].inputs[1].default_value=.53
    scene.render.engine="CYCLES"
    scene.cycles.samples=6
    scene.cycles.use_denoising=True
    material=suit_material()
    for obj in bpy.context.scene.objects:
        if obj.name.startswith("hydro"): obj.hide_render=True
    lcd=bpy.data.materials.new("lcd")
    if not lcd.node_tree: lcd.use_nodes=True
    panel=lcd.node_tree.nodes["Principled BSDF"]
    panel.inputs["Base Color"].default_value=(.0,.02,.04,1)
    panel.inputs["Emission Color"].default_value=(.0,.1,.16,1)
    panel.inputs["Emission Strength"].default_value=1
    parts[2].data.materials.clear()
    parts[2].data.materials.append(lcd)
    for obj in parts:
        place(obj,at(0,2.8 if obj==parts[1] else 0,0),material)
    shoot(scene,cam,os.path.join(sys.argv[-1],"hydro.png"),(-12,6.6,16),(0,2.95,0),40,(1440,970))
    shoot(scene,cam,os.path.join(sys.argv[-1],"stern.png"),(15,9,10),(0,2.8,0),40,(1050,825))
