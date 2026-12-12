extends Node

## Pass 3 test — menus + persistence + HUD values.
## Run: godot --headless --path . res://scenes/pass3_test.tscn
## Exits 0 when all checks pass, 1 otherwise.

var failures: Array[String] = []
var main: Node = null
var _hitmarkers: int = 0
var _killfeed: Array[String] = []

func _ready() -> void:
	print("[pass3] starting menu/persistence test")
	var ms: PackedScene = load("res://scenes/main.tscn")
	main = ms.instantiate()
	add_child(main)
	await get_tree().process_frame
	await get_tree().physics_frame
	# --- menu is up, match is not ---
	_check("menu loaded", main.menu != null)
	_check("hud loaded", main.hud != null)
	_check("not active at boot", not main.active)
	_check("menu visible at boot", main.menu.visible)
	# Menu panels switch.
	main.menu._show_panel("solo")
	await get_tree().process_frame
	_check("solo panel visible", bool(main.menu._panels["solo"].visible))
	_check("main panel hidden", not bool(main.menu._panels["main"].visible))
	main.menu._show_panel("settings")
	await get_tree().process_frame
	_check("settings panel visible", bool(main.menu._panels["settings"].visible))
	main.menu._show_panel("briefing")
	await get_tree().process_frame
	_check("briefing panel visible", bool(main.menu._panels["briefing"].visible))
	main.menu._show_panel("main")
	# --- start solo via the menu's own handler ---
	main.menu._difficulty = 0
	main.menu._on_start_solo()
	await get_tree().process_frame
	_check("menu start_solo activates match", main.active)
	_check("difficulty 0 applied", main.difficulty == 0)
	_check("menu hidden during play", not main.menu.visible)
	# --- HUD values at match start ---
	_check("hud ammo 30", main.player_ammo == 30)
	_check("hud mag 30", main.player_mag == 30)
	_check("hud health 100", absf(float(main.health["alpha"]) - 100.0) < 0.01)
	_check("hud score 0-0", int(main.scores["alpha"]) == 0 and int(main.scores["bravo"]) == 0)
	_check("hud weapon spectra", main.player_weapon_name == "SPECTRA-9 PULSE")
	# --- hitmarker + killfeed signals fire ---
	main.hitmarker.connect(func(kill: bool) -> void: _hitmarkers += 1)
	main.killfeed.connect(func(t: String) -> void: _killfeed.append(t))
	main.apply_damage("alpha", main.bot, 11.0, main.bot.global_position)
	await get_tree().process_frame
	_check("hitmarker fired", _hitmarkers >= 1)
	_check("hud health dict updated", absf(float(main.health["bravo"]) - 89.0) < 0.01)
	main.apply_damage("alpha", main.bot, 200.0, main.bot.global_position)
	await get_tree().process_frame
	_check("killfeed got a tag-out line", _killfeed.size() >= 1)
	# --- pause / resume / quit ---
	main.pause_match()
	await get_tree().process_frame
	_check("paused", main.paused)
	_check("pause panel visible", bool(main.menu._panels["pause"].visible))
	main.resume_match()
	await get_tree().process_frame
	_check("resumed", not main.paused)
	main.quit_to_menu()
	await get_tree().process_frame
	_check("quit: not active", not main.active)
	_check("quit: not over", not main.over)
	_check("quit: menu visible", main.menu.visible)
	# --- settings save / reload round-trip ---
	Settings.sensitivity = 1.7
	Settings.fov = 90.0
	Settings.master_volume = 0.3
	Settings.sfx_volume = 0.6
	Settings.music_volume = 0.2
	Settings.quality = "low"
	Settings.shake_enabled = false
	Settings.radar_enabled = false
	Settings.muted = true
	Settings.save_settings()
	var cfg := ConfigFile.new()
	_check("settings file written", cfg.load("user://settings.cfg") == OK)
	_check("sensitivity persisted", absf(float(cfg.get_value("controls", "sensitivity", 0.0)) - 1.7) < 0.001)
	_check("fov persisted", absf(float(cfg.get_value("video", "fov", 0.0)) - 90.0) < 0.001)
	_check("quality persisted", String(cfg.get_value("video", "quality", "")) == "low")
	_check("muted persisted", bool(cfg.get_value("audio", "muted", false)))
	# Reload into the autoload and verify it took.
	Settings.sensitivity = 1.0
	Settings.fov = 75.0
	Settings.load_settings()
	_check("sensitivity reloaded", absf(Settings.sensitivity - 1.7) < 0.001)
	_check("fov reloaded", absf(Settings.fov - 90.0) < 0.001)
	_check("quality reloaded", Settings.quality == "low")
	# Reset to defaults.
	Settings.reset_defaults()
	_check("defaults restored (sens 1.0)", absf(Settings.sensitivity - 1.0) < 0.001)
	_check("defaults restored (fov 75)", absf(Settings.fov - 75.0) < 0.001)
	_check("defaults restored (quality high)", Settings.quality == "high")
	_finish()

func _check(name: String, ok: bool) -> void:
	if ok:
		print("[pass3] PASS: " + name)
	else:
		failures.append(name)
		print("[pass3] FAIL: " + name)

func _finish() -> void:
	if failures.is_empty():
		print("[pass3] ALL CHECKS PASSED")
		get_tree().quit(0)
	else:
		print("[pass3] %d FAILURES: %s" % [failures.size(), ", ".join(failures)])
		get_tree().quit(1)
