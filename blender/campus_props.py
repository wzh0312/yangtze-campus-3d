"""Reusable instanced mesh prototypes for Yangtze University East Campus v13.

All prototypes are camera-independent shared bpy.types.Mesh datablocks with ZERO floating
or disconnected sub-parts (every part physically overlaps or connects down to ground/anchor).
"""

from __future__ import annotations

import math
import random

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


def _finalize_bm(bm: bmesh.types.BMesh, name: str, materials: list[bpy.types.Material], smooth: bool = False) -> bpy.types.Mesh:
    mesh = bpy.data.meshes.new(name)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(mesh)
    bm.free()
    for m in materials:
        mesh.materials.append(m)
    if smooth:
        mesh.polygons.foreach_set("use_smooth", [True] * len(mesh.polygons))
    mesh.update()
    return mesh


def make_broadleaf_tree_mesh(
    name: str,
    mat_bark,
    mat_bark_white,
    mat_leaf_inner,
    mat_leaf_outer,
    seed: int = 11,
    crown_radius: float = 2.6,
    trunk_h: float = 3.2,
    height_scale: float = 1.0,
) -> bpy.types.Mesh:
    """Realistic branching broadleaf tree: lime-whitewashed lower trunk, 4 forked limbs,
    and 20 layered organic canopy clusters split between shaded inner and sunlit outer foliage.
    """
    rng = random.Random(seed)
    bm = bmesh.new()

    # Flared root trunk whitewashed bottom band (z=-0.35..1.15m, slot 1)
    ret_w = bmesh.ops.create_cone(
        bm, cap_ends=True, cap_tris=False, segments=8, radius1=0.28, radius2=0.20, depth=1.50,
        matrix=Matrix.Translation((0.0, 0.0, 0.40)),
    )
    _assign_mat(ret_w["verts"], 1)

    # Upper natural bark trunk (z=1.08..trunk_h+0.4m, slot 0)
    upper_len = max(1.6, trunk_h - 0.72)
    ret_u = bmesh.ops.create_cone(
        bm, cap_ends=True, cap_tris=False, segments=8, radius1=0.205, radius2=0.125, depth=upper_len,
        matrix=Matrix.Translation((0.0, 0.0, 1.08 + upper_len * 0.5)),
    )
    _assign_mat(ret_u["verts"], 0)

    # 4 primary forked limbs + secondary twigs reaching straight inside canopy lobes
    limb_tips = []
    for k in range(4):
        ang = math.radians(k * 90.0 + rng.uniform(-18.0, 18.0))
        tilt = rng.uniform(0.42, 0.62)
        blen = rng.uniform(1.85, 2.45)
        bm_rot = Matrix.Rotation(ang, 4, "Z") @ Matrix.Rotation(tilt, 4, "Y")
        z_start = trunk_h * 0.78
        m_limb = Matrix.Translation((0.0, 0.0, z_start)) @ bm_rot @ Matrix.Translation((0.0, 0.0, blen * 0.5))
        br = bmesh.ops.create_cone(bm, cap_ends=True, cap_tris=False, segments=6, radius1=0.11, radius2=0.045, depth=blen, matrix=m_limb)
        _assign_mat(br["verts"], 0)
        tip = Matrix.Translation((0.0, 0.0, z_start)) @ bm_rot @ Vector((0.0, 0.0, blen))
        limb_tips.append(tip)

    # Central leader stem rising into crown center
    ld = bmesh.ops.create_cone(
        bm, cap_ends=True, cap_tris=False, segments=6, radius1=0.10, radius2=0.04, depth=2.1,
        matrix=Matrix.Translation((0.0, 0.0, trunk_h + 0.75)),
    )
    _assign_mat(ld["verts"], 0)

    # 6 shaded inner core canopy lobes (slot 2) anchored firmly on limb tips & leader
    cz_base = trunk_h + 1.35 * height_scale
    inner_lobes = [
        (0.0, 0.0, cz_base + 0.35, crown_radius * 0.58),
        (0.85, 0.45, cz_base + 0.15, crown_radius * 0.48),
        (-0.85, 0.55, cz_base + 0.05, crown_radius * 0.46),
        (0.45, -0.90, cz_base + 0.05, crown_radius * 0.46),
        (-0.65, -0.75, cz_base - 0.10, crown_radius * 0.45),
        (0.0, 0.15, cz_base + 1.15 * height_scale, crown_radius * 0.44),
    ]
    for lx, ly, lz, rad in inner_lobes:
        res = bmesh.ops.create_icosphere(
            bm, subdivisions=2, radius=rad,
            matrix=Matrix.Translation((lx, ly, lz)) @ Matrix.Diagonal((1.06, 1.02, 0.66, 1.0)),
        )
        for v in res["verts"]:
            n = 1.0 + rng.uniform(-0.09, 0.09)
            v.co.x = lx + (v.co.x - lx) * n
            v.co.y = ly + (v.co.y - ly) * n
            v.co.z = lz + (v.co.z - lz) * (0.94 + rng.uniform(-0.06, 0.08))
        _assign_mat(res["verts"], 2)

    # 14 sunlit outer crown sub-clusters (slot 3) for organic layered silhouette
    for i in range(14):
        if i < 8:
            ang = (i / 8.0) * math.tau + rng.uniform(-0.18, 0.18)
            dist = crown_radius * rng.uniform(0.55, 0.80)
            lz = cz_base + rng.uniform(-0.25, 0.65) * height_scale
            rad = crown_radius * rng.uniform(0.32, 0.44)
        else:
            ang = ((i - 8) / 6.0) * math.tau + rng.uniform(-0.25, 0.25)
            dist = crown_radius * rng.uniform(0.22, 0.52)
            lz = cz_base + rng.uniform(0.85, 1.70) * height_scale
            rad = crown_radius * rng.uniform(0.28, 0.39)
        lx, ly = math.cos(ang) * dist, math.sin(ang) * dist
        res = bmesh.ops.create_icosphere(
            bm, subdivisions=2, radius=rad,
            matrix=Matrix.Translation((lx, ly, lz)) @ Matrix.Diagonal((1.12, 0.98, 0.60, 1.0)),
        )
        for v in res["verts"]:
            n = 1.0 + rng.uniform(-0.10, 0.10)
            v.co.x = lx + (v.co.x - lx) * n
            v.co.y = ly + (v.co.y - ly) * n
            v.co.z = lz + (v.co.z - lz) * (0.92 + rng.uniform(-0.08, 0.08))
        _assign_mat(res["verts"], 3)

    return _finalize_bm(bm, name, [mat_bark, mat_bark_white, mat_leaf_inner, mat_leaf_outer], smooth=True)


def make_willow_tree_mesh(name: str, mat_bark, mat_bark_white, mat_leaf_willow) -> bpy.types.Mesh:
    """Graceful lakeside weeping willow with gently curved trunk & drooping frond curtains."""
    rng = random.Random(91)
    bm = bmesh.new()
    # Lower whitewashed trunk sunk -0.35m
    r0 = bmesh.ops.create_cone(
        bm, cap_ends=True, cap_tris=False, segments=8, radius1=0.28, radius2=0.21, depth=1.35,
        matrix=Matrix.Translation((0.0, 0.0, 0.325)),
    )
    _assign_mat(r0["verts"], 1)
    r1 = bmesh.ops.create_cone(
        bm, cap_ends=True, cap_tris=False, segments=8, radius1=0.21, radius2=0.13, depth=2.3,
        matrix=Matrix.Translation((0.12, 0.0, 2.05)) @ Matrix.Rotation(math.radians(8.0), 4, "Y"),
    )
    _assign_mat(r1["verts"], 0)
    # Central crown dome
    c0 = bmesh.ops.create_icosphere(
        bm, subdivisions=2, radius=1.85,
        matrix=Matrix.Translation((0.2, 0.0, 4.1)) @ Matrix.Diagonal((1.15, 1.10, 0.72, 1.0)),
    )
    _assign_mat(c0["verts"], 2)
    # 10 drooping willow frond curtains attached firmly to dome edge
    for i in range(10):
        ang = (i / 10.0) * math.tau + rng.uniform(-0.12, 0.12)
        dist = rng.uniform(1.35, 1.95)
        fx, fy = 0.2 + math.cos(ang) * dist, math.sin(ang) * dist
        flen = rng.uniform(2.6, 3.6)
        fr = bmesh.ops.create_cone(
            bm, cap_ends=True, cap_tris=False, segments=6, radius1=0.26, radius2=0.58, depth=flen,
            matrix=Matrix.Translation((fx, fy, 4.1 - flen * 0.44)),
        )
        _assign_mat(fr["verts"], 2)
    return _finalize_bm(bm, name, [mat_bark, mat_bark_white, mat_leaf_willow], smooth=True)


def make_metasequoia_tree_mesh(name: str, mat_bark, mat_bark_white, mat_leaf_inner, mat_leaf_outer) -> bpy.types.Mesh:
    """Feathery tapered Dawn Redwood / 水杉 (replaces chunky 4-cone cypress!)."""
    rng = random.Random(63)
    bm = bmesh.new()
    ret_w = bmesh.ops.create_cone(
        bm, cap_ends=True, cap_tris=False, segments=8, radius1=0.26, radius2=0.19, depth=1.40,
        matrix=Matrix.Translation((0.0, 0.0, 0.35)),
    )
    _assign_mat(ret_w["verts"], 1)
    ret_u = bmesh.ops.create_cone(
        bm, cap_ends=True, cap_tris=False, segments=8, radius1=0.19, radius2=0.05, depth=9.2,
        matrix=Matrix.Translation((0.0, 0.0, 5.55)),
    )
    _assign_mat(ret_u["verts"], 0)
    # 7 feathery overlapping flattened foliage tiers
    tiers = [
        (2.7, 1.78, 1.55),
        (3.9, 1.62, 1.50),
        (5.1, 1.44, 1.45),
        (6.3, 1.24, 1.40),
        (7.5, 1.00, 1.35),
        (8.6, 0.74, 1.25),
        (9.6, 0.46, 1.15),
    ]
    for idx, (zc, rad, h) in enumerate(tiers):
        # Inner core disc
        ic = bmesh.ops.create_icosphere(
            bm, subdivisions=2, radius=rad * 0.78,
            matrix=Matrix.Translation((0.0, 0.0, zc)) @ Matrix.Diagonal((1.0, 1.0, h / (rad * 2.1), 1.0)),
        )
        _assign_mat(ic["verts"], 2)
        # 5-6 irregular radiating feathery branch clusters per tier
        n_b = max(3, 6 - idx // 2)
        for k in range(n_b):
            ang = (k / n_b) * math.tau + idx * 0.55 + rng.uniform(-0.2, 0.2)
            dist = rad * 0.48
            bx, by = math.cos(ang) * dist, math.sin(ang) * dist
            oc = bmesh.ops.create_icosphere(
                bm, subdivisions=1, radius=rad * 0.42,
                matrix=Matrix.Translation((bx, by, zc - 0.08)) @ Matrix.Diagonal((1.22, 0.92, 0.56, 1.0)),
            )
            _assign_mat(oc["verts"], 3)
    return _finalize_bm(bm, name, [mat_bark, mat_bark_white, mat_leaf_inner, mat_leaf_outer], smooth=True)


def make_grass_patch_mesh(name: str, mat_grass) -> bpy.types.Mesh:
    """Velvety dense 18m x 18m carpet of splayed grass fan tufts."""
    rng = random.Random(42)
    bm = bmesh.new()
    half = 9.0
    for _ in range(200):
        cx = rng.uniform(-half, half)
        cy = rng.uniform(-half, half)
        base_rot = rng.uniform(0.0, math.tau)
        for k in range(3):
            ang = base_rot + k * (math.tau / 3.0) + rng.uniform(-0.35, 0.35)
            ox = cx + math.cos(ang) * rng.uniform(0.04, 0.16)
            oy = cy + math.sin(ang) * rng.uniform(0.04, 0.16)
            bh = rng.uniform(0.18, 0.38)
            bw = rng.uniform(0.17, 0.27)
            lean = rng.uniform(0.24, 0.44)
            lx, ly = math.cos(ang), math.sin(ang)
            tx, ty = -ly, lx
            v1 = bm.verts.new((ox - bw * tx, oy - bw * ty, 0.0))
            v2 = bm.verts.new((ox + bw * tx, oy + bw * ty, 0.0))
            v3 = bm.verts.new((ox + lean * 0.48 * lx - bw * 0.55 * tx, oy + lean * 0.48 * ly - bw * 0.55 * ty, bh * 0.62))
            v4 = bm.verts.new((ox + lean * 0.48 * lx + bw * 0.55 * tx, oy + lean * 0.48 * ly + bw * 0.55 * ty, bh * 0.62))
            v5 = bm.verts.new((ox + lean * lx, oy + lean * ly, bh))
            f1 = bm.faces.new((v1, v2, v4, v3))
            f2 = bm.faces.new((v3, v4, v5))
            f1.material_index = 0
            f2.material_index = 0
    return _finalize_bm(bm, name, [mat_grass], smooth=True)


def make_shrub_cluster_mesh(name: str, mat_shrub, mat_leaf_outer=None) -> bpy.types.Mesh:
    rng = random.Random(55)
    bm = bmesh.new()
    clusters = [
        (0.0, 0.0, 0.55, 1.05, 0),
        (0.92, 0.30, 0.42, 0.78, 1 if mat_leaf_outer else 0),
        (-0.82, -0.28, 0.46, 0.82, 0),
        (0.22, -0.68, 0.40, 0.72, 1 if mat_leaf_outer else 0),
        (-0.28, 0.62, 0.44, 0.76, 1 if mat_leaf_outer else 0),
    ]
    for lx, ly, lz, r, mi in clusters:
        res = bmesh.ops.create_icosphere(
            bm, subdivisions=2, radius=r,
            matrix=Matrix.Translation((lx, ly, lz)) @ Matrix.Diagonal((1.15, 1.02, 0.60, 1.0)),
        )
        for v in res["verts"]:
            v.co.x += rng.uniform(-0.07, 0.07)
            v.co.y += rng.uniform(-0.07, 0.07)
        _assign_mat(res["verts"], mi)
    mats = [mat_shrub, mat_leaf_outer] if mat_leaf_outer else [mat_shrub]
    return _finalize_bm(bm, name, mats, smooth=True)


def make_ac_unit_mesh(mat_concrete, mat_metal) -> bpy.types.Mesh:
    """Split outdoor AC condenser unit with rear steel L-brackets penetrating +0.45m into wall."""
    bm = bmesh.new()
    r1 = bmesh.ops.create_cube(
        bm, size=1.0,
        matrix=Matrix.Translation((0.0, 0.0, 0.0)) @ Matrix.Diagonal((1.05, 0.42, 0.72, 1.0)),
    )
    _assign_mat(r1["verts"], 0)
    # Recessed dark front fan grille
    r2 = bmesh.ops.create_cone(
        bm, cap_ends=True, cap_tris=False, segments=12, radius1=0.25, radius2=0.25, depth=0.08,
        matrix=Matrix.Translation((-0.20, -0.22, 0.0)) @ Matrix.Rotation(math.radians(90.0), 4, "X"),
    )
    _assign_mat(r2["verts"], 1)
    # Twin L-shaped wall mounting brackets extending into +Y (building facade behind unit)
    for sx in (-0.36, 0.36):
        h_arm = bmesh.ops.create_cube(
            bm, size=1.0,
            matrix=Matrix.Translation((sx, 0.25, -0.38)) @ Matrix.Diagonal((0.07, 0.92, 0.07, 1.0)),
        )
        v_arm = bmesh.ops.create_cube(
            bm, size=1.0,
            matrix=Matrix.Translation((sx, 0.56, -0.22)) @ Matrix.Diagonal((0.07, 0.14, 0.48, 1.0)),
        )
        _assign_mat(h_arm["verts"], 1)
        _assign_mat(v_arm["verts"], 1)
    return _finalize_bm(bm, "MESH_AC_SplitUnit", [mat_concrete, mat_metal], smooth=False)


def make_solar_rack_mesh(mat_metal, mat_solar) -> bpy.types.Mesh:
    """Single 8.0m x 3.2m tilted photovoltaic array bank with exact 18° sloped rails (ZERO piercing or gaps!)."""
    bm = bmesh.new()
    tilt_rad = math.radians(18.0)
    panel_cz = 0.88
    # Front/rear leg heights calculated exactly from tilted panel underside
    y_f, y_r = -1.10, 1.10
    z_panel_f = panel_cz + y_f * math.tan(tilt_rad) - 0.05
    z_panel_r = panel_cz + y_r * math.tan(tilt_rad) - 0.05
    for sx in (-3.0, 0.0, 3.0):
        # Front vertical post (sunk -0.05m)
        hf = z_panel_f + 0.05
        rf = bmesh.ops.create_cube(
            bm, size=1.0,
            matrix=Matrix.Translation((sx, y_f, z_panel_f * 0.5 - 0.025)) @ Matrix.Diagonal((0.10, 0.10, hf, 1.0)),
        )
        _assign_mat(rf["verts"], 0)
        # Rear vertical post (sunk -0.05m)
        hr = z_panel_r + 0.05
        rr = bmesh.ops.create_cube(
            bm, size=1.0,
            matrix=Matrix.Translation((sx, y_r, z_panel_r * 0.5 - 0.025)) @ Matrix.Diagonal((0.10, 0.10, hr, 1.0)),
        )
        _assign_mat(rr["verts"], 0)
        # Exact 18° sloped rafter rail flush under panel
        rm = Matrix.Translation((sx, 0.0, panel_cz - 0.06)) @ Matrix.Rotation(tilt_rad, 4, "X") @ Matrix.Diagonal((0.10, 2.75, 0.08, 1.0))
        rail = bmesh.ops.create_cube(bm, size=1.0, matrix=rm)
        _assign_mat(rail["verts"], 0)
    # Tilted photovoltaic panel slab (slot 1)
    tilt = Matrix.Translation((0.0, 0.0, panel_cz)) @ Matrix.Rotation(tilt_rad, 4, "X") @ Matrix.Diagonal((8.0, 3.2, 0.08, 1.0))
    res = bmesh.ops.create_cube(bm, size=1.0, matrix=tilt)
    _assign_mat(res["verts"], 1)
    return _finalize_bm(bm, "MESH_SolarArray_Rack", [mat_metal, mat_solar], smooth=False)


def make_hvac_unit_mesh(mat_concrete, mat_metal) -> bpy.types.Mesh:
    bm = bmesh.new()
    r1 = bmesh.ops.create_cube(
        bm, size=1.0,
        matrix=Matrix.Translation((0.0, 0.0, 0.80)) @ Matrix.Diagonal((3.0, 2.1, 1.70, 1.0)),
    )
    _assign_mat(r1["verts"], 0)
    for sx in (-0.68, 0.68):
        rf = bmesh.ops.create_cone(
            bm, cap_ends=True, cap_tris=False, segments=12, radius1=0.58, radius2=0.58, depth=0.36,
            matrix=Matrix.Translation((sx, 0.0, 1.76)),
        )
        _assign_mat(rf["verts"], 1)
    return _finalize_bm(bm, "MESH_HVAC_Unit", [mat_concrete, mat_metal], smooth=False)


def make_streetlamp_mesh(mat_metal, mat_glow) -> bpy.types.Mesh:
    """Grounded campus LED streetlamp: pedestal + tapered pole + cantilevered arm (+X) + connected head."""
    bm = bmesh.new()
    # Concrete/dark pedestal base sunk -0.35m below ground
    base = bmesh.ops.create_cone(
        bm, cap_ends=True, cap_tris=False, segments=8, radius1=0.22, radius2=0.16, depth=0.80,
        matrix=Matrix.Translation((0.0, 0.0, 0.05)),
    )
    _assign_mat(base["verts"], 0)
    # Tapered pole rising from z=0.35..6.35m
    p = bmesh.ops.create_cone(
        bm, cap_ends=True, cap_tris=False, segments=8, radius1=0.11, radius2=0.06, depth=6.00,
        matrix=Matrix.Translation((0.0, 0.0, 3.35)),
    )
    _assign_mat(p["verts"], 0)
    # Angled cantilevered arm extending along +X (overlapping pole by 0.08m)
    arm_m = Matrix.Translation((0.68, 0.0, 6.32)) @ Matrix.Rotation(math.radians(-10.0), 4, "Y") @ Matrix.Diagonal((1.48, 0.13, 0.11, 1.0))
    arm = bmesh.ops.create_cube(bm, size=1.0, matrix=arm_m)
    _assign_mat(arm["verts"], 0)
    # Luminaire housing overlapped solidly into arm tip (ZERO air gap!)
    hood = bmesh.ops.create_cube(
        bm, size=1.0,
        matrix=Matrix.Translation((1.30, 0.0, 6.40)) @ Matrix.Diagonal((0.58, 0.30, 0.14, 1.0)),
    )
    _assign_mat(hood["verts"], 0)
    lens = bmesh.ops.create_cube(
        bm, size=1.0,
        matrix=Matrix.Translation((1.30, 0.0, 6.31)) @ Matrix.Diagonal((0.46, 0.22, 0.06, 1.0)),
    )
    _assign_mat(lens["verts"], 1)
    return _finalize_bm(bm, "MESH_StreetLamp", [mat_metal, mat_glow], smooth=False)


def make_basketball_hoop_mesh(mat_metal, mat_white, mat_orange, mat_net) -> bpy.types.Mesh:
    """Grounded basketball hoop with backboard, orange 3D torus rim & tapered white net."""
    bm = bmesh.new()
    # Grounded steel stanchion (z=-0.20..3.35m)
    pole = bmesh.ops.create_cube(
        bm, size=1.0,
        matrix=Matrix.Translation((0.0, 0.0, 1.575)) @ Matrix.Diagonal((0.18, 0.18, 3.55, 1.0)),
    )
    _assign_mat(pole["verts"], 0)
    arm = bmesh.ops.create_cube(
        bm, size=1.0,
        matrix=Matrix.Translation((0.0, 0.60, 3.25)) @ Matrix.Diagonal((0.14, 1.32, 0.14, 1.0)),
    )
    _assign_mat(arm["verts"], 0)
    # Backboard facing +Y (into court)
    board = bmesh.ops.create_cube(
        bm, size=1.0,
        matrix=Matrix.Translation((0.0, 1.24, 3.45)) @ Matrix.Diagonal((1.80, 0.08, 1.05, 1.0)),
    )
    _assign_mat(board["verts"], 1)
    # Red/orange shooter's square border on backboard face
    sq_parts = [
        ((0.0, 1.285, 3.48), (0.59, 0.02, 0.04)),
        ((0.0, 1.285, 3.07), (0.59, 0.02, 0.04)),
        ((-0.275, 1.285, 3.275), (0.04, 0.02, 0.45)),
        ((0.275, 1.285, 3.275), (0.04, 0.02, 0.45)),
    ]
    for loc, scl in sq_parts:
        s = bmesh.ops.create_cube(bm, size=1.0, matrix=Matrix.Translation(loc) @ Matrix.Diagonal((*scl, 1.0)))
        _assign_mat(s["verts"], 2)
    # Orange rim bracket + 16-segment 3D hoop ring at z=3.05m
    brk = bmesh.ops.create_cube(bm, size=1.0, matrix=Matrix.Translation((0.0, 1.38, 3.05)) @ Matrix.Diagonal((0.14, 0.28, 0.06, 1.0)))
    _assign_mat(brk["verts"], 2)
    ring_cx, ring_cy, ring_cz = 0.0, 1.62, 3.05
    r_maj, r_min, seg_maj, seg_min = 0.225, 0.022, 16, 6
    rings = []
    for i in range(seg_maj):
        a = math.tau * i / seg_maj
        ca, sa = math.cos(a), math.sin(a)
        rverts = []
        for j in range(seg_min):
            b = math.tau * j / seg_min
            rr = r_maj + r_min * math.cos(b)
            rverts.append(bm.verts.new((ring_cx + rr * ca, ring_cy + rr * sa, ring_cz + r_min * math.sin(b))))
        rings.append(rverts)
    for i in range(seg_maj):
        r0, r1 = rings[i], rings[(i + 1) % seg_maj]
        for j in range(seg_min):
            jn = (j + 1) % seg_min
            fc = bm.faces.new((r0[j], r1[j], r1[jn], r0[jn]))
            fc.material_index = 2
    # Tapered white net hanging open from rim
    net = bmesh.ops.create_cone(
        bm, cap_ends=False, cap_tris=False, segments=12, radius1=0.14, radius2=0.22, depth=0.42,
        matrix=Matrix.Translation((ring_cx, ring_cy, ring_cz - 0.21)),
    )
    _assign_mat(net["verts"], 3)
    return _finalize_bm(bm, "MESH_BasketballHoop", [mat_metal, mat_white, mat_orange, mat_net], smooth=False)


def make_soccer_goal_mesh(mat_white, mat_net) -> bpy.types.Mesh:
    """Full-size FIFA soccer goal (7.32m x 2.44m) with mouth at y=0 facing +Y, connected rear frame & 3D net."""
    bm = bmesh.new()
    # Front posts, crossbar, sloped rear supports & ground frame (all welded/overlapping!)
    parts = [
        ((-3.66, 0.0, 1.195), (0.14, 0.14, 2.49)),   # left post (sunk -0.05m)
        ((3.66, 0.0, 1.195), (0.14, 0.14, 2.49)),    # right post
        ((0.0, 0.0, 2.44), (7.46, 0.14, 0.14)),      # crossbar
        ((-3.66, -0.48, 2.40), (0.10, 1.00, 0.10)),  # left upper depth bar
        ((3.66, -0.48, 2.40), (0.10, 1.00, 0.10)),   # right upper depth bar
        ((0.0, -0.95, 2.40), (7.42, 0.10, 0.10)),    # rear top bar
        ((-3.66, -1.10, 0.04), (0.10, 2.24, 0.10)),  # left ground bar
        ((3.66, -1.10, 0.04), (0.10, 2.24, 0.10)),   # right ground bar
        ((0.0, -2.20, 0.04), (7.42, 0.10, 0.10)),    # rear ground bar
    ]
    for loc, scale in parts:
        p = bmesh.ops.create_cube(bm, size=1.0, matrix=Matrix.Translation(loc) @ Matrix.Diagonal((*scale, 1.0)))
        _assign_mat(p["verts"], 0)
    # Sloped rear stanchion braces connecting rear top bar (y=-0.95, z=2.40) -> rear ground bar (y=-2.20, z=0.04)
    for sx in (-3.66, 3.66):
        p0 = Vector((sx, -0.95, 2.40))
        p1 = Vector((sx, -2.20, 0.04))
        vec = p1 - p0
        mid = (p0 + p1) * 0.5
        brace = bmesh.ops.create_cube(
            bm, size=1.0,
            matrix=Matrix.Translation(mid) @ vec.normalized().to_track_quat("Z", "Y").to_matrix().to_4x4()
            @ Matrix.Diagonal((0.08, 0.08, vec.length + 0.06, 1.0)),
        )
        _assign_mat(brace["verts"], 0)
    # 3D woven net panels (top, sloped back, left & right sides)
    tl_f, tr_f = bm.verts.new((-3.62, -0.04, 2.40)), bm.verts.new((3.62, -0.04, 2.40))
    tl_r, tr_r = bm.verts.new((-3.62, -0.95, 2.40)), bm.verts.new((3.62, -0.95, 2.40))
    bl_f, br_f = bm.verts.new((-3.62, -0.04, 0.04)), bm.verts.new((3.62, -0.04, 0.04))
    bl_r, br_r = bm.verts.new((-3.62, -2.18, 0.04)), bm.verts.new((3.62, -2.18, 0.04))
    for quad in (
        (tl_f, tr_f, tr_r, tl_r),  # roof net
        (tl_r, tr_r, br_r, bl_r),  # sloped back net
        (tl_f, tl_r, bl_r, bl_f),  # left side net
        (tr_r, tr_f, br_f, br_r),  # right side net
    ):
        fc = bm.faces.new(quad)
        fc.material_index = 1
    return _finalize_bm(bm, "MESH_SoccerGoal", [mat_white, mat_net], smooth=False)


def make_tennis_net_mesh(mat_metal, mat_white, mat_net) -> bpy.types.Mesh:
    """Standard grounded tennis/volleyball net (11.6m wide)."""
    bm = bmesh.new()
    for sx in (-5.8, 5.8):
        p = bmesh.ops.create_cone(
            bm, cap_ends=True, cap_tris=False, segments=8, radius1=0.06, radius2=0.05, depth=1.22,
            matrix=Matrix.Translation((sx, 0.0, 0.46)),
        )
        _assign_mat(p["verts"], 0)
    tape = bmesh.ops.create_cube(bm, size=1.0, matrix=Matrix.Translation((0.0, 0.0, 1.03)) @ Matrix.Diagonal((11.6, 0.05, 0.08, 1.0)))
    _assign_mat(tape["verts"], 1)
    v0, v1 = bm.verts.new((-5.76, 0.0, 0.08)), bm.verts.new((5.76, 0.0, 0.08))
    v2, v3 = bm.verts.new((5.76, 0.0, 1.02)), bm.verts.new((-5.76, 0.0, 1.02))
    fc = bm.faces.new((v0, v1, v2, v3))
    fc.material_index = 2
    return _finalize_bm(bm, "MESH_TennisNet", [mat_metal, mat_white, mat_net], smooth=False)


def make_floodlight_tower_mesh(mat_metal, mat_glow) -> bpy.types.Mesh:
    """22m tapered stadium floodlight mast with concrete base & 6-head T-bar crossarm."""
    bm = bmesh.new()
    base = bmesh.ops.create_cone(
        bm, cap_ends=True, cap_tris=False, segments=8, radius1=0.58, radius2=0.48, depth=1.30,
        matrix=Matrix.Translation((0.0, 0.0, 0.25)),
    )
    _assign_mat(base["verts"], 0)
    mast = bmesh.ops.create_cone(
        bm, cap_ends=True, cap_tris=False, segments=8, radius1=0.34, radius2=0.14, depth=21.2,
        matrix=Matrix.Translation((0.0, 0.0, 11.4)),
    )
    _assign_mat(mast["verts"], 0)
    # T-bar crossarm frame at top (facing +Y)
    bar_low = bmesh.ops.create_cube(bm, size=1.0, matrix=Matrix.Translation((0.0, 0.16, 21.6)) @ Matrix.Diagonal((4.4, 0.22, 0.20, 1.0)))
    bar_hi = bmesh.ops.create_cube(bm, size=1.0, matrix=Matrix.Translation((0.0, 0.16, 22.3)) @ Matrix.Diagonal((4.4, 0.22, 0.20, 1.0)))
    _assign_mat(bar_low["verts"], 0)
    _assign_mat(bar_hi["verts"], 0)
    for sx in (-1.6, 0.0, 1.6):
        st = bmesh.ops.create_cube(bm, size=1.0, matrix=Matrix.Translation((sx, 0.16, 21.95)) @ Matrix.Diagonal((0.16, 0.20, 0.90, 1.0)))
        _assign_mat(st["verts"], 0)
        for sz in (21.62, 22.32):
            lamp = bmesh.ops.create_cube(
                bm, size=1.0,
                matrix=Matrix.Translation((sx, 0.34, sz)) @ Matrix.Rotation(math.radians(22.0), 4, "X") @ Matrix.Diagonal((0.68, 0.28, 0.36, 1.0)),
            )
            _assign_mat(lamp["verts"], 1)
    return _finalize_bm(bm, "MESH_FloodlightTower", [mat_metal, mat_glow], smooth=False)


def make_bench_mesh(mat_metal, mat_wood) -> bpy.types.Mesh:
    """Grounded slatted wood park bench with continuous cast-iron leg/backrest frames & armrests."""
    bm = bmesh.new()
    for sx in (-0.82, 0.82):
        fl = bmesh.ops.create_cube(bm, size=1.0, matrix=Matrix.Translation((sx, 0.18, 0.15)) @ Matrix.Diagonal((0.07, 0.08, 0.68, 1.0)))
        rl = bmesh.ops.create_cube(bm, size=1.0, matrix=Matrix.Translation((sx, -0.20, 0.15)) @ Matrix.Diagonal((0.07, 0.08, 0.68, 1.0)))
        rail = bmesh.ops.create_cube(bm, size=1.0, matrix=Matrix.Translation((sx, -0.01, 0.45)) @ Matrix.Diagonal((0.07, 0.50, 0.07, 1.0)))
        # Continuous angled backrest post firmly joined to rear leg (ZERO air gap!)
        bp = bmesh.ops.create_cube(
            bm, size=1.0,
            matrix=Matrix.Translation((sx, -0.26, 0.67)) @ Matrix.Rotation(math.radians(-14.0), 4, "X") @ Matrix.Diagonal((0.07, 0.07, 0.52, 1.0)),
        )
        # Armrest bar connecting front leg to backrest post
        arm = bmesh.ops.create_cube(bm, size=1.0, matrix=Matrix.Translation((sx, -0.03, 0.62)) @ Matrix.Diagonal((0.07, 0.48, 0.05, 1.0)))
        af = bmesh.ops.create_cube(bm, size=1.0, matrix=Matrix.Translation((sx, 0.18, 0.54)) @ Matrix.Diagonal((0.07, 0.06, 0.18, 1.0)))
        for r in (fl, rl, rail, bp, arm, af):
            _assign_mat(r["verts"], 0)
    # 3 wood seat slats
    for sy in (-0.14, 0.01, 0.16):
        sl = bmesh.ops.create_cube(bm, size=1.0, matrix=Matrix.Translation((0.0, sy, 0.49)) @ Matrix.Diagonal((2.05, 0.12, 0.045, 1.0)))
        _assign_mat(sl["verts"], 1)
    # 2 wood backrest slats flush against angled posts
    for sz, sy in ((0.64, -0.22), (0.81, -0.26)):
        bs = bmesh.ops.create_cube(
            bm, size=1.0,
            matrix=Matrix.Translation((0.0, sy, sz)) @ Matrix.Rotation(math.radians(-14.0), 4, "X") @ Matrix.Diagonal((2.05, 0.045, 0.13, 1.0)),
        )
        _assign_mat(bs["verts"], 1)
    return _finalize_bm(bm, "MESH_CampusBench", [mat_metal, mat_wood], smooth=False)


def build_prop_library(mats: dict[str, bpy.types.Material]) -> dict[str, bpy.types.Mesh]:
    t_cam_a = make_broadleaf_tree_mesh("MESH_Tree_Camphor_A", mats["bark"], mats["bark_white"], mats["foliage_inner_dark"], mats["foliage_camphor"], seed=11, crown_radius=2.65, trunk_h=3.1)
    t_cam_b = make_broadleaf_tree_mesh("MESH_Tree_Camphor_B", mats["bark"], mats["bark_white"], mats["foliage_inner_dark"], mats["foliage_camphor"], seed=37, crown_radius=2.40, trunk_h=2.8, height_scale=1.10)
    t_ginkgo = make_broadleaf_tree_mesh("MESH_Tree_Ginkgo", mats["bark"], mats["bark_white"], mats["foliage_camphor"], mats["foliage_ginkgo"], seed=29, crown_radius=2.25, trunk_h=3.2, height_scale=1.18)
    t_meta = make_metasequoia_tree_mesh("MESH_Tree_Metasequoia", mats["bark"], mats["bark_white"], mats["foliage_inner_dark"], mats["foliage_cypress"])
    t_willow = make_willow_tree_mesh("MESH_Tree_Willow", mats["bark"], mats["bark_white"], mats["foliage_willow"])
    return {
        "tree_camphor": t_cam_a,
        "tree_camphor_a": t_cam_a,
        "tree_camphor_b": t_cam_b,
        "tree_ginkgo": t_ginkgo,
        "tree_cypress": t_meta,
        "tree_metasequoia": t_meta,
        "tree_willow": t_willow,
        "solar_rack": make_solar_rack_mesh(mats["metal_dark"], mats["solar"]),
        "hvac_unit": make_hvac_unit_mesh(mats["trim_concrete"], mats["metal_dark"]),
        "streetlamp": make_streetlamp_mesh(mats["metal_dark"], mats["lamp_glow"]),
        "hoop": make_basketball_hoop_mesh(mats["metal_dark"], mats["line_white"], mats["hoop_orange"], mats["goal_net"]),
        "goal": make_soccer_goal_mesh(mats["line_white"], mats["goal_net"]),
        "tennis_net": make_tennis_net_mesh(mats["metal_dark"], mats["line_white"], mats["goal_net"]),
        "floodlight": make_floodlight_tower_mesh(mats["metal_dark"], mats["lamp_glow"]),
        "bench": make_bench_mesh(mats["metal_dark"], mats["wood_bench"]),
        "grass_patch": make_grass_patch_mesh("MESH_Grass_Patch", mats["grass_tuft"]),
        "shrub": make_shrub_cluster_mesh("MESH_Shrub_Cluster", mats["shrub_hedge"], mats["foliage_camphor"]),
        "ac_unit": make_ac_unit_mesh(mats["trim_concrete"], mats["metal_dark"]),
    }
