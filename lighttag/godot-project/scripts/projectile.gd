class_name HeliosBolt
extends Node3D

## Helios Flare projectile: a glowing bolt that flies straight, then bursts
## into splash damage on impact (direct 24, splash 14 within 3.2 m).

var main: Node = null
var shooter: Fighter = null
var direction: Vector3 = Vector3.FORWARD
var speed: float = 42.0
var max_range: float = 65.0
var travelled: float = 0.0
var _mesh: MeshInstance3D = null
var _light: OmniLight3D = null

func setup(p_main: Node, p_shooter: Fighter, from: Vector3, dir: Vector3) -> void:
	main = p_main
	shooter = p_shooter
	direction = dir.normalized()
	global_position = from
	look_at_from_position(from, from + direction, Vector3.UP)
	_mesh = MeshInstance3D.new()
	var cm := CapsuleMesh.new()
	cm.radius = 0.09
	cm.height = 0.7
	cm.radial_segments = 8
	cm.rings = 4
	_mesh.mesh = cm
	_mesh.rotation.x = PI / 2.0
	var mat := StandardMaterial3D.new()
	mat.albedo_color = Color("#ffb340")
	mat.emission_enabled = true
	mat.emission = Color("#ffb340")
	mat.emission_energy_multiplier = 4.0
	mat.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	_mesh.material_override = mat
	add_child(_mesh)
	_light = OmniLight3D.new()
	_light.light_color = Color("#ffb340")
	_light.light_energy = 1.2
	_light.omni_range = 5.0
	_light.omni_attenuation = 1.5
	_light.shadow_enabled = false
	add_child(_light)

func _physics_process(delta: float) -> void:
	if main == null or not main.active or main.paused:
		return
	var step: float = speed * delta
	var from: Vector3 = global_position
	var to: Vector3 = from + direction * step
	var hit: Dictionary = Combat.ray_hit(get_world_3d().direct_space_state, from, to, Combat.MASK_WORLD_AND_FIGHTER, [shooter.get_rid()] if shooter else [])
	travelled += step
	if not hit.is_empty():
		_detonate(hit["position"], hit)
		return
	if travelled >= max_range:
		_detonate(to, {})
		return
	global_position = to
	# Trail sparkle.
	if randf() < 0.5:
		main.fx.sparks(from, Color("#ffb340"), 1)

func _detonate(pos: Vector3, hit: Dictionary) -> void:
	main.fx.explosion(pos, 1.0)
	Audio.play_sfx("explosion")
	var target: Fighter = Combat.fighter_from_hit(hit)
	if target != null and target != shooter:
		main.apply_damage(shooter.side if shooter else "alpha", target, 24.0, pos)
	# Splash: anyone (other than the direct target, already hit) within 3.2 m.
	for fighter in [main.player, main.bot]:
		if fighter == null or fighter == target or fighter == shooter or not fighter.alive:
			continue
		if fighter.global_position.distance_to(pos) < 3.2:
			main.apply_damage(shooter.side if shooter else "alpha", fighter, 14.0, pos)
	queue_free()
