from __future__ import annotations

import math
import bmesh
import bpy
from mathutils import Matrix, Vector

def _assign_mat(verts, mat_idx: int) -> None:
    seen = set()
    for v in verts:
        for f in v.link_faces:
            if f not in seen:
                f.material_index = mat_idx
                seen.add(f)


def build_rect_spec(spec: dict) -> tuple[float, float, float, float, float]:
    if "bbox" in spec:
        x0, y0, x1, y1 = spec["bbox"]
        return 0.5 * (x0 + x1), 0.5 * (y0 + y1), x1 - x0, y1 - y0, 0.0
    return float(spec["cx"]), float(spec["cy"]), float(spec["w"]), float(spec["d"]), float(spec.get("rot_deg", 0.0))


def link_instance(name: str, mesh: bpy.types.Mesh, col: bpy.types.Collection, loc, rot_z_deg: float = 0.0, scale=(1.0, 1.0, 1.0)) -> bpy.types.Object:
    obj = bpy.data.objects.new(name, mesh)
    obj.location = loc
    obj.rotation_euler = (0.0, 0.0, math.radians(rot_z_deg))
    obj.scale = scale
    col.objects.link(obj)
    return obj

def _box(bm: bmesh.types.BMesh, x: float, y: float, z: float, sx: float, sy: float, sz: float, mi: int, rx: float = 0.0, ry: float = 0.0, rz: float = 0.0) -> None:
    m = (
        Matrix.Translation((x, y, z))
        @ Matrix.Rotation(rz, 4, "Z")
        @ Matrix.Rotation(ry, 4, "Y")
        @ Matrix.Rotation(rx, 4, "X")
        @ Matrix.Diagonal((sx, sy, sz, 1.0))
    )
    r = bmesh.ops.create_cube(bm, size=1.0, matrix=m)
    _assign_mat(r["verts"], mi)


def _strut(bm: bmesh.types.BMesh, p0: Vector, p1: Vector, sx: float, sy: float, mi: int) -> None:
    vec = p1 - p0
    ln = vec.length
    if ln < 1e-4:
        return
    mid = (p0 + p1) * 0.5
    m = Matrix.Translation(mid) @ vec.normalized().to_track_quat("Z", "Y").to_matrix().to_4x4() @ Matrix.Diagonal((sx, sy, ln, 1.0))
    r = bmesh.ops.create_cube(bm, size=1.0, matrix=m)
    _assign_mat(r["verts"], mi)


def _cyl_strut(bm: bmesh.types.BMesh, p0: Vector, p1: Vector, r1: float, r2: float, mi: int, segs: int = 10) -> None:
    vec = p1 - p0
    ln = vec.length
    if ln < 1e-4:
        return
    mid = (p0 + p1) * 0.5
    m = Matrix.Translation(mid) @ vec.normalized().to_track_quat("Z", "Y").to_matrix().to_4x4()
    r = bmesh.ops.create_cone(bm, cap_ends=True, cap_tris=False, segments=segs, radius1=r1, radius2=r2, depth=ln, matrix=m)
    _assign_mat(r["verts"], mi)


def _torus_ring(bm: bmesh.types.BMesh, center: Vector, r_maj: float, r_min: float, mi: int, rot_x: float = 0.0, rot_y: float = 0.0, rot_z: float = 0.0, seg_maj: int = 28, seg_min: int = 8) -> None:
    rot_m = Matrix.Translation(center) @ Matrix.Rotation(rot_z, 4, "Z") @ Matrix.Rotation(rot_y, 4, "Y") @ Matrix.Rotation(rot_x, 4, "X")
    rings = []
    for i in range(seg_maj):
        a = math.tau * i / seg_maj
        ca, sa = math.cos(a), math.sin(a)
        rv = []
        for j in range(seg_min):
            b = math.tau * j / seg_min
            rr = r_maj + r_min * math.cos(b)
            rv.append(bm.verts.new(rot_m @ Vector((rr * ca, r_min * math.sin(b), rr * sa))))
        rings.append(rv)
    for i in range(seg_maj):
        r0, r1 = rings[i], rings[(i + 1) % seg_maj]
        for j in range(seg_min):
            jn = (j + 1) % seg_min
            fc = bm.faces.new((r0[j], r1[j], r1[jn], r0[jn]))
            fc.material_index = mi


def _extrude_loop_solid(bm: bmesh.types.BMesh, pts: list[tuple[float, float]], z0: float, z1: float, mi: int) -> None:
    bot = [bm.verts.new((px, py, z0)) for px, py in pts]
    top = [bm.verts.new((px, py, z1)) for px, py in pts]
    f_b = bm.faces.new(list(reversed(bot)))
    f_t = bm.faces.new(top)
    f_b.material_index = mi
    f_t.material_index = mi
    n = len(pts)
    for i in range(n):
        j = (i + 1) % n
        fc = bm.faces.new((bot[i], bot[j], top[j], top[i]))
        fc.material_index = mi


def _finalize_obj(bm: bmesh.types.BMesh, name: str, mats: list[bpy.types.Material], col: bpy.types.Collection, loc=(0.0, 0.0, 0.0), rot_z_deg: float = 0.0, smooth: bool = False) -> bpy.types.Object:
    mesh = bpy.data.meshes.new(f"MESH_{name}")
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(mesh)
    bm.free()
    for m in mats:
        mesh.materials.append(m)
    if smooth:
        mesh.polygons.foreach_set("use_smooth", [True] * len(mesh.polygons))
    obj = bpy.data.objects.new(name, mesh)
    obj.location = loc
    obj.rotation_euler = (0.0, 0.0, math.radians(rot_z_deg))
    col.objects.link(obj)
    return obj
