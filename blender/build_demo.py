"""Rebuild the fictional courtyard example using the v15 generators. Units are metres."""
import math
import random
from pathlib import Path
import sys

import bpy
from mathutils import Vector

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
import buildings as b
from campus_materials import build_campus_materials
from campus_props import build_prop_library
from mesh import link_instance, _torus_ring
from qa import _floating_subpart_check

# name, style, centre X and Y, width and depth, storeys, roof treatment
BLOCKS = [
    ("Hall", "hero_admin", 0, 66, 72, 22, 4, "flat"),
    ("Gallery_W", "gallery", -52, 21, 17, 66, 5, "flat_solar"),
    ("Gallery_E", "gallery", 52, 21, 17, 66, 5, "flat_solar"),
    ("Lab_W", "modern_light", -98, 71, 54, 19, 5, "flat_pergola"),
    ("Lab_E", "modern_light", 98, 71, 54, 19, 5, "flat_pergola"),
    ("Dorm_N", "court_dorm", -100, 42, 54, 14, 5, "pitched_slate"),
    ("Dorm_S", "court_dorm", -100, 6, 54, 14, 5, "pitched_slate"),
    ("Studio", "classic_cream", 96, 42, 44, 16, 3, "pitched_slate"),
    ("Arcade", "shops", 96, 5, 44, 14, 2, "flat"),
    ("Arts_W", "classic_brick", -87, -49, 64, 18, 3, "pitched_slate"),
    ("Arts_E", "classic_brick", 87, -49, 64, 18, 3, "pitched_slate"),
    ("Pavilion_W", "court_pavilion", -46, -91, 14, 12, 1, "pitched_slate"),
    ("Pavilion_E", "court_pavilion", 46, -91, 14, 12, 1, "pitched_slate"),
    ("Stacks_W", "modern_grey_panel", -54, 106, 74, 16, 5, "flat_solar"),
    ("Stacks_E", "modern_grey_panel", 54, 106, 74, 16, 5, "flat_solar"),
]


def make():
    if not bpy.app.background:
        raise RuntimeError("Use a new background process, never the current desktop scene.")
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.name = "Courtyard"
    scene.render.threads_mode = "FIXED"
    scene.render.threads = 8
    mats = build_campus_materials()
    b.add_materials(mats)
    props = build_prop_library(mats)
    rng = random.Random(1119)

    def group(name):
        col = bpy.data.collections.new(name)
        scene.collection.children.link(col)
        return col

    structures, site, garden = map(group, ("Architecture", "Grounds", "Planting"))
    for i,(name,style,x,y,w,d,n,roof) in enumerate(BLOCKS):
        for other,_,a,c,u,v,*_ in BLOCKS[:i]:
            if abs(x-a)<(w+u)/2 and abs(y-c)<(d+v)/2:
                raise ValueError(f"Check footprints of {name} and {other}")
        spec = dict(id=name, style=style, cx=x, cy=y, w=w, d=d, floors=n, floor_h=3.6,
                    roof=roof)
        if style.startswith("court_"):
            b.courtyard_dorm(spec, structures, mats)
        elif style=="gallery":
            b.corridor16(spec, structures, mats, site, props)
        elif style=="shops":
            b.shops(spec, structures, mats)
        else:
            b.classroom(spec, structures, mats, site, props, [])

    def slab(p,material,x,y,w,d,top):
        p.box(material,x,y,top/2-.1,w,d,top+.2)

    p=b.Part(mats)
    slab(p,"lawn_park",0,0,296,280,0)
    for y in (-112,-25,89):
        slab(p,"road_asphalt",0,y,282,8,.048)
        for x in range(-136,137,8):
            p.box("line_white",x,y,.05,4,.135,.008)
    for x in (-137,-67,67,137):
        slab(p,"road_asphalt",x,-11.5,7,193,.045)
    for x in (-36,36):
        slab(p,"road_path",x,18,5,74,.064)
        slab(p,"road_path",x,-71,4,74,.064)
    for y in (-19,51,-32):
        slab(p,"road_path",0,y,126,4,.067)
    for x in (-96,96):
        slab(p,"plaza_sand",x,23,54,19,.079)
    slab(p,"plaza_stone",0,-70,15,76,.08)
    slab(p,"plaza_stone",0,17,21,76,.08)
    for y in (-112,-25):
        for x in range(-7,8,2):
            p.box("line_white",x,y,.054,1.05,7,.013)
    p.finish("YARD_Promenade", site)
    p=b.Part(mats)
    for x in (-23,23):
        slab(p,"lawn_grass",x,-70,19,67,.032)
    p.finish("FIELD_South_Pasture", site)

    # Recessed doors, a shaded entrance and a thin bronze edge along the canopy.
    p=b.Part(mats)
    for k in range(4):
        slab(p,"granite_base",0,51.9+k*.36,15.6-.58*k,6.2-.72*k,.175+.125*k)
    for x in (-6.1,-3.1,3.1,6.1):
        p.box("limestone",x,51.7,2.59,.48,.52,4.46)
    p.box("dark_frame",0,54.73,2.5,13.3,.69,4.82)
    for i in range(10):
        x=(i-4.5)*1.265
        p.box("glass_pale" if 2<i<7 else "glass_cool",x,54.35,2.37,1.21,.13,3.67)
        p.box("gate_gold",x,54.26,1.54,.037,.12,.66)
    p.box("porcelain",0,52.65,4.93,16.3,5.16,.56)
    p.box("gate_gold",0,50.056,4.88,16.36,.13,.16)
    p.finish("Porch",site)
    for x in (76,116):
        for y in (16,23,30):
            link_instance("TREE_Plaza",props["tree_ginkgo"],garden,(x,y,.05))
            link_instance("BENCH_Plaza",props["bench"],site,(x+2 if x<100 else x-2,y,.079),90)
    # Three offset hoops above a reflecting pool. Geometry contains no text or logos.
    p=b.Part(mats)
    for radius,top,mat in [(19,.104,"plaza_stone"),(14,.22,"limestone"),
                           (12,.39,"granite_base"),(11.5,.407,"water"),(3,.77,"limestone")]:
        p.pole(mat,(0,0,-.09),(0,0,top),radius,n=64)
    for k in range(3):
        _torus_ring(p.bm,Vector((0,0,5.3)),4.65,.205,
                    p.mi("gate_gold" if k==0 else "sculpture_silver"),
                    rot_z=k*math.pi/3,seg_maj=64,seg_min=10)
    p.finish("Orbit_Pool",site,(0,15,0))
    p=b.Part(mats)
    for side in (-1,1):
        for i in range(4):
            p.box("redbrick",side*(8.35+1.03*i),0,3.4,.76,3.5,7.06)
        p.box("dark_frame",side*10,0,7.24,5.4,3.8,.66)
        p.box("granite_base",side*10,0,.36,4.92,3.97,.93)
    p.box("porcelain",0,0,7.92,29,4.28,.74)
    for x in range(-14,15):
        p.box("mahogany",x,0,8.42,.22,5,.36)
    p.finish("Gate_Arcade", site,(0,-101,0))
    for x in (-128,-73,-41,41,73,128):
        for y in range(-99,-60,9):
            if abs(x)!=41 or y>-81:
                plant=props[rng.choice(["tree_camphor_a","tree_camphor_b","tree_ginkgo"])]
                link_instance("TREE_Walk",plant,garden,(x,y,0),rng.randrange(360))
    for side in (-1,1):
        for row in (0,1,2,3):
            x=side*(11.4+row*10)
            for y in range(-94,-36,9):
                if row==0:
                    link_instance("TREE_Avenue",props["tree_metasequoia"],garden,(x,y,0))
                    if y%2==0:
                        link_instance("LAMP_Path",props["streetlamp"],site,(side*8.3,y,0))
        for i in range(9):
            y=-13+7.3*i
            for x in (30.6,40.4):
                scale=rng.uniform(.82,1.16)
                link_instance("TREE_Court",props[rng.choice(["tree_camphor_b","tree_ginkgo"])],
                              garden,(x*side,y,0),rng.randrange(360),(scale,scale,scale))
            if i%2==0:
                link_instance("BENCH_Court",props["bench"],site,(side*32.8,y,0),side*90)
        for x in range(18,136,8):
            for y in (-128,125):
                link_instance("TREE_Belt",props["tree_camphor_a"],garden,(x*side,y,0),rng.randrange(360))
        for i in range(19):
            link_instance("TREE_Edge",props["tree_camphor_b"],garden,(side*144,-88+i*10,0),rng.randrange(360))
    bpy.context.view_layer.update()
    for obj in [*structures.objects,scene.objects["Gate_Arcade"],scene.objects["Orbit_Pool"],scene.objects["Porch"]]:
        issues=_floating_subpart_check(obj,tol=.015)
        if issues:
            raise ValueError(f"Check support of {obj.name}: {issues[:3]}")
    out=HERE.parent/"build"/"campus.blend"
    out.parent.mkdir(exist_ok=True)
    bpy.ops.wm.save_as_mainfile(filepath=str(out),compress=True)
    print(f"Saved {len(BLOCKS)} buildings, {len(garden.objects)} trees.")


if __name__=="__main__":
    make()
