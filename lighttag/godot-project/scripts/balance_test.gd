extends Node

## Pass 4 — bot difficulty balance simulation.
## Per difficulty, the player stands still in the hall centre while the bot
## shoots for 30 s of game time. Records player HP, deaths, and bot score.
## Recruit should be survivable (few/no deaths, low damage);
## Veteran should pressure; Elite should be punishing.
## Headless frames are ~5 ms of game time, so wait on the game clock.
## Run: godot --headless --path . res://scenes/balance_test.tscn

var main: Node = null

func _ready() -> void:
	var ms: PackedScene = load("res://scenes/main.tscn")
	main = ms.instantiate()
	add_child(main)
	await get_tree().process_frame
	await get_tree().physics_frame
	print("[balance] starting")
	for diff in [0, 1, 2]:
		var name: String = ["RECRUIT", "VETERAN", "ELITE"][diff]
		main.start_solo(diff)
		await get_tree().process_frame
		# Park the player in the open hall centre, facing the bot spawn.
		main.player.global_position = Vector3(0, 0.5, 0)
		main.player.yaw = PI
		main.player.rotation.y = PI
		main.player.velocity = Vector3.ZERO
		var start_time: float = main.time_left
		var deaths: int = 0
		var min_hp: float = 100.0
		var was_alive: bool = true
		var next_log: float = start_time - 5.0
		while main.time_left > start_time - 30.0 and main.active:
			await get_tree().physics_frame
			if main.time_left <= next_log:
				print("[balance] %s t=%.0fs bot_pos=%s dist=%.1f bot_hp=%.0f player_hp=%.0f" % [
					name, start_time - main.time_left, str(main.bot.global_position),
					main.bot.global_position.distance_to(main.player.global_position),
					main.bot.hp, main.player.hp])
				next_log -= 5.0
			if main.player.hp < min_hp:
				min_hp = main.player.hp
			if was_alive and not main.player.alive:
				deaths += 1
				was_alive = false
			elif main.player.alive:
				was_alive = true
		var hp_end: float = main.player.hp
		var bot_score: int = main.scores.get("bravo", 0)
		var player_score: int = main.scores.get("alpha", 0)
		print("[balance] %s: player_hp_end=%.0f min_hp=%.0f deaths=%d bot_score=%d player_score=%d" % [
			name, hp_end, min_hp, deaths, bot_score, player_score])
		main.quit_to_menu()
		await get_tree().process_frame
	print("[balance] DONE")
	get_tree().quit(0)
