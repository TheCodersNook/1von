class_name Bot
extends Fighter

## Bot AI — a direct port of the original lighttag/game.js bot:
## seek/strafe with 1.7 m wall probes, advance when no line of sight or too
## far, retreat when too close, hop when blocked, stuck detection that
## reverses strafe + hops, accuracy rolls, Spectra beam or Helios splash bolt.

var main: Node = null
var skill: Dictionary = GameData.BOT_SKILLS[1]
var rng := RandomNumberGenerator.new()

var strafe_dir: float = 1.0
var strafe_timer: float = 0.0
var jump_cooldown: float = 0.0
var fire_cooldown: float = 1.0
var lost_timer: float = 0.0
var last_pos: Vector3 = Vector3.ZERO
var stuck_check_timer: float = 0.0
var target_yaw: float = PI

func _ready() -> void:
	super._ready()
	rng.randomize()

func set_skill(idx: int) -> void:
	skill = GameData.BOT_SKILLS[clampi(idx, 0, GameData.BOT_SKILLS.size() - 1)]

func _physics_process(delta: float) -> void:
	if main == null:
		return
	var playing: bool = main.active and not main.paused and not main.over
	if not playing or not alive:
		# Settle to the ground and idle.
		if not is_on_floor():
			velocity.y -= GameData.GRAVITY * delta
			move_and_slide()
		set_avatar_motion(0.0, not is_on_floor())
		return
	var player: Fighter = main.player
	if player == null or not player.alive:
		velocity.x = move_toward(velocity.x, 0.0, GameData.ACCEL * delta)
		velocity.z = move_toward(velocity.z, 0.0, GameData.ACCEL * delta)
		if not is_on_floor():
			velocity.y -= GameData.GRAVITY * delta
		move_and_slide()
		set_avatar_motion(0.0, not is_on_floor())
		return
	var to_player: Vector3 = player.global_position - global_position
	var dist: float = Vector2(to_player.x, to_player.z).length()
	var dir_to_player: Vector3 = Vector3(to_player.x, 0, to_player.z).normalized()
	# Face the player.
	target_yaw = atan2(-dir_to_player.x, -dir_to_player.z)
	yaw = lerp_angle(yaw, target_yaw, minf(1.0, delta * 8.0))
	rotation.y = yaw
	# Line of sight (world only).
	var eye: Vector3 = eye_pos()
	var has_los: bool = Combat.los_clear(get_world_3d().direct_space_state, eye, player.chest_pos(), [get_rid()])
	# --- movement decision ---
	var speed: float = float(skill["speed"])
	var range: float = float(skill["range"])
	var move_dir := Vector3.ZERO
	strafe_timer -= delta
	if strafe_timer <= 0.0:
		strafe_dir = -strafe_dir if rng.randf() < 0.6 else strafe_dir
		strafe_timer = rng.randf_range(1.2, 2.4)
	if not has_los or dist > range + 3.5:
		move_dir = dir_to_player
	elif dist < range - 3.5:
		move_dir = -dir_to_player
	else:
		# Strafe perpendicular to the player.
		var perp: Vector3 = Vector3(-dir_to_player.z, 0, dir_to_player.x) * strafe_dir
		move_dir = perp
	# Wall probe 1.7 m ahead in the move direction.
	if move_dir.length() > 0.01:
		var probe_from: Vector3 = global_position + Vector3(0, 0.9, 0)
		var probe_to: Vector3 = probe_from + move_dir * 1.7
		var probe: Dictionary = Combat.ray_hit(get_world_3d().direct_space_state, probe_from, probe_to, Combat.MASK_WORLD, [get_rid()])
		if not probe.is_empty():
			# Blocked: slide along the obstacle (strafe perpendicular) instead
			# of pressing into it, and hop if the cooldown allows. The old
			# code only strafed while the hop was on cooldown and only tried
			# to hop while standing still — the bot wedged itself against the
			# ops-room desk at (0,-16.4) and never moved.
			var perp: Vector3 = Vector3(-dir_to_player.z, 0, dir_to_player.x) * strafe_dir
			move_dir = perp
			if jump_cooldown <= 0.0 and is_on_floor():
				velocity.y = GameData.JUMP_SPEED
				jump_cooldown = float(skill["hop"]) + rng.randf()
	jump_cooldown = maxf(0.0, jump_cooldown - delta)
	# Stuck detection: barely moved for 1.1 s.
	stuck_check_timer += delta
	if stuck_check_timer >= 1.1:
		stuck_check_timer = 0.0
		if global_position.distance_to(last_pos) < 0.15 and move_dir.length() > 0.01:
			strafe_dir = -strafe_dir
			if is_on_floor():
				velocity.y = GameData.JUMP_SPEED
		last_pos = global_position
	# Apply movement + gravity (ground height comes from the arena so the
	# bot can use the ready-room mezzanine and stairs).
	velocity.x = move_toward(velocity.x, move_dir.x * speed, GameData.ACCEL * speed * delta)
	velocity.z = move_toward(velocity.z, move_dir.z * speed, GameData.ACCEL * speed * delta)
	if is_on_floor():
		# Never zero a jump impulse set earlier this frame (the hop sets
		# velocity.y before this check; the old code zeroed it here, so the
		# bot could never jump and wedged against obstacles).
		if velocity.y <= 0.0:
			velocity.y = 0.0
	else:
		velocity.y -= GameData.GRAVITY * delta
		# Land on the arena ground (mezzanine/stairs) if physics missed it.
		var ground: float = main.arena.ground_at(global_position.x, global_position.z)
		if global_position.y <= ground and velocity.y <= 0.0:
			global_position.y = ground
			velocity.y = 0.0
	move_and_slide()
	var horizontal_speed: float = Vector2(velocity.x, velocity.z).length()
	set_avatar_motion(horizontal_speed, not is_on_floor())
	if avatar:
		avatar.rotation.y = yaw + PI
	# --- firing ---
	fire_cooldown = maxf(0.0, fire_cooldown - delta)
	if has_los and dist < range + 6.0 and fire_cooldown <= 0.0:
		_fire_at_player(player, dist)

func _fire_at_player(player: Fighter, dist: float) -> void:
	fire_cooldown = float(skill["rate"]) * (0.8 + rng.randf() * 0.5)
	var accuracy: float = float(skill["accuracy"])
	var use_helios: bool = rng.randf() < 0.35 and int(main.difficulty) >= 1
	var from: Vector3 = muzzle_pos()
	var aim_point: Vector3 = player.chest_pos()
	var hit_roll: bool = rng.randf() < accuracy
	if not hit_roll:
		# Miss: aim off by up to ~1.2 m so the shot visibly goes wide.
		aim_point += Vector3(rng.randf_range(-1.2, 1.2), rng.randf_range(-0.6, 0.9), rng.randf_range(-1.2, 1.2))
	var dir: Vector3 = (aim_point - from).normalized()
	var range: float = 70.0
	var hit: Dictionary = Combat.ray_hit(get_world_3d().direct_space_state, from, from + dir * range, Combat.MASK_WORLD_AND_FIGHTER, [get_rid()])
	var end: Vector3 = from + dir * range
	if not hit.is_empty():
		end = hit["position"]
	var color: Color = Color("#ffb340") if use_helios else Color("#4fd2ff")
	main.fx.tracer(from, end, color)
	main.fx.muzzle_flash_at(from, color)
	if use_helios:
		Audio.play_sfx("shot_helios")
		# Helios bolt: direct hit hurts, near miss splashes.
		if hit_roll:
			main.apply_damage("bravo", player, float(skill["dmg"]) + 6.0, end)
		else:
			var splash_center: Vector3 = end
			if player.global_position.distance_to(splash_center) < 3.2:
				main.apply_damage("bravo", player, 14.0, splash_center)
			main.fx.explosion(splash_center, 0.6)
	else:
		Audio.play_sfx("shot_spectra")
		if hit_roll:
			main.apply_damage("bravo", player, float(skill["dmg"]), end)
		elif not hit.is_empty() and Combat.fighter_from_hit(hit) == null:
			main.fx.sparks(end, color)
