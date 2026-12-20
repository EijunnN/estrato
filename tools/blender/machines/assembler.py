"""AS-01 robotic cell. Run blender -b -P tools/blender/machines/assembler.py."""
import os
import sys
from math import atan2, cos, sin, pi, hypot

import bpy


HERE = os.path.dirname(os.path.abspath(__file__))
sys.path[:0] = [HERE, os.path.dirname(HERE)]
from common import tris, decimate_to
from kit import hull, Part, at, box, cyl, mat, flat_screen, export_glb, surf
from compact import pack_surface
from smelter import skirt

IN_PORTS = [(-3.2, 0.9, -1.1), (-3.2, 0.9, 1.1)]
OUT_PORTS = [(3.2, 0.9, 0.0)]
PORT = (-1.7, 3.96, -1.2)
LAMP = (2.43, 3.99, 1.44)
DIE = (0, 1.65, .84)
ivory = mat("#c9b9a7", metal=.22, rough=.42)
steel = mat("#a6a6a7", metal=.84, rough=.27)
chrome = mat("#e0e1e4", metal=.96, rough=.18)
graphite = mat("#393d48", metal=.65, rough=.36)
iron = mat("#22252f", metal=.56, rough=.4)
black = mat("#0e1016", metal=.18, rough=.61)
orange = mat("#f68604", metal=.25, rough=.35)
yellow = mat("#ff9500", metal=.23, rough=.38)
amber = mat("#ff8307", glow=1.08)
cyan = mat("#03ddff", glow=1.65)
strip = mat("#ffad43", glow=2.2)
accent = mat("#46caff", tint=1, glow=.6)
red = mat("#db2a12")
I = at()


class Cell(Part):
    def b(self, xyz, whd, color, bevel=.012, frame=I, **rot):
        self.add(box(*whd, frame @ at(*xyz, **rot), bevel=bevel, segs=1), color)

    def c(self, xyz, radius, length, color, frame=I, sides=12, **rot):
        self.add(cyl(radius, radius, length, frame @ at(*xyz, **rot), segs=sides, bevel=0), color)

    def beam(self, a, b, w, depth, color, frame=I, bevel=.009):
        x,y,z = a
        dx,dy = b[0]-x,b[1]-y
        self.b((x+dx/2,y+dy/2,z),(hypot(dx,dy),w,depth),color,bevel,frame,rz=atan2(dy,dx))

    def panel(self, f, x,y,z,w,h,color, screws=True):
        self.b((x,y,z),(w,h,.066),color,.016,f)
        if screws:
            for i in (-1,1):
                for j in (-1,1):
                    self.c((x+i*(w/2-.048),y+j*(h/2-.048),z+.035),.014,.011,iron,f,6,rx=pi/2)

    def vent(self, f, x, y, z, w, h):
        self.b((x,y,z),(w,h,.026),black,.01,f)
        for i in range(4):
            self.b((x,y+(i-1.5)*h/5,z+.02),(w*.92,.012,.033),graphite,0,f,rx=-.26)

    def light(self,f,x,y,z,w,color):
        self.b((x,y,z),(w+.076,.101,.042),black,.014,f)
        self.b((x,y,z+.024),(w,.042,.022),color,.006,f)

    def handle(self,f,x,y,z):
        for d in (-1,1):
            self.beam((x,y+d*.36,z),(x-.075,y+d*.286),.072,.09,orange,f)
            self.c((x,y+d*.36,z+.05),.02,.022,iron,f,8,rx=pi/2)
        self.b((x-.075,y,z),(.062,.62,.084),orange,.013,f)

    def stripes(self,f,x,y,z):
        self.b((x,y,z),(.39,.14,.012),black,0,f)
        for i in range(4):
            self.b((x+(i-1.5)*.084,y,z+.008),(.046,.145,.01),yellow,0,f,rz=-.54)


def chassis(p):
    p.b((0,.17,0),(5.5,.34,3.75),iron,.05)
    skirt(p, lambda h,y: box(5.42,h,3.74,at(0,y,0),bevel=.01), (1,1,1))
    p.b((0,.66,0),(5.18,.68,3.56),graphite,.035)
    p.b((0,1.02,0),(5.24,.1,3.66),graphite)
    for x in (-2.21,-.91,.91,2.21):
        p.b((x,1.084,0),(.062,.041,3.46),steel,.005)
    p.b((0,3.38,0),(5.42,.26,3.76),iron,.035)
    p.b((0,3.23,0),(4.65,.035,3.4),black,.004)
    for sx in (-1,1):
        for i in range(5):
            p.b((sx*1.55,3.194,1.08-i*.47),(1.2,.068,.084),graphite,.008)
        p.b((sx*1.7,3.13,.02),(.066,.065,2.4),cyan,.008)
        # A pair of cooling fans above the belt drives on each inner wall.
        f=at(sx*2.507,2.84,-.56,ry=-sx*pi/2)
        p.panel(f,0,0,0,1.24,.585,graphite)
        for cx in (-.293,.293):
            p.c((cx,0,.043),.247,.026,black,f,18,rx=pi/2)
            for i in range(6):
                p.b((cx,0,.063),(.466,.026,.015),steel,0,f,rz=i*pi/6)
            p.c((cx,0,.083),.065,.024,graphite,f,rx=pi/2)
        p.panel(f,0,-1.03,0,1.24,1.35,iron)
        p.vent(f,.2,-.89,.058,.465,.52)
        p.light(f,-.295,-1.27,.064,.209,amber)
    p.b((0,3.61,0),(5.4,.24,3.72),graphite,.045)
    for s in (-1,1):
        for t in (-1,1):
            x,z=s*2.58,t*1.73
            p.b((x,.093,z),(.73,.186,.76),graphite,.036)
            p.b((x,.252,z),(.53,.19,.56),iron,.025)
            p.b((x,1.94,z),(.39,3.34,.42),graphite,.034)
            p.b((x,.615,z),(.494,.59,.526),ivory,.062)
            p.b((x,3.52,z),(.56,.57,.59),ivory,.085)
            front=at(x,3.52,z,ry=0 if t>0 else pi)
            def cap(points,color,frame):
                p.add(hull([(a,b,c) for a,b in points for c in (-.115,.115)],frame,bevel=.014),color)
            sign=s*t
            cap([(sign*a,b) for a,b in [(-.59,.046),(-.42,.295),(.093,.295),(.29,.084),(.29,-.23),(.054,-.23),(-.138,.046)]],ivory,front @ at(z=.227))
            p.vent(front,-sign*.166,.159,.35,.32,.151)
            for dx,dy in ((.167,-.136),(-.37,.104),(.068,.218)):
                p.c((sign*dx,dy,.35),.019,.016,iron,front,6,rx=pi/2)
            p.beam((sign*.115,.195,.351),(sign*.255,.042),.047,.031,amber,front)
            for k in (-1,1):
                p.c((x+k*.28,.201,z+t*.286),.036,.051,steel,sides=6)
    for s in (-1,1):
        f=at(z=1.805*s,ry=0 if s==1 else pi)
        for i in range(5):
            p.panel(f,(i-2)*.943,.666,.012,.934,.548,ivory)
        p.vent(f,.28,.61,.057,.27,.25)
        p.vent(f,-.21,.61,.057,.36,.25)
        p.panel(f,1.83,.68,.069,.51,.388,orange)
        p.b((1.83,.795,.11),(.18,.024,.022),iron,0,f)
        p.b((0,.158,.104),(1.2,.106,.031),black,.014,f)
        for side in (-1,1):
            x=side*2.58
            p.stripes(f,x,.49,.197)
            p.light(f,side*1.85,.22,.102,.38,accent)
            p.b((x,2.025,.148),(.107,1.924,.047),black,.015,f)
            p.b((x,2.025,.174),(.025,1.74,.01),steel,0,f)
            p.panel(f,side*1.49,3.59,.099,1.78,.28,ivory)
            p.light(f,side*1.02,3.366,.102,.218,amber)

            p.b((side*2.368,2.15,.095),(.142,2.44,.145),ivory,.02,f)
            p.handle(f,side*2.35,2.15,.222)
            for h,d in ((1.02,1),(3.28,-1)):
                a,b=(side*2.37,h+.32*d,.14),(side*2.07,h+.01*d)
                p.beam(a,b,.203,.16,iron,f)
                p.beam((a[0],a[1],.226),b,.103,.057,ivory,f)
                if d==-1:
                    p.beam((side*2.59,3.106,.227),(side*2.35,3.37),.061,.045,orange,f)
            p.b((side*1.19,3.174,-.44),(.99,.066,.19),strip,.01,f)
            p.b((side*2.483,2.15,.151),(.039,1.82,.047),graphite,.008,f)
            for j in range(5):
                p.c((side*2.508,1.32+.41*j,.165),.021,.029,steel,f,6,rx=pi/2)
            for d in (-1,1):
                p.b((side*(2.58+.185*d),.256,.241),(.074,.21,.115),steel,.009,f,rz=.29*d)
        p.panel(f,0,3.59,.116,1.14,.287,graphite)
        p.panel(f,0,3.59,.158,.79,.135,orange)
        p.b((0,1.016,.098),(4.55,.105,.093),iron,.015,f)
        for y in (1.097,3.226):
            p.b((0,y,.098),(4.48,.055,.086),steel,.008,f)
    # Backplane, twin extractor fans, service looms and rear doors.
    for i in range(6):
        x=(i-2.5)*.79
        p.b((x,2.15,-1.71),(.78,2.22,.15),graphite,.025)
        p.panel(at(z=-1.795,ry=pi),x,2.1,0,.775,1.95,ivory)
        p.panel(I,x,1.77,-1.59,.7,1.19,iron)
        p.vent(I,x,2.12,-1.545,.45,.24)
        p.b((x,1.526,-1.55),(.127,.12,.02),orange,.006)
    for x in (-1.53,1.53):
        p.panel(I,x,2.82,-1.55,1.34,.68,steel)
        for d in (-.31,.31):
            p.c((x+d,2.82,-1.503),.26,.035,black,sides=20,rx=pi/2)
            for i in range(5):
                p.b((x+d,2.82,-1.477),(.488,.034,.026),graphite,0,rz=i*pi/5)
            p.c((x+d,2.82,-1.46),.065,.038,steel,rx=pi/2)
    for y in (2.68,2.835,2.99):
        p.b((0,y,-1.537),(1.78,.068,.084),black)
    p.b((0,3.188,-1.49),(2.3,.048,.077),cyan)


def conveyors(p):
    for side in (-1,1):
        f=at(x=side*2.59,ry=side*pi/2)
        for i in (-1,0,1):
            p.panel(f,i*1.015,2.006,0,1.006,2.303,ivory)
            p.vent(f,i*1.015,2.51+i*.21,.046,.621,.328)
            p.panel(f,i*1.015,1.718,.055,.449,.343,graphite)
            p.light(f,i*1.015,1.711,.102,.164,accent)
        p.b((0,3.28,.052),(3.28,.199,.122),graphite,.018,f)
        p.light(f,0,3.27,.12,.76,amber)
        p.light(f,0,.214,.169,.51,cyan)
        p.handle(f,1.38,2.057,.129)
        for t in (-1,1):
            p.b((1.57*t,2.092,.034),(.112,2.41,.148),iron,.01,f)
            p.b((1.57*t,3.414,.086),(.142,.638,.179),graphite,.01,f)
            p.light(f,1.37*t,3.298,.122,.113,amber)
        for k in range(3):
            p.b((0,3.602+k*.039,.071),(3.08,.02,.092),steel,0,f)
        if side<0:
            p.panel(f,0,.665,.06,.52,.408,orange)
    for x,y,z in IN_PORTS+OUT_PORTS:
        side=1 if x>0 else -1
        f=at(side*2.615,y,z,ry=side*pi/2)
        color=cyan if side==1 else amber
        p.b((0,0,.201),(1.12,.844,.423),iron,.045,f)
        p.b((0,0,.431),(.95,.582,.039),black,.01,f)
        for t in (-1,1):
            p.b((0,t*.178,.453),(.835,.009,.009),graphite,0,f)
        for s in (-1,1):
            p.b((s*.519,0,.359),(.114,.711,.399),graphite,.016,f)
            p.b((0,s*.338,.359),(.974,.119,.404),graphite,.017,f)
            p.b((0,s*.389,.325),(.805,.047,.39),ivory,.011,f)
            p.b((s*.566,0,.282),(.057,.491,.425),graphite,.01,f)
            for j in (-1,1):
                p.c((s*.599,j*.156,.33),.022,.025,steel,f,6,rz=pi/2)
            p.b((s*.566,0,.455),(.066,.391,.046),steel,.004,f)
            p.b((s*.526,0,.557),(.091,.566,.044),steel,.012,f)
            p.beam((0,-.696,0),(.43,-.378),.074,.095,graphite,at(side*2.61,y,z+s*.341,ry=pi if side<0 else 0))
            for t in (-1,1):
                p.beam((s*.526,t*.244,.534),(s*.394,t*.355),.142,.1,ivory,f)
                p.c((s*.471,t*.305,.573),.021,.021,iron,f,6,rx=pi/2)
        p.light(f,0,.354,.543,.573,cyan)
        p.b((0,.262,.49),(.713,.024,.063),color,0,f)
        for k in range(3):
            for d in (-1,1):
                p.beam((k*.157-.203,d*.118,.467),(k*.157-.109,0),.043,.02,color,f,0)
        for i in range(3):
            p.c((0,-.247,.303+i*.097),.047,.927,steel,f,10,rz=pi/2)
        for i in range(13):
            p.c(((i-6)*.066,-.247,.497),.049,.016,iron,f,8,rz=pi/2)


def console(p):
    x=-1.73
    p.b((x,.081,2.033),(1.142,.162,.52),graphite,.034)
    p.b((x,.49,2.026),(.97,.69,.455),ivory,.036)
    p.panel(I,x,.468,2.245,.439,.394,ivory)
    for s in (-1,1):
        p.b((x+s*.345,.491,2.256),(.124,.512,.045),iron)
    p.light(I,x,.192,2.253,.183,cyan)
    f=at(x,1.291,2.084,rx=-.19)
    p.b((0,0,0),(1.19,.758,.172),ivory,.037,f)
    p.b((0,0,.089),(1.098,.671,.038),iron,.016,f)
    p.b((x,.876,2.082),(1.19,.207,.335),ivory,.027,rx=-.2)
    p.b((x+.139,.874,2.246),(.706,.15,.043),graphite,rx=-.2)
    for j,c in enumerate((red,cyan,orange,steel,black)):
        bx=x+(-.431 if j==0 else .154+(j-2.5)*.167)
        p.c((bx,.874,2.264),.081 if not j else .052,.029,yellow if not j else black,rx=pi/2-.2)
        p.c((bx,.878,2.285),.054 if not j else .033,.021,c,rx=pi/2-.2)
    screen=flat_screen("assembler_screen",1.022,.588,(0,0,0),0)
    from kit import TO_BLENDER
    screen.data.transform(TO_BLENDER @ f @ at(z=.122) @ TO_BLENDER.inverted())
    return screen


def press(p):
    x,y,z=DIE
    for r,h,a,c in ((.89,.16,1.144,iron),(.84,.103,1.276,steel),(.725,.108,1.381,graphite),
                    (.574,.079,1.472,chrome),(.332,.164,1.568,iron),(.237,.012,1.642,amber)):
        p.c((0,a,z),r,h,c,sides=32)
    for i in range(18):
        f=surf(i*pi/9,1.561,.328)
        p.b((0,0,0),(.068,.176,.052),steel,.006,at(z=z) @ f)
    for s in (-1,1):
        for d in (-1,1):
            p.b((s*.64,1.345,z+d*.371),(.18,.323,.187),orange,.028)
            p.b((s*.543,1.498,z+d*.371),(.35,.085,.181),graphite)
            p.c((s*.644,1.552,z+d*.371),.046,.048,steel,sides=6)
    for a,r,h,c in [(2.864,.405,.775,chrome),(3.131,.516,.16,graphite),(2.468,.489,.233,orange),
                    (2.31,.45,.095,iron),(2.389,.495,.095,yellow),(4.086,.339,.782,iron),
                    (4.511,.438,.116,orange),(4.601,.303,.065,steel)]:
        p.c((0,a,z),r,h,c,sides=32)
    for i in range(18):
        p.b((0,0,0),(.091,.118,.023),black,0,at(z=z) @ surf(i*pi/9,2.389,.501),rz=-.55)
    for s in (-1,1):
        for d in (-1,1):
            x=s*.48
            for a,r,h,c in [(2.903,.051,.747,steel),(2.579,.089,.129,graphite),(2.474,.062,.08,yellow),
                            (4.098,.099,.786,chrome),(4.481,.124,.135,steel),(3.776,.121,.092,iron)]:
                p.c((x,a,z+d*.225),r,h,c)
        p.b((s*.477,4.552,z),(.246,.108,.781),graphite)
        p.b((s*.477,4.562,z+.378),(.16,.116,.088),steel)
        p.c((s*.309,4.513,z+.364),.034,.046,black,sides=6,rx=pi/2)
        p.b((s*.49,3.82,z+.465),(.208,.175,.125),graphite)
        p.b((s*.87,3.825,z),(.72,.19,.272),steel)
        p.c((s*1.82,3.799,z),.094,1.083,chrome,rz=pi/2)
        for k in range(3):
            p.c((s*(1.59+k*.323),3.799,z),.121,.119,graphite,rz=pi/2)
        p.c((s*.564,4.114,z+.437),.063,.68,iron)
        p.c((s*.564,4.46,z+.437),.079,.07,orange)
        p.b((s*1.704,3.8,z),(.23,.18,.264),graphite,.027)
        for i in range(19):
            t=i/19
            x=s*(.57+t*1.14)
            a=4.473-.646*t**6
            dx=1.14/19
            dy=.646*((t+1/19)**6-t**6)
            f=at(x+s*dx/2,a-dy/2,z,rz=-s*atan2(dy,dx))
            p.b((0,0,0),(hypot(dx,dy)+.01,.129,.19),iron,.006,f)
            p.c((0,0,.099),.024,.012,steel,f,6,rx=pi/2)
        for d in (-1,1):
            for i in range(8):
                t=i/8
                def point(u):
                    return (s*(.55+.31*u),4.544-.773*u**3,z+d*.254)
                p.beam(point(t),point(t+.125),.063,.06,black,bevel=0)
    for d in (-1,1):
        p.b((d*.613,1.31,z+.64),(.124,.253,.123),orange)
        p.b((d*.535,1.429,z+.64),(.244,.081,.12),yellow)
        p.c((d*.546,1.434,z+.708),.023,.022,iron,sides=6,rx=pi/2)
    p.c((0,1.213,z+.754),.043,.983,orange,rz=pi/2)
    # Insulated feed on the rear roof, flush with the existing electrical endpoint.
    x,a,b=PORT
    p.c((x,3.804,b),.086,.242,steel)
    for i in range(4):
        p.c((x,3.749+i*.052,b),.162-.009*i,.031,black,sides=16)
    p.c((x,a-.02,b),.065,.04,orange)
    # Secondary surge arrester above the supply cabinet.
    for y,r,h,col in [(3.939,.102,.429,steel),(4.191,.125,.129,iron),(4.267,.095,.044,amber),(4.311,.123,.036,steel)]:
        p.c((-2.42,y,1.27),r,h,col)
    for j in range(4):
        p.c((-2.42,3.872+j*.076,1.27),.161,.04,black,sides=16)
    x,a,b=LAMP
    p.c((x,3.936,b),.056,.432,iron)
    for h in (3.845,4.052,4.169):
        p.c((x,h,b),.099,.028,steel)
    p.c((x,4.11,b),.083,.095,amber)

    ram=Cell()
    for a,r,h,c in [(2.247,.286,.478,chrome),(2.016,.366,.133,steel),(1.926,.32,.067,iron),
                    (1.856,.25,.108,graphite),(1.805,.221,.01,amber)]:
        ram.c((0,a,z),r,h,c,sides=28)
    for i in range(10):
        ram.c((0,0,0),.026,.028,iron,at(z=z) @ surf(i*pi/5,2.017,.37),6,rx=pi/2)
    return ram.build("assembler_press",.08,rays=8)


def robot(body,side):
    # All parts at rest in cell space. Client composes shoulder and elbow rotations.
    x=side*1.68
    z=.869
    for y,r,h,c in [(1.112,.386,.092,iron),(1.21,.34,.104,steel),(1.29,.29,.097,graphite)]:
        body.c((x,y,z),r,h,c,sides=20)
    a=(x,1.483,z)
    b=(side*1.286,2.314,z)
    c=(side*.836,2.053,z)
    palm=(side*.733,1.962,z)
    upper,fore=Cell(),Cell()

    def joint(p,v,r):
        x,y,z=v
        for dz,s,h,col in [(0,1,.43,iron),(.121,1.09,.098,orange),(.226,.82,.057,graphite),
                           (.264,.56,.035,steel),(.283,.334,.021,black)]:
            p.c((x,y,z+dz),r*s,h,col,sides=16,rx=pi/2)
        for i in range(6):
            p.c((x+r*.654*cos(i*pi/3),y+r*.654*sin(i*pi/3),z+.262),.016,.017,black,sides=6,rx=pi/2)

    joint(body,a,.218)
    joint(fore,b,.155)
    for p,start,end,width in ((upper,a,b,.246),(fore,b,c,.195)):
        p.beam(start,end,width+.047,.239,graphite,bevel=.035)
        p.beam((start[0],start[1],z+.044),end,width,.291,orange,bevel=.041)
        p.beam((start[0],start[1],z+.185),end,width*.59,.034,yellow,bevel=.011)
        for t in (.21,.79):
            p.c((start[0]*(1-t)+end[0]*t,start[1]*(1-t)+end[1]*t,z+.206),.02,.022,iron,sides=6,rx=pi/2)
    # Curved armored conduit rises from the shoulder to the elbow, behind the castings.
    def hose(t):
        return (side*(1.876-.59*t+.156*sin(t*pi)),1.399+1.073*t+.175*sin(t*pi),z+.021)
    for i in range(15):
        u,v=hose(i/15),hose((i+1)/15)
        upper.beam(u,v,.096,.105,black,bevel=0)
        upper.c(u,.06,.021,graphite,sides=9,rz=atan2(u[0]-v[0],v[1]-u[1]))
    fore.beam(c,palm,.167,.184,graphite)
    fore.c(palm,.104,.198,iron,rx=pi/2)
    for d in (-1,1):
        tip=(side*(.583+d*.054),1.747,z)
        knuckle=(side*(.651+d*.116),1.842,z)
        fore.beam((palm[0]+side*d*.064,palm[1],z),knuckle,.074,.105,steel)
        fore.beam(knuckle,tip,.05,.083,iron)
        fore.c(knuckle,.041,.134,chrome,sides=8,rx=pi/2)
        fore.c((knuckle[0],knuckle[1],z+.071),.021,.014,black,sides=6,rx=pi/2)
    key="left" if side<0 else "right"
    return [upper.build("assembler_"+key+"_upper",.14,rays=8),fore.build("assembler_"+key+"_fore",.12,rays=8)]


def build_all():
    p=Cell()
    chassis(p)
    conveyors(p)
    screen=console(p)
    ram=press(p)
    arms=robot(p,-1)+robot(p,1)
    lamp=Cell()
    lamp.c(LAMP,.085,.113,cyan)
    lamp.c((LAMP[0],3.887,LAMP[2]),.085,.073,cyan)
    glass=Cell()
    glass.b((0,2.151,1.852),(4.62,2.18,.012),steel,0)
    return [p.build("assembler_body",.42,rays=16),ram,lamp.build("assembler_lamp",0),
            glass.build("assembler_glass",0),screen,*arms]


def export_cell():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    for obj in build_all():
        print(obj.name,tris(obj))
        if tris(obj)<650:continue
        low=obj.copy()
        low.name=obj.name+"_lod1"
        low.data=obj.data.copy()
        bpy.context.collection.objects.link(low)
        decimate_to(low,int(tris(obj)*.23),low.name)
    path=os.path.normpath(os.path.join(HERE,"../../../assets/machines/assembler.glb"))
    export_glb(path)
    pack_surface(path)


if __name__=="__main__":
    export_cell()
