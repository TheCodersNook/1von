extends Node

## Pass 4 render test — runs the game under Xvfb (real GL) and saves
## screenshots + rendering stats.
## Run: xvfb-run -a -s "-screen 0 1280x720x24" godot --path . res://scenes/render_test.tscn
## Screenshots land in ~/workspace/1von-remake/godot/qa-shots/

var main: Node = null
var shot_dir: String = "qa-shots"

func _ready() -> void:
	print("[render] starting render test")
	var ms: PackedScene = load("res://scenes/main.tscn")
	main = ms.instantiate()
	add_child(main)
	DirAccess.make_dir_absolute(shot_dir)
	for i in 6:
		await get_tree().process_frame
	_diag("before-shot-01")
	_shot("01-menu")
	# In-game from the alpha spawn, looking down the hall.
	main.start_solo(1)
	for i in 24:
		await get_tree().process_frame
	_diag("after-start")
	_shot("02-hall-from-spawn")
	# Ops room view.
	_set_view(Vector3(0, 0, -10.5), 0.0)
	for i in 8:
		await get_tree().process_frame
	_diag("ops-view")
	_shot("03-ops-room")
	# Ready-room mezzanine, looking east across the hall.
	_set_view(Vector3(-18.0, 3.0, -6.0), -PI / 2.0)
	for i in 8:
		await get_tree().process_frame
	_diag("mezzanine-view")
	_shot("04-ready-room-mezzanine")
	# Lobby, looking at the sofa + sign.
	_set_view(Vector3(2.0, 0, 10.0), PI)
	for i in 8:
		await get_tree().process_frame
	_diag("lobby-view")
	_shot("05-lobby-sofa")
	# Storage room.
	_set_view(Vector3(15.0, 0, 0.0), -PI / 2.0)
	for i in 8:
		await get_tree().process_frame
	_diag("storage-view")
	_shot("06-storage")
	# Rendering stats.
	var ri := RenderingServer.get_rendering_info(RenderingServer.RENDERING_INFO_TOTAL_DRAW_CALLS_IN_FRAME)
	var prims := RenderingServer.get_rendering_info(RenderingServer.RENDERING_INFO_TOTAL_PRIMITIVES_IN_FRAME)
	var fps: float = Engine.get_frames_per_second()
	print("[render] draw_calls=%d primitives=%d fps=%.1f" % [ri, prims, fps])
	print("[render] DONE")
	get_tree().quit(0)

func _set_view(pos: Vector3, yaw: float) -> void:
	main.player.global_position = pos
	main.player.yaw = yaw
	main.player.rotation.y = yaw
	main.player.pitch = 0.0
	main.player.velocity = Vector3.ZERO

func _diag(tag: String) -> void:
	print("[render] %s: active=%s time=%.1f player_pos=%s yaw=%.2f pitch=%.2f cam=%s menu_visible=%s menu_current=%s p_shield=%.0f b_shield=%.0f bot_pos=%s" % [
		tag, str(main.active), main.time_left, str(main.player.global_position),
		main.player.yaw, main.player.pitch, str(main.player.camera.global_position),
		str(main.menu.visible), str(main.menu._current),
		main.player.shield, main.bot.shield, str(main.bot.global_position),
	])

func _shot(name: String) -> void:
	# Under software GL the renderer lags the game logic by seconds, so wait
	# in REAL time (not frames) for the presented image to catch up to the
	# current game state before capturing.
	await get_tree().create_timer(1.5).timeout
	await get_tree().process_frame
	await get_tree().process_frame
	var img: Image = get_viewport().get_texture().get_image()
	var path: String = shot_dir + "/" + name + ".png"
	img.save_png(path)
	print("[render] saved " + path + " (%dx%d)" % [img.get_width(), img.get_height()])
