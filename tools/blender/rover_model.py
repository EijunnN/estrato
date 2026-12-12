# Explorer. Nose -Z, origin between the tyre contact patches.
from math import cos, sin, pi
from kit import M, Part, at, box, cyl, mat
from train_model import rod, TI, TI_DARK, ORANGE, GLASS
from common import decimate_to

BLACK = mat("#141823", rough=.88)
IVORY = mat("#e1ddd1", rough=.36, metal=.35)
ARMOR = M["plate"]
HEAD = mat("#a3c1ce", metal=.7, rough=.18)
RED = mat("#c01f13", glow=.26)
CYAN = mat("#2dd4dc", glow=.16)


def body(p):
    def panel(x,y,z,w,h,d,m,b=.035):
        p.add(box(w,h,d,at(x,y,z),bevel=b,segs=1),m)
    panel(0,.63,0,1.67,.39,4.12,BLACK,.11)
    panel(0,.94,0,1.72,.35,4.04,ARMOR,.09)
    panel(0,1.22,-1.54,1.7,.28,1.04,IVORY,.075)
    panel(0,1.37,-1.55,.85,.06,.74,TI_DARK)
    for i in range(5):
        panel(0,1.41,-1.8+i*.12,.69,.03,.042,BLACK,0)
    panel(0,2.14,-.24,1.82,.14,1.66,ARMOR)
    panel(0,2.23,-.97,1.48,.13,.16,BLACK)
    panel(0,2.24,-1.06,1.36,.065,.03,HEAD,0)
    panel(0,1.6,.51,1.66,1,.12,TI_DARK)
    panel(0,1.73,.58,1.3,.44,.05,GLASS)
    panel(0,1.29,-1.02,1.45,.23,.27,BLACK)
    panel(0,1.42,-.94,.72,.07,.15,TI_DARK,.01)
    for i in range(11):
        panel((i-5)*.054,1.46,-.93,.039,.012,.075,CYAN if i<8 else ORANGE,0)
    for i in range(6):
        panel((i-2.5)*.15,1.24,2.07,.085,.11,.022,ORANGE,0)
    for side in (-1,1):
        x=side*.84
        rod(p,(x,1.15,-1.3),(x,2.13,-.9),.063,TI_DARK)
        rod(p,(x,1,.5),(x,2.14,.5),.07,TI)
        panel(x,1.15,-.29,.15,.53,1.48,ARMOR)
        panel(x*1.11,1.29,-.3,.06,.09,1.4,IVORY,.01)
        panel(x*1.14,.55,0,.24,.09,1.5,TI)
        panel(x*1.2,1.57,-.98,.32,.17,.15,TI_DARK)
        panel(x,1.26,1.31,.15,.39,1.43,IVORY)
        rod(p,(x,1.51,.56),(x,1.51,2),.04,TI)
        for z in (.72,1.3,1.91):
            panel(x*1.07,1.3,z,.1,.47,.09,TI_DARK,.01)
        for z in (-1.39,1.39):
            panel(x*1.22,1.13,z,.44,.16,1.31,TI_DARK)
            panel(x*1.47,1.16,z,.04,.06,.83,ORANGE,0)
        panel(side*.68,1.13,-2.055,.46,.24,.12,BLACK)
        panel(side*.68,1.15,-2.12,.36,.12,.04,HEAD,.01)
        panel(side*.74,1.14,2.05,.23,.29,.06,RED,.01)
        panel(side*.52,.62,-2.18,.24,.15,.13,ORANGE)
    for z in (-2.08,2.08):
        panel(0,.76,z,1.94,.22,.23,TI_DARK)
    for i in range(4):
        panel(0,.93+i*.074,-2.025,.8,.044,.08,TI,.005)
    panel(0,1.2,1.98,1.4,.43,.1,ARMOR)
    panel(0,1.23,2.04,1.06,.17,.05,BLACK,.01)
    for i in range(5):
        panel(0,1.135,.76+i*.24,1.44,.05,.11,TI_DARK,.01)


def wheel(p,x=0,y=0,z=0,low=False):
    for r,w,m in [(.49,.42,BLACK),(.32,.44,TI),(.255,.46,TI_DARK),(.115,.49,ORANGE)]:
        p.add(cyl(r,r,w,at(x,y,z,rz=pi/2),segs=16,bevel=.018),m)
    for i in range(16):
        a=i*pi/8
        p.add(box(.43,.073,.123,at(x,y+.5*cos(a),z+.5*sin(a),rx=a,ry=(-1)**i*.14),bevel=0),BLACK)
        if not low and i%2==0:
            p.add(box(.48,.17,.055,at(x,y+.18*cos(a),z+.18*sin(a),rx=a),bevel=.008,segs=1),TI)


def build_parts():
    b,w=Part(),Part()
    body(b)
    wheel(w)
    return [b.build("rover_body",.25,rays=12),w.build("rover_wheel",.08,rays=8)]


def build_item():
    p=Part()
    body(p)
    for x in (-1,1):
        for z in (-1.39,1.39):
            wheel(p,x,.54,z,True)
    return decimate_to(p.build("item_rover",.16,rays=8,scale=(.1,)*3),2200,"item_rover")
