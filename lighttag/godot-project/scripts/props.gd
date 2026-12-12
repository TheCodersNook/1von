class_name PropFactory
extends RefCounted

## Builds arena props. Prefers real GLB prop scenes in res://scenes/props/
## (created from downloaded assets) and falls back to detailed multi-part
## procedural props — never a lone textured box.

const PROP_SCENE_DIR: String = "res://scenes/props/"

static func spawn_prop(parent: Node, kind: String, pos: Vector3, rot_y: float = 0.0, params: Dictionary = {}) -> Node3D:
	# Real GLB prop scene wins if it exists.
	var scene_path: String = PROP_SCENE_DIR + kind + ".tscn"
	if ResourceLoader.exists(scene_path):
		var ps: PackedScene = load(scene_path)
		var inst: Node3D = ps.instantiate()
		inst.position = pos
		inst.rotation.y = rot_y
		parent.add_child(inst)
		# Auto-fit: scale the real model to the requested size/width using
		# its measured AABB (the model child is unrotated, so measure it).
		if inst.get_child_count() > 0:
			var model_aabb: AABB = _measure_recursive(inst.get_child(0), Transform3D.IDENTITY)
			if params.has("size"):
				var target: float = float(params["size"])
				var cur: float = maxf(model_aabb.size.x, model_aabb.size.z)
				if cur > 0.01:
					inst.scale = Vector3.ONE * (target / cur)
			elif params.has("width"):
				var target_w: float = float(params["width"])
				if model_aabb.size.x > 0.01:
					inst.scale = Vector3(target_w / model_aabb.size.x, 1.0, 1.0)
		return inst
	match kind:
		"crate":
			return crate(parent, pos, float(params.get("size", 1.0)))
		"barrel":
			return barrel(parent, pos)
		"desk":
			return desk(parent, pos, rot_y, float(params.get("width", 3.0)))
		"shelf":
			return shelf(parent, pos, rot_y)
		"locker":
			return locker_bank(parent, pos, rot_y, int(params.get("count", 3)))
		"bench":
			return bench(parent, pos, rot_y)
		"planter":
			return planter(parent, pos)
		"pallet":
			return pallet(parent, pos)
		"barrier":
			return barrier(parent, pos, rot_y)
		"lamp":
			return hanging_lamp(parent, pos)
		"sofa":
			return sofa(parent, pos, rot_y)
		_:
			return crate(parent, pos, 1.0)

# --- helpers ---------------------------------------------------------------

static func _measure_recursive(node: Node, parent_xform: Transform3D) -> AABB:
	var xform: Transform3D = parent_xform
	if node is Node3D:
		xform = parent_xform * (node as Node3D).transform
	var result := AABB()
	var have: bool = false
	if node is VisualInstance3D:
		var vi := node as VisualInstance3D
		result = xform * vi.get_aabb()
		have = true
	for child in node.get_children():
		var child_aabb: AABB = _measure_recursive(child, xform)
		if child_aabb.size != Vector3.ZERO:
			if not have:
				result = child_aabb
				have = true
			else:
				result = result.merge(child_aabb)
	return result

static func _body(parent: Node, pos: Vector3, rot_y: float = 0.0) -> Node3D:
	var root := Node3D.new()
	root.position = pos
	root.rotation.y = rot_y
	parent.add_child(root)
	return root

static func _static_box(root: Node3D, pos: Vector3, size: Vector3, mat: Material, collide: bool = true) -> MeshInstance3D:
	var mi := MeshInstance3D.new()
	var bm := BoxMesh.new()
	bm.size = size
	mi.mesh = bm
	mi.position = pos
	mi.material_override = mat
	root.add_child(mi)
	if collide:
		var body := StaticBody3D.new()
		body.collision_layer = 1
		body.collision_mask = 0
		var shape := CollisionShape3D.new()
		var bs := BoxShape3D.new()
		bs.size = size
		shape.shape = bs
		body.add_child(shape)
		body.position = pos
		root.add_child(body)
	return mi

static func _static_cyl(root: Node3D, pos: Vector3, radius: float, height: float, mat: Material, collide: bool = true, segments: int = 18) -> MeshInstance3D:
	var mi := MeshInstance3D.new()
	var cm := CylinderMesh.new()
	cm.top_radius = radius
	cm.bottom_radius = radius
	cm.height = height
	cm.radial_segments = segments
	mi.mesh = cm
	mi.position = pos
	mi.material_override = mat
	root.add_child(mi)
	if collide:
		var body := StaticBody3D.new()
		body.collision_layer = 1
		body.collision_mask = 0
		var shape := CollisionShape3D.new()
		var cs := CylinderShape3D.new()
		cs.radius = radius
		cs.height = height
		shape.shape = cs
		body.add_child(shape)
		body.position = pos
		root.add_child(body)
	return mi

static func _mesh_box(root: Node3D, pos: Vector3, size: Vector3, mat: Material) -> MeshInstance3D:
	var mi := MeshInstance3D.new()
	var bm := BoxMesh.new()
	bm.size = size
	mi.mesh = bm
	mi.position = pos
	mi.material_override = mat
	root.add_child(mi)
	return mi

# --- prop builders (materials come from Arena.MATS, passed in via params) ---

static func crate(parent: Node, pos: Vector3, size: float = 1.0) -> Node3D:
	var m: Dictionary = Arena.MATS
	var root := _body(parent, pos)
	_static_box(root, Vector3(0, size * 0.5, 0), Vector3(size, size, size), m.wood, true)
	# Metal banding top + bottom, and edge posts so it reads as a crate.
	_mesh_box(root, Vector3(0, size * 0.82, 0), Vector3(size + 0.02, 0.06, size + 0.02), m.trim)
	_mesh_box(root, Vector3(0, size * 0.18, 0), Vector3(size + 0.02, 0.06, size + 0.02), m.trim)
	_mesh_box(root, Vector3(0, size * 0.5, size * 0.5 + 0.01), Vector3(size * 0.5, size * 0.7, 0.02), m.wood_dark)
	return root

static func barrel(parent: Node, pos: Vector3) -> Node3D:
	var m: Dictionary = Arena.MATS
	var root := _body(parent, pos)
	_static_cyl(root, Vector3(0, 0.475, 0), 0.34, 0.95, m.metal, true)
	_mesh_box(root, Vector3(0, 0.28, 0), Vector3(0.72, 0.07, 0.72), m.metal_dark)
	_mesh_box(root, Vector3(0, 0.72, 0), Vector3(0.72, 0.07, 0.72), m.metal_dark)
	return root

static func desk(parent: Node, pos: Vector3, rot_y: float, width: float = 3.0) -> Node3D:
	var m: Dictionary = Arena.MATS
	var root := _body(parent, pos, rot_y)
	_static_box(root, Vector3(0, 0.76, 0), Vector3(width, 0.08, 1.1), m.wood, true)
	for sx in [-1.0, 1.0]:
		for sz in [-1.0, 1.0]:
			_mesh_box(root, Vector3(sx * (width / 2.0 - 0.16), 0.38, sz * 0.42), Vector3(0.08, 0.76, 0.08), m.metal_dark)
	# Monitor + stand + keyboard.
	_mesh_box(root, Vector3(-width * 0.22, 1.16, -0.22), Vector3(0.9, 0.56, 0.07), m.metal_dark)
	_mesh_box(root, Vector3(-width * 0.22, 1.16, -0.17), Vector3(0.82, 0.48, 0.03), m.screen)
	_mesh_box(root, Vector3(-width * 0.22, 0.86, -0.22), Vector3(0.1, 0.22, 0.1), m.metal_dark)
	_mesh_box(root, Vector3(width * 0.16, 1.1, 0.1), Vector3(0.5, 0.36, 0.05), m.metal_dark)
	return root

static func shelf(parent: Node, pos: Vector3, rot_y: float) -> Node3D:
	var m: Dictionary = Arena.MATS
	var root := _body(parent, pos, rot_y)
	for s in 4:
		_mesh_box(root, Vector3(0, 0.5 + s * 0.95, 0), Vector3(1.9, 0.08, 0.85), m.metal)
	for sx in [-1.0, 1.0]:
		_mesh_box(root, Vector3(sx * 0.92, 1.6, 0), Vector3(0.1, 3.2, 0.85), m.metal_dark)
	# Boxes on the shelves.
	for s in 3:
		for sx in [-1.0, 1.0]:
			_mesh_box(root, Vector3(sx * 0.45, 0.9 + s * 0.95, 0), Vector3(0.6, 0.5, 0.6), m.wood_dark)
	# One collider for the whole unit.
	var body := StaticBody3D.new()
	body.collision_layer = 1
	body.collision_mask = 0
	var shape := CollisionShape3D.new()
	var bs := BoxShape3D.new()
	bs.size = Vector3(2.0, 3.2, 0.9)
	shape.shape = bs
	shape.position = Vector3(0, 1.6, 0)
	body.add_child(shape)
	root.add_child(body)
	return root

static func locker_bank(parent: Node, pos: Vector3, rot_y: float, count: int = 3) -> Node3D:
	var m: Dictionary = Arena.MATS
	var root := _body(parent, pos, rot_y)
	for i in count:
		var cx: float = (i - (count - 1) / 2.0) * 0.62
		_mesh_box(root, Vector3(cx, 0.95, 0), Vector3(0.58, 1.9, 0.55), m.metal)
		_mesh_box(root, Vector3(cx, 1.5, 0.29), Vector3(0.4, 0.05, 0.03), m.trim)
		_mesh_box(root, Vector3(cx + 0.2, 1.0, 0.29), Vector3(0.05, 0.16, 0.03), m.steel)
	var body := StaticBody3D.new()
	body.collision_layer = 1
	body.collision_mask = 0
	var shape := CollisionShape3D.new()
	var bs := BoxShape3D.new()
	bs.size = Vector3(count * 0.62, 1.9, 0.6)
	shape.shape = bs
	shape.position = Vector3(0, 0.95, 0)
	body.add_child(shape)
	root.add_child(body)
	return root

static func bench(parent: Node, pos: Vector3, rot_y: float) -> Node3D:
	var m: Dictionary = Arena.MATS
	var root := _body(parent, pos, rot_y)
	_static_box(root, Vector3(0, 0.45, 0), Vector3(1.9, 0.12, 0.55), m.wood, true)
	_mesh_box(root, Vector3(0, 0.75, -0.24), Vector3(1.9, 0.4, 0.1), m.wood)
	for sx in [-1.0, 1.0]:
		_mesh_box(root, Vector3(sx * 0.75, 0.22, 0), Vector3(0.1, 0.45, 0.5), m.metal_dark)
	return root

static func planter(parent: Node, pos: Vector3) -> Node3D:
	var m: Dictionary = Arena.MATS
	var root := _body(parent, pos)
	_static_box(root, Vector3(0, 0.3, 0), Vector3(0.9, 0.6, 0.9), m.concrete_dark, true)
	# Foliage: a few dark-green spheres so it reads as a plant, not a box.
	var rng := RandomNumberGenerator.new()
	rng.seed = int(pos.x * 100.0 + pos.z * 37.0)
	for i in 5:
		var mi := MeshInstance3D.new()
		var sm := SphereMesh.new()
		sm.radius = 0.22 + rng.randf() * 0.12
		sm.height = sm.radius * 2.0
		mi.mesh = sm
		mi.position = Vector3(rng.randf_range(-0.22, 0.22), 0.75 + rng.randf() * 0.35, rng.randf_range(-0.22, 0.22))
		mi.material_override = m.plant
		root.add_child(mi)
	return root

static func pallet(parent: Node, pos: Vector3) -> Node3D:
	var m: Dictionary = Arena.MATS
	var root := _body(parent, pos)
	for i in [-1.0, 0.0, 1.0]:
		_mesh_box(root, Vector3(0, 0.08, i * 0.42), Vector3(1.2, 0.1, 0.16), m.wood)
		_mesh_box(root, Vector3(i * 0.45, 0.14, 0), Vector3(0.14, 0.12, 1.1), m.wood)
	_mesh_box(root, Vector3(0, 0.22, 0), Vector3(1.2, 0.06, 1.1), m.wood)
	return root

static func barrier(parent: Node, pos: Vector3, rot_y: float) -> Node3D:
	var m: Dictionary = Arena.MATS
	var root := _body(parent, pos, rot_y)
	_mesh_box(root, Vector3(0, 0.55, 0), Vector3(2.1, 1.1, 0.1), m.metal)
	_mesh_box(root, Vector3(0, 1.02, 0), Vector3(2.2, 0.1, 0.16), m.metal_dark)
	for sx in [-1.0, 1.0]:
		_mesh_box(root, Vector3(sx * 1.02, 0.55, 0), Vector3(0.1, 1.2, 0.16), m.metal_dark)
	_mesh_box(root, Vector3(0, 0.16, -0.35), Vector3(1.0, 0.08, 0.7), m.metal_dark)
	var body := StaticBody3D.new()
	body.collision_layer = 1
	body.collision_mask = 0
	var shape := CollisionShape3D.new()
	var bs := BoxShape3D.new()
	bs.size = Vector3(2.1, 1.2, 0.3)
	shape.shape = bs
	shape.position = Vector3(0, 0.6, 0)
	body.add_child(shape)
	root.add_child(body)
	return root

static func hanging_lamp(parent: Node, pos: Vector3) -> Node3D:
	var m: Dictionary = Arena.MATS
	var root := _body(parent, pos)
	_mesh_box(root, Vector3(0, 5.35, 0), Vector3(0.07, 1.5, 0.07), m.metal_dark)
	_mesh_box(root, Vector3(0, 4.55, 0), Vector3(1.5, 0.14, 0.7), m.metal_dark)
	_mesh_box(root, Vector3(0, 4.45, 0), Vector3(1.3, 0.08, 0.55), m.lamp)
	var light := OmniLight3D.new()
	light.position = Vector3(0, 4.3, 0)
	light.light_color = Color("#dfe9f5")
	light.light_energy = 0.8
	light.omni_range = 13.0
	light.omni_attenuation = 2.0
	light.shadow_enabled = false
	root.add_child(light)
	return root

static func sofa(parent: Node, pos: Vector3, rot_y: float) -> Node3D:
	# Real GLB first.
	var glb_path: String = "res://assets/models/GlamVelvetSofa.glb"
	if ResourceLoader.exists(glb_path):
		var scene: PackedScene = load(glb_path)
		var inst: Node3D = scene.instantiate()
		inst.position = pos
		inst.rotation.y = rot_y
		inst.scale = Vector3.ONE * 0.9
		parent.add_child(inst)
		var body := StaticBody3D.new()
		body.collision_layer = 1
		body.collision_mask = 0
		var shape := CollisionShape3D.new()
		var bs := BoxShape3D.new()
		bs.size = Vector3(2.1, 0.9, 1.1)
		shape.shape = bs
		shape.position = Vector3(0, 0.45, 0)
		body.add_child(shape)
		body.position = pos
		parent.add_child(body)
		return inst
	# Procedural fallback: base, back, arms, cushions.
	var m: Dictionary = Arena.MATS
	var root := _body(parent, pos, rot_y)
	_static_box(root, Vector3(0, 0.3, 0), Vector3(2.0, 0.5, 0.95), m.sofa_fabric, true)
	_mesh_box(root, Vector3(0, 0.75, -0.42), Vector3(2.0, 0.8, 0.18), m.sofa_fabric)
	for sx in [-1.0, 1.0]:
		_mesh_box(root, Vector3(sx * 0.95, 0.55, 0), Vector3(0.18, 0.6, 0.95), m.sofa_fabric)
	for i in 2:
		_mesh_box(root, Vector3(-0.48 + i * 0.96, 0.62, 0.05), Vector3(0.9, 0.16, 0.8), m.sofa_fabric_light)
	return root
