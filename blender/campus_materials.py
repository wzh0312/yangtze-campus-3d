"""Shared PBR material library builder for Yangtze University East Campus (Blender 5.3+)."""

from __future__ import annotations


import bpy


def _new_pbr_mat(
    name: str,
    color: tuple[float, float, float],
    roughness: float = 0.55,
    metallic: float = 0.0,
    specular: float = 0.5,
    noise_scale: float = 0.0,
    noise_var: float = 0.0,
    coat: float = 0.0,
    emission: tuple[tuple[float, float, float], float] | None = None,
) -> bpy.types.Material:
    if name in bpy.data.materials:
        return bpy.data.materials[name]
    mat = bpy.data.materials.new(name=name)
    nt = mat.node_tree
    bsdf = next(n for n in nt.nodes if n.bl_idname == "ShaderNodeBsdfPrincipled")
    bsdf.inputs["Base Color"].default_value = (*color, 1.0)
    bsdf.inputs["Roughness"].default_value = roughness
    bsdf.inputs["Metallic"].default_value = metallic
    if "Specular IOR Level" in bsdf.inputs:
        bsdf.inputs["Specular IOR Level"].default_value = specular
    if coat > 0.0 and "Coat Weight" in bsdf.inputs:
        bsdf.inputs["Coat Weight"].default_value = coat
    if emission is not None:
        bsdf.inputs["Emission Color"].default_value = (*emission[0], 1.0)
        bsdf.inputs["Emission Strength"].default_value = emission[1]

    if noise_scale > 0.0 and noise_var > 0.0:
        tex_coord = nt.nodes.new("ShaderNodeTexCoord")
        noise = nt.nodes.new("ShaderNodeTexNoise")
        noise.inputs["Scale"].default_value = noise_scale
        noise.inputs["Detail"].default_value = 4.0
        noise.inputs["Roughness"].default_value = 0.55

        mix = nt.nodes.new("ShaderNodeMix")
        mix.data_type = "RGBA"
        c_lo = tuple(max(0.0, c * (1.0 - noise_var)) for c in color)
        c_hi = tuple(min(1.0, c * (1.0 + noise_var)) for c in color)
        mix.inputs[6].default_value = (*c_lo, 1.0)
        mix.inputs[7].default_value = (*c_hi, 1.0)

        bump = nt.nodes.new("ShaderNodeBump")
        bump.inputs["Strength"].default_value = min(0.18, noise_var * 0.6)
        bump.inputs["Distance"].default_value = 0.1

        nt.links.new(tex_coord.outputs["Object"], noise.inputs["Vector"])
        nt.links.new(noise.outputs["Fac"], mix.inputs[0])
        nt.links.new(mix.outputs[2], bsdf.inputs["Base Color"])
        nt.links.new(noise.outputs["Fac"], bump.inputs["Height"])
        nt.links.new(bump.outputs["Normal"], bsdf.inputs["Normal"])

    return mat


def _make_wall_uv_socket(nt: bpy.types.NodeTree, tc: bpy.types.Node):
    """Map world/object (X + Y, Z, 0) so 2D Brick shaders stay sharp on N/S AND E/W walls!"""
    sep = nt.nodes.new("ShaderNodeSeparateXYZ")
    add_xy = nt.nodes.new("ShaderNodeMath")
    add_xy.operation = "ADD"
    comb = nt.nodes.new("ShaderNodeCombineXYZ")
    nt.links.new(tc.outputs["Object"], sep.inputs["Vector"])
    nt.links.new(sep.outputs["X"], add_xy.inputs[0])
    nt.links.new(sep.outputs["Y"], add_xy.inputs[1])
    nt.links.new(add_xy.outputs["Value"], comb.inputs["X"])
    nt.links.new(sep.outputs["Z"], comb.inputs["Y"])
    return comb.outputs["Vector"]


def _new_facade_mat(
    name: str,
    color: tuple[float, float, float],
    roughness: float = 0.72,
    tile_scale: float = 2.8,
    brick_aspect: float = 0.38,
    mortar_dark: float = 0.80,
    noise_var: float = 0.08,
) -> bpy.types.Material:
    """Architectural ceramic-tile / brick cladding with subtle mortar grid, macro weathering & bump."""
    if name in bpy.data.materials:
        return bpy.data.materials[name]
    mat = bpy.data.materials.new(name=name)
    nt = mat.node_tree
    bsdf = next(n for n in nt.nodes if n.bl_idname == "ShaderNodeBsdfPrincipled")
    bsdf.inputs["Roughness"].default_value = roughness
    if "Specular IOR Level" in bsdf.inputs:
        bsdf.inputs["Specular IOR Level"].default_value = 0.38

    tc = nt.nodes.new("ShaderNodeTexCoord")
    brick = nt.nodes.new("ShaderNodeTexBrick")
    brick.inputs["Scale"].default_value = tile_scale
    brick.inputs["Brick Width"].default_value = 0.52
    brick.inputs["Row Height"].default_value = 0.52 * brick_aspect
    brick.inputs["Mortar Size"].default_value = 0.018
    brick.inputs["Mortar Smooth"].default_value = 0.15
    c1 = tuple(max(0.0, c * (1.0 - noise_var * 0.6)) for c in color)
    c2 = tuple(min(1.0, c * (1.0 + noise_var * 0.6)) for c in color)
    cm = tuple(max(0.0, c * mortar_dark) for c in color)
    brick.inputs["Color1"].default_value = (*c1, 1.0)
    brick.inputs["Color2"].default_value = (*c2, 1.0)
    brick.inputs["Mortar"].default_value = (*cm, 1.0)

    noise = nt.nodes.new("ShaderNodeTexNoise")
    noise.inputs["Scale"].default_value = 0.16
    noise.inputs["Detail"].default_value = 4.0
    noise.inputs["Roughness"].default_value = 0.6

    mix_w = nt.nodes.new("ShaderNodeMix")
    mix_w.data_type = "RGBA"
    mix_w.blend_type = "MULTIPLY"
    mix_w.inputs[0].default_value = 0.22
    wall_uv = _make_wall_uv_socket(nt, tc)
    nt.links.new(wall_uv, brick.inputs["Vector"])
    nt.links.new(tc.outputs["Object"], noise.inputs["Vector"])
    nt.links.new(brick.outputs["Color"], mix_w.inputs[6])
    nt.links.new(noise.outputs["Color"], mix_w.inputs[7])
    nt.links.new(mix_w.outputs[2], bsdf.inputs["Base Color"])

    bump = nt.nodes.new("ShaderNodeBump")
    bump.inputs["Strength"].default_value = 0.14
    bump.inputs["Distance"].default_value = 0.04
    nt.links.new(brick.outputs["Fac"], bump.inputs["Height"])
    nt.links.new(bump.outputs["Normal"], bsdf.inputs["Normal"])
    return mat


def _new_window_grid_mat(name: str = "MAT_Window_Glass") -> bpy.types.Material:
    """Multi-pane architectural glazing with crisp aluminum mullions + varied room/blind interior tint."""
    if name in bpy.data.materials:
        return bpy.data.materials[name]
    mat = bpy.data.materials.new(name=name)
    nt = mat.node_tree
    bsdf = next(n for n in nt.nodes if n.bl_idname == "ShaderNodeBsdfPrincipled")
    bsdf.inputs["Metallic"].default_value = 0.28
    bsdf.inputs["Roughness"].default_value = 0.12
    if "Specular IOR Level" in bsdf.inputs:
        bsdf.inputs["Specular IOR Level"].default_value = 0.92
    if "Coat Weight" in bsdf.inputs:
        bsdf.inputs["Coat Weight"].default_value = 0.85

    tc = nt.nodes.new("ShaderNodeTexCoord")
    # Brick node generates crisp repeating window panes + aluminum mullions!
    brick = nt.nodes.new("ShaderNodeTexBrick")
    brick.offset = 0.0
    brick.inputs["Scale"].default_value = 0.58
    brick.inputs["Brick Width"].default_value = 0.95
    brick.inputs["Row Height"].default_value = 1.05
    brick.inputs["Mortar Size"].default_value = 0.055
    brick.inputs["Mortar Smooth"].default_value = 0.04
    brick.inputs["Color1"].default_value = (0.04, 0.09, 0.16, 1.0)  # deep reflective blue-slate glass
    brick.inputs["Color2"].default_value = (0.14, 0.20, 0.26, 1.0)  # lighter sky/blind reflection
    brick.inputs["Mortar"].default_value = (0.68, 0.71, 0.74, 1.0)  # crisp silver-white aluminum frame

    # Subtle room-by-room brightness & warm office blind variation
    noise = nt.nodes.new("ShaderNodeTexNoise")
    noise.inputs["Scale"].default_value = 0.28
    noise.inputs["Detail"].default_value = 1.5
    wall_uv = _make_wall_uv_socket(nt, tc)
    nt.links.new(wall_uv, brick.inputs["Vector"])
    nt.links.new(wall_uv, noise.inputs["Vector"])

    # Make mullions matte metal, panes glossy glass
    r_map = nt.nodes.new("ShaderNodeMapRange")
    r_map.inputs["From Min"].default_value = 0.0
    r_map.inputs["From Max"].default_value = 1.0
    r_map.inputs["To Min"].default_value = 0.08
    r_map.inputs["To Max"].default_value = 0.42
    nt.links.new(brick.outputs["Fac"], r_map.inputs["Value"])
    nt.links.new(r_map.outputs["Result"], bsdf.inputs["Roughness"])

    bump = nt.nodes.new("ShaderNodeBump")
    bump.inputs["Strength"].default_value = 0.22
    bump.inputs["Distance"].default_value = 0.03
    nt.links.new(brick.outputs["Fac"], bump.inputs["Height"])
    nt.links.new(bump.outputs["Normal"], bsdf.inputs["Normal"])

    # Subtle warm occupied-room hint behind ~20% of panes
    ramp = nt.nodes.new("ShaderNodeValToRGB")
    ramp.color_ramp.elements[0].position = 0.62
    ramp.color_ramp.elements[0].color = (0.0, 0.0, 0.0, 1.0)
    ramp.color_ramp.elements[1].position = 0.84
    ramp.color_ramp.elements[1].color = (0.42, 0.34, 0.22, 1.0)
    nt.links.new(noise.outputs["Fac"], ramp.inputs["Fac"])
    nt.links.new(brick.outputs["Color"], bsdf.inputs["Base Color"])
    nt.links.new(ramp.outputs["Color"], bsdf.inputs["Emission Color"])
    bsdf.inputs["Emission Strength"].default_value = 0.28
    return mat


def _new_lush_lawn_mat(name: str = "MAT_Lawn_Grass") -> bpy.types.Material:
    """Rich multi-scale natural campus grass (mowing stripes + clover/soil patches + micro-blade bump)."""
    if name in bpy.data.materials:
        return bpy.data.materials[name]
    mat = bpy.data.materials.new(name=name)
    nt = mat.node_tree
    bsdf = next(n for n in nt.nodes if n.bl_idname == "ShaderNodeBsdfPrincipled")
    bsdf.inputs["Roughness"].default_value = 0.90
    if "Specular IOR Level" in bsdf.inputs:
        bsdf.inputs["Specular IOR Level"].default_value = 0.14

    tc = nt.nodes.new("ShaderNodeTexCoord")
    # Macro natural meadow patches (lush dark emerald vs warm sunlit yellow-green)
    n_macro = nt.nodes.new("ShaderNodeTexNoise")
    n_macro.inputs["Scale"].default_value = 0.035
    n_macro.inputs["Detail"].default_value = 5.0
    n_macro.inputs["Roughness"].default_value = 0.62
    nt.links.new(tc.outputs["Object"], n_macro.inputs["Vector"])

    ramp = nt.nodes.new("ShaderNodeValToRGB")
    els = ramp.color_ramp.elements
    els[0].position = 0.30
    els[0].color = (0.06, 0.16, 0.04, 1.0)
    els[1].position = 0.72
    els[1].color = (0.16, 0.30, 0.08, 1.0)
    mid = ramp.color_ramp.elements.new(0.52)
    mid.color = (0.11, 0.24, 0.06, 1.0)
    nt.links.new(n_macro.outputs["Fac"], ramp.inputs["Fac"])

    # Faint lawnmower striping along X axis
    wave = nt.nodes.new("ShaderNodeTexWave")
    wave.wave_type = "BANDS"
    wave.bands_direction = "X"
    wave.inputs["Scale"].default_value = 0.22
    wave.inputs["Distortion"].default_value = 0.35
    nt.links.new(tc.outputs["Object"], wave.inputs["Vector"])

    mix_stripe = nt.nodes.new("ShaderNodeMix")
    mix_stripe.data_type = "RGBA"
    mix_stripe.inputs[0].default_value = 0.16
    mix_stripe.inputs[7].default_value = (0.19, 0.33, 0.10, 1.0)
    nt.links.new(ramp.outputs["Color"], mix_stripe.inputs[6])
    nt.links.new(wave.outputs["Color"], mix_stripe.inputs[0])
    # Wait keep stripe subtle by multiplying wave fac via Math!
    m_s = nt.nodes.new("ShaderNodeMath")
    m_s.operation = "MULTIPLY"
    m_s.inputs[1].default_value = 0.18
    nt.links.new(wave.outputs["Fac"], m_s.inputs[0])
    nt.links.new(m_s.outputs["Value"], mix_stripe.inputs[0])
    nt.links.new(mix_stripe.outputs[2], bsdf.inputs["Base Color"])

    # High-frequency blade-clump micro-bump
    n_micro = nt.nodes.new("ShaderNodeTexNoise")
    n_micro.inputs["Scale"].default_value = 3.2
    n_micro.inputs["Detail"].default_value = 8.0
    n_micro.inputs["Roughness"].default_value = 0.72
    nt.links.new(tc.outputs["Object"], n_micro.inputs["Vector"])
    bump = nt.nodes.new("ShaderNodeBump")
    bump.inputs["Strength"].default_value = 0.38
    bump.inputs["Distance"].default_value = 0.12
    nt.links.new(n_micro.outputs["Fac"], bump.inputs["Height"])
    nt.links.new(bump.outputs["Normal"], bsdf.inputs["Normal"])
    return mat


def _new_foliage_mat(name: str, color: tuple[float, float, float]) -> bpy.types.Material:
    mat = _new_pbr_mat(name, color, roughness=0.72, noise_scale=1.6, noise_var=0.24)
    bsdf = next(n for n in mat.node_tree.nodes if n.bl_idname == "ShaderNodeBsdfPrincipled")
    if "Subsurface Weight" in bsdf.inputs:
        bsdf.inputs["Subsurface Weight"].default_value = 0.18
    if "Subsurface Scale" in bsdf.inputs:
        bsdf.inputs["Subsurface Scale"].default_value = 0.15
    return mat


def _new_solar_mat(name: str = "MAT_Solar_Panel") -> bpy.types.Material:
    if name in bpy.data.materials:
        return bpy.data.materials[name]
    mat = bpy.data.materials.new(name=name)
    nt = mat.node_tree
    bsdf = next(n for n in nt.nodes if n.bl_idname == "ShaderNodeBsdfPrincipled")
    bsdf.inputs["Metallic"].default_value = 0.35
    bsdf.inputs["Roughness"].default_value = 0.14
    if "Coat Weight" in bsdf.inputs:
        bsdf.inputs["Coat Weight"].default_value = 0.9
    if "Coat Roughness" in bsdf.inputs:
        bsdf.inputs["Coat Roughness"].default_value = 0.06

    tc = nt.nodes.new("ShaderNodeTexCoord")
    brick = nt.nodes.new("ShaderNodeTexBrick")
    brick.inputs["Scale"].default_value = 3.5
    brick.inputs["Mortar Size"].default_value = 0.03
    brick.inputs["Color1"].default_value = (0.04, 0.08, 0.19, 1.0)
    brick.inputs["Color2"].default_value = (0.06, 0.12, 0.25, 1.0)
    brick.inputs["Mortar"].default_value = (0.62, 0.68, 0.75, 1.0)
    brick.inputs["Row Height"].default_value = 0.25
    brick.inputs["Brick Width"].default_value = 0.5
    nt.links.new(tc.outputs["Generated"], brick.inputs["Vector"])
    nt.links.new(brick.outputs["Color"], bsdf.inputs["Base Color"])
    return mat


def build_campus_materials() -> dict[str, bpy.types.Material]:
    mats: dict[str, bpy.types.Material] = {
        "ground_campus_base": _new_pbr_mat("MAT_Ground_CampusBase", (0.21, 0.25, 0.19), roughness=0.95, noise_scale=0.04, noise_var=0.10),
        "lawn_park": _new_pbr_mat("MAT_Lawn_Park", (0.14, 0.24, 0.09), roughness=0.90, noise_scale=0.09, noise_var=0.12),
        "motto_granite": _new_pbr_mat("MAT_Motto_Granite", (0.58, 0.56, 0.52), roughness=0.62, noise_scale=1.2, noise_var=0.14),
        "geo_limestone": _new_pbr_mat("MAT_Geo_Limestone", (0.62, 0.58, 0.49), roughness=0.72, noise_scale=1.8, noise_var=0.12),
        "geo_slate": _new_pbr_mat("MAT_Geo_Slate", (0.24, 0.29, 0.34), roughness=0.68, noise_scale=2.0, noise_var=0.14),
        "geo_ochre": _new_pbr_mat("MAT_Geo_Ochre", (0.56, 0.39, 0.21), roughness=0.76, noise_scale=1.6, noise_var=0.16),
        "geo_redstone": _new_pbr_mat("MAT_Geo_Redstone", (0.48, 0.23, 0.18), roughness=0.74, noise_scale=1.6, noise_var=0.15),
        "horizon": _new_pbr_mat("MAT_Horizon_Plain", (0.18, 0.22, 0.16), roughness=0.96, noise_scale=0.015, noise_var=0.12),
        "road_asphalt": _new_pbr_mat("MAT_Road_Asphalt", (0.075, 0.08, 0.09), roughness=0.76, noise_scale=0.6, noise_var=0.12),
        "road_path": _new_pbr_mat("MAT_Road_Path", (0.34, 0.32, 0.29), roughness=0.84, noise_scale=0.8, noise_var=0.08),
        "plaza_stone": _new_pbr_mat("MAT_Plaza_Stone", (0.48, 0.46, 0.42), roughness=0.70, noise_scale=0.35, noise_var=0.09),
        "plaza_sand": _new_pbr_mat("MAT_Plaza_Sand", (0.40, 0.32, 0.24), roughness=0.92, noise_scale=0.18, noise_var=0.12),
        "lawn_grass": _new_lush_lawn_mat("MAT_Lawn_Grass"),
        "agri_soil": _new_pbr_mat("MAT_Agri_Bed", (0.13, 0.22, 0.08), roughness=0.95, noise_scale=0.35, noise_var=0.22),
        "track_red": _new_pbr_mat("MAT_Track_Red", (0.48, 0.11, 0.08), roughness=0.76, noise_scale=0.6, noise_var=0.08),
        "pitch_turf": _new_pbr_mat("MAT_Pitch_Turf", (0.08, 0.28, 0.09), roughness=0.88, noise_scale=0.3, noise_var=0.14),
        "court_blue": _new_pbr_mat("MAT_Court_Blue", (0.09, 0.22, 0.46), roughness=0.64),
        "court_orange": _new_pbr_mat("MAT_Court_Orange", (0.54, 0.21, 0.12), roughness=0.68),
        "court_green": _new_pbr_mat("MAT_Court_Green", (0.10, 0.28, 0.16), roughness=0.70),
        "line_white": _new_pbr_mat("MAT_Line_White", (0.86, 0.86, 0.83), roughness=0.65),
        "water": _new_pbr_mat("MAT_Water_Canal", (0.04, 0.11, 0.15), roughness=0.06, specular=0.8, noise_scale=0.5, noise_var=0.05),
        # Architecture (textured ceramic tile / brick cladding + multi-pane window grid!)
        "wall_classic_cream": _new_facade_mat("MAT_Wall_ClassicCream", (0.68, 0.63, 0.54), roughness=0.74, tile_scale=3.2, noise_var=0.09),
        "wall_hero_cream": _new_facade_mat("MAT_Wall_HeroCream", (0.76, 0.69, 0.59), roughness=0.64, tile_scale=3.0, noise_var=0.07),
        "wall_hero_library": _new_facade_mat("MAT_Wall_HeroLibrary", (0.78, 0.70, 0.59), roughness=0.60, tile_scale=2.8, noise_var=0.06),
        "wall_main_beige": _new_facade_mat("MAT_Wall_MainBeige", (0.77, 0.67, 0.52), roughness=0.62, tile_scale=3.4, brick_aspect=0.45, mortar_dark=0.84, noise_var=0.08),
        "wall_main_portico": _new_facade_mat("MAT_Wall_MainPortico", (0.78, 0.64, 0.56), roughness=0.60, tile_scale=3.0, brick_aspect=0.48, mortar_dark=0.86, noise_var=0.06),
        "wall_humanities_red": _new_facade_mat("MAT_Wall_HumanitiesRed", (0.49, 0.21, 0.16), roughness=0.76, tile_scale=4.2, brick_aspect=0.32, mortar_dark=0.72, noise_var=0.14),
        "flower_yellow": _new_pbr_mat("MAT_Flower_Yellow", (0.78, 0.64, 0.08), roughness=0.88, noise_scale=1.4, noise_var=0.30),
        "flower_orange": _new_pbr_mat("MAT_Flower_Orange", (0.72, 0.28, 0.05), roughness=0.88, noise_scale=1.6, noise_var=0.30),
        "sign_red": _new_pbr_mat("MAT_Sign_YangtzeRed", (0.74, 0.06, 0.05), roughness=0.32, metallic=0.1, emission=((0.85, 0.08, 0.06), 0.35)),
        "corner_blue_glass": _new_pbr_mat("MAT_Corner_BlueGlass", (0.08, 0.22, 0.42), roughness=0.08, metallic=0.35, specular=0.95, coat=0.9),
        "wall_classic_brick": _new_facade_mat("MAT_Wall_ClassicBrick", (0.46, 0.23, 0.18), roughness=0.80, tile_scale=4.0, brick_aspect=0.34, mortar_dark=0.74, noise_var=0.13),
        "wall_modern_light": _new_facade_mat("MAT_Wall_ModernLight", (0.70, 0.73, 0.76), roughness=0.58, tile_scale=2.2, brick_aspect=0.55, mortar_dark=0.88, noise_var=0.05),
        "wall_modern_dorm": _new_facade_mat("MAT_Wall_ModernDorm", (0.62, 0.58, 0.54), roughness=0.72, tile_scale=3.0, noise_var=0.08),
        "wall_modern_glass": _new_facade_mat("MAT_Wall_ModernGlass", (0.66, 0.70, 0.74), roughness=0.50, tile_scale=2.0, brick_aspect=0.60, mortar_dark=0.86, noise_var=0.05),
        "wall_modern_gym": _new_pbr_mat("MAT_Wall_ModernGym", (0.76, 0.78, 0.80), roughness=0.54),
        "trim_concrete": _new_pbr_mat("MAT_Trim_Concrete", (0.50, 0.49, 0.46), roughness=0.75, noise_scale=0.5, noise_var=0.06),
        "plinth_stone": _new_pbr_mat("MAT_Plinth_Stone", (0.37, 0.36, 0.34), roughness=0.78, noise_scale=0.4, noise_var=0.08),
        "sculpture_silver": _new_pbr_mat("MAT_Sculpture_Silver", (0.84, 0.87, 0.90), roughness=0.16, metallic=0.92, specular=0.95),
        "sculpture_blue": _new_pbr_mat("MAT_Sculpture_Blue", (0.14, 0.42, 0.78), roughness=0.28, metallic=0.45, coat=0.75),
        "window_glass": _new_window_grid_mat("MAT_Window_Glass"),
        "atrium_glow": _new_pbr_mat("MAT_Atrium_Glow", (0.14, 0.24, 0.34), roughness=0.10, metallic=0.25, coat=0.85, emission=((0.98, 0.82, 0.52), 0.55)),
        "roof_flat": _new_pbr_mat("MAT_Roof_FlatGrey", (0.28, 0.28, 0.28), roughness=0.86, noise_scale=0.25, noise_var=0.10),
        "roof_slate": _new_pbr_mat("MAT_Roof_Slate", (0.13, 0.15, 0.20), roughness=0.64, noise_scale=0.5, noise_var=0.09),
        "roof_vault_white": _new_pbr_mat("MAT_Roof_VaultWhite", (0.78, 0.80, 0.83), roughness=0.40, metallic=0.18),
        "roof_blue": _new_pbr_mat("MAT_Roof_BlueMetal", (0.12, 0.24, 0.42), roughness=0.38, metallic=0.48),
        "roof_terracotta": _new_pbr_mat("MAT_Roof_Terracotta", (0.48, 0.18, 0.13), roughness=0.70),
        "solar": _new_solar_mat("MAT_Solar_Panel"),
        # Nature & props (translucent lush foliage!)
        "bark": _new_pbr_mat("MAT_Tree_Bark", (0.19, 0.13, 0.09), roughness=0.92, noise_scale=1.5, noise_var=0.15),
        "foliage_camphor": _new_foliage_mat("MAT_Foliage_Camphor", (0.09, 0.22, 0.06)),
        "foliage_ginkgo": _new_foliage_mat("MAT_Foliage_Ginkgo", (0.24, 0.31, 0.07)),
        "foliage_cypress": _new_foliage_mat("MAT_Foliage_Cypress", (0.06, 0.16, 0.05)),
        "grass_tuft": _new_foliage_mat("MAT_Grass_Tuft", (0.14, 0.29, 0.08)),
        "shrub_hedge": _new_foliage_mat("MAT_Shrub_Hedge", (0.08, 0.20, 0.06)),
        "metal_dark": _new_pbr_mat("MAT_Metal_Dark", (0.14, 0.15, 0.17), roughness=0.36, metallic=0.82),
        "iron_fence": _new_pbr_mat("MAT_Iron_Fence", (0.10, 0.11, 0.13), roughness=0.40, metallic=0.80),
        "wood_bench": _new_pbr_mat("MAT_Wood_Bench", (0.34, 0.20, 0.11), roughness=0.66),
        "gate_accent": _new_pbr_mat("MAT_Gate_AccentRed", (0.46, 0.09, 0.08), roughness=0.48),
        "gate_gold": _new_pbr_mat("MAT_Gate_Gold", (0.86, 0.68, 0.24), roughness=0.26, metallic=0.92, specular=0.95),
        "bark_white": _new_pbr_mat("MAT_Tree_BarkWhite", (0.82, 0.81, 0.78), roughness=0.90),
        "foliage_inner_dark": _new_foliage_mat("MAT_Foliage_InnerDark", (0.04, 0.11, 0.03)),
        "foliage_willow": _new_foliage_mat("MAT_Foliage_Willow", (0.15, 0.29, 0.09)),
        "goal_net": _new_pbr_mat("MAT_Goal_Net", (0.90, 0.91, 0.92), roughness=0.78),
        "hoop_orange": _new_pbr_mat("MAT_Hoop_Orange", (0.82, 0.26, 0.05), roughness=0.38, metallic=0.35),
        "wall_modern_terracotta": _new_facade_mat("MAT_Wall_ModernTerracotta", (0.54, 0.26, 0.19), roughness=0.72, tile_scale=3.2, brick_aspect=0.36, mortar_dark=0.78, noise_var=0.10),
        "glass_green_stair": _new_pbr_mat("MAT_Glass_GreenStair", (0.10, 0.34, 0.28), roughness=0.10, metallic=0.32, specular=0.92, coat=0.88),
        "bleacher_seat_orange": _new_pbr_mat("MAT_Bleacher_SeatOrange", (0.72, 0.30, 0.12), roughness=0.58),
        "pond_bridge_teal": _new_pbr_mat("MAT_Pond_BridgeTeal", (0.12, 0.48, 0.42), roughness=0.42, metallic=0.25),
        "line_yellow": _new_pbr_mat("MAT_Line_Yellow", (0.88, 0.68, 0.12), roughness=0.62),
        "lamp_glow": _new_pbr_mat("MAT_Lamp_Glow", (1.0, 0.90, 0.65), roughness=0.2, emission=((1.0, 0.88, 0.62), 3.0)),
        # v14 landmark & W#1-W#10 materials
        "bronze_statue": _new_pbr_mat("MAT_Bronze_Statue", (0.18, 0.20, 0.22), roughness=0.38, metallic=0.82),
        "red_granite": _new_pbr_mat("MAT_Red_Granite", (0.42, 0.14, 0.13), roughness=0.18, specular=0.75, noise_scale=6.0, noise_var=0.14, coat=0.75),
        "black_granite": _new_pbr_mat("MAT_Black_Granite", (0.09, 0.09, 0.10), roughness=0.16, specular=0.85, coat=0.80),
        "ivy_foliage": _new_foliage_mat("MAT_Ivy_Foliage", (0.07, 0.19, 0.05)),
        "cyan_inscription": _new_pbr_mat("MAT_Cyan_Inscription", (0.22, 0.68, 0.64), roughness=0.42),
        "wall_modern_grey_panel": _new_facade_mat("MAT_Wall_ModernGreyPanel", (0.46, 0.49, 0.52), roughness=0.58, tile_scale=2.2, brick_aspect=0.52, mortar_dark=0.84, noise_var=0.05),
        "wall_gym_white_tile": _new_facade_mat("MAT_Wall_GymWhiteTile", (0.84, 0.85, 0.86), roughness=0.52, tile_scale=5.0, brick_aspect=0.95, mortar_dark=0.88, noise_var=0.04),
        "wall_south_dorm_red": _new_facade_mat("MAT_Wall_SouthDormRed", (0.56, 0.25, 0.19), roughness=0.76, tile_scale=3.8, brick_aspect=0.35, mortar_dark=0.75, noise_var=0.10),
    }
    return mats
