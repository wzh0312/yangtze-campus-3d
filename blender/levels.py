"""Checks that operate on measured faces, independently of the labels stored on each object."""
from __future__ import annotations




def levels(spec,faces):
    """Count actual repeated geometry."""
    style=spec.get("style")
    def count(materials,dmin,dmax,zmax=200,area=.32):
        values=sorted((a+b)*.5 for m in materials for a,b,s,n in faces.get(m,())
                      if dmin<=b-a<=dmax and s>=area and abs(n)<.01 and b<zmax)
        centers=[]
        for c in values:
            if not centers or c-centers[-1]>.44:
                centers.append(round(c,3))
        return centers
    offset=0
    if style in ("modern_terracotta","gallery"):
        method="下部窗带及上部层间梁"
        bands=count(["Window_Glass"],2.11,2.15)+count(["Wall_ModernTerracotta"],1.07,1.09,area=2)[1:]
    elif style=="aerial_link":
        method="二层连廊底板及顶板，首层架空"
        bands=count(["porcelain"],.49,.51)
    elif style=="open_shelter":
        method="单层棚屋面"
        bands=count(["porcelain"],.24,.26)
    elif style in ("court_dorm","court_pavilion"):
        method="端墙实窗"
        bands=count(["glass_cool"],1.50,2.07)
    elif style=="hero_admin":
        method="主翼窗带，凸塔单列"
        bands=count(["Window_Glass"],1.98,2.03)
    else:
        method="各层窗带"
        bands=count(["Window_Glass"],1.25,2.35)
    return {"method":method,"marks_m":bands,"count":len(bands)+offset}
