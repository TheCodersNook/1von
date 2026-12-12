extends Node

## LIGHT TAG — match controller. Owns the match state machine (menu → solo
## → playing → paused → over → report), scoring, the 3:00 clock, respawns,
## and the API the HUD and Menu poll / call (see the spec in the summary).

signal hitmarker(kill: bool)
signal killfeed(text: String)
signal damage_taken(amount: float, from_pos: Vector3)
signal match_started(mode: String)
signal match_ended(winner: String, stats: Dictionary)
signal paused_changed(paused: bool)
signal net_code_ready(code: String)
signal net_status(text: String)

var active: bool = false
var paused: bool = false
var over: bool = false
var mode: String = "solo"
var difficulty: int = 1
var scores: Dictionary = {"alpha": 0, "bravo": 0}
var health: Dictionary = {"alpha": 100.0, "bravo": 100.0}
var time_left: float = GameData.MATCH_SECONDS
var stats: Dictionary = {"shots": 0, "hits": 0, "tagouts": 0, "deaths": 0}
var net_code: String = ""

var arena: Arena = null
var player: Player = null
var bot: Bot = null
var fx: FX = null
var pickup_manager: PickupManager = null
var net: NetManager = null
var hud: CanvasLayer = null
var menu: CanvasLayer = null

var _respawn_timers: Dictionary = {}
var _wins_losses: Dictionary = {"wins": 0, "losses": 0}

# --- HUD-pollled properties (the HUD reads these every frame) --------------
var player_ammo: int:
	get:
		return player.ammo[player.weapon_idx] if player else 0
var player_mag: int:
	get:
		return int(GameData.WEAPONS[player.weapon_idx]["mag"]) if player else 0
var player_reloading: bool:
	get:
		return player.reloading if player else false
var player_weapon_idx: int:
	get:
		return player.weapon_idx if player else 0
var player_alive: bool:
	get:
		return player.alive if player else false
var player_shield: float:
	get:
		return player.shield if player else 0.0
var respawn_in: float:
	get:
		return float(_respawn_timers.get("alpha", 0.0))
var player_pos: Vector3:
	get:
		return player.global_position if player else Vector3.ZERO
var player_yaw: float:
	get:
		return player.yaw if player else 0.0
var bot_pos: Vector3:
	get:
		return bot.global_position if bot else Vector3.ZERO
var bot_alive: bool:
	get:
		return bot.alive if bot else false
var player_weapon_name: String:
	get:
		return String(GameData.WEAPONS[player.weapon_idx]["name"]) if player else ""
var player_weapon_mode: String:
	get:
		return String(GameData.WEAPONS[player.weapon_idx]["mode"]) if player else ""
# The HUD reads `main.pickups` (an Array of {pos,type,active}).
var pickups: Array:
	get:
		return pickup_manager.get_pickup_states() if pickup_manager else []

func _ready() -> void:
	_load_win_loss()
	arena = Arena.new()
	arena.name = "Arena"
	add_child(arena)
	fx = FX.new()
	fx.name = "FX"
	add_child(fx)
	pickup_manager = PickupManager.new()
	pickup_manager.name = "Pickups"
	pickup_manager.main = self
	add_child(pickup_manager)
	net = NetManager.new()
	net.name = "NetManager"
	add_child(net)
	net.code_ready.connect(func(c: String) -> void:
		net_code = c
		net_code_ready.emit(c)
	)
	net.status.connect(func(t: String) -> void: net_status.emit(t))
	player = Player.new()
	player.name = "Player"
	player.main = self
	add_child(player)
	bot = Bot.new()
	bot.name = "Bot"
	bot.main = self
	add_child(bot)
	_place_fighters()
	# HUD + Menu (built by the UI pass; loaded if present).
	if ResourceLoader.exists("res://scenes/hud.tscn"):
		hud = load("res://scenes/hud.tscn").instantiate()
		hud.name = "HUD"
		hud.main = self
		add_child(hud)
	if ResourceLoader.exists("res://scenes/menu.tscn"):
		menu = load("res://scenes/menu.tscn").instantiate()
		menu.name = "Menu"
		menu.main = self
		add_child(menu)
	player.health_changed.connect(_on_fighter_health_changed)
	bot.health_changed.connect(_on_fighter_health_changed)
	player.died.connect(_on_fighter_died)
	bot.died.connect(_on_fighter_died)
	Input.mouse_mode = Input.MOUSE_MODE_VISIBLE
	Audio.play_music()

func _place_fighters() -> void:
	var a: Dictionary = GameData.SPAWNS["alpha"]
	var b: Dictionary = GameData.SPAWNS["bravo"]
	player.setup_fighter("alpha", a["pos"], float(a["yaw"]), "", false)
	bot.setup_fighter("bravo", b["pos"], float(b["yaw"]), "res://assets/models/Xbot.glb", true)
	bot.set_skill(difficulty)

func _process(delta: float) -> void:
	if not active or paused or over:
		return
	time_left = maxf(0.0, time_left - delta)
	# Respawn countdowns.
	for key in _respawn_timers.keys():
		_respawn_timers[key] = float(_respawn_timers[key]) - delta
		if float(_respawn_timers[key]) <= 0.0:
			_respawn_timers.erase(key)
			_respawn_fighter(key)
	if time_left <= 0.0:
		_end_match()

# ---------------------------------------------------------------- match flow

func start_solo(p_difficulty: int) -> void:
	difficulty = clampi(p_difficulty, 0, 2)
	mode = "solo"
	bot.set_skill(difficulty)
	_reset_match()
	Audio.stop_music()
	Audio.play_music()
	match_started.emit(mode)

func host_match() -> void:
	mode = "host"
	net.signalling_url = Settings.signalling_url
	if net.host_match():
		pass

func join_match(join_code: String) -> void:
	mode = "guest"
	net.signalling_url = Settings.signalling_url
	net.join_match(join_code)

func cancel_net() -> void:
	net.cancel_net()
	mode = "solo"

func pause_match() -> void:
	if not active or over:
		return
	paused = true
	Input.mouse_mode = Input.MOUSE_MODE_VISIBLE
	paused_changed.emit(true)

func resume_match() -> void:
	if not active or over:
		return
	paused = false
	Input.mouse_mode = Input.MOUSE_MODE_CAPTURED
	paused_changed.emit(false)

func quit_to_menu() -> void:
	active = false
	paused = false
	over = false
	time_left = GameData.MATCH_SECONDS
	Input.mouse_mode = Input.MOUSE_MODE_VISIBLE
	_place_fighters()
	pickup_manager.reset_all()
	Audio.stop_music()
	Audio.play_music()

func rematch() -> void:
	start_solo(difficulty)

func _reset_match() -> void:
	scores = {"alpha": 0, "bravo": 0}
	health = {"alpha": 100.0, "bravo": 100.0}
	time_left = GameData.MATCH_SECONDS
	stats = {"shots": 0, "hits": 0, "tagouts": 0, "deaths": 0}
	_respawn_timers.clear()
	active = true
	paused = false
	over = false
	_place_fighters()
	player.on_respawn()
	pickup_manager.reset_all()
	Input.mouse_mode = Input.MOUSE_MODE_CAPTURED

func _end_match() -> void:
	over = true
	active = false
	Input.mouse_mode = Input.MOUSE_MODE_VISIBLE
	var winner: String = "draw"
	if int(scores["alpha"]) > int(scores["bravo"]):
		winner = "alpha"
	elif int(scores["bravo"]) > int(scores["alpha"]):
		winner = "bravo"
	if winner == "alpha":
		_wins_losses["wins"] = int(_wins_losses["wins"]) + 1
		Audio.play_sfx("round_win")
	elif winner == "bravo":
		_wins_losses["losses"] = int(_wins_losses["losses"]) + 1
		Audio.play_sfx("round_lose")
	_save_win_loss()
	match_ended.emit(winner, stats)

# ---------------------------------------------------------------- combat

func apply_damage(attacker_side: String, target: Fighter, amount: float, hit_pos: Vector3) -> void:
	if not active or paused or over or not target.alive:
		return
	var was_alive: bool = target.alive
	target.take_damage(amount, hit_pos)
	if not was_alive:
		return
	if attacker_side == "alpha" and target == bot:
		stats["hits"] = int(stats.get("hits", 0)) + 1
		scores["alpha"] = int(scores["alpha"]) + GameData.HIT_SCORE
		if not target.alive:
			scores["alpha"] = int(scores["alpha"]) + GameData.TAGOUT_SCORE
			stats["tagouts"] = int(stats.get("tagouts", 0)) + 1
			killfeed.emit("YOU tagged the BOT")
			Audio.play_sfx("tagout")
			hitmarker.emit(true)
		else:
			hitmarker.emit(false)
	elif attacker_side == "bravo" and target == player:
		scores["bravo"] = int(scores["bravo"]) + GameData.HIT_SCORE
		if not target.alive:
			scores["bravo"] = int(scores["bravo"]) + GameData.TAGOUT_SCORE
			stats["deaths"] = int(stats.get("deaths", 0)) + 1
			killfeed.emit("BOT tagged YOU")
		damage_taken.emit(amount, hit_pos)
		Audio.play_sfx("hurt")

func spawn_helios_bolt(from: Vector3, dir: Vector3, shooter: Fighter) -> void:
	var bolt := HeliosBolt.new()
	bolt.name = "HeliosBolt"
	add_child(bolt)
	bolt.setup(self, shooter, from, dir)

func _on_fighter_health_changed(p_side: String, hp: float, _shield: float, _alive: bool) -> void:
	health[p_side] = hp

func _on_fighter_died(p_side: String) -> void:
	_respawn_timers[p_side] = GameData.RESPAWN_DELAY

func _respawn_fighter(p_side: String) -> void:
	var spawn: Dictionary = GameData.SPAWNS[p_side]
	var fighter: Fighter = player if p_side == "alpha" else bot
	fighter.respawn_state(spawn["pos"], float(spawn["yaw"]))
	if p_side == "alpha":
		player.on_respawn()

# ---------------------------------------------------------------- persistence

func _load_win_loss() -> void:
	var cfg := ConfigFile.new()
	if cfg.load("user://stats.cfg") == OK:
		_wins_losses["wins"] = int(cfg.get_value("stats", "wins", 0))
		_wins_losses["losses"] = int(cfg.get_value("stats", "losses", 0))

func _save_win_loss() -> void:
	var cfg := ConfigFile.new()
	cfg.set_value("stats", "wins", int(_wins_losses["wins"]))
	cfg.set_value("stats", "losses", int(_wins_losses["losses"]))
	cfg.save("user://stats.cfg")

# ---------------------------------------------------------------- smoke test

## Headless self-check used by scripts/smoke_test.gd.
func smoke_check() -> Dictionary:
	var result: Dictionary = {"ok": true, "errors": []}
	if arena == null:
		result["errors"].append("arena missing")
	if player == null:
		result["errors"].append("player missing")
	if bot == null:
		result["errors"].append("bot missing")
	if fx == null:
		result["errors"].append("fx missing")
	if pickup_manager == null:
		result["errors"].append("pickups missing")
	if hud == null:
		result["errors"].append("hud scene missing (res://scenes/hud.tscn)")
	if menu == null:
		result["errors"].append("menu scene missing (res://scenes/menu.tscn)")
	# Arena sanity: fighters must stand on the ground, not inside a wall.
	for f in [player, bot]:
		var space := player.get_world_3d().direct_space_state
		var hit: Dictionary = Combat.ray_hit(space, f.global_position + Vector3(0, 2, 0), f.global_position + Vector3(0, -1, 0), Combat.MASK_WORLD, [])
		if hit.is_empty():
			result["errors"].append("fighter %s has no ground beneath it" % f.side)
	if not result["errors"].is_empty():
		result["ok"] = false
	return result
