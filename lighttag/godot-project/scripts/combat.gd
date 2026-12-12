class_name Combat
extends RefCounted

## Shared combat helpers: raycasts, line of sight, spread. Used by the
## player and the bot so both sides of the fight obey the same rules.

const MASK_WORLD: int = 1
const MASK_FIGHTER: int = 4
const MASK_WORLD_AND_FIGHTER: int = 5

static func ray_hit(space_state: PhysicsDirectSpaceState3D, from: Vector3, to: Vector3, mask: int, exclude: Array = []) -> Dictionary:
	var typed_ex: Array[RID] = []
	typed_ex.assign(exclude)
	var query := PhysicsRayQueryParameters3D.create(from, to, mask, typed_ex)
	query.collide_with_areas = false
	query.collide_with_bodies = true
	return space_state.intersect_ray(query)

static func los_clear(space_state: PhysicsDirectSpaceState3D, from: Vector3, to: Vector3, exclude: Array = []) -> bool:
	# World geometry only — a clear line means no wall between the points.
	var hit: Dictionary = ray_hit(space_state, from, to, MASK_WORLD, exclude)
	return hit.is_empty()

static func spread_dir(base_dir: Vector3, spread: float, rng: RandomNumberGenerator) -> Vector3:
	# Random direction inside a cone of `spread` radians around base_dir.
	var right: Vector3 = base_dir.cross(Vector3.UP)
	if right.length() < 0.001:
		right = Vector3.RIGHT
	right = right.normalized()
	var up: Vector3 = right.cross(base_dir).normalized()
	var angle: float = rng.randf() * TAU
	var radius: float = rng.randf() * spread
	return (base_dir + right * cos(angle) * radius + up * sin(angle) * radius).normalized()

static func fighter_from_hit(hit: Dictionary) -> Fighter:
	if hit.is_empty():
		return null
	var collider: Object = hit.get("collider")
	if collider is Fighter:
		return collider as Fighter
	return null
