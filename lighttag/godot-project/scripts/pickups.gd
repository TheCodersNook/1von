class_name PickupManager
extends Node3D

## Health (+25) and shield (+50) pickups on fixed pads. Respawn 20 s after
## being taken. New for the Godot remake — the original had no pickups.

var main: Node = null
var pickups: Array[Dictionary] = []

func _ready() -> void:
	for spot in GameData.PICKUP_SPOTS:
		_spawn_pickup(String(spot["type"]), spot["pos"])

func _spawn_pickup(pickup_type: String, pos: Vector3) -> void:
	var root := Node3D.new()
	root.position = pos
	add_child(root)
	var area := Area3D.new()
	area.collision_layer = 8
	area.collision_mask = 4
	var shape := CollisionShape3D.new()
	var sphere := SphereShape3D.new()
	sphere.radius = 1.1
	shape.shape = sphere
	area.add_child(shape)
	root.add_child(area)
	# Visual: floating ring + glowing core + label.
	var color: Color = Color("#37e08a") if pickup_type == "health" else Color("#4fd2ff")
	var ring := MeshInstance3D.new()
	var torus := TorusMesh.new()
	torus.inner_radius = 0.32
	torus.outer_radius = 0.42
	ring.mesh = torus
	ring.rotation.x = PI / 2.0
	ring.position.y = 0.9
	var ring_mat := StandardMaterial3D.new()
	ring_mat.albedo_color = color
	ring_mat.emission_enabled = true
	ring_mat.emission = color
	ring_mat.emission_energy_multiplier = 2.0
	ring.material_override = ring_mat
	root.add_child(ring)
	var core := MeshInstance3D.new()
	var sm := SphereMesh.new()
	sm.radius = 0.2
	sm.height = 0.4
	core.mesh = sm
	core.position.y = 0.9
	core.material_override = ring_mat
	root.add_child(core)
	var label := Label3D.new()
	label.text = "+25" if pickup_type == "health" else "SHIELD"
	label.position = Vector3(0, 1.45, 0)
	label.font_size = 64
	label.pixel_size = 0.008
	label.billboard = BaseMaterial3D.BILLBOARD_ENABLED
	label.modulate = color
	label.outline_size = 8
	label.outline_modulate = Color(0, 0, 0, 0.85)
	root.add_child(label)
	var light := OmniLight3D.new()
	light.position = Vector3(0, 1.0, 0)
	light.light_color = color
	light.light_energy = 0.6
	light.omni_range = 4.0
	light.omni_attenuation = 2.0
	light.shadow_enabled = false
	root.add_child(light)
	# Floor pad.
	var pad := MeshInstance3D.new()
	var cm := CylinderMesh.new()
	cm.top_radius = 0.75
	cm.bottom_radius = 0.75
	cm.height = 0.04
	cm.radial_segments = 24
	pad.mesh = cm
	pad.position.y = 0.03
	var pad_mat := StandardMaterial3D.new()
	pad_mat.albedo_color = Color(color.r, color.g, color.b, 0.35)
	pad_mat.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
	pad_mat.emission_enabled = true
	pad_mat.emission = color
	pad_mat.emission_energy_multiplier = 0.5
	pad.material_override = pad_mat
	root.add_child(pad)
	var entry: Dictionary = {
		"type": pickup_type, "pos": pos, "root": root, "area": area,
		"ring": ring, "core": core, "label": label, "light": light,
		"active": true, "respawn_in": 0.0,
	}
	area.body_entered.connect(_on_body_entered.bind(entry))
	pickups.append(entry)

func _on_body_entered(body: Node3D, entry: Dictionary) -> void:
	if not bool(entry["active"]):
		return
	if main == null or not main.active or main.paused:
		return
	if body is Fighter and (body as Fighter).alive:
		var fighter := body as Fighter
		if String(entry["type"]) == "health":
			if fighter.hp >= 100.0:
				return
			fighter.heal(float(GameData.PICKUP_HEALTH))
		else:
			if fighter.shield >= 100.0:
				return
			fighter.add_shield(float(GameData.PICKUP_SHIELD))
		Audio.play_sfx("pickup")
		_take(entry)

func _take(entry: Dictionary) -> void:
	entry["active"] = false
	entry["respawn_in"] = GameData.PICKUP_RESPAWN
	(entry["ring"] as Node3D).visible = false
	(entry["core"] as Node3D).visible = false
	(entry["label"] as Node3D).visible = false
	(entry["light"] as Node3D).visible = false

func _process(delta: float) -> void:
	for entry in pickups:
		var ring := entry["ring"] as Node3D
		if bool(entry["active"]):
			# Bob + spin while available.
			var t: float = Time.get_ticks_msec() / 1000.0
			ring.position.y = 0.9 + sin(t * 2.0 + float(entry["pos"].x)) * 0.12
			ring.rotation.z += delta * 1.2
			(entry["core"] as Node3D).position.y = ring.position.y
		else:
			entry["respawn_in"] = float(entry["respawn_in"]) - delta
			if float(entry["respawn_in"]) <= 0.0:
				entry["active"] = true
				ring.visible = true
				(entry["core"] as Node3D).visible = true
				(entry["label"] as Node3D).visible = true
				(entry["light"] as Node3D).visible = true

## HUD radar data: [{pos, type, active}].
func get_pickup_states() -> Array:
	var out: Array = []
	for entry in pickups:
		out.append({"pos": entry["pos"], "type": entry["type"], "active": entry["active"]})
	return out

func reset_all() -> void:
	for entry in pickups:
		entry["active"] = true
		entry["respawn_in"] = 0.0
		(entry["ring"] as Node3D).visible = true
		(entry["core"] as Node3D).visible = true
		(entry["label"] as Node3D).visible = true
		(entry["light"] as Node3D).visible = true
