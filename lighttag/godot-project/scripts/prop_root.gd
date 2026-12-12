extends Node3D

## Root script for real-model prop scenes (res://scenes/props/*.tscn).
## Measures the imported model's AABB at runtime and adds a matching
## StaticBody3D collider, so prop scenes never need hand-sized shapes.
## The model must be the first child of this node.

func _ready() -> void:
	if get_child_count() == 0:
		push_warning("PropRoot: no model child on " + name)
		return
	var model: Node = get_child(0)
	var aabb: AABB = _measure_recursive(model, Transform3D.IDENTITY)
	if aabb.size == Vector3.ZERO:
		return
	# Don't collide with the floor plane of the model itself; keep the box.
	var body := StaticBody3D.new()
	body.name = "Body"
	body.collision_layer = 1
	body.collision_mask = 0
	var shape := CollisionShape3D.new()
	var box := BoxShape3D.new()
	box.size = aabb.size
	shape.shape = box
	shape.position = aabb.get_center()
	body.add_child(shape)
	add_child(body)

func _measure_recursive(node: Node, parent_xform: Transform3D) -> AABB:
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
