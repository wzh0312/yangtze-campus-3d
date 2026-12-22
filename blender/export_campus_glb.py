"""Export Yangtze University East Campus to a lightweight, PBR-rich glTF Binary (.glb).

Strictly READ-ONLY on source .blend!
- Generates seamless procedural PBR diffuse, normal, and roughness PNGs (persisted to temp dir &
  reloaded before img.pack() to avoid Blender 5.3.1's in-memory black-texture glTF bug — Gotcha #11).
- Fixes brick wrap seams, adds upper window glazing bar + roughness map, adds mowed stadium turf
  stripes, tartan track granules, asphalt aggregate, stone pavers, rich meadow grass, bark, foliage,
  roofing, and water ripple normal maps.
- Computes tangent-aligned UVs per material scale so diagonal walls never stretch 1.414x!
- Skips GRASS_Tile_* (replaced by shadow-receiving wind-swaying InstancedMesh in Three.js)
  and ENV_Horizon_Plain.
"""

from __future__ import annotations

import argparse
import json
import math
import struct
import sys
import tempfile
from pathlib import Path

import bpy
import numpy as np

STUDIO_ROOT = Path(__file__).resolve().parent.parent
SRC_BLEND = STUDIO_ROOT / "build" / "campus.blend"
OUT_GLB = STUDIO_ROOT / "web_explorer" / "assets" / "courtyard.glb"


def _make_tile_image(
    name: str,
    rgb_arr: np.ndarray,
    colorspace: str = "sRGB",
    out_dir: Path | None = None,
) -> bpy.types.Image:
    h, w, _ = rgb_arr.shape
    img = bpy.data.images.new(name, width=w, height=h, alpha=True, float_buffer=False)
    rgba = np.ones((h, w, 4), dtype=np.float32)
    rgba[:, :, :3] = np.clip(rgb_arr, 0.0, 1.0)
    img.colorspace_settings.name = colorspace
    img.pixels.foreach_set(rgba.ravel())
    img.update()
    if out_dir is not None:
        png_path = out_dir / f"{name}.png"
        img.filepath_raw = str(png_path)
        img.file_format = "PNG"
        img.save()
        bpy.data.images.remove(img)
        img = bpy.data.images.load(str(png_path), check_existing=False)
        img.name = name
        img.colorspace_settings.name = colorspace
    img.pack()
    return img


def _height_to_normal(height: np.ndarray, strength: float = 2.0) -> np.ndarray:
    """Periodic Sobel-like gradient heightfield -> tangent-space OpenGL normal map RGB [0..1]."""
    gx = (np.roll(height, -1, axis=1) - np.roll(height, 1, axis=1)) * 0.5 * strength
    gy = (np.roll(height, -1, axis=0) - np.roll(height, 1, axis=0)) * 0.5 * strength
    nx = -gx
    ny = gy
    nz = np.ones_like(height)
    inv_len = 1.0 / np.sqrt(nx * nx + ny * ny + nz * nz + 1e-8)
    rgb = np.stack([nx * inv_len * 0.5 + 0.5, ny * inv_len * 0.5 + 0.5, nz * inv_len * 0.5 + 0.5], axis=-1)
    return np.clip(rgb, 0.0, 1.0).astype(np.float32)


def _tile_noise(sz: int, freqs: list[tuple[int, float]], seed: int = 1) -> np.ndarray:
    """Seamless periodic value noise built by upsampling coarse wrapped grids."""
    rng = np.random.default_rng(seed)
    out = np.zeros((sz, sz), dtype=np.float32)
    yy = np.linspace(0, 1, sz, endpoint=False)
    xx = np.linspace(0, 1, sz, endpoint=False)
    for freq, amp in freqs:
        grid = rng.random((freq, freq), dtype=np.float32)
        fy = yy * freq
        fx = xx * freq
        y0 = np.floor(fy).astype(np.int32) % freq
        x0 = np.floor(fx).astype(np.int32) % freq
        y1 = (y0 + 1) % freq
        x1 = (x0 + 1) % freq
        ty = (fy - np.floor(fy)).astype(np.float32)
        tx = (fx - np.floor(fx)).astype(np.float32)
        sy = ty * ty * (3.0 - 2.0 * ty)
        sx = tx * tx * (3.0 - 2.0 * tx)
        v00 = grid[y0[:, None], x0[None, :]]
        v10 = grid[y0[:, None], x1[None, :]]
        v01 = grid[y1[:, None], x0[None, :]]
        v11 = grid[y1[:, None], x1[None, :]]
        interp = (v00 * (1 - sx[None, :]) + v10 * sx[None, :]) * (1 - sy[:, None]) + (v01 * (1 - sx[None, :]) + v11 * sx[None, :]) * sy[:, None]
        out += interp * amp
    lo, hi = float(out.min()), float(out.max())
    return (out - lo) / max(1e-6, hi - lo)


def _gen_facade_pair(
    name: str,
    base_rgb: tuple[float, float, float],
    rows: int = 16,
    cols: int = 8,
    mortar_dark: float = 0.80,
    var: float = 0.06,
    seed: int = 1,
    sz: int = 512,
    out_dir: Path | None = None,
) -> tuple[bpy.types.Image, bpy.types.Image]:
    """Seamless ceramic-tile/brick diffuse + mortar normal map (zero wrap seam!)."""
    rng = np.random.default_rng(seed)
    base = np.array(base_rgb, dtype=np.float32)
    arr = np.ones((sz, sz, 3), dtype=np.float32) * base
    hmap = np.ones((sz, sz), dtype=np.float32)
    # Pre-sample jitter per (row, col % cols) so wrapped odd rows match identically!
    jitters = rng.uniform(1.0 - var, 1.0 + var, size=(rows, cols)).astype(np.float32)
    rh = sz // rows
    cw = sz // cols
    m_w = max(2, sz // 192)
    for r in range(rows):
        off = (cw // 2) if (r % 2 == 1) else 0
        y0, y1 = r * rh, sz if r == rows - 1 else (r + 1) * rh
        for x_idx in range(sz):
            c_idx = ((x_idx - off) // cw) % cols
            lx = (x_idx - off) % cw
            if lx < m_w:
                arr[y0:y1, x_idx] = base * mortar_dark
                hmap[y0:y1, x_idx] = 0.25
            else:
                arr[y0:y1, x_idx] = base * jitters[r, c_idx]
        arr[y0:min(sz, y0 + m_w), :] = base * mortar_dark
        hmap[y0:min(sz, y0 + m_w), :] = 0.25
    # Subtle macro weathering noise
    wn = _tile_noise(sz, [(4, 0.5), (12, 0.35), (32, 0.15)], seed=seed + 100)
    arr *= (0.93 + 0.14 * wn)[:, :, None]
    hmap += (wn - 0.5) * 0.12
    diff_img = _make_tile_image(name, arr, colorspace="sRGB", out_dir=out_dir)
    norm_img = _make_tile_image(f"{name}_N", _height_to_normal(hmap, strength=2.6), colorspace="Non-Color", out_dir=out_dir)
    return diff_img, norm_img


def _gen_window_pair(name: str = "TEX_Window_Grid", out_dir: Path | None = None) -> tuple[bpy.types.Image, bpy.types.Image]:
    """512x512 4x4 multi-pane architectural glazing + roughness map (glass glossy, mullions satin)."""
    sz = 512
    rng = np.random.default_rng(42)
    arr = np.zeros((sz, sz, 3), dtype=np.float32)
    rough = np.full((sz, sz), 0.10, dtype=np.float32)
    n_grid = 4
    pane = sz // n_grid
    palette = [
        (0.08, 0.16, 0.26),
        (0.12, 0.22, 0.33),
        (0.16, 0.25, 0.34),
        (0.24, 0.31, 0.38),
        (0.30, 0.34, 0.36),  # subtle cream interior blind hint
    ]
    for r in range(n_grid):
        for c in range(n_grid):
            y0, y1 = r * pane, (r + 1) * pane
            x0, x1 = c * pane, (c + 1) * pane
            col = palette[int(rng.integers(0, len(palette)))]
            arr[y0:y1, x0:x1] = col
            grad = np.linspace(0.78, 1.32, pane, dtype=np.float32)[:, None, None]
            arr[y0:y1, x0:x1] *= grad
            # Occasional partial roller blind on top third
            if rng.random() < 0.30:
                bh = int(pane * rng.uniform(0.25, 0.45))
                arr[y1 - bh:y1, x0:x1] = arr[y1 - bh:y1, x0:x1] * 0.45 + np.array([0.46, 0.44, 0.40], dtype=np.float32) * 0.55
            # Inner glazing bar (vertical + horizontal centered inside EVERY pane!)
            frame = np.array([0.74, 0.77, 0.80], dtype=np.float32)
            ym = y0 + pane // 2
            xm = x0 + pane // 2
            arr[ym - 2:ym + 2, x0:x1] = frame * 0.90
            arr[y0:y1, xm - 2:xm + 2] = frame * 0.90
            rough[ym - 2:ym + 2, x0:x1] = 0.48
            rough[y0:y1, xm - 2:xm + 2] = 0.48
    frame = np.array([0.76, 0.79, 0.82], dtype=np.float32)
    for k in range(0, sz, pane):
        arr[k:min(sz, k + 7), :] = frame
        arr[:, k:min(sz, k + 7)] = frame
        rough[k:min(sz, k + 7), :] = 0.48
        rough[:, k:min(sz, k + 7)] = 0.48
    arr[-6:, :] = frame
    arr[:, -6:] = frame
    rough[-6:, :] = 0.48
    rough[:, -6:] = 0.48
    diff_img = _make_tile_image(name, arr, colorspace="sRGB", out_dir=out_dir)
    # glTF ORM expects G=Roughness, B=Metallic (keep B=0.35 for window glass, 0.25 for mullions)
    orm = np.zeros((sz, sz, 3), dtype=np.float32)
    orm[:, :, 0] = 1.0
    orm[:, :, 1] = rough
    orm[:, :, 2] = np.where(rough < 0.25, 0.38, 0.18)
    orm_img = _make_tile_image(f"{name}_ORM", orm, colorspace="Non-Color", out_dir=out_dir)
    return diff_img, orm_img


def _gen_solar_grid(name: str = "TEX_Solar_Grid", out_dir: Path | None = None) -> bpy.types.Image:
    sz = 256
    arr = np.ones((sz, sz, 3), dtype=np.float32) * np.array([0.04, 0.10, 0.25], dtype=np.float32)
    frame = np.array([0.68, 0.74, 0.82], dtype=np.float32)
    for k in range(0, sz, 64):
        arr[k:k + 3, :] = frame
        arr[:, k:k + 3] = frame
    for k in range(0, sz, 16):
        arr[k:k + 1, :] = arr[k:k + 1, :] * 0.65 + frame * 0.35
    return _make_tile_image(name, arr, colorspace="sRGB", out_dir=out_dir)


def _gen_pitch_turf(name: str = "TEX_Pitch_Turf", out_dir: Path | None = None) -> tuple[bpy.types.Image, bpy.types.Image]:
    """Stadium soccer pitch turf with crisp alternating dark/light mowed stripes + grass speckle."""
    sz = 512
    n1 = _tile_noise(sz, [(8, 0.35), (24, 0.35), (64, 0.30)], seed=7)
    stripe = np.sin(np.linspace(0, 2 * math.pi * 2, sz, endpoint=False))
    band = np.where(stripe >= 0, 1.08, 0.88)[:, None, None].astype(np.float32)
    base = np.array([0.11, 0.36, 0.11], dtype=np.float32)
    arr = base * band * (0.86 + 0.28 * n1)[:, :, None]
    norm = _height_to_normal(n1, strength=1.2)
    return _make_tile_image(name, arr, "sRGB", out_dir), _make_tile_image(f"{name}_N", norm, "Non-Color", out_dir)


def _gen_noisy_surface(
    name: str,
    base_rgb: tuple[float, float, float],
    var: float = 0.14,
    freqs: list[tuple[int, float]] | None = None,
    norm_str: float = 1.6,
    sz: int = 256,
    seed: int = 3,
    out_dir: Path | None = None,
    paver_grid: int = 0,
    wood_grain: bool = False,
) -> tuple[bpy.types.Image, bpy.types.Image]:
    freqs = freqs or [(6, 0.4), (18, 0.35), (48, 0.25)]
    n = _tile_noise(sz, freqs, seed=seed)
    base = np.array(base_rgb, dtype=np.float32)
    if wood_grain:
        n2 = _tile_noise(sz, [(3, 0.5), (40, 0.5)], seed=seed + 5)
        n = 0.35 * n + 0.65 * np.repeat(n2[:, ::8], 8, axis=1)[:, :sz]
    arr = base * (1.0 - var + 2.0 * var * n)[:, :, None]
    hmap = n.copy()
    if paver_grid > 0:
        step = sz // paver_grid
        for k in range(0, sz, step):
            arr[k:min(sz, k + 2), :] *= 0.80
            arr[:, k:min(sz, k + 2)] *= 0.80
            hmap[k:min(sz, k + 2), :] = 0.15
            hmap[:, k:min(sz, k + 2)] = 0.15
    return _make_tile_image(name, arr, "sRGB", out_dir), _make_tile_image(f"{name}_N", _height_to_normal(hmap, norm_str), "Non-Color", out_dir)


def _gen_goal_net_tex(name: str = "TEX_Goal_Net", out_dir: Path | None = None) -> bpy.types.Image:
    sz = 128
    arr = np.zeros((sz, sz, 3), dtype=np.float32) + np.array([0.92, 0.93, 0.94], dtype=np.float32)
    # Crisp mesh pattern via darker subtle holes so it reads as net in JPEG/GLB!
    for r in range(sz):
        for c in range(sz):
            if (r % 16) > 2 and (c % 16) > 2:
                arr[r, c] = (0.34, 0.38, 0.35)
    return _make_tile_image(name, arr, "sRGB", out_dir)


def _gen_water_normal(name: str = "TEX_Water_N", out_dir: Path | None = None) -> bpy.types.Image:
    sz = 256
    n = _tile_noise(sz, [(6, 0.5), (16, 0.3), (36, 0.2)], seed=99)
    return _make_tile_image(name, _height_to_normal(n, strength=1.2), "Non-Color", out_dir)


def _set_gltf_pbr_mat(
    mat: bpy.types.Material,
    diff_img: bpy.types.Image | None,
    roughness: float,
    metallic: float = 0.0,
    norm_img: bpy.types.Image | None = None,
    norm_strength: float = 0.65,
    orm_img: bpy.types.Image | None = None,
    base_rgb: tuple[float, float, float] | None = None,
) -> None:
    nt = mat.node_tree
    for n in list(nt.nodes):
        nt.nodes.remove(n)
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    bsdf = nt.nodes.new("ShaderNodeBsdfPrincipled")
    bsdf.inputs["Roughness"].default_value = roughness
    bsdf.inputs["Metallic"].default_value = metallic
    if diff_img is not None:
        tex = nt.nodes.new("ShaderNodeTexImage")
        tex.image = diff_img
        nt.links.new(tex.outputs["Color"], bsdf.inputs["Base Color"])
    elif base_rgb is not None:
        bsdf.inputs["Base Color"].default_value = (*base_rgb, 1.0)
    if orm_img is not None:
        t_orm = nt.nodes.new("ShaderNodeTexImage")
        t_orm.image = orm_img
        sep = nt.nodes.new("ShaderNodeSeparateColor")
        nt.links.new(t_orm.outputs["Color"], sep.inputs["Color"])
        nt.links.new(sep.outputs["Green"], bsdf.inputs["Roughness"])
        nt.links.new(sep.outputs["Blue"], bsdf.inputs["Metallic"])
    if norm_img is not None:
        t_n = nt.nodes.new("ShaderNodeTexImage")
        t_n.image = norm_img
        nmap = nt.nodes.new("ShaderNodeNormalMap")
        nmap.inputs["Strength"].default_value = norm_strength
        nt.links.new(t_n.outputs["Color"], nmap.inputs["Color"])
        nt.links.new(nmap.outputs["Normal"], bsdf.inputs["Normal"])
    nt.links.new(bsdf.outputs["BSDF"], out.inputs["Surface"])


def _flatten_solid_mat(mat: bpy.types.Material) -> None:
    nt = mat.node_tree
    bsdf = next((n for n in nt.nodes if n.bl_idname == "ShaderNodeBsdfPrincipled"), None)
    if not bsdf:
        return
    base_in = bsdf.inputs["Base Color"]
    if base_in.is_linked:
        src_node = base_in.links[0].from_node
        if src_node.bl_idname == "ShaderNodeMix" and len(src_node.inputs) > 7 and not src_node.inputs[6].is_linked:
            c1 = src_node.inputs[6].default_value
            c2 = src_node.inputs[7].default_value
            avg = [(c1[i] + c2[i]) * 0.5 for i in range(3)] + [1.0]
            nt.links.remove(base_in.links[0])
            base_in.default_value = avg
        else:
            nt.links.remove(base_in.links[0])
    norm_in = bsdf.inputs.get("Normal")
    if norm_in and norm_in.is_linked:
        nt.links.remove(norm_in.links[0])


def _ensure_tangent_box_uvs(meshes: set[bpy.types.Mesh], mat_scales: dict[str, float], default_scale: float = 4.0) -> None:
    """Tangent-space wall UVs so diagonal walls NEVER stretch 1.414x, scaled per material slot."""
    for me in meshes:
        uv_layer = me.uv_layers.active or me.uv_layers.new(name="UVMap")
        verts = me.vertices
        mats = me.materials
        for poly in me.polygons:
            mname = mats[poly.material_index].name if (poly.material_index < len(mats) and mats[poly.material_index]) else ""
            sc = mat_scales.get(mname, default_scale)
            n = poly.normal
            if abs(n.z) >= 0.7:
                for li in poly.loop_indices:
                    v = verts[me.loops[li].vertex_index].co
                    uv_layer.data[li].uv = (v.x / sc, v.y / sc)
            else:
                # True horizontal tangent along wall face: normalize(cross(Z, n))
                tx, ty = -n.y, n.x
                ln = math.hypot(tx, ty)
                if ln < 1e-6:
                    tx, ty = 1.0, 0.0
                else:
                    tx, ty = tx / ln, ty / ln
                for li in poly.loop_indices:
                    v = verts[me.loops[li].vertex_index].co
                    uv_layer.data[li].uv = ((v.x * tx + v.y * ty) / sc, v.z / sc)


def _verify_glb_images(glb_path: Path, min_jpeg_bytes: int = 1200, forbid_sat: bool = False) -> None:
    raw = glb_path.read_bytes()
    clen, _ = struct.unpack_from("<II", raw, 12)
    gltf = json.loads(raw[20:20 + clen])
    bad = []
    for im in gltf.get("images", []):
        name = im.get("name", "?")
        bv = gltf["bufferViews"][im["bufferView"]]
        if bv["byteLength"] < min_jpeg_bytes:
            bad.append((name, bv["byteLength"]))
        if forbid_sat and ("google_sat" in name.lower() or "east_campus_sat" in name.lower()):
            raise RuntimeError(f"Satellite ground texture unexpectedly exported into GLB: {name}")
    if bad:
        raise RuntimeError(f"Exported GLB contains suspiciously small/black images: {bad}")
    print(f"Checked {len(gltf.get('images', []))} image names and sizes. See tests for pixel checks.")


def main() -> int:
    if not bpy.app.background:
        raise RuntimeError("Run this exporter in Blender background mode.")
    argv = sys.argv
    argv = argv[argv.index("--") + 1 :] if "--" in argv else []
    ap = argparse.ArgumentParser()
    ap.add_argument("--src", default=str(SRC_BLEND))
    ap.add_argument("--out", default=str(OUT_GLB))
    ap.add_argument("--forbid-sat-tex", action="store_true")
    args = ap.parse_args(argv)
    out_glb = Path(args.out)

    bpy.ops.wm.open_mainfile(filepath=str(Path(args.src)), use_scripts=False)

    mat_scales: dict[str, float] = {}
    with tempfile.TemporaryDirectory(prefix="campus_glb_tex_") as td:
        tex_dir = Path(td)
        # 1. Architectural facades (seamless 512x512 diffuse + mortar normal!)
        facade_specs = {
            "MAT_Wall_ClassicCream":      ((0.77, 0.73, 0.65), 16, 8, 0.85, 0.05, 11, 0.76),
            "MAT_Wall_HeroCream":         ((0.83, 0.78, 0.70), 16, 8, 0.86, 0.05, 12, 0.68),
            "MAT_Wall_HeroLibrary":       ((0.84, 0.78, 0.68), 14, 7, 0.87, 0.04, 13, 0.64),
            "MAT_Wall_MainBeige":         ((0.83, 0.75, 0.62), 16, 8, 0.86, 0.05, 14, 0.64),
            "MAT_Wall_MainPortico":       ((0.83, 0.72, 0.65), 14, 7, 0.87, 0.04, 15, 0.62),
            "MAT_Wall_HumanitiesRed":     ((0.57, 0.24, 0.18), 20, 10, 0.76, 0.09, 16, 0.78),
            "MAT_Wall_ModernTerracotta":  ((0.60, 0.29, 0.21), 18, 9, 0.78, 0.08, 21, 0.72),
            "MAT_V15_humanities_south":   ((0.642, 0.449, 0.354), 23, 12, 0.87, 0.058, 168, 0.76),
            "MAT_V15_redbrick":           ((0.65, 0.32, 0.22), 29, 13, 0.90, 0.053, 152, 0.74),
            "MAT_V15_dorm_brick":         ((0.56, 0.30, 0.22), 28, 14, 0.90, 0.066, 154, 0.80),
            "MAT_Wall_ClassicBrick":      ((0.54, 0.27, 0.21), 20, 10, 0.76, 0.09, 17, 0.80),
            "MAT_Wall_ModernLight":       ((0.79, 0.82, 0.85), 10, 6, 0.89, 0.03, 18, 0.58),
            "MAT_Wall_ModernDorm":        ((0.70, 0.66, 0.62), 14, 7, 0.84, 0.05, 19, 0.72),
            "MAT_Wall_ModernGlass":       ((0.73, 0.77, 0.82), 10, 5, 0.87, 0.04, 20, 0.50),
            "MAT_Wall_ModernGreyPanel":   ((0.46, 0.49, 0.52), 10, 5, 0.84, 0.05, 22, 0.58),
            "MAT_Wall_GymWhiteTile":      ((0.84, 0.85, 0.86), 24, 24, 0.88, 0.04, 23, 0.52),
            "MAT_Wall_SouthDormRed":      ((0.56, 0.25, 0.19), 20, 10, 0.75, 0.09, 24, 0.76),
        }
        handled = set()
        for mn, (rgb, rows, cols, md, var, seed, rough) in facade_specs.items():
            mat = bpy.data.materials.get(mn)
            if mat:
                d_img, n_img = _gen_facade_pair(f"TEX_{mn}", rgb, rows, cols, md, var, seed, sz=512, out_dir=tex_dir)
                _set_gltf_pbr_mat(mat, d_img, roughness=rough, norm_img=n_img, norm_strength=0.45)
                mat_scales[mn] = 3.55
                handled.add(mn)

        if "MAT_Window_Glass" in bpy.data.materials:
            w_diff, w_orm = _gen_window_pair("TEX_Window_Grid", out_dir=tex_dir)
            _set_gltf_pbr_mat(bpy.data.materials["MAT_Window_Glass"], w_diff, roughness=0.14, metallic=0.35, orm_img=w_orm)
            mat_scales["MAT_Window_Glass"] = 3.55
            handled.add("MAT_Window_Glass")

        if "MAT_Solar_Panel" in bpy.data.materials:
            s_img = _gen_solar_grid("TEX_Solar_Grid", out_dir=tex_dir)
            _set_gltf_pbr_mat(bpy.data.materials["MAT_Solar_Panel"], s_img, roughness=0.14, metallic=0.45)
            mat_scales["MAT_Solar_Panel"] = 3.4
            handled.add("MAT_Solar_Panel")

        # 2. Ground, sports, roofing, bark, foliage & water PBR textures (NO flat plastic!)
        surface_defs = [
            # Continuous low-contrast stone for the end walls, with no repeated mortar grid.
            ("MAT_V15_granite_base", ((0.52, 0.48, 0.42), 0.049, [(11, 0.28), (53, 0.72)], 1.0, 256, 159, 0, False), 0.77, 0.02, 0.12, 3.4, "noise"),
            ("MAT_V15_limestone",    ((0.78, 0.74, 0.67), 0.050, [(6, 0.68), (53, 0.32)], 1.0, 256, 157, 0, False), 0.74, 0.01, 0.14, 3.8, "noise"),
            ("MAT_V15_soil_plot",    ((0.42, 0.365, 0.308), 0.14, [(9, 0.58), (25, 0.27), (67, 0.15)], 1.6, 256, 163, 0, False), 0.94, 0., 0.31, 19.0, "noise"),
            ("MAT_V15_soil_loam",    ((0.34, 0.292, 0.24), 0.28, [(6, 0.47), (21, 0.32), (43, 0.21)], 1.6, 256, 161, 0, False), 0.96, 0., 0.33, 12.0, "noise"),
            ("MAT_V15_field_olive",  ((0.31, 0.376, 0.178), 0.18, [(8, 0.55), (28, 0.28), (53, 0.17)], 1.4, 256, 160, 0, False), 0.96, 0., 0.24, 16., "noise"),
            ("MAT_V15_dorm_roof",    ((0.384, 0.41, 0.43), 0.085, [(7, 0.34), (38, 0.66)], 1.2, 256, 165, 0, False), 0.80, 0., 0.24, 5.0, "noise"),
            ("MAT_Pitch_Turf",       None, 0.86, 0.0, 0.45, 16.0, "pitch"),
            ("MAT_Track_Red",        ((0.58, 0.17, 0.13), 0.10, [(16, 0.3), (48, 0.7)], 1.6, 256, 31, 0, False), 0.78, 0.0, 0.55, 3.5, "noise"),
            ("MAT_Road_Asphalt",     ((0.18, 0.19, 0.21), 0.12, [(8, 0.35), (28, 0.35), (64, 0.3)], 1.8, 256, 32, 0, False), 0.82, 0.0, 0.55, 6.0, "noise"),
            ("MAT_Road_Path",        ((0.54, 0.50, 0.46), 0.09, [(10, 0.4), (32, 0.6)], 1.6, 256, 33, 8, False), 0.84, 0.0, 0.55, 3.2, "noise"),
            ("MAT_Plaza_Stone",      ((0.68, 0.66, 0.62), 0.08, [(6, 0.5), (20, 0.5)], 1.8, 256, 34, 4, False), 0.72, 0.0, 0.50, 4.8, "noise"),
            ("MAT_Plinth_Stone",     ((0.48, 0.47, 0.45), 0.09, [(8, 0.4), (24, 0.6)], 1.8, 256, 35, 4, False), 0.78, 0.0, 0.50, 3.6, "noise"),
            ("MAT_Trim_Concrete",    ((0.64, 0.63, 0.60), 0.06, [(6, 0.5), (24, 0.5)], 1.1, 256, 36, 0, False), 0.76, 0.0, 0.35, 5.0, "noise"),
            ("MAT_Lawn_Grass",       ((0.20, 0.38, 0.12), 0.18, [(6, 0.4), (18, 0.35), (48, 0.25)], 1.5, 256, 37, 0, False), 0.92, 0.0, 0.45, 14.0, "noise"),
            ("MAT_Lawn_Park",        ((0.23, 0.36, 0.16), 0.14, [(4, 0.5), (14, 0.5)], 1.2, 256, 38, 0, False), 0.94, 0.0, 0.35, 18.0, "noise"),
            ("MAT_Ground_CampusBase",((0.28, 0.34, 0.24), 0.12, [(4, 0.5), (12, 0.5)], 1.0, 256, 39, 0, False), 0.95, 0.0, 0.25, 22.0, "noise"),
            ("MAT_Roof_FlatGrey",    ((0.44, 0.45, 0.46), 0.10, [(6, 0.5), (24, 0.5)], 1.3, 256, 40, 0, False), 0.86, 0.0, 0.40, 8.0, "noise"),
            ("MAT_Roof_Slate",       ((0.22, 0.25, 0.31), 0.12, [(12, 0.3), (36, 0.7)], 2.0, 256, 41, 12, False), 0.68, 0.0, 0.60, 4.0, "noise"),
            ("MAT_Roof_Terracotta",  ((0.58, 0.26, 0.19), 0.12, [(10, 0.4), (32, 0.6)], 2.0, 256, 42, 10, False), 0.70, 0.0, 0.55, 4.0, "noise"),
            ("MAT_Tree_Bark",        ((0.28, 0.20, 0.14), 0.18, [(6, 0.3), (24, 0.7)], 2.2, 256, 43, 0, True), 0.92, 0.0, 0.65, 1.8, "noise"),
            ("MAT_Foliage_Camphor",  ((0.22, 0.40, 0.14), 0.22, [(10, 0.35), (32, 0.65)], 1.4, 256, 44, 0, False), 0.78, 0.0, 0.40, 2.5, "noise"),
            ("MAT_Foliage_InnerDark",((0.12, 0.25, 0.08), 0.18, [(10, 0.4), (28, 0.6)], 1.2, 256, 45, 0, False), 0.85, 0.0, 0.35, 2.5, "noise"),
            ("MAT_Foliage_Ginkgo",   ((0.40, 0.48, 0.14), 0.20, [(10, 0.35), (30, 0.65)], 1.3, 256, 46, 0, False), 0.76, 0.0, 0.38, 2.5, "noise"),
            ("MAT_Foliage_Cypress",  ((0.15, 0.30, 0.12), 0.18, [(10, 0.4), (32, 0.6)], 1.4, 256, 47, 0, False), 0.80, 0.0, 0.38, 2.5, "noise"),
            ("MAT_Foliage_Willow",   ((0.28, 0.46, 0.18), 0.18, [(8, 0.4), (28, 0.6)], 1.2, 256, 48, 0, False), 0.76, 0.0, 0.35, 2.5, "noise"),
            ("MAT_Shrub_Hedge",      ((0.17, 0.34, 0.11), 0.22, [(12, 0.4), (36, 0.6)], 1.6, 256, 49, 0, False), 0.84, 0.0, 0.45, 2.0, "noise"),
            ("MAT_Ivy_Foliage",      ((0.10, 0.24, 0.07), 0.24, [(14, 0.4), (38, 0.6)], 1.8, 256, 50, 0, False), 0.82, 0.0, 0.48, 1.8, "noise"),
            ("MAT_Red_Granite",      ((0.44, 0.15, 0.14), 0.18, [(16, 0.4), (48, 0.6)], 1.4, 256, 51, 0, False), 0.18, 0.0, 0.20, 1.2, "noise"),
        ]
        for mn, params, rough, metal, nstr, uv_sc, kind in surface_defs:
            mat = bpy.data.materials.get(mn)
            if not mat:
                continue
            if kind == "pitch":
                d_img, n_img = _gen_pitch_turf(f"TEX_{mn}", out_dir=tex_dir)
            else:
                rgb, var, freqs, n_s, sz_t, seed, pgrid, wgrain = params
                d_img, n_img = _gen_noisy_surface(f"TEX_{mn}", rgb, var, freqs, n_s, sz_t, seed, tex_dir, pgrid, wgrain)
            _set_gltf_pbr_mat(mat, d_img, roughness=rough, metallic=metal, norm_img=n_img, norm_strength=nstr)
            mat_scales[mn] = uv_sc
            handled.add(mn)

        if "MAT_Water_Canal" in bpy.data.materials:
            wn = _gen_water_normal("TEX_Water_N", out_dir=tex_dir)
            _set_gltf_pbr_mat(bpy.data.materials["MAT_Water_Canal"], None, roughness=0.06, metallic=0.10, norm_img=wn, norm_strength=0.35, base_rgb=(0.06, 0.18, 0.22))
            mat_scales["MAT_Water_Canal"] = 10.0
            handled.add("MAT_Water_Canal")

        if "MAT_Goal_Net" in bpy.data.materials:
            gn = _gen_goal_net_tex("TEX_Goal_Net", out_dir=tex_dir)
            _set_gltf_pbr_mat(bpy.data.materials["MAT_Goal_Net"], gn, roughness=0.78, metallic=0.0)
            mat_scales["MAT_Goal_Net"] = 1.6
            handled.add("MAT_Goal_Net")

        for mat in bpy.data.materials:
            if mat.name not in handled:
                _flatten_solid_mat(mat)

        # Select exportable meshes (skip GRASS_Tile_* & ENV_Horizon_Plain)
        bpy.ops.object.select_all(action="DESELECT")
        export_objs = []
        uv_meshes: set[bpy.types.Mesh] = set()
        for obj in bpy.data.objects:
            if obj.type != "MESH":
                continue
            if obj.name.startswith("GRASS_Tile_") or obj.name == "ENV_Horizon_Plain":
                continue
            obj.select_set(True)
            export_objs.append(obj)
            if any(m and m.name in handled for m in obj.data.materials):
                uv_meshes.add(obj.data)

        # Blender requires triangles or quads when calculating tangent space.
        import bmesh
        for mesh in uv_meshes:
            if any(len(poly.vertices)>4 for poly in mesh.polygons):
                bm=bmesh.new()
                bm.from_mesh(mesh)
                bmesh.ops.triangulate(bm, faces=[face for face in bm.faces if len(face.verts)>4])
                bm.to_mesh(mesh)
                bm.free()
                mesh.update()
        _ensure_tangent_box_uvs(uv_meshes, mat_scales, default_scale=4.0)
        print(f"Exporting {len(export_objs)} objects ({len(uv_meshes)} PBR UV'd meshes)...")

        out_glb.parent.mkdir(parents=True, exist_ok=True)
        bpy.ops.export_scene.gltf(
            filepath=str(out_glb),
            export_format="GLB",
            use_selection=True,
            export_yup=True,
            export_apply=False,
            export_texcoords=True,
            export_normals=True,
            export_tangents=True,
            export_materials="EXPORT",
            export_image_format="JPEG",
            export_jpeg_quality=86,
            export_cameras=False,
            export_lights=False,
        )
    mb = out_glb.stat().st_size / (1024 * 1024)
    _verify_glb_images(out_glb, forbid_sat=args.forbid_sat_tex)
    print(f"SAVED GLB: {out_glb} ({mb:.2f} MB)")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
