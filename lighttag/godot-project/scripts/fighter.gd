class_name Fighter
extends CharacterBody3D

## Shared base for the player and the bot: health/shield, damage, death,
## respawn, and the animated character avatar (Mixamo GLB + team markers).

signal health_changed(side: String, hp: float, shield: float, alive: bool)
signal died(side: String)

var side: String = "alpha"
var hp: float = 100.0
var shield: float = 0.0
var alive: bool = true
var yaw: float = 0.0
var eye_height: float = 1.64

var avatar: Node3D = null
var avatar_player: AnimationPlayer = null
var avatar_anims: Dictionary = {}
var avatar_current: String = ""
var avatar_label: Label3D = null
var avatar_light: OmniLight3D = null

var _avatar_base_y: float = 0.0

func _ready() -> void:
	collision_layer = 4
	collision_mask = 1
	# Capsule: radius 0.36, height 1.78 (body) — matches the original.
	var shape := CollisionShape3D.new()
	var capsule := CapsuleShape3D.new()
	capsule.radius = 0.36
	capsule.height = 1.78
	shape.shape = capsule
	shape.position = Vector3(0, 0.89, 0)
	add_child(shape)

func setup_fighter(p_side: String, pos: Vector3, p_yaw: float, model_path: String, show_avatar: bool) -> void:
	side = p_side
	position = pos
	yaw = p_yaw
	rotation.y = yaw
	if show_avatar and model_path != "":
		_load_avatar(model_path)
	respawn_state(pos, p_yaw)

func respawn_state(pos: Vector3, p_yaw: float) -> void:
	position = pos
	yaw = p_yaw
	rotation.y = yaw
	velocity = Vector3.ZERO
	hp = 100.0
	shield = 0.0
	alive = true
	if avatar:
		avatar.visible = true
		_set_avatar_anim("idle")
	_update_label()
	health_changed.emit(side, hp, shield, alive)

func take_damage(amount: float, _from_pos: Vector3) -> void:
	if not alive:
		return
	var remaining: float = amount
	if shield > 0.0:
		var absorbed: float = minf(shield, remaining)
		shield -= absorbed
		remaining -= absorbed
	hp -= remaining
	if hp <= 0.0:
		hp = 0.0
		health_changed.emit(side, hp, shield, alive)
		die()
	else:
		health_changed.emit(side, hp, shield, alive)
	_update_label()

func die() -> void:
	alive = false
	if avatar:
		avatar.visible = false
	died.emit(side)

func heal(amount: float) -> void:
	if not alive:
		return
	hp = minf(100.0, hp + amount)
	health_changed.emit(side, hp, shield, alive)
	_update_label()

func add_shield(amount: float) -> void:
	if not alive:
		return
	shield = minf(100.0, shield + amount)
	health_changed.emit(side, hp, shield, alive)
	_update_label()

func _update_label() -> void:
	if avatar_label:
		avatar_label.text = str(int(hp)) if alive else "—"

# ---------------------------------------------------------------- avatar

func _load_avatar(model_path: String) -> void:
	if not ResourceLoader.exists(model_path):
		push_warning("Fighter: avatar model missing: " + model_path)
		return
	var scene: PackedScene = load(model_path)
	var model: Node3D = scene.instantiate()
	# Scale the model to the original's body height (1.78 m, ×1.04 for the
	# same slightly-heroic proportions the original used).
	var aabb: AABB = _measure_aabb(model)
	if aabb.size.y > 0.6:
		var s: float = (1.78 / aabb.size.y) * 1.04
		model.scale = Vector3.ONE * s
		# Re-center so the feet sit at y=0.
		model.position.y = -aabb.position.y * s
	avatar = Node3D.new()
	avatar.name = "Avatar"
	avatar.add_child(model)
	add_child(avatar)
	# Team markers (ported from the original): floor ring, halo, chest band,
	# team-coloured glow light, HP label above the head.
	var team_color: Color = Color(GameData.TEAMS[side]["color"])
	_add_ring(avatar, 0.49, 0.07, 0.02, team_color)
	_add_ring(avatar, 0.19, 0.045, 2.02, team_color)
	var band := MeshInstance3D.new()
	var torus := TorusMesh.new()
	torus.inner_radius = 0.22
	torus.outer_radius = 0.25
	band.mesh = torus
	band.rotation.x = PI / 2.0
	band.position.y = 1.28
	var band_mat := StandardMaterial3D.new()
	band_mat.albedo_color = team_color
	band_mat.emission_enabled = true
	band_mat.emission = team_color
	band_mat.emission_energy_multiplier = 0.85
	band.material_override = band_mat
	avatar.add_child(band)
	avatar_light = OmniLight3D.new()
	avatar_light.position = Vector3(0, 1.2, 0)
	avatar_light.light_color = team_color
	avatar_light.light_energy = 0.45
	avatar_light.omni_range = 3.2
	avatar_light.omni_attenuation = 2.0
	avatar_light.shadow_enabled = false
	avatar.add_child(avatar_light)
	avatar_label = Label3D.new()
	avatar_label.text = "100"
	avatar_label.position = Vector3(0, 2.35, 0)
	avatar_label.font_size = 64
	avatar_label.pixel_size = 0.008
	avatar_label.billboard = BaseMaterial3D.BILLBOARD_ENABLED
	avatar_label.modulate = team_color
	avatar_label.outline_size = 8
	avatar_label.outline_modulate = Color(0, 0, 0, 0.85)
	avatar.add_child(avatar_label)
	# Held weapon so the figure reads as armed.
	_add_held_weapon(avatar, side)
	# Animations.
	avatar_player = _find_animation_player(model)
	if avatar_player:
		for anim_name in avatar_player.get_animation_list():
			var lower: String = anim_name.to_lower()
			if "idle" in lower or "stand" in lower:
				avatar_anims["idle"] = anim_name
			elif "walk" in lower:
				avatar_anims["walk"] = anim_name
			elif "run" in lower or "sprint" in lower:
				avatar_anims["run"] = anim_name
		if not avatar_anims.has("idle") and avatar_player.get_animation_list().size() > 0:
			avatar_anims["idle"] = avatar_player.get_animation_list()[0]
		_set_avatar_anim("idle")

func _add_ring(parent: Node3D, outer: float, inner: float, y: float, color: Color) -> void:
	var ring := MeshInstance3D.new()
	var torus := TorusMesh.new()
	torus.inner_radius = inner
	torus.outer_radius = outer
	ring.mesh = torus
	ring.rotation.x = PI / 2.0
	ring.position.y = y
	var mat := StandardMaterial3D.new()
	mat.albedo_color = color
	mat.emission_enabled = true
	mat.emission = color
	mat.emission_energy_multiplier = 1.2
	mat.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	ring.material_override = mat
	parent.add_child(ring)

func _add_held_weapon(parent: Node3D, p_side: String) -> void:
	var gun := Node3D.new()
	gun.name = "HeldWeapon"
	var mat := StandardMaterial3D.new()
	mat.albedo_color = Color(0.12, 0.13, 0.15)
	mat.metallic = 0.7
	mat.roughness = 0.4
	var body := MeshInstance3D.new()
	var bm := BoxMesh.new()
	bm.size = Vector3(0.09, 0.14, 0.55)
	body.mesh = bm
	body.material_override = mat
	gun.add_child(body)
	var barrel := MeshInstance3D.new()
	var cm := CylinderMesh.new()
	cm.top_radius = 0.03
	cm.bottom_radius = 0.03
	cm.height = 0.3
	cm.radial_segments = 8
	barrel.mesh = cm
	barrel.rotation.x = PI / 2.0
	barrel.position = Vector3(0, 0.03, -0.38)
	barrel.material_override = mat
	gun.add_child(barrel)
	var tip_mat := StandardMaterial3D.new()
	tip_mat.albedo_color = Color(GameData.TEAMS[p_side]["color"])
	tip_mat.emission_enabled = true
	tip_mat.emission = Color(GameData.TEAMS[p_side]["color"])
	tip_mat.emission_energy_multiplier = 2.0
	var tip := MeshInstance3D.new()
	var tm := BoxMesh.new()
	tm.size = Vector3(0.05, 0.05, 0.06)
	tip.mesh = tm
	tip.position = Vector3(0, 0.03, -0.54)
	tip.material_override = tip_mat
	gun.add_child(tip)
	gun.position = Vector3(0.22, 1.15, -0.25)
	gun.rotation.x = -0.15
	parent.add_child(gun)

func _measure_aabb(root: Node3D) -> AABB:
	var result: AABB = _measure_recursive(root, Transform3D.IDENTITY)
	return result

func _measure_recursive(node: Node, parent_xform: Transform3D) -> AABB:
	var xform: Transform3D = parent_xform
	if node is Node3D:
		xform = parent_xform * (node as Node3D).transform
	var result := AABB()
	var have: bool = false
	if node is VisualInstance3D:
		var vi := node as VisualInstance3D
		result = xform * vi.get_aabb()
		have = true
	for child in node.get_children():
		var child_aabb: AABB = _measure_recursive(child, xform)
		if child_aabb.size != Vector3.ZERO:
			if not have:
				result = child_aabb
				have = true
			else:
				result = result.merge(child_aabb)
	return result

func _find_animation_player(node: Node) -> AnimationPlayer:
	if node is AnimationPlayer:
		return node as AnimationPlayer
	for child in node.get_children():
		var found: AnimationPlayer = _find_animation_player(child)
		if found:
			return found
	return null

func _set_avatar_anim(name: String, speed: float = 1.0) -> void:
	if not avatar_player or not avatar_anims.has(name):
		return
	if avatar_current == name and avatar_player.is_playing():
		return
	avatar_player.play(avatar_anims[name], 0.22, speed)
	avatar_current = name

func set_avatar_motion(speed: float, airborne: bool) -> void:
	if not avatar:
		return
	var target: String = "idle"
	if airborne:
		target = "idle"
	elif speed > 6.2:
		target = "run" if avatar_anims.has("run") else "walk"
	elif speed > 0.5:
		target = "walk"
	var anim_speed: float = 1.0
	if target == "walk":
		anim_speed = clampf(speed / 2.6, 0.6, 1.9)
	elif target == "run":
		anim_speed = clampf(speed / 7.2, 0.7, 1.5)
	_set_avatar_anim(target, anim_speed)
	# Face the movement direction (model faces +Z at rest; the +PI flips it
	# to Godot's -Z-forward convention, exactly as the original did).
	if speed > 0.3:
		var move_yaw: float = atan2(-velocity.x, -velocity.z)
		avatar.rotation.y = move_yaw + PI

func eye_pos() -> Vector3:
	return global_position + Vector3(0, eye_height, 0)

func chest_pos() -> Vector3:
	return global_position + Vector3(0, 1.2, 0)

func muzzle_pos() -> Vector3:
	var fwd: Vector3 = -global_transform.basis.z
	return global_position + Vector3(0, 1.5, 0) + fwd * 0.5
