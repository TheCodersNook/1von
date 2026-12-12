extends Node

## Headless smoke test for LIGHT TAG.
## Run as a scene (autoloads load): from the project dir:
##   godot --headless --path . res://scenes/smoke_test.tscn
## Loads the main scene, starts a solo match, simulates play, and asserts
## the core loop works. Prints PASS/FAIL lines and quits with 0/1.

var failures: Array[String] = []
var main: Node = null

func _ready() -> void:
	print("[smoke] starting LIGHT TAG headless smoke test")
	var main_scene: PackedScene = load("res://scenes/main.tscn")
	if main_scene == null:
		_fail("main.tscn failed to load")
		_finish()
		return
	main = main_scene.instantiate()
	add_child(main)
	await get_tree().process_frame
	await get_tree().physics_frame
	await get_tree().process_frame
	_check("scene tree built", main != null)
	var check: Dictionary = main.smoke_check()
	for err in check.get("errors", []):
		_fail(String(err))
	_check("smoke_check ok", bool(check.get("ok", false)))
	main.start_solo(1)
	await get_tree().process_frame
	_check("match active after start_solo", main.active)
	_check("timer is 180", absf(main.time_left - 180.0) < 1.0)
	_check("bot alive", main.bot.alive)
	_check("player alive", main.player.alive)
	_check("player at alpha spawn", main.player.global_position.distance_to(Vector3(-4.5, 0, 16.5)) < 0.5)
	_check("bot at bravo spawn", main.bot.global_position.distance_to(Vector3(0, 0, -18)) < 0.5)
	var bot_start: Vector3 = main.bot.global_position
	for i in 180:
		await get_tree().process_frame
	_check("bot moved in 3s", main.bot.global_position.distance_to(bot_start) > 0.5)
	_aim_player_at_bot()
	main.player.try_fire()
	await get_tree().process_frame
	await get_tree().process_frame
	_check("shots counted", int(main.stats.get("shots", 0)) >= 1)
	var bot_hp_before: float = main.bot.hp
	main.apply_damage("alpha", main.bot, 11.0, main.bot.global_position)
	_check("bot took 11 damage", absf(main.bot.hp - (bot_hp_before - 11.0)) < 0.01)
	_check("hit scored +5", int(main.scores["alpha"]) >= 5)
	main.apply_damage("alpha", main.bot, 200.0, main.bot.global_position)
	_check("bot died", not main.bot.alive)
	_check("tag-out scored", int(main.scores["alpha"]) >= 105)
	await _wait_for(func() -> bool: return main.bot.alive, 900)
	_check("bot respawned", main.bot.alive)
	_check("bot hp restored", absf(main.bot.hp - 100.0) < 0.01)
	main.player.switch_weapon(1)
	await _wait_for(func() -> bool: return main.player.weapon_idx == 1 and not main.player.switching, 120)
	_check("switched to helios", main.player.weapon_idx == 1)
	main.player.try_fire()
	await get_tree().process_frame
	_check("helios fired", int(main.stats.get("shots", 0)) >= 2)
	main.player.switch_weapon(2)
	await _wait_for(func() -> bool: return main.player.weapon_idx == 2 and not main.player.switching and main.player.fire_cooldown <= 0.0, 120)
	main.player.try_fire()
	await get_tree().process_frame
	_check("nova fired", int(main.stats.get("shots", 0)) >= 3)
	main.player.hp = 50.0
	main.player.global_position = Vector3(-8.5, 0.2, -6.5)
	for i in 30:
		await get_tree().process_frame
	_check("health pickup healed", main.player.hp > 50.0)
	main.time_left = 0.5
	await _wait_for(func() -> bool: return main.over, 180)
	_check("match ended", main.over)
	_finish()

func _wait_for(cond: Callable, max_frames: int) -> void:
	for i in max_frames:
		if cond.call():
			return
		await get_tree().process_frame

func _aim_player_at_bot() -> void:
	var b: Vector3 = main.bot.global_position
	main.player.global_position = b + Vector3(0, 0, 5.0)
	var d: Vector3 = b - main.player.global_position
	main.player.yaw = atan2(-d.x, -d.z)
	main.player.rotation.y = main.player.yaw
	main.player.pitch = 0.0

func _check(name: String, ok: bool) -> void:
	if ok:
		print("[smoke] PASS: " + name)
	else:
		_fail(name)

func _fail(name: String) -> void:
	failures.append(name)
	print("[smoke] FAIL: " + name)

func _finish() -> void:
	if failures.is_empty():
		print("[smoke] ALL CHECKS PASSED")
		get_tree().quit(0)
	else:
		print("[smoke] %d FAILURES: %s" % [failures.size(), ", ".join(failures)])
		get_tree().quit(1)
