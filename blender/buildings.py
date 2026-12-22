from __future__ import annotations

import math
import bmesh
import bpy
from mathutils import Matrix, Vector

import mesh as v13
from mesh import _assign_mat, link_instance, build_rect_spec
from campus_materials import _new_pbr_mat

def add_materials(m):
    # The stone end walls use low-contrast material, continuous scale and real reveals.
    # Pure BSDFs here keep the new details equally readable in Cycles and glTF.
    for key, color, rough, metal in [
        ("limestone", (.65,.585,.51),.73,.02),("porcelain",(.82,.81,.755),.55,.03),
        ("granite_base",(.415,.36,.32),.68,.02),("moulding",(.275,.24,.215),.72,.02),
        ("dark_lintel",(.052,.05,.048),.6,.12),("dark_frame",(.035,.047,.054),.42,.34),
        ("glass_pale",(.30,.42,.45),.26,.27),("glass_cool",(.115,.19,.215),.19,.31),
        ("glass_shade",(.048,.084,.114),.22,.32),("shadow",(.037,.031,.028),.88,.0),
        ("olive_glass",(.18,.244,.20),.29,.23),("sandstone",(.59,.48,.365),.73,.015),
        ("dorm_brick",(.385,.142,.09),.82,.0),("brick_shade",(.245,.088,.064),.84,.0),
        ("condenser",(.53,.55,.545),.51,.22),("dorm_roof",(.227,.24,.267),.69,.09),
        ("roof_rib",(.315,.333,.35),.67,.14),("mahogany",(.26,.071,.038),.73,.015),
        ("humanities_south",(.357,.186,.129),.76,.015),("canopy_rose",(.276,.136,.108),.81,.01),
        ("redbrick",(.525,.135,.069),.76,.015),("ochre",(.55,.339,.116),.69,.02),
        ("shop_red",(.48,.035,.022),.61,.04),("shop_green",(.043,.24,.065),.54,.04),
        ("shop_yellow",(.75,.4,.055),.60,.05),("blue_sign",(.02,.106,.41),.52,.04),
        ("statue_patina",(.13,.187,.202),.47,.48),("statue_dark",(.053,.083,.093),.58,.5),
        ("statue_face",(.205,.273,.28),.46,.44),("statue_lapel",(.158,.223,.235),.43,.49),
        ("warm_stone",(.32,.177,.127),.46,.09),("light_steel",(.59,.61,.62),.33,.41),
        ("aged_stone",(.286,.262,.235),.87,.0),("soil_loam",(.246,.176,.108),.94,.0),
        ("soil_plot",(.227,.18,.122),.94,.0),("furrow",(.181,.145,.106),.95,.0),
        ("field_olive",(.134,.181,.076),.95,.0),("lawn_dry",(.21,.221,.094),.95,.0),("hedge_dark",(.062,.136,.041),.85,.02)]:
        m[key]=_new_pbr_mat("MAT_V15_"+key, color, roughness=rough, metallic=metal)
    m["inscription"]=_new_pbr_mat("MAT_V15_WarmGold",(.88,.59,.146),.33,.43,
                                   emission=((.79,.4,.064),.11))


def evenly(length, count, margin=0):
    step=(length-2*margin)/count
    return [(-length/2+margin+step*(i+.5)) for i in range(count)]


class Part:
    """A single local mesh with material slots allocated in use order."""
    def __init__(self, mats):
        self.mats=mats
        self.names=[]
        self.bm=bmesh.new()

    def mi(self,name):
        if name not in self.names:
            if name not in self.mats:
                raise KeyError(name)
            self.names.append(name)
        return self.names.index(name)

    def box(self, key,x,y,z,w,d,h,**rot):
        if min(w,d,h)<=0:
            raise ValueError(f"无效截面 {key} {w,d,h}")
        v13._box(self.bm,x,y,z,w,d,h,self.mi(key),**rot)

    def pole(self,key,a,b,r,rr=None,n=10):
        v13._cyl_strut(self.bm,Vector(a),Vector(b),r,r if rr is None else rr,self.mi(key),segs=n)

    def beam(self,key,a,b,w,d):
        v13._strut(self.bm,Vector(a),Vector(b),w,d,self.mi(key))

    def poly(self,key,points,lo,hi):
        v13._extrude_loop_solid(self.bm,points,lo,hi,self.mi(key))

    def shape(self,key,points,faces,smooth=False):
        vertices=[self.bm.verts.new(p) for p in points]
        mi=self.mi(key)
        for face in faces:
            f=self.bm.faces.new([vertices[j] for j in face])
            f.material_index=mi
            f.smooth=smooth

    def ellipsoid(self,key,loc,dims,rot=(0,0,0),sub=2):
        m=(Matrix.Translation(loc) @ Matrix.Rotation(rot[2],4,"Z") @ Matrix.Rotation(rot[1],4,"Y")
           @ Matrix.Rotation(rot[0],4,"X") @ Matrix.Diagonal((*dims,1)))
        v=bmesh.ops.create_icosphere(self.bm,subdivisions=sub,radius=1,matrix=m)["verts"]
        _assign_mat(v,self.mi(key))
        for vt in v:
            for f in vt.link_faces:
                f.smooth=True

    def finish(self,name,col,xyz=(0,0,0),angle=0):
        return v13._finalize_obj(self.bm,name,[self.mats[n] for n in self.names],col,loc=xyz,rot_z_deg=angle)

    def building(self,spec,col):
        x,y,w,d,ang=build_rect_spec(spec)
        return self.finish(spec["id"],col,(x,y,0),ang)


def roof(p,x,y,w,d,z,key="roof_flat",trim="limestone",h=.67):
    p.box(key,x,y,z+.075,w-.36,d-.36,.19)
    for s in (-1,1):
        p.box(trim,x,y+s*(d/2-.115),z+h/2,w,.23,h)
        p.box(trim,x+s*(w/2-.115),y,z+h/2,.23,d-.46,h)
        p.box("moulding",x,y+s*(d/2-.11),z+h+.03,w+.055,.285,.07)
        p.box("moulding",x+s*(w/2-.11),y,z+h+.03,.285,d-.48,.07)


def rail(p,a,b,z,h=.95,key="dark_frame",depth=.055,pitch=1.6):
    length=math.dist(a,b)
    for t in (h*.42,h):
        p.beam(key,(*a,z+t),(*b,z+t),depth,depth)
    count=math.ceil(length/pitch)
    for j in range(count+1):
        x,y=[first+(last-first)*j/count for first,last in zip(a,b)]
        p.box(key,x,y,z+h/2,depth,depth,h+.04)


def hip(p,w,d,z,rise):
    hw,hd=w/2,d/2
    ridge=max(.15,abs(w-d)*.5+min(w,d)*.085)
    pts=[(-hw,-hd,z),(hw,-hd,z),(hw,hd,z),(-hw,hd,z)]
    if w>=d:
        pts.extend([(-ridge,0,z+rise),(ridge,0,z+rise)])
        faces=[(0,1,5,4),(2,3,4,5),(0,4,3),(1,2,5)]
        ix=[4,5,5,4]
    else:
        pts.extend([(0,-ridge,z+rise),(0,ridge,z+rise)])
        faces=[(3,0,4,5),(1,2,5,4),(0,1,4),(3,5,2)]
        ix=[4,4,5,5]
    p.shape("dorm_roof",pts,faces+[(3,2,1,0)])
    for a,b in [*enumerate(ix),(4,5)]:
        p.beam("roof_rib",pts[a],pts[b],.15,.14)


def courtyard_dorm(s,col,mats):
    x,y,w,d,_=build_rect_spec(s)
    p=Part(mats)
    long_x=w>=d
    length,depth=(w,d) if long_x else (d,w)
    fh=s["floor_h"]
    h=fh*s["floors"]
    def block(k,u,v,z,a,b,c):
        if long_x:
            p.box(k,u,v,z,a,b,c)
        else:
            p.box(k,-v,u,z,b,a,c)
    if s["style"]=="court_pavilion":
        p.box("dorm_brick",0,0,1.58,w-.73,d-.73,3.52)
        for side in (-1,1):
            p.box("glass_cool",0,side*(d/2-.36),1.72,w-2,.10,2.05)
            p.box("glass_cool",side*(w/2-.36),0,1.72,.10,d-2,2.05)
        p.box("sandstone",0,0,3.31,w,d,.41)
        hip(p,w+.12,d+.12,3.49,2.38)
        return p.building(s,col)
    # End-wall stone is a single continuous plinth. No duplicate overlay or repeated UV tile.
    block("granite_base",0,0,.225,length-.145,depth-.12,.88)
    block("dorm_brick",0,0,(h+.62)*.5,length-.55,depth-3.36,h-.62)
    for side in (-1,1):
        block("dorm_brick",side*(length/2-.62),0,h/2+.19,1.1,depth-.22,h-.52)
        block("sandstone",side*(length/2-.47),-depth*.25,h/2+.24,1,2.2,h-.43)
        for i in range(s["floors"]):
            block("glass_cool",side*(length/2-.05),depth*.17,fh*(i+.56),.12,1.51,1.58)
            block("sandstone",side*(length/2-.024),depth*.17,fh*(i+.56)-.82,.14,1.68,.095)
    count=max(2,round((length-2)/6.45))
    step=(length-2)/count
    for side in (-1,1):
        for j in range(count+1):
            u=-length/2+1+step*j
            block("sandstone",u,side*(depth/2-.74),h/2,.228,1.35,h)
        for floor in range(s["floors"]):
            z=floor*fh
            block("porcelain",0,side*(depth/2-.85),z+.148,length,1.82,.305)
            block("limestone",0,side*(depth/2-.085),z+1.306,length,.22,.176)
            for j in range(count):
                u=-length/2+1+step*(j+.5)
                block("glass_shade",u,side*(depth/2-1.67),z+1.54,step-.3,.16,2.43)
                block("dorm_brick",u,side*(depth/2-.61),z+1.36,step*.45,1.16,2.72)
                for ds in (-1,1):
                    block("glass_pale",u+ds*step*.112,side*(depth/2-.055),z+1.965,step*.17,.16,.55)
                    block("dark_frame",u+ds*step*.112,side*(depth/2-.09),z+1.965,step*.19,.14,.68)
                    # Paired AC enclosures are a defining feature of the photographed elevation.
                    if (j+floor+int(side))%5!=0:
                        tu=u+ds*step*.30
                        block("condenser",tu,side*(depth/2-.42),z+.592,.76,.64,.59)
                        block("moulding",tu+.08,side*(depth/2-.109),z+.59,.43,.055,.43)
            if floor==0:
                for k in range(4):
                    block("light_steel",0,side*(depth/2-.11),1.72+.34*k,length-.18,.09,.048)
    block("sandstone",0,0,h-.14,length+.07,depth+.07,.93)
    hip(p,w+.25,d+.25,h+.32,min(3.45,min(w,d)*.215))
    return p.building(s,col)


def shops(s,col,mats):
    x,y,w,d,_=build_rect_spec(s)
    p=Part(mats)
    frontage=s.get("frontage","north")
    h=s["floors"]*s["floor_h"]
    fy=d/2
    # Local U points to the observer's right; the three rows face their own courtyard.
    def block(k,u,v,z,a,b,c):
        if frontage=="north":
            p.box(k,-u,v,z,a,b,c)
        elif frontage=="east":
            p.box(k,v,u,z,b,a,c)
        else:
            p.box(k,-v,-u,z,b,a,c)
    length,depth=(w,d) if frontage=="north" else (d,w)
    v0=depth/2
    block("ochre",0,-.38,h/2-.15,length,depth-.76,h+.3)
    block("glass_shade",0,v0-.79,1.58,length-.85,.43,3.25)
    block("dark_frame",0,v0-.519,2.56,length-.58,.13,.116)
    block("limestone",0,v0-.342,.087,length-.14,.75,.2)
    block("dark_lintel",0,v0-.30,3.38,length-.06,1.36,.65)
    count=round(length/4.96)
    for u in evenly(length,count,.45):
        block("moulding",u-length/count*.43,v0-.44,1.55,.31,.69,3.35)
        block("light_steel",u,v0-.55,1.47,.082,.108,2.91)
        # The awning rail, doors, upper transom and double pull handles are visible.
        block("glass_cool",u,v0-.541,2.8,length/count-.56,.074,.337)
        for sign in (-1,1):
            block("dark_frame",u+sign*.98,v0-.523,1.34,.085,.129,2.56)
            block("light_steel",u+sign*.166,v0-.509,1.13,.05,.164,.452)
        block("dark_frame",u,v0-.202,3.09,length/count-.274,1.13,.107)
        for j in range(1,s["floors"]):
            z=3.75*j+1.79
            block("glass_cool",u,v0-.76,z,2.46,.15,1.98)
            block("dark_frame",u,v0-.67,z,.084,.12,2.04)
            block("dark_frame",u,v0-.67,z+.47,2.53,.12,.087)
            block("glass_cool",u,-v0,z,2.28,.094,1.92)
    for side in (-1,1):
        for j in range(s["floors"]):
            block("window_glass",side*(length/2-.018),-.48,1.9+j*3.75,.115,depth-3,1.76)
    roof(p,0,-.04,w-.06,d-.06,h,"roof_flat","dark_lintel",.41)
    return p.building(s,col)


def aerial_link(s,col,mats):
    x,y,w,d,_=build_rect_spec(s)
    p=Part(mats)
    for side in (-1,1):
        for v in (-d/2+.38,d/2-.38):
            p.box("granite_base",side*(w/2-.47),v,2.12,.68,.70,4.65)
        p.box("porcelain",0,0,4.2 if side<0 else 7.51,w,d,.5)
        p.box("dark_frame",side*(w/2-.31),0,5.84,.18,d,2.97)
        for v in evenly(d, max(3,round(d/2.4)),.2):
            p.box("glass_cool",side*(w/2-.22),v,5.76,.116,2.06,2.53)
    p.box("roof_flat",0,0,7.79,w-.27,d-.21,.12)
    return p.building(s,col)


def shelter(s,col,mats):
    x,y,w,d,_=build_rect_spec(s)
    p=Part(mats)
    for side in (-1,1):
        for v in evenly(d,3,.12):
            p.box("light_steel",side*(w/2-.35),v,1.48,.16,.16,3.15)
    p.box("porcelain",0,0,3.11,w,d,.25)
    return p.building(s,col)


def classroom(s,col,mats,prop_col,props,others):
    """Keep inherited height/roof data. Separate stone, windows, reveals and roof planes."""
    cx,cy,w,d,angle=build_rect_spec(s)
    p=Part(mats)
    st=s["style"]
    nf=s["floors"]
    fh=s.get("floor_h",3.15 if st=="modern_dorm" else 3.45)
    h=nf*fh
    wall="wall_"+st if "wall_"+st in mats else "wall_classic_cream"
    if st=="hero_admin":
        wall="wall_hero_cream"
    if st=="beige_gallery":
        wall="wall_main_beige"
    style=s["roof"]
    old_dorm=st=="classic_dorm"
    housing=st=="modern_dorm" or old_dorm
    longx=w>=d
    L,D=(w,d) if longx else (d,w)
    def block(k,u,v,z,a,b,c):
        if longx:
            p.box(k,u,v,z,a,b,c)
        else:
            p.box(k,-v,u,z,b,a,c)
    p.box("granite_base",0,0,.24,w,d,.96)
    p.box(wall,0,0,(h+.69)/2,w-.26,d-.26,h-.69)
    # Narrow plaster recesses break up long glass bands without applying detail to blind ends.
    count=max(2,round((L-1)/ (3.8 if housing else 4.6)))
    step=(L-1.2)/count
    for side in (-1,1):
        for floor in range(nf):
            z=fh*(floor+.55)
            block("window_glass",0,side*(D/2-.14),z,L-1.04,.11,min(2.01,fh*.59))
            block("limestone",0,side*(D/2-.08),z-fh*.283,L-.15,.25,.128)
            end_span=max(1.28,min(D*.6,D-2.80))
            if D>16 or (old_dorm and D>9):
                block("window_glass",side*(L/2-.13),0,z,.13,end_span,fh*.51)
            if floor>0 and st=="modern_dorm" and L>23:
                block("porcelain",0,side*(D/2+.01),z-fh*.42,L-.24,.31,.24)
            if old_dorm and floor>0:
                # cream colour, enclosed shallow balconies with thin horizontal grilles.
                block("limestone",0,side*(D/2-.052),z-1.16,L-.51,.305,.55)
                for i in range(3):
                    block("dark_lintel",0,side*(D/2+.048),z-.52+i*.50,L-.64,.047,.038)
        for j in range(count+1):
            u=-L/2+.6+j*step
            width=.65 if j in (0,count) else (1.13 if not housing else .83)
            block(wall,u,side*(D/2-.102),h*.50,width,.28,h)
            if old_dorm and j<count and j%2==0:
                block("moulding",u+step/2,side*(D/2+.012),h*.5,.084,.145,h-.35)
        if D>16:
            for v in evenly(min(D*.64,D-2.4),max(2,round(D/8))):
                block(wall,side*(L/2-.06),v,h/2,.20,.65,h)
        for t in (-1,1):
            block(wall,t*(L/2-.47),side*(D/2-.4),h/2,.87,.87,h)
    p.box(wall,0,0,h-.19,w+.08,d+.08,.56)
    if style=="pitched_slate":
        hip(p,w+.19,d+.19,h+.06,min(3.6,min(w,d)*.17))
    else:
        roof_key={"flat_terracotta":"roof_terracotta","flat_blue":"roof_blue"}.get(style,"roof_flat")
        roof(p,0,0,w,d,h+.076,roof_key,wall,.49 if nf==1 else .78)
        if style=="flat_pergola":
            for v in (-d*.37,0,d*.37):
                for u in (-w*.32,w*.32):
                    p.box("porcelain",u,v,h+1.52,.44,.44,2.82)
                p.box("porcelain",0,v,h+2.87,w*.72,.41,.32)
            for u in evenly(w*.65,6):
                p.box("porcelain",u,0,h+3.092,.31,d*.81,.23)
        if style=="flat_solar":
            n_x=max(1,int((w-4)/9.5))
            n_y=max(1,int((d-4)/5.8))
            for ix in range(n_x):
                for iy in range(n_y):
                    x=(ix-.5*(n_x-1))*9.5
                    y=(iy-.5*(n_y-1))*5.8
                    link_instance(f'{s["id"]}_Solar_{1+ix*n_y+iy:03d}',props["solar_rack"],prop_col,(cx+x,cy+y,h+.296),rot_z_deg=angle)
        if style=="flat" and w*d>640 and st!="hero_admin":
            p.box(wall,w*.22,0,h+1.46,min(7.9,w*.20),min(6.2,d*.35),2.63)
            p.box("trim_concrete",w*.22,0,h+2.81,min(8.2,w*.20+.3),min(6.5,d*.35+.30),.16)
        if s.get("glazed_stairs"):
            for side in (-1,1):
                p.box("glass_green_stair",w*.244,side*d*.491,h*.51,4.8,1.16,h-.45)
    if st=="hero_admin":
        tx=-w*.34
        top=6*fh
        p.box("wall_hero_cream",tx,0,(top+h)/2,15.5,d-.67,top-h+.22)
        for side in (-1,1):
            for tier in range(6):
                p.box("window_glass",tx,side*(d/2-.103),tier*fh+fh*.54,13.26,.60,1.95)
            for sx in (-4.8,4.8):
                p.box("limestone",tx+sx,side*4.8,top+2.4,.79,.79,4.92)
        p.box("limestone",tx,0,top+4.96,11.4,11.4,.65)
        for sl in (-3,-1,1,3):
            p.box("limestone",tx+sl,0,top+4.55,.28,10.6,.37)
    return p.building(s,col)


def corridor16(s,col,mats,prop_col,props):
    cx,cy,w,d,_=build_rect_spec(s)
    p=Part(mats)
    fx=s.get("floor_h",3.8)
    if s["floors"]!=5:
        raise ValueError("开廊楼需要两层基座和三层开廊")
    h=s["floors"]*fx
    along=w>=d
    L,D=(w,d) if along else (d,w)
    def block(k,u,v,z,a,b,c):
        if along:
            p.box(k,u,v,z,a,b,c)
        else:
            p.box(k,-v,u,z,b,a,c)
    block("limestone",0,0,fx/2-.13,L-.25,D-.25,fx+.26)
    block("wall_modern_grey_panel",0,0,1.5*fx,L-.18,D-.18,fx)
    block("glass_shade",0,0,3.5*fx,L-1.65,D-2.88,3*fx)
    for j in range(2,6):
        block("wall_modern_terracotta",0,0,j*fx-.38,L,D,1.08)
    bay_count=max(2,round(L/6.8))
    for j in range(bay_count+1):
        u=(L-.85)*(j/bay_count-.5)
        block("wall_modern_terracotta",u,0,3.5*fx,.85,D+.04,3*fx)
    for side in (-1,1):
        for j in (0,1):
            block("window_glass",0,side*(D/2-.13),fx*(j+.53),L-1.35,.12,2.13)
        for j in range(bay_count+1):
            u=(L-.74)*(j/bay_count-.5)
            block("limestone" if j%3==0 else "porcelain",u,side*(D/2-.144),fx,.49,.32,2*fx)
        for j in (2,3,4):
            for dz in (.73,1.19):
                block("dark_frame",0,side*(D/2-.19),fx*j+dz,L-.30,.067,.083)
            for u in evenly(L,bay_count*3,.115):
                block("light_steel",u,side*(D/2-.19),fx*j+.69,.055,.057,1.09)
        block("wall_modern_terracotta",side*(L/2-.395),0,3.5*fx,.82,D,3*fx)
        block("glass_shade",side*(L/2-.011),D*.1,3.5*fx,.112,1.72,fx*2.47)
        for k in (3,4):
            block("limestone",side*(L/2+.026),D*.1,k*fx,.113,1.78,.59)
    roof(p,0,0,w,d,h+.13,"roof_flat","wall_modern_terracotta",.95)
    nx=max(1,int((w-4)/9.5))
    ny=max(1,int((d-4)/5.8))
    for ix in range(nx):
        for iy in range(ny):
            link_instance(f'{s["id"]}_Solar_{1+ix*ny+iy:03d}',props["solar_rack"],prop_col,
                          (cx+(ix-.5*(nx-1))*9.5,cy+(iy-.5*(ny-1))*5.8,h+.35))
    return p.building(s,col)
