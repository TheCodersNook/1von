class_name Arena
extends Node3D

## Builds the LIGHT TAG arena ("ARENA 04 · SECTOR 7") from the exact layout
## of the original lighttag/game.js — same wall coordinates, same rooms, same
## prop positions. Real GLB props replace the original boxes where available
## (see PropFactory); the shell itself is built from PBR materials.

const H: float = 6.2

static var MATS: Dictionary = {}

var _mat_cache: Dictionary = {}
var _sun: DirectionalLight3D = null

func _ready() -> void:
	_build_materials()
	_build_environment()
	build()

# ---------------------------------------------------------------- materials

func _tex(set_name: String, map_name: String) -> Texture2D:
	# Prefer 2K, fall back to the 1K files shipped in the repo.
	for suffix in ["_2k", "_1k"]:
		var path: String = "res://assets/tex/%s_%s%s.jpg" % [set_name, map_name, suffix]
		if ResourceLoader.exists(path):
			return load(path) as Texture2D
	return null

func _pbr(set_name: String, tint: Color = Color.WHITE, metallic: float = 0.0, rough: float = 0.9) -> StandardMaterial3D:
	var mat := StandardMaterial3D.new()
	var diff: Texture2D = _tex(set_name, "diff")
	var rough_tex: Texture2D = _tex(set_name, "rough")
	var nor: Texture2D = _tex(set_name, "nor_gl")
	var ao_tex: Texture2D = _tex(set_name, "ao")
	if diff:
		mat.albedo_texture = diff
	mat.albedo_color = tint
	if rough_tex:
		mat.roughness_texture = rough_tex
	mat.roughness = rough
	if ao_tex:
		mat.ao_texture = ao_tex
	if nor:
		mat.normal_texture = nor
		mat.normal_scale = 1.0
	mat.metallic = metallic
	return mat

func _flat(color: Color, metallic: float = 0.0, rough: float = 0.85) -> StandardMaterial3D:
	var mat := StandardMaterial3D.new()
	mat.albedo_color = color
	mat.metallic = metallic
	mat.roughness = rough
	return mat

func _emissive(color: Color, energy: float = 2.0) -> StandardMaterial3D:
	var mat := StandardMaterial3D.new()
	mat.albedo_color = color.darkened(0.6)
	mat.emission_enabled = true
	mat.emission = color
	mat.emission_energy_multiplier = energy
	return mat

func _build_materials() -> void:
	MATS = {
		"floor": _pbr("concrete_floor_worn_001", Color.WHITE, 0.05, 0.9),
		"floor_paint": _pbr("painted_concrete", Color.WHITE, 0.05, 0.85),
		"concrete": _pbr("concrete_wall_008", Color(0.82, 0.82, 0.85), 0.0, 0.95),
		"concrete_dark": _pbr("concrete_wall_008", Color(0.45, 0.45, 0.48), 0.0, 0.95),
		"metal": _pbr("metal_plate", Color.WHITE, 0.65, 0.55),
		"metal_dark": _pbr("metal_plate", Color(0.32, 0.33, 0.36), 0.6, 0.6),
		"wood": _pbr("wood_planks", Color.WHITE, 0.0, 0.85),
		"wood_dark": _pbr("wood_planks", Color(0.5, 0.42, 0.34), 0.0, 0.85),
		"trim": _flat(Color(0.16, 0.17, 0.19), 0.7, 0.45),
		"ceiling": _pbr("concrete_wall_008", Color(0.85, 0.85, 0.88), 0.0, 0.95),
		"glass": _flat(Color(0.55, 0.75, 0.9, 0.35), 0.9, 0.1),
		"lamp": _emissive(Color("#f4f8ff"), 3.0),
		"screen": _emissive(Color("#35d0ff"), 2.5),
		"sign": _emissive(Color("#ffb340"), 2.0),
		"hazard": _flat(Color("#e8b400"), 0.2, 0.7),
		"steel": _flat(Color(0.75, 0.77, 0.8), 0.85, 0.35),
		"plant": _flat(Color(0.16, 0.35, 0.16), 0.0, 0.95),
		"sofa_fabric": _flat(Color(0.45, 0.1, 0.2), 0.0, 0.95),
		"sofa_fabric_light": _flat(Color(0.6, 0.16, 0.28), 0.0, 0.95),
	}
	# Glass needs transparency.
	(MATS["glass"] as StandardMaterial3D).transparency = BaseMaterial3D.TRANSPARENCY_ALPHA

func _mat(key: String, uv: float = 1.0) -> StandardMaterial3D:
	# Cached material variants with a UV repeat scale (original tiled by w/2.6).
	var cache_key: String = "%s_%d" % [key, int(uv * 10.0)]
	if _mat_cache.has(cache_key):
		return _mat_cache[cache_key]
	var base: StandardMaterial3D = MATS[key]
	var dup: StandardMaterial3D = base.duplicate() as StandardMaterial3D
	dup.uv1_scale = Vector3(uv, uv, 1.0)
	_mat_cache[cache_key] = dup
	return dup

# ---------------------------------------------------------------- environment

func _build_environment() -> void:
	var env := WorldEnvironment.new()
	var environment := Environment.new()
	environment.background_mode = Environment.BG_SKY
	var sky := Sky.new()
	var sky_mat := ProceduralSkyMaterial.new()
	sky_mat.sky_top_color = Color(0.05, 0.07, 0.12)
	sky_mat.sky_horizon_color = Color(0.12, 0.16, 0.24)
	sky_mat.ground_bottom_color = Color(0.03, 0.03, 0.04)
	sky_mat.ground_horizon_color = Color(0.10, 0.12, 0.16)
	sky.sky_material = sky_mat
	sky_mat.sun_angle_max = 30.0
	# Real HDRI if one is present — replaces the procedural sky.
	for hdr_path in ["res://assets/hdr/arena_2k.hdr", "res://assets/hdr/winter_field_2k.hdr"]:
		if ResourceLoader.exists(hdr_path):
			var pano := PanoramaSkyMaterial.new()
			pano.panorama = load(hdr_path) as Texture2D
			sky.sky_material = pano
			break
	environment.sky = sky
	environment.ambient_light_source = Environment.AMBIENT_SOURCE_SKY
	environment.ambient_light_energy = 0.5
	environment.tonemap_mode = Environment.TONE_MAPPER_ACES
	environment.tonemap_exposure = 0.95
	environment.fog_enabled = true
	environment.fog_light_color = Color(0.25, 0.3, 0.38)
	environment.fog_density = 0.006
	environment.fog_sky_affect = 0.4
	environment.glow_enabled = true
	environment.glow_intensity = 0.2
	environment.glow_bloom = 0.1
	environment.adjustment_enabled = true
	environment.adjustment_contrast = 1.05
	env.environment = environment
	add_child(env)

	var sun := DirectionalLight3D.new()
	sun.rotation_degrees = Vector3(-52, -35, 0)
	sun.light_color = Color("#fff2dd")
	sun.light_energy = 0.6
	sun.shadow_enabled = Settings.quality != "low"
	sun.directional_shadow_mode = DirectionalLight3D.SHADOW_ORTHOGONAL
	sun.directional_shadow_max_distance = 70.0
	sun.shadow_bias = 0.04
	add_child(sun)
	_sun = sun
	Settings.settings_changed.connect(_on_settings_changed)

func _on_settings_changed() -> void:
	if is_instance_valid(_sun):
		_sun.shadow_enabled = Settings.quality != "low"

# ---------------------------------------------------------------- primitives

func _add_box(pos: Vector3, size: Vector3, mat: Material, collide: bool = true, uv: float = 1.0, cast_shadow: bool = true) -> MeshInstance3D:
	var mi := MeshInstance3D.new()
	var bm := BoxMesh.new()
	bm.size = size
	mi.mesh = bm
	mi.position = pos
	if mat is StandardMaterial3D and uv != 1.0:
		mi.material_override = _mat(_key_of(mat), uv)
	else:
		mi.material_override = mat
	mi.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_ON if cast_shadow else GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	mi.gi_mode = GeometryInstance3D.GI_MODE_STATIC
	add_child(mi)
	if collide:
		var body := StaticBody3D.new()
		body.collision_layer = 1
		body.collision_mask = 0
		var shape := CollisionShape3D.new()
		var bs := BoxShape3D.new()
		bs.size = size
		shape.shape = bs
		body.add_child(shape)
		body.position = pos
		add_child(body)
	return mi

func _key_of(mat: Material) -> String:
	for key in MATS.keys():
		if MATS[key] == mat:
			return key
	return "concrete"

func _wall(x: float, y: float, z: float, w: float, h: float, d: float) -> void:
	_add_box(Vector3(x, y, z), Vector3(w, h, d), MATS["concrete"], true, maxf(w, d) / 2.6)

func _floor(x: float, z: float, w: float, d: float, mat_key: String) -> void:
	# Visual floor plane only — NO collider. Collision comes from the single
	# full-arena ground slab in _build_shell (the original's floors are
	# visual plates with gaps between zones; the original player's ground
	# was implicit y=0, so porting the plates as colliders created holes
	# the player fell through in the north corridor and south transition).
	var mi := MeshInstance3D.new()
	var pm := PlaneMesh.new()
	pm.size = Vector2(w, d)
	mi.mesh = pm
	# NO rotation: PlaneMesh is already horizontal (XZ plane, normal +Y).
	# The old code set rotation.x = -PI/2, which stood every floor up as a
	# vertical north-facing wall — the green painted-concrete "wall" filling
	# the lobby/south views was the lobby floor plane standing on edge
	# 0.3 m from the spawn camera. Verified with a headless AABB probe:
	# PlaneMesh local AABB is XZ (horizontal); rot.x=-PI/2 maps its depth
	# to +Y and its normal to -Z.
	mi.position = Vector3(x, 0.005, z)
	mi.material_override = _mat(mat_key, maxf(w, d) / 2.6)
	add_child(mi)

func _ceiling_plane(x: float, y: float, z: float, w: float, d: float, mat_key: String = "ceiling") -> void:
	# A THIN BOX, not a PlaneMesh: a single-sided plane facing down does not
	# reliably cast a shadow from the sun above (its triangles are backfaces
	# to the light), so the sun flooded the interior and blew every floor and
	# wall out to white. A box has upward faces and blocks the sun properly.
	var mi := MeshInstance3D.new()
	var bm := BoxMesh.new()
	bm.size = Vector3(w, 0.15, d)
	mi.mesh = bm
	mi.position = Vector3(x, y + 0.075, z)
	mi.material_override = _mat(mat_key, maxf(w, d) / 2.6)
	mi.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_ON
	add_child(mi)
	# Collider so the player cannot jump through the ceiling.
	var body := StaticBody3D.new()
	body.collision_layer = 1
	body.collision_mask = 0
	var shape := CollisionShape3D.new()
	var bs := BoxShape3D.new()
	bs.size = Vector3(w, 0.15, d)
	shape.shape = bs
	body.add_child(shape)
	body.position = Vector3(x, y + 0.075, z)
	add_child(body)

func _label_3d(text: String, pos: Vector3, size: int = 96, modulate: Color = Color("#ffb340")) -> Label3D:
	var l := Label3D.new()
	l.text = text
	l.position = pos
	l.font_size = size
	l.modulate = modulate
	l.outline_size = 12
	l.outline_modulate = Color(0, 0, 0, 0.9)
	l.pixel_size = 0.01
	l.billboard = BaseMaterial3D.BILLBOARD_DISABLED
	# A Label3D faces +Z by default, so on the south wall it read mirrored
	# from inside the arena (the camera sees its back). Face it north,
	# into the lobby, so LIGHT TAG reads correctly.
	l.rotation.y = PI
	add_child(l)
	return l

# ---------------------------------------------------------------- build

func build() -> void:
	_build_shell()
	_build_hall()
	_build_ops()
	_build_storage()
	_build_ready_room()
	_build_lobby()
	_build_doors()

func _build_shell() -> void:
	_floor(0, 0, 44, 15, "floor")
	_floor(0, 16.8, 44, 10.4, "floor_paint")
	_floor(0, -18, 44, 8, "floor_paint")
	_floor(17.9, 1.2, 8, 24, "floor")
	_floor(-17.9, 0, 7.5, 24, "floor_paint")
	# Visual fillers for the gaps between the original's floor plates
	# (north corridor + south hall-to-lobby transition).
	_floor(0, -10.75, 5.6, 6.9, "floor")
	_floor(0, 9.55, 44, 4.1, "floor_paint")
	# ONE ground collider for the whole arena footprint — no holes.
	var ground := StaticBody3D.new()
	ground.name = "Ground"
	ground.collision_layer = 1
	ground.collision_mask = 0
	var ground_shape := CollisionShape3D.new()
	var ground_box := BoxShape3D.new()
	ground_box.size = Vector3(44, 0.1, 44)
	ground_shape.shape = ground_box
	ground_shape.position = Vector3(0, -0.05, 0)
	ground.add_child(ground_shape)
	add_child(ground)
	_wall(0, H / 2.0, -21.8, 44, H, 0.6)
	_wall(0, H / 2.0, 21.8, 44, H, 0.6)
	_wall(-21.8, H / 2.0, 0, 0.6, H, 44)
	_wall(21.8, H / 2.0, 0, 0.6, H, 44)
	_ceiling_plane(0, H, 0, 44, 44)
	# Beams.
	for b in range(-20, 21, 5):
		_add_box(Vector3(0, H - 0.32, b), Vector3(43, 0.55, 0.3), MATS["trim"], false)
	for b in range(-20, 21, 7):
		_add_box(Vector3(b, H - 0.75, 0), Vector3(0.28, 0.4, 43), MATS["trim"], false)
	# South windows with frames (glass does not cast shadows — the sun
	# must come through the windows once the ceiling blocks it).
	var wx: float = -17.0
	while wx <= 17.0:
		_add_box(Vector3(wx, 2.3, 21.44), Vector3(4.1, 2.1, 0.06), MATS["glass"], false, 1.0, false)
		_add_box(Vector3(wx, 2.3, 21.42), Vector3(0.09, 2.2, 0.16), MATS["metal_dark"], false, 1.0, false)
		_add_box(Vector3(wx, 3.38, 21.42), Vector3(4.2, 0.12, 0.18), MATS["metal_dark"], false, 1.0, false)
		_add_box(Vector3(wx, 1.22, 21.42), Vector3(4.2, 0.12, 0.18), MATS["metal_dark"], false, 1.0, false)
		wx += 4.8
	# West wall windows.
	var wz: float = -8.0
	while wz <= 8.0:
		_add_box(Vector3(-21.44, 2.5, wz), Vector3(0.06, 1.9, 4.0), MATS["glass"], false, 1.0, false)
		_add_box(Vector3(-21.42, 2.5, wz), Vector3(0.16, 2.0, 0.09), MATS["metal_dark"], false, 1.0, false)
		wz += 5.4

func _build_hall() -> void:
	_wall(-6.25, H / 2.0, -8.3, 7.5, H, 0.5)
	_wall(6.25, H / 2.0, -8.3, 7.5, H, 0.5)
	_wall(-7.5, H / 2.0, 8.3, 5, H, 0.5)
	_wall(7.5, H / 2.0, 8.3, 5, H, 0.5)
	_wall(-10.3, H / 2.0, -5, 0.5, H, 6)
	_wall(-10.3, H / 2.0, 5, 0.5, H, 6)
	_wall(10.3, H / 2.0, -5, 0.5, H, 6)
	_wall(10.3, H / 2.0, 5, 0.5, H, 6)
	# North corridor + side corridors.
	_wall(-2.55, H / 2.0, -11.2, 0.35, H, 6.2)
	_wall(2.55, H / 2.0, -11.2, 0.35, H, 6.2)
	_wall(12.3, H / 2.0, -2.3, 4.2, H, 0.5)
	_wall(12.3, H / 2.0, 2.3, 4.2, H, 0.5)
	_wall(-12.3, H / 2.0, -2.3, 4.2, H, 0.5)
	_wall(-12.3, H / 2.0, 2.3, 4.2, H, 0.5)
	# Pillars.
	for px in [-1.0, 1.0]:
		for pz in [-1.0, 1.0]:
			_add_box(Vector3(px * 6.5, H / 2.0, pz * 5.4), Vector3(1.15, H, 1.15), MATS["concrete"], true, 2.0)
			_add_box(Vector3(px * 6.5, 0.12, pz * 5.4), Vector3(1.5, 0.24, 1.5), MATS["concrete_dark"], false)
	# Central cover: real crate props now, same positions as the original stacks.
	PropFactory.spawn_prop(self, "crate", Vector3(-3.2, 0, -3.4), 0.0, {"size": 1.0})
	PropFactory.spawn_prop(self, "crate", Vector3(-2.2, 0, -3.4), 0.0, {"size": 0.9})
	PropFactory.spawn_prop(self, "crate", Vector3(-3.2, 1.0, -3.4), 0.0, {"size": 0.9})
	PropFactory.spawn_prop(self, "crate", Vector3(3.4, 0, 2.2), 0.0, {"size": 1.05})
	PropFactory.spawn_prop(self, "crate", Vector3(0.5, 0, 5.2), 0.0, {"size": 0.9})
	PropFactory.spawn_prop(self, "crate", Vector3(0.5, 0.9, 5.2), 0.0, {"size": 0.85})
	PropFactory.spawn_prop(self, "crate", Vector3(0.5, 1.75, 5.2), 0.0, {"size": 0.9})
	PropFactory.spawn_prop(self, "crate", Vector3(-4.6, 0, 4.2), 0.0, {"size": 1.1})
	PropFactory.spawn_prop(self, "barrier", Vector3(-6.2, 0, -1.2), 0.0)
	PropFactory.spawn_prop(self, "barrier", Vector3(5.6, 0, -4.2), PI / 2.0)
	# Hanging lamps.
	PropFactory.spawn_prop(self, "lamp", Vector3(-4, 0, -3))
	PropFactory.spawn_prop(self, "lamp", Vector3(4, 0, 3.5))
	# Pipes along the east wall.
	for pz2 in [-6.0, 6.0]:
		var pipe := MeshInstance3D.new()
		var cm := CylinderMesh.new()
		cm.top_radius = 0.12
		cm.bottom_radius = 0.12
		cm.height = 14.0
		cm.radial_segments = 12
		pipe.mesh = cm
		pipe.rotation.z = PI / 2.0
		pipe.position = Vector3(9.4, 5.1, pz2)
		pipe.material_override = MATS["metal_dark"]
		add_child(pipe)

func _build_ops() -> void:
	_wall(-7.25, H / 2.0, -14.3, 9.5, H, 0.5)
	_wall(7.25, H / 2.0, -14.3, 9.5, H, 0.5)
	_wall(-12.3, H / 2.0, -18, 0.5, H, 7.5)
	_wall(12.3, H / 2.0, -18, 0.5, H, 7.5)
	# Glass band across the office front (glass does not cast shadows).
	_add_box(Vector3(-7.25, 2.1, -14.28), Vector3(9.2, 1.9, 0.06), MATS["glass"], false, 1.0, false)
	_add_box(Vector3(7.25, 2.1, -14.28), Vector3(9.2, 1.9, 0.06), MATS["glass"], false, 1.0, false)
	var wx: float = -11.6
	while wx <= 11.6:
		if absf(wx) >= 3.0:
			_add_box(Vector3(wx, 2.1, -14.25), Vector3(0.09, 1.95, 0.14), MATS["metal_dark"], false)
		wx += 2.3
	_add_box(Vector3(0, 3.1, -14.25), Vector3(24, 0.12, 0.16), MATS["metal_dark"], false)
	_add_box(Vector3(0, 1.12, -14.25), Vector3(24, 0.14, 0.16), MATS["metal_dark"], false)
	# Dropped ceiling + light strips.
	_ceiling_plane(0, 3.55, -18, 24, 7.6)
	var sx: float = -11.0
	while sx <= 11.0:
		_add_box(Vector3(sx, 3.5, -18), Vector3(3.2, 0.1, 0.5), MATS["lamp"], false)
		sx += 3.7
	# Desks, lockers, whiteboard, server rack.
	PropFactory.spawn_prop(self, "desk", Vector3(-7.4, 0, -18.6), 0.0, {"width": 3.0})
	PropFactory.spawn_prop(self, "desk", Vector3(7.4, 0, -18.6), 0.0, {"width": 3.0})
	PropFactory.spawn_prop(self, "desk", Vector3(0, 0, -16.4), 0.0, {"width": 4.2})
	PropFactory.spawn_prop(self, "locker", Vector3(-11.5, 0, -16.2), PI / 2.0, {"count": 3})
	_add_box(Vector3(0, 2.2, -21.4), Vector3(7.4, 2.2, 0.16), MATS["wood_dark"], true, 1.4)
	_add_box(Vector3(0, 2.2, -21.3), Vector3(6.9, 1.9, 0.08), MATS["sign"], false)
	_add_box(Vector3(11.5, 1.1, -20.4), Vector3(1.1, 2.2, 2.4), MATS["metal_dark"], true, 1.4)
	_add_box(Vector3(11.44, 1.4, -20.4), Vector3(0.06, 0.14, 2.0), MATS["screen"], false)

func _build_storage() -> void:
	_wall(14.3, H / 2.0, -7, 0.5, H, 10.5)
	_wall(14.3, H / 2.0, 7, 0.5, H, 10.5)
	_wall(18, H / 2.0, -12.3, 8, H, 0.5)
	_wall(18, H / 2.0, 12.3, 8, H, 0.5)
	_ceiling_plane(18, 4.9, 0, 8, 24)
	PropFactory.spawn_prop(self, "shelf", Vector3(20.4, 0, -8.5), PI / 2.0)
	PropFactory.spawn_prop(self, "shelf", Vector3(20.4, 0, -2.5), PI / 2.0)
	PropFactory.spawn_prop(self, "shelf", Vector3(20.4, 0, 4.5), PI / 2.0)
	PropFactory.spawn_prop(self, "shelf", Vector3(16.2, 0, 10.4), 0.0)
	for b in 5:
		PropFactory.spawn_prop(self, "barrel", Vector3(15.6 + (b % 2) * 1.1, 0, -9.6 + (b / 2) * 1.35))
	PropFactory.spawn_prop(self, "barrel", Vector3(16.4, 0, 7.6))
	PropFactory.spawn_prop(self, "barrel", Vector3(17.6, 0, 8.3))
	PropFactory.spawn_prop(self, "crate", Vector3(15.6, 0, -6.2), 0.0, {"size": 0.95})
	PropFactory.spawn_prop(self, "crate", Vector3(16.6, 0, -6.2), 0.0, {"size": 1.0})
	PropFactory.spawn_prop(self, "crate", Vector3(15.6, 0.95, -6.2), 0.0, {"size": 0.95})
	PropFactory.spawn_prop(self, "crate", Vector3(17.4, 0, 1.6), 0.0, {"size": 1.0})
	PropFactory.spawn_prop(self, "crate", Vector3(17.4, 1.0, 1.6), 0.0, {"size": 1.0})
	PropFactory.spawn_prop(self, "pallet", Vector3(17.2, 0, -4.6))
	PropFactory.spawn_prop(self, "pallet", Vector3(18.9, 0, 6.2))
	PropFactory.spawn_prop(self, "locker", Vector3(14.9, 0, -10.2), 0.0, {"count": 2})

func _build_ready_room() -> void:
	_wall(-14.3, H / 2.0, -7, 0.5, H, 10.5)
	_wall(-14.3, H / 2.0, 7, 0.5, H, 10.5)
	_wall(-18, H / 2.0, -12.3, 8, H, 0.5)
	_wall(-18, H / 2.0, 12.3, 8, H, 0.5)
	# Mezzanine platform + stairs (walkable). The stairs get an invisible ramp
	# collider so CharacterBody3D can walk up without a step-up solver.
	var plat_y: float = 3.0
	_add_box(Vector3(-18.1, plat_y - 0.15, -6.45), Vector3(6.9, 0.3, 10.5), MATS["floor_paint"], true, 2.4)
	_add_box(Vector3(-20.8, plat_y / 2.0, -1.6), Vector3(0.3, plat_y, 0.3), MATS["metal_dark"], true)
	_add_box(Vector3(-15.6, plat_y / 2.0, -1.6), Vector3(0.3, plat_y, 0.3), MATS["metal_dark"], true)
	var steps: int = 15
	var rise: float = plat_y / steps
	var depth: float = 0.52
	for i in steps:
		var top: float = rise * (i + 1)
		var z: float = 6.6 - (i + 0.5) * depth
		_add_box(Vector3(-20.5, top / 2.0, z), Vector3(2.2, top, depth + 0.02), MATS["metal_dark"], true, 1.2)
		_add_box(Vector3(-20.5, top, z + depth * 0.4), Vector3(2.2, 0.02, 0.08), MATS["hazard"], false)
	# Invisible ramp over the stairs for smooth walking.
	var ramp := StaticBody3D.new()
	ramp.collision_layer = 1
	ramp.collision_mask = 0
	var ramp_shape := CollisionShape3D.new()
	var ramp_box := BoxShape3D.new()
	ramp_box.size = Vector3(2.2, 0.3, 8.1)
	ramp_shape.shape = ramp_box
	# Slope: from (z=6.6, y=0) to (z=-1.2, y=3.0) -> angle atan(3.0/7.8).
	ramp_shape.rotation.x = -atan2(3.0, 7.8)
	ramp_shape.position = Vector3(-20.5, 1.5, 2.7)
	ramp.add_child(ramp_shape)
	add_child(ramp)
	# Railing on the platform edge.
	var rail_x: float = -19.4
	while rail_x <= -15.2:
		var post := MeshInstance3D.new()
		var cm := CylinderMesh.new()
		cm.top_radius = 0.045
		cm.bottom_radius = 0.045
		cm.height = 1.05
		cm.radial_segments = 8
		post.mesh = cm
		post.position = Vector3(rail_x, plat_y + 0.52, -1.2)
		post.material_override = MATS["steel"]
		add_child(post)
		rail_x += 1.05
	_add_box(Vector3(-17.3, plat_y + 1.05, -1.2), Vector3(4.4, 0.07, 0.07), MATS["steel"], false)
	_add_box(Vector3(-17.3, plat_y + 0.55, -1.2), Vector3(4.4, 0.05, 0.05), MATS["steel"], false)
	# Benches, lockers, crates, sign.
	PropFactory.spawn_prop(self, "bench", Vector3(-15.6, 0, 6.4), 0.0)
	PropFactory.spawn_prop(self, "bench", Vector3(-15.6, 0, 3.2), 0.0)
	PropFactory.spawn_prop(self, "locker", Vector3(-21.2, 0, 2.6), PI / 2.0, {"count": 4})
	PropFactory.spawn_prop(self, "locker", Vector3(-21.2, 0, -1.2), PI / 2.0, {"count": 4})
	PropFactory.spawn_prop(self, "crate", Vector3(-16.6, 0, 9.4), 0.0, {"size": 0.95})
	PropFactory.spawn_prop(self, "crate", Vector3(-15.6, 0, 9.4), 0.0, {"size": 0.9})
	PropFactory.spawn_prop(self, "crate", Vector3(-16.6, 0.95, 9.4), 0.0, {"size": 0.9})
	_add_box(Vector3(-19.6, 4.6, 11.9), Vector3(5.2, 1.6, 0.1), MATS["sign"], false)
	var warm := OmniLight3D.new()
	warm.position = Vector3(-18, 4.2, 2)
	warm.light_color = Color("#ffd7a8")
	warm.light_energy = 0.5
	warm.omni_range = 12.0
	warm.omni_attenuation = 2.0
	add_child(warm)

func _build_lobby() -> void:
	# Reception desk.
	_add_box(Vector3(0, 0.62, 19.2), Vector3(7.5, 1.24, 1.1), MATS["wood"], true, 1.6)
	_add_box(Vector3(0, 1.28, 19.2), Vector3(7.7, 0.1, 1.25), MATS["wood_dark"], false)
	_add_box(Vector3(0, 0.62, 18.63), Vector3(7.5, 0.35, 0.03), MATS["metal_dark"], false)
	_add_box(Vector3(0, 4.5, 21.44), Vector3(7.2, 1.5, 0.06), MATS["sign"], false)
	_label_3d("LIGHT TAG", Vector3(0, 4.5, 21.3), 128, Color("#ffb340"))
	_label_3d("ARENA 04 · SECTOR 7", Vector3(0, 3.9, 21.3), 48, Color("#dfe9f5"))
	PropFactory.spawn_prop(self, "bench", Vector3(-10.5, 0, 12.4), 0.0)
	PropFactory.spawn_prop(self, "bench", Vector3(10.5, 0, 12.4), 0.0)
	PropFactory.spawn_prop(self, "bench", Vector3(-16.2, 0, 19.5), PI)
	PropFactory.spawn_prop(self, "planter", Vector3(-19.4, 0, 7.2))
	PropFactory.spawn_prop(self, "planter", Vector3(19.4, 0, 7.2))
	PropFactory.spawn_prop(self, "planter", Vector3(-12.6, 0, 20.6))
	PropFactory.spawn_prop(self, "planter", Vector3(12.6, 0, 20.6))
	# The one real furniture prop from the original — the velvet sofa.
	PropFactory.spawn_prop(self, "sofa", Vector3(-7.5, 0, 14.6), PI * 0.06)
	# Decor: a boombox by the sofa, a lantern by the ready-room bench.
	PropFactory.spawn_prop(self, "boombox", Vector3(-5.2, 0, 15.8), -0.4, {"size": 0.55})
	PropFactory.spawn_prop(self, "lantern", Vector3(-19.6, 0, 8.6), 0.0, {"size": 0.5})

func _build_doors() -> void:
	# Door frames at the hall openings (no leaves — open doorways).
	_door_frame(Vector3(0, 0, -8.3), 5.0, 0.0)
	_door_frame(Vector3(0, 0, 8.3), 10.0, 0.0)
	_door_frame(Vector3(-10.3, 0, 0), 4.0, PI / 2.0)
	_door_frame(Vector3(10.3, 0, 0), 4.0, PI / 2.0)

func _door_frame(pos: Vector3, width: float, rot_y: float) -> void:
	var root := Node3D.new()
	root.position = pos
	root.rotation.y = rot_y
	add_child(root)
	var h: float = 3.0
	_add_box_at(root, Vector3(-width / 2.0 - 0.15, h / 2.0, 0), Vector3(0.3, h, 0.5), MATS["metal_dark"], false)
	_add_box_at(root, Vector3(width / 2.0 + 0.15, h / 2.0, 0), Vector3(0.3, h, 0.5), MATS["metal_dark"], false)
	_add_box_at(root, Vector3(0, h + 0.1, 0), Vector3(width + 0.6, 0.2, 0.5), MATS["metal_dark"], false)

func _add_box_at(parent: Node, pos: Vector3, size: Vector3, mat: Material, collide: bool) -> MeshInstance3D:
	var mi := MeshInstance3D.new()
	var bm := BoxMesh.new()
	bm.size = size
	mi.mesh = bm
	mi.position = pos
	mi.material_override = mat
	mi.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_ON
	parent.add_child(mi)
	if collide:
		var body := StaticBody3D.new()
		body.collision_layer = 1
		body.collision_mask = 0
		var shape := CollisionShape3D.new()
		var bs := BoxShape3D.new()
		bs.size = size
		shape.shape = bs
		body.add_child(shape)
		body.position = pos
		parent.add_child(body)
	return mi

# ---------------------------------------------------------------- queries

## Ground height for the bot's gravity (player uses real physics).
func ground_at(x: float, z: float) -> float:
	# Ready-room mezzanine.
	if x >= -21.55 and x <= -14.65 and z >= -11.7 and z <= -1.2:
		return 3.0
	# Stairs ramp: z 6.6 -> -1.2 rises 0 -> 3.0.
	if x >= -21.6 and x <= -19.4 and z >= -1.2 and z <= 6.6:
		return clampf((6.6 - z) / 7.8, 0.0, 1.0) * 3.0
	return 0.0

func get_spawn(side: String) -> Dictionary:
	return GameData.SPAWNS.get(side, GameData.SPAWNS["alpha"])
