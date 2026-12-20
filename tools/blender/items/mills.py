"""Loose products, Y up. Keep profiles legible at belt scale."""
from kit import Part, box, cyl, mat, at, hull
from math import sin,cos,pi

goods=[('limestone', 'd6c6a2'), ('quartz', '91dfee'), ('sulfur', 'f4d535'), ('crude_oil', '784884'), ('bauxite', 'bb5b39'), ('lithium', 'dfa6ef'), ('nickel', '8cc9a5'), ('aggregate', 'c0a682'), ('metal_sheet', 'ba8a6f'), ('copper_wire', 'ed8740'), ('alloy', 'a3c6d6'), ('resin', 'c57de1'), ('concrete', 'bebdb4'), ('casing', 'f3b84b'), ('advanced_circuit', '55f1db')]
def build_all():
    out=[]
    dark=mat("#243446",metal=.65)
    steel=mat("#cbdde1",metal=.84)
    for i,(name,col) in enumerate(goods):
        p=Part()
        m=mat("#"+col,metal=.38 if i>=6 else .08,rough=.41)
        def B(x,y,z,w,h,d,c):p.add(box(w,h,d,at(x,y,z),bevel=.004,segs=1),c)
        def C(y,r,h,c):p.add(cyl(r,r,h,at(y=y),segs=12,bevel=0),c)
        if i in (3,9,11):
            C(.13,.115,.25,dark)
            for k in range(8):C(.04+k*.026,.126,.024,m)
            for y in (.018,.24):C(y,.139,.019,steel)
            if i==9:C(.255,.04,.012,dark)
            else:B(0,.14,.123,.11,.08,.012,mat("#ffbd31" if i==3 else "#98ffdd"))
        elif i in (0,1,2,4,5,6,7):
            for j in range(4 if i!=7 else 7):
                x=.076*cos(j*2.4);z=.076*sin(j*2.4)
                h=(.13+.042*((j+i)%4))*(1.22 if i==1 else .82)
                pts=[(x+.086*cos(k*1.257),.01,z+.086*sin(k*1.257)) for k in range(5)]
                pts.extend([(x+.065*cos(k*1.257),h*.67,z+.065*sin(k*1.257)) for k in range(5)])
                p.add(hull(pts+[(x+.04,h,z-.04)],at()),m if j!=2 else mat("#"+col,glow=.22))
        elif i==14:
            B(0,.033,0,.32,.052,.25,m)
            B(0,.074,0,.15,.046,.15,dark)
            for j in range(7):
                for s in (-1,1):B((j-3)*.035,.068,s*.102,.019,.016,.045,mat("#ffbc52"))
        elif i==13:
            for x in (-.12,.12):B(x,.119,0,.06,.22,.23,m)
            for y in (.04,.2):B(0,y,0,.29,.05,.22,steel)
        else:
            for k in range(3):B(0,.033+k*.06,0,.314,.055,.22,m)
            for x in (-.1,.1):B(x,.093,0,.023,.186,.23,dark)
        out.append(p.build("item_"+name,.033,rays=4))
    return out
