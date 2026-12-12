class_name FX
extends Node3D

## Runtime effects: tracers, muzzle flashes, sparks, Helios explosions
## (particles + shockwave ring + light flash + scorch decal).

var _tracer_pool: Array[MeshInstance3D] = []
var _scorch_marks: Array[MeshInstance3D] = []

func _ready() -> void:
	for i in 24:
		var mi := MeshInstance3D.new()
		var bm := BoxMesh.new()
		bm.size = Vector3(0.045, 0.045, 1.0)
		mi.mesh = bm
		mi.visible = false
		mi.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
		add_child(mi)
		_tracer_pool.append(mi)

func _tracer_mat(color: Color) -> StandardMaterial3D:
	var mat := StandardMaterial3D.new()
	mat.albedo_color = color
	mat.emission_enabled = true
	mat.emission = color
	mat.emission_energy_multiplier = 3.0
	mat.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	return mat

func tracer(from: Vector3, to: Vector3, color: Color) -> void:
	var mi: MeshInstance3D = null
	for t in _tracer_pool:
		if not t.visible:
			mi = t
			break
	if mi == null:
		return
	var mid: Vector3 = (from + to) * 0.5
	var length: float = from.distance_to(to)
	if length < 0.05:
		return
	mi.visible = true
	mi.global_position = mid
	mi.look_at_from_position(mid, to, Vector3.UP)
	mi.scale = Vector3(1, 1, length)
	mi.material_override = _tracer_mat(color)
	var tw := get_tree().create_tween()
	tw.tween_interval(0.06)
	tw.tween_callback(func() -> void: mi.visible = false)

func muzzle_flash_at(pos: Vector3, color: Color) -> void:
	var light := OmniLight3D.new()
	light.position = pos
	light.light_color = color
	light.light_energy = 2.0
	light.omni_range = 5.0
	light.omni_attenuation = 1.5
	light.shadow_enabled = false
	add_child(light)
	var tw := get_tree().create_tween()
	tw.tween_property(light, "light_energy", 0.0, 0.07)
	tw.tween_callback(light.queue_free)

func sparks(pos: Vector3, color: Color, amount: int = 10) -> void:
	_spawn_particles(pos, color, amount, 0.45, 5.0, 0.06)

func explosion(pos: Vector3, power: float = 1.0) -> void:
	# Fireball + embers.
	_spawn_particles(pos, Color("#ffb340"), int(26 * power), 0.7, 7.0, 0.14)
	_spawn_particles(pos, Color("#ff5a1f"), int(18 * power), 0.9, 5.0, 0.18)
	# Smoke.
	_spawn_particles(pos + Vector3(0, 0.3, 0), Color(0.25, 0.25, 0.27), int(10 * power), 1.4, 2.0, 0.4)
	# Light flash.
	var light := OmniLight3D.new()
	light.position = pos + Vector3(0, 0.4, 0)
	light.light_color = Color("#ffb340")
	light.light_energy = 4.0 * power
	light.omni_range = 9.0 * power
	light.omni_attenuation = 1.8
	light.shadow_enabled = false
	add_child(light)
	var tw := get_tree().create_tween()
	tw.tween_property(light, "light_energy", 0.0, 0.35)
	tw.tween_callback(light.queue_free)
	# Shockwave ring, expanding on the ground plane.
	var ring := MeshInstance3D.new()
	var torus := TorusMesh.new()
	torus.inner_radius = 0.9
	torus.outer_radius = 1.0
	ring.mesh = torus
	ring.rotation.x = PI / 2.0
	ring.position = pos + Vector3(0, 0.12, 0)
	var ring_mat := StandardMaterial3D.new()
	ring_mat.albedo_color = Color("#ffb340")
	ring_mat.emission_enabled = true
	ring_mat.emission = Color("#ffb340")
	ring_mat.emission_energy_multiplier = 2.0
	ring_mat.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	ring.material_override = ring_mat
	add_child(ring)
	var tw2 := get_tree().create_tween()
	tw2.tween_property(ring, "scale", Vector3.ONE * (3.0 * power), 0.45).set_trans(Tween.TRANS_QUAD).set_ease(Tween.EASE_OUT)
	tw2.parallel().tween_property(ring_mat, "albedo_color:a", 0.0, 0.45)
	tw2.tween_callback(ring.queue_free)
	# Scorch decal on the ground (fades after 20 s, like the original).
	var scorch := MeshInstance3D.new()
	var cm := CylinderMesh.new()
	cm.top_radius = 0.9 * power
	cm.bottom_radius = 0.9 * power
	cm.height = 0.02
	cm.radial_segments = 20
	scorch.mesh = cm
	scorch.position = Vector3(pos.x, 0.03, pos.z)
	var scorch_mat := StandardMaterial3D.new()
	scorch_mat.albedo_color = Color(0.05, 0.04, 0.03, 0.85)
	scorch_mat.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
	scorch.material_override = scorch_mat
	add_child(scorch)
	_scorch_marks.append(scorch)
	if _scorch_marks.size() > 12:
		var old: MeshInstance3D = _scorch_marks.pop_front()
		if is_instance_valid(old):
			old.queue_free()
	var tw3 := get_tree().create_tween()
	tw3.tween_interval(20.0)
	tw3.tween_property(scorch_mat, "albedo_color:a", 0.0, 2.0)
	tw3.tween_callback(func() -> void:
		_scorch_marks.erase(scorch)
		if is_instance_valid(scorch):
			scorch.queue_free()
	)

func _spawn_particles(pos: Vector3, color: Color, amount: int, lifetime: float, speed: float, size: float) -> void:
	var p := GPUParticles3D.new()
	p.amount = amount
	p.lifetime = lifetime
	p.one_shot = true
	p.explosiveness = 0.9
	p.position = pos
	var mat := ParticleProcessMaterial.new()
	mat.direction = Vector3(0, 1, 0)
	mat.spread = 180.0
	mat.initial_velocity_min = speed * 0.4
	mat.initial_velocity_max = speed
	mat.gravity = Vector3(0, -6, 0)
	mat.damping_min = 1.0
	mat.damping_max = 2.5
	mat.scale_min = size * 0.6
	mat.scale_max = size * 1.4
	p.process_material = mat
	var mesh := SphereMesh.new()
	mesh.radius = 1.0
	mesh.height = 2.0
	mesh.radial_segments = 6
	mesh.rings = 3
	var draw_mat := StandardMaterial3D.new()
	draw_mat.albedo_color = color
	draw_mat.emission_enabled = true
	draw_mat.emission = color
	draw_mat.emission_energy_multiplier = 2.0
	draw_mat.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	mesh.material = draw_mat
	p.draw_pass_1 = mesh
	add_child(p)
	p.emitting = true
	var tw := get_tree().create_tween()
	tw.tween_interval(lifetime + 0.5)
	tw.tween_callback(p.queue_free)
