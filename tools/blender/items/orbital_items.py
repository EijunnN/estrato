from kit import Part, at, box, cyl, mat, sphere
from math import tau
from physics_items import steel, gold, ceramic

def build_all():
    colors = dict(platinum="#cee9ff",osmium="#799bdf",void_crystal="#bd95ff",space_ice="#74eaff",
                  dark_shard="#df79ff",orbital_alloy="#ffc479",void_matrix="#82ffde",gravity_lens="#93c5ff",
                  singular_sensor="#ffc878",dark_core="#bc85ff")
    result=[]
    for i,(name,color) in enumerate(colors.items()):
        p = Part()
        skin=mat(color,glow=.18 if i<2 else 1.1,metal=.5)
        if i<5:
            for j in range(3+i%3):
                p.add(cyl(.074,.025,.31-j*.032,at(ry=j*tau/(3+i%3)) @ at(0,.16,.066,rx=.37),segs=i+4,bevel=0),skin)
            p.add(cyl(.14,.13,.09,at(0,.05,0),segs=6),steel)
        else:
            p.add(sphere(.125,at(0,.17,0),u=12,v=8),skin)
            for j in range(i-2):
                p.add(box(.046,.3,.047,at(ry=tau*j/(i-2)) @ at(0,.17,.125),bevel=.006),gold if i%2 else ceramic)
            for y in (.034,.31):
                p.add(cyl(.148,.148,.055,at(0,y,0),segs=i),steel)
                p.add(cyl(.112,.112,.069,at(0,y,0),segs=i),skin)
        result.append(p.build("item_"+name,.035,rays=8))
    return result
