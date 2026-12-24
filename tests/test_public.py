import ast
import io
import json
import struct
import subprocess
import sys
import unittest
from pathlib import Path

from PIL import Image, ImageStat

ROOT=Path(__file__).resolve().parents[1]
SITE=ROOT/"web_explorer"
sys.path.insert(0,str(ROOT/"blender"))
import levels


def read_glb(file):
    data=file.read_bytes()
    magic,version,size,jslen,kind=struct.unpack_from("<4sIII4s",data)
    if (magic,version,size,kind)!=(b"glTF",2,len(data),b"JSON"):
        raise ValueError("Invalid GLB header")
    start=20+jslen
    length,kind=struct.unpack_from("<I4s",data,start)
    if kind!=b"BIN\0" or len(data)!=start+8+length:
        raise ValueError("Missing or incomplete binary chunk")
    return json.loads(data[20:start]),data[start+8:]


class Release(unittest.TestCase):
    def test_images(self):
        g,data=read_glb(SITE/"assets/courtyard.glb")
        self.assertEqual(len(g["buffers"]),1)
        self.assertNotIn("uri",g["buffers"][0])
        self.assertGreaterEqual(len(g["images"]),48)
        for im in g["images"]:
            self.assertNotIn("uri",im)
            self.assertRegex(im["name"],r"^TEX_")
            self.assertNotRegex(im["name"].lower(),r"satellite|google|amap|ortho|basemap")
            v=g["bufferViews"][im["bufferView"]]
            offset=v.get("byteOffset",0)
            with Image.open(io.BytesIO(data[offset:offset+v["byteLength"]])) as photo:
                self.assertFalse(photo.getexif())
                self.assertGreater(sum(ImageStat.Stat(photo.convert("RGB")).mean),3,im["name"])

    def test_demo(self):
        g,_=read_glb(SITE/"assets/courtyard.glb")
        tree=ast.parse((ROOT/"blender/build_demo.py").read_text("utf-8"))
        blocks=next(ast.literal_eval(n.value) for n in tree.body if isinstance(n,ast.Assign)
                    and getattr(n.targets[0],"id","")=="BLOCKS")
        names=[n.get("name") for n in g["nodes"] if "mesh" in n]
        self.assertEqual(len(blocks),15)
        for obj in [b[0] for b in blocks]+["Porch","Gate_Arcade","Orbit_Pool","FIELD_South_Pasture"]:
            self.assertEqual(names.count(obj),1,obj)
        self.assertEqual(sum(n.startswith("TREE_") for n in names),178)
        self.assertNotIn("LANDMARK_MainTeachingTower_16F",names)
        self.assertNotIn("LANDMARK_Sculpture_WengWenbo",names)

    def test_levels_are_measured(self):
        rows=[(i*3.6,i*3.6+1.9,11,0) for i in range(5)]
        spec=dict(style="classic_cream",roof="flat",floors=5)
        self.assertEqual(levels.levels(spec,{"Window_Glass":rows})["count"],5)
        del rows[2]
        self.assertEqual(levels.levels(spec,{"Window_Glass":rows})["count"],4)

    def test_source_and_private_inputs(self):
        for p in (ROOT/"blender").glob("*.py"):
            ast.parse(p.read_text("utf-8"))
        if not (ROOT/".git").exists():
            return  # The downloadable source archive has no Git index.
        v38_manifest=ROOT/"v38/验收/文件校验.json"
        v38_allowed=set()
        if v38_manifest.exists():
            import hashlib
            entries=json.loads(v38_manifest.read_text("utf-8"))
            v38_allowed={"v38/README.md","v38/验收/文件校验.json"}
            for rel,size,sha in entries:
                norm="v38/"+rel.replace("\\","/")
                v38_allowed.add(norm)
                fp=ROOT/norm
                self.assertEqual(fp.stat().st_size,size,norm)
                self.assertEqual(hashlib.sha256(fp.read_bytes()).hexdigest(),sha,norm)
        files=subprocess.check_output(["git","ls-files","-z"],cwd=ROOT).decode().split("\0")
        for f in filter(None,files):
            if f in ("web_explorer/assets/courtyard.glb","docs/courtyard.png"):
                continue
            if f in v38_allowed:
                if Path(f).suffix.lower() in {".glb",".blend",".jpg",".png"}:
                    continue
                body=(ROOT/f).read_text("utf8")
                self.assertNotRegex(body,r"(?i)(?:192\.168\.\d+\.|gh[pousr]_[a-z\d]{28,}|-----BEGIN [A-Z ]*PRIVATE KEY-----)")
                continue
            self.assertTrue(
                f in {"LICENSE","README.md","NOTICE.md",".gitignore",".gitattributes",
                      "package.json",".github/workflows/checks.yml","web_explorer/vendor/LICENSE"}
                or (Path(f).parts[0] in {"blender","tests","web_explorer"}
                    and Path(f).suffix in {".py",".js",".mjs",".html",".css"}),
                f"Unexpected public file: {f}. Review ownership before publishing."
            )
            body=(ROOT/f).read_text("utf8")
            if "/vendor/" not in f:
                self.assertNotRegex(body,r"(?i)(?:[A-Z]:[\\/](?:users|windows)[\\/]|192\.168\.\d+\.|gh[pousr]_[a-z\d]{28,}|-----BEGIN [A-Z ]*PRIVATE KEY-----)")


if __name__=="__main__":
    unittest.main()
