class_name Player
extends Fighter

## First-person controller for the local player (ALPHA). Ported movement
## values from lighttag/game.js: walk 4.5, sprint 7.6, focus 2.7, accel 14,
## jump 6.6, gravity 20.5, eye 1.64. Owns the weapon system + viewmodel.

var main: Node = null

var pitch: float = 0.0
var focusing: bool = false
var weapon_idx: int = 0
var ammo: Array[int] = [30, 8, 6]
var reloading: bool = false
var switching: bool = false
var fire_cooldown: float = 0.0
var reload_timer: float = 0.0
var switch_timer: float = 0.0
var recoil: float = 0.0
var bob_phase: float = 0.0
var step_timer: float = 0.0
var was_on_floor: bool = true

var camera: Camera3D = null
var viewmodel: Node3D = null
var viewmodel_tip: MeshInstance3D = null
var muzzle: Marker3D = null
var muzzle_light: OmniLight3D = null
var muzzle_flash: MeshInstance3D = null
var flash_timer: float = 0.0
var rng := RandomNumberGenerator.new()

func _ready() -> void:
	super._ready()
	rng.randomize()
	# Camera + viewmodel (the player has no visible body in first person).
	camera = Camera3D.new()
	camera.name = "Camera"
	camera.position = Vector3(0, eye_height, 0)
	camera.fov = 75.0
	camera.near = 0.05
	camera.far = 200.0
	add_child(camera)
	# Muzzle flash quad + muzzle marker + light — created BEFORE the
	# viewmodel because _build_viewmodel() -> _update_viewmodel_color()
	# styles all three.
	muzzle_flash = MeshInstance3D.new()
	var qm := QuadMesh.new()
	qm.size = Vector2(0.34, 0.34)
	muzzle_flash.mesh = qm
	muzzle_flash.position = Vector3(0.28, -0.18, -0.85)
	muzzle_flash.visible = false
	camera.add_child(muzzle_flash)
	muzzle = Marker3D.new()
	muzzle.name = "Muzzle"
	muzzle.position = Vector3(0.28, -0.18, -0.7)
	camera.add_child(muzzle)
	muzzle_light = OmniLight3D.new()
	muzzle_light.position = muzzle.position
	muzzle_light.light_energy = 0.0
	muzzle_light.omni_range = 6.0
	muzzle_light.omni_attenuation = 1.5
	muzzle_light.shadow_enabled = false
	camera.add_child(muzzle_light)
	_build_viewmodel()

func _build_viewmodel() -> void:
	viewmodel = Node3D.new()
	viewmodel.name = "Viewmodel"
	viewmodel.position = Vector3(0.3, -0.28, -0.55)
	viewmodel.scale = Vector3.ONE * 0.8
	camera.add_child(viewmodel)
	# Slimmer, lighter gunmetal so the viewmodel reads as a weapon, not a
	# black slab. Weapon-colour accent stripe on the side.
	var body_mat := StandardMaterial3D.new()
	body_mat.albedo_color = Color(0.28, 0.3, 0.33)
	body_mat.metallic = 0.8
	body_mat.roughness = 0.35
	var body := MeshInstance3D.new()
	var bm := BoxMesh.new()
	bm.size = Vector3(0.09, 0.13, 0.44)
	body.mesh = bm
	body.material_override = body_mat
	viewmodel.add_child(body)
	var accent := MeshInstance3D.new()
	var am := BoxMesh.new()
	am.size = Vector3(0.095, 0.03, 0.4)
	accent.mesh = am
	accent.position = Vector3(0, 0.045, 0)
	viewmodel.add_child(accent)
	viewmodel.set_meta("accent", accent)
	var grip := MeshInstance3D.new()
	var gm := BoxMesh.new()
	gm.size = Vector3(0.07, 0.17, 0.1)
	grip.mesh = gm
	grip.position = Vector3(0, -0.13, 0.12)
	grip.rotation.x = 0.25
	grip.material_override = body_mat
	viewmodel.add_child(grip)
	var barrel := MeshInstance3D.new()
	var cm := CylinderMesh.new()
	cm.top_radius = 0.03
	cm.bottom_radius = 0.03
	cm.height = 0.3
	cm.radial_segments = 10
	barrel.mesh = cm
	barrel.rotation.x = PI / 2.0
	barrel.position = Vector3(0, 0.02, -0.34)
	barrel.material_override = body_mat
	viewmodel.add_child(barrel)
	viewmodel_tip = MeshInstance3D.new()
	var tm := BoxMesh.new()
	tm.size = Vector3(0.06, 0.06, 0.08)
	viewmodel_tip.mesh = tm
	viewmodel_tip.position = Vector3(0, 0.03, -0.55)
	viewmodel.add_child(viewmodel_tip)
	_update_viewmodel_color()

func _update_viewmodel_color() -> void:
	var w: Dictionary = GameData.WEAPONS[weapon_idx]
	var color: Color = w["color"]
	var tip_mat := StandardMaterial3D.new()
	tip_mat.albedo_color = color
	tip_mat.emission_enabled = true
	tip_mat.emission = color
	tip_mat.emission_energy_multiplier = 2.5
	viewmodel_tip.material_override = tip_mat
	var accent := viewmodel.get_meta("accent") as MeshInstance3D
	if accent:
		accent.material_override = tip_mat
	var flash_mat := StandardMaterial3D.new()
	flash_mat.albedo_color = color
	flash_mat.emission_enabled = true
	flash_mat.emission = color
	flash_mat.emission_energy_multiplier = 4.0
	flash_mat.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	muzzle_flash.material_override = flash_mat
	muzzle_light.light_color = color

# ---------------------------------------------------------------- input

func _unhandled_input(event: InputEvent) -> void:
	if main == null or not main.active or main.paused or not alive:
		return
	if event is InputEventMouseMotion and Input.mouse_mode == Input.MOUSE_MODE_CAPTURED:
		var mm := event as InputEventMouseMotion
		var sens: float = 0.0022 * Settings.sensitivity
		yaw -= mm.relative.x * sens
		pitch = clampf(pitch - mm.relative.y * sens, -1.55, 1.55)
		rotation.y = yaw
	if event.is_action_pressed("reload"):
		start_reload()
	if event.is_action_pressed("weapon_1"):
		switch_weapon(0)
	if event.is_action_pressed("weapon_2"):
		switch_weapon(1)
	if event.is_action_pressed("weapon_3"):
		switch_weapon(2)

func _physics_process(delta: float) -> void:
	if main == null:
		return
	var playing: bool = main.active and not main.paused and not main.over
	# Gravity always applies so the body settles.
	if not is_on_floor():
		velocity.y -= GameData.GRAVITY * delta
	if not playing or not alive:
		velocity.x = move_toward(velocity.x, 0.0, GameData.ACCEL * delta)
		velocity.z = move_toward(velocity.z, 0.0, GameData.ACCEL * delta)
		move_and_slide()
		_update_camera(delta)
		return
	# --- movement ---
	focusing = Input.is_action_pressed("focus")
	var sprinting: bool = Input.is_action_pressed("sprint") and not focusing
	var speed: float = GameData.SPRINT_SPEED if sprinting else (GameData.FOCUS_SPEED if focusing else GameData.WALK_SPEED)
	var input_dir := Input.get_vector("move_left", "move_right", "move_forward", "move_back")
	var wish: Vector3 = (transform.basis * Vector3(input_dir.x, 0, input_dir.y)).normalized()
	if wish.length() > 0.01:
		velocity.x = move_toward(velocity.x, wish.x * speed, GameData.ACCEL * speed * delta)
		velocity.z = move_toward(velocity.z, wish.z * speed, GameData.ACCEL * speed * delta)
	else:
		velocity.x = move_toward(velocity.x, 0.0, GameData.ACCEL * speed * delta)
		velocity.z = move_toward(velocity.z, 0.0, GameData.ACCEL * speed * delta)
	if Input.is_action_just_pressed("jump") and is_on_floor():
		velocity.y = GameData.JUMP_SPEED
		Audio.play_sfx("jump")
	move_and_slide()
	# Landing + footsteps.
	var horizontal_speed: float = Vector2(velocity.x, velocity.z).length()
	if is_on_floor():
		if not was_on_floor and velocity.y <= 0.0:
			Audio.play_sfx("land")
		if horizontal_speed > 0.5:
			step_timer -= delta * horizontal_speed
			if step_timer <= 0.0:
				Audio.play_sfx("step")
				step_timer = 2.2
		bob_phase += delta * horizontal_speed * 1.6
	was_on_floor = is_on_floor()
	# --- weapons ---
	fire_cooldown = maxf(0.0, fire_cooldown - delta)
	if reloading:
		reload_timer -= delta
		if reload_timer <= 0.0:
			reloading = false
			ammo[weapon_idx] = int(GameData.WEAPONS[weapon_idx]["mag"])
			Audio.play_sfx("reload")
	if switching:
		switch_timer -= delta
		if switch_timer <= 0.0:
			switching = false
	if Input.is_action_pressed("fire") and not reloading and not switching:
		try_fire()
	_update_camera(delta)

func _update_camera(delta: float) -> void:
	# FOV: narrow while focusing (aim down sights feel).
	var target_fov: float = Settings.fov - (12.0 if focusing else 0.0)
	camera.fov = lerpf(camera.fov, target_fov, minf(1.0, delta * 10.0))
	# Recoil decays; camera pitch gets the recoil kick.
	recoil = maxf(0.0, recoil - delta * 3.5)
	camera.rotation.x = pitch + recoil * 0.035
	camera.rotation.z = sin(bob_phase) * 0.004 * (1.0 if Vector2(velocity.x, velocity.z).length() > 0.5 else 0.0)
	# Viewmodel bob + recoil kick.
	var bob_amt: float = 0.012 if Vector2(velocity.x, velocity.z).length() > 0.5 else 0.0
	viewmodel.position = Vector3(
		0.3 + sin(bob_phase) * bob_amt,
		-0.28 + absf(cos(bob_phase)) * bob_amt * 0.7,
		-0.55 + recoil * 0.06
	)
	# Screen shake on damage is applied by the HUD; recoil shake here is small.
	if Settings.shake_enabled and recoil > 0.05:
		camera.position.x = randf_range(-1.0, 1.0) * recoil * 0.004
		camera.position.y = eye_height + randf_range(-1.0, 1.0) * recoil * 0.004
	else:
		camera.position.x = 0.0
		camera.position.y = eye_height
	# Muzzle flash lifetime.
	if flash_timer > 0.0:
		flash_timer -= delta
		if flash_timer <= 0.0:
			muzzle_flash.visible = false
			muzzle_light.light_energy = 0.0

# ---------------------------------------------------------------- weapons

func current_weapon() -> Dictionary:
	return GameData.WEAPONS[weapon_idx]

func switch_weapon(idx: int) -> void:
	if idx == weapon_idx or idx < 0 or idx >= GameData.WEAPONS.size():
		return
	if reloading:
		reloading = false
	weapon_idx = idx
	switching = true
	switch_timer = 0.3
	_update_viewmodel_color()
	Audio.play_sfx("ui_click")

func start_reload() -> void:
	var w: Dictionary = current_weapon()
	if reloading or ammo[weapon_idx] >= int(w["mag"]):
		return
	reloading = true
	reload_timer = float(w["reload"])
	Audio.play_sfx("reload")

func try_fire() -> void:
	if fire_cooldown > 0.0 or ammo[weapon_idx] <= 0:
		if ammo[weapon_idx] <= 0 and not reloading:
			Audio.play_sfx("denied")
			start_reload()
		return
	var w: Dictionary = current_weapon()
	fire_cooldown = float(w["rate"])
	ammo[weapon_idx] -= 1
	main.stats["shots"] = int(main.stats.get("shots", 0)) + 1
	var spread: float = float(w["focus_spread"]) if focusing else float(w["spread"])
	var from: Vector3 = camera.global_position
	var base_dir: Vector3 = -camera.global_transform.basis.z
	var color: Color = w["color"]
	# Muzzle flash.
	muzzle_flash.visible = true
	muzzle_flash.scale = Vector3.ONE * randf_range(0.7, 1.3)
	muzzle_light.light_energy = 2.5
	flash_timer = 0.05
	recoil = minf(1.0, recoil + (0.35 if weapon_idx == 2 else 0.18))
	match String(w["kind"]):
		"beam", "spread":
			var pellets: int = int(w["pellets"])
			var hit_any: bool = false
			for i in pellets:
				var dir: Vector3 = Combat.spread_dir(base_dir, spread, rng)
				var to: Vector3 = from + dir * float(w["range"])
				var hit: Dictionary = Combat.ray_hit(get_world_3d().direct_space_state, from, to, Combat.MASK_WORLD_AND_FIGHTER, [get_rid()])
				var end: Vector3 = to
				if not hit.is_empty():
					end = hit["position"]
					var target: Fighter = Combat.fighter_from_hit(hit)
					if target != null:
						main.apply_damage("alpha", target, float(w["damage"]), end)
						hit_any = true
					else:
						main.fx.sparks(end, color)
				main.fx.tracer(muzzle.global_position, end, color)
			Audio.play_sfx("shot_spectra" if weapon_idx == 0 else "shot_nova")
			if hit_any:
				Audio.play_sfx("hit")
		"bolt":
			main.spawn_helios_bolt(muzzle.global_position, Combat.spread_dir(base_dir, spread, rng), self)
			Audio.play_sfx("shot_helios")

func on_respawn() -> void:
	ammo = [int(GameData.WEAPONS[0]["mag"]), int(GameData.WEAPONS[1]["mag"]), int(GameData.WEAPONS[2]["mag"])]
	reloading = false
	switching = false
	fire_cooldown = 0.0
