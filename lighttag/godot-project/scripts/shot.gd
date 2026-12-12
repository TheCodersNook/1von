extends Node

## Reliable single-viewpoint screenshot tool (Pass 4).
## The multi-shot render test's images lag the game state under software GL,
## so this takes ONE shot per process run with a long real-time settle.
## Run (from the project dir, under Xvfb):
##   xvfb-run -a -s "-screen 0 1280x720x24" godot --path . res://scenes/shot.tscn -- --name hall --pos -4.5,0,16.5 --yaw 0
##   ... --menu  (captures the main menu instead of starting a match)
## Saves to qa-shots/<name>.png and quits.

var main: Node = null

func _ready() -> void:
	var args: Dictionary = _parse_args()
	var shot_name: String = String(args.get("name", "shot"))
	print("[shot] capturing " + shot_name)
	var ms: PackedScene = load("res://scenes/main.tscn")
	main = ms.instantiate()
	add_child(main)
	DirAccess.make_dir_absolute("qa-shots")
	# Let the scene settle and the renderer present a few frames.
	await get_tree().create_timer(3.0).timeout
	if not bool(args.get("menu", false)):
		main.start_solo(1)
		await get_tree().create_timer(1.0).timeout
		if args.has("pos"):
			var parts: PackedStringArray = String(args["pos"]).split(",")
			var pos := Vector3(float(parts[0]), float(parts[1]), float(parts[2]))
			main.player.global_position = pos
			main.player.yaw = float(args.get("yaw", 0.0))
			main.player.rotation.y = main.player.yaw
			main.player.pitch = 0.0
			main.player.velocity = Vector3.ZERO
		# Settle at the viewpoint so the presented frame matches it.
		await get_tree().create_timer(4.0).timeout
	else:
		await get_tree().create_timer(2.0).timeout
	var img: Image = get_viewport().get_texture().get_image()
	var path: String = "qa-shots/" + shot_name + ".png"
	img.save_png(path)
	print("[shot] saved " + path)
	var cam: Camera3D = main.player.camera
	var fwd: Vector3 = -cam.global_transform.basis.z
	print("[shot] cam_pos=%s cam_fwd=%s cam_pitch_deg=%.1f" % [
		str(cam.global_position), str(fwd), rad_to_deg(asin(clampf(fwd.y, -1.0, 1.0)))])
	# Raycast forward from the camera: identify whatever fills the frame.
	var space: PhysicsDirectSpaceState3D = cam.get_world_3d().direct_space_state
	var q := PhysicsRayQueryParameters3D.create(cam.global_position, cam.global_position + fwd * 60.0)
	var hit: Dictionary = space.intersect_ray(q)
	if hit.is_empty():
		print("[shot] ray forward: no hit in 60 m")
	else:
		var col: Object = hit.get("collider")
		print("[shot] ray forward: hit %s at %s dist=%.2f" % [
			col.name if col else "?",
			str(hit.get("position")), float(cam.global_position.distance_to(hit.get("position")))])
	print("[shot] active=%s time=%.1f player=%s yaw=%.2f menu_visible=%s" % [
		str(main.active), main.time_left, str(main.player.global_position),
		main.player.yaw, str(main.menu.visible)])
	get_tree().quit(0)

func _parse_args() -> Dictionary:
	var out: Dictionary = {}
	var user_args: PackedStringArray = OS.get_cmdline_user_args()
	var i: int = 0
	while i < user_args.size():
		var a: String = user_args[i]
		if a.begins_with("--"):
			var key: String = a.trim_prefix("--")
			if i + 1 < user_args.size() and not user_args[i + 1].begins_with("--"):
				out[key] = user_args[i + 1]
				i += 2
			else:
				out[key] = true
				i += 1
		else:
			i += 1
	return out
