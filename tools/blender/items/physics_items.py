"""Research cargo: cut crystal, gas bottles, coil and magnetic containment cages."""
from kit import Part, at, box, cyl, mat, sphere
from math import tau

steel = mat("#617384", rough=.32, metal=.87)
ceramic = mat("#dedee6", rough=.35)
gold = mat("#efae42", metal=.74)
colors = dict(fusion_cell="#ffac39", antimatter="#f16aff",iridium="#c490ff", helium3="#95e6ff", coolant="#2bdbff", superconductor="#ee9438",
              exotic="#a844ff", stable_matter="#7549ff", quantum_core="#40ffe0")


def item(name, tint):
    p = Part()
    glow = mat(tint, glow=1.35)
    if name == "iridium":
        for i in range(3):
            p.add(cyl(.075,.018,.29-i*.045,at(ry=i*tau/3) @ at(0,.15,.058,rx=.27),segs=5,bevel=0),glow)
        p.add(cyl(.13,.15,.075,at(0,.04,0),segs=6),steel)
    elif name in ("helium3","coolant","superconductor"):
        n = 2 if name=="helium3" else 1
        for i in range(n):
            x = (i-.5)*.16 if n==2 else 0
            radius = .072 if n==2 else .12
            p.add(cyl(radius,radius,.27,at(x,.145,0),segs=10),glow)
            for y in (.026,.252,.305):
                p.add(cyl(radius*1.1,radius*1.1,.04,at(x,y,0),segs=10),steel if y<.29 else ceramic)
            if name=="superconductor":
                for j in range(6):
                    p.add(cyl(.133,.133,.019,at(0,.06+j*.03,0),segs=12),gold)
            else:
                p.add(cyl(radius*.65,radius*.65,.05,at(x,.35,0),segs=8),gold)
    else:
        p.add(sphere(.115,at(0,.16,0),u=10,v=6),glow)
        for y in (.025,.295):
            p.add(cyl(.145,.145,.05,at(0,y,0),segs=8),steel)
            p.add(cyl(.09,.09,.055,at(0,y+.004,0),segs=8),glow)
        count = {"fusion_cell":5,"antimatter":8,"exotic":3,"stable_matter":4,"quantum_core":6}[name]
        for j in range(count):
            p.add(box(.037,.26,.036,at(ry=j*tau/count) @ at(0,.16,.124),bevel=.004,segs=1),gold if count==6 else ceramic)
    return p.build("item_"+name,.035,rays=8)


def build_all():
    return [item(k,v) for k,v in colors.items()]
