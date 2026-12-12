extends CanvasLayer
## HUD for LIGHT TAG — in-match overlay.
## Instanced by Main as a child named "HUD". Main sets `hud.main = self`.
## All match state is polled from Main in _process; events arrive via Main's
## signals (connected lazily in the `main` setter, because Main assigns the
## reference in its own _ready, after this node's _ready has run).
## Nothing here assumes any node path except its own children.

const COLOR_ALPHA: Color = Color(1.0, 0.702, 0.251) # #ffb340
const COLOR_BRAVO: Color = Color(0.310, 0.824, 1.0) # #4fd2ff
const COLOR_TEXT: Color = Color(0.92, 0.94, 0.96)
const COLOR_DIM: Color = Color(0.62, 0.68, 0.72)
const COLOR_RED: Color = Color(1.0, 0.25, 0.2)
const HITMARKER_TIME: float = 0.12

const SLOT_NAMES: Array[String] = ["1 SPECTRA-9", "2 HELIOS", "3 NOVA"]

## Main is deliberately untyped: Main is written by another agent and its
## properties are accessed duck-typed (a `Node` type would make the
## compiler reject `main.active`, `main.scores`, etc.).
var main = null:
	set(value):
		main = value
		if main != null:
			_connect_main_signals()

var _settings = null

var _spread: float = 6.0
var _hitmarker_timer: float = 0.0
var _vignette_alpha: float = 0.0
var _arc_alpha: float = 0.0
var _last_hp: float = 100.0
var _ghost_hp: float = 100.0
var _pulse_time: float = 0.0
var _kill_entries: Array = [] # [{text: String, age: float}], newest first

var _radar: RadarControl
var _crosshair: CrosshairControl
var _hitmarker: HitmarkerControl
var _damage_arc: DamageArcControl

@onready var _root: Control = $Root
@onready var _timer_label: Label = $Root/TopCenter/TimerLabel
@onready var _score_label: Label = $Root/TopCenter/ScoreLabel
@onready var _feed_labels: Array[Label] = [
	$Root/Killfeed/Feed0, $Root/Killfeed/Feed1,
	$Root/Killfeed/Feed2, $Root/Killfeed/Feed3,
]
@onready var _radar_anchor: Control = $Root/RadarAnchor
@onready var _fps_label: Label = $Root/FPSLabel
@onready var _ghost_bar: ProgressBar = $Root/HealthArea/GhostBar
@onready var _health_bar: ProgressBar = $Root/HealthArea/HealthBar
@onready var _hp_label: Label = $Root/HealthArea/HPLabel
@onready var _shield_label: Label = $Root/HealthArea/ShieldLabel
@onready var _weapon_name_label: Label = $Root/WeaponBox/WeaponNameLabel
@onready var _ammo_label: Label = $Root/WeaponBox/AmmoLabel
@onready var _reload_label: Label = $Root/WeaponBox/ReloadLabel
@onready var _slot_labels: Array[Label] = [
	$Root/WeaponBox/SlotsBox/Slot1,
	$Root/WeaponBox/SlotsBox/Slot2,
	$Root/WeaponBox/SlotsBox/Slot3,
]
@onready var _vignette: TextureRect = $Root/DamageVignette
@onready var _low_health: ColorRect = $Root/LowHealthOverlay
@onready var _respawn_overlay: Control = $Root/RespawnOverlay
@onready var _respawn_label: Label = $Root/RespawnOverlay/Center/RespawnLabel


## Radar: dark circle, range ring, player wedge at centre pointing up,
## bot blip + pickup blips positioned relative to the player and rotated
## by the player's yaw so "up" is always the direction the player faces.
class RadarControl extends Control:
	var player_pos: Vector3 = Vector3.ZERO
	var player_yaw: float = 0.0
	var bot_pos: Vector3 = Vector3.ZERO
	var bot_alive: bool = false
	var pickups: Array = []

	func _draw() -> void:
		var c: Vector2 = size * 0.5
		var r: float = minf(size.x, size.y) * 0.5 - 3.0
		draw_circle(c, r, Color(0.04, 0.07, 0.10, 0.85))
		draw_arc(c, r, 0.0, TAU, 48, Color(0.31, 0.82, 1.0, 0.7), 1.5, true)
		draw_arc(c, r * 0.5, 0.0, TAU, 48, Color(0.31, 0.82, 1.0, 0.25), 1.0, true)
		# Player wedge at centre, pointing up.
		var tip: Vector2 = c + Vector2(0, -10)
		var left: Vector2 = c + Vector2(-6, 7)
		var right: Vector2 = c + Vector2(6, 7)
		draw_colored_polygon(PackedVector2Array([tip, right, left]), Color(1.0, 0.70, 0.25))
		# Bot blip (cyan dot).
		if bot_alive:
			var bp: Vector2 = _to_screen(bot_pos)
			draw_circle(bp, 4.5, Color(0.31, 0.82, 1.0))
			draw_arc(bp, 4.5, 0.0, TAU, 16, Color(1, 1, 1, 0.8), 1.0, true)
		# Pickup blips.
		for p in pickups:
			if not (p is Dictionary):
				continue
			if not bool(p.get("active", false)):
				continue
			var pp: Vector2 = _to_screen(p["pos"])
			if String(p.get("type", "")) == "health":
				# Green cross.
				draw_line(pp + Vector2(-4, 0), pp + Vector2(4, 0), Color(0.35, 0.95, 0.45), 2.0, true)
				draw_line(pp + Vector2(0, -4), pp + Vector2(0, 4), Color(0.35, 0.95, 0.45), 2.0, true)
			elif String(p.get("type", "")) == "shield":
				# Blue diamond.
				var d := PackedVector2Array([
					pp + Vector2(0, -5), pp + Vector2(5, 0),
					pp + Vector2(0, 5), pp + Vector2(-5, 0),
				])
				draw_colored_polygon(d, Color(0.35, 0.65, 1.0))

	func _to_screen(world: Vector3) -> Vector2:
		var rel := Vector2(world.x - player_pos.x, world.z - player_pos.z)
		var fwd := Vector2(-sin(player_yaw), -cos(player_yaw))
		var rgt := Vector2(cos(player_yaw), -sin(player_yaw))
		var v := Vector2(rel.dot(rgt), -rel.dot(fwd))
		var rr: float = minf(size.x, size.y) * 0.5 - 3.0
		v = v / 45.0 * rr
		if v.length() > rr - 5.0:
			v = v.normalized() * (rr - 5.0)
		return size * 0.5 + v


## Crosshair: 4 lines + centre dot. `gap` expands with weapon spread.
class CrosshairControl extends Control:
	var gap: float = 6.0

	func _draw() -> void:
		var c: Vector2 = size * 0.5
		var col := Color(1, 1, 1, 0.9)
		var l: float = 9.0
		draw_circle(c, 1.6, col)
		draw_line(c + Vector2(0, -gap), c + Vector2(0, -gap - l), col, 2.0, true)
		draw_line(c + Vector2(0, gap), c + Vector2(0, gap + l), col, 2.0, true)
		draw_line(c + Vector2(-gap, 0), c + Vector2(-gap - l, 0), col, 2.0, true)
		draw_line(c + Vector2(gap, 0), c + Vector2(gap + l, 0), col, 2.0, true)


## Hitmarker: white X on a hit, red X on a tag-out.
class HitmarkerControl extends Control:
	var is_kill: bool = false

	func _draw() -> void:
		var c: Vector2 = size * 0.5
		var col: Color = Color(1.0, 0.25, 0.2) if is_kill else Color(1, 1, 1)
		var o: float = 11.0
		var i: float = 4.0
		draw_line(c + Vector2(-o, -o), c + Vector2(-i, -i), col, 2.5, true)
		draw_line(c + Vector2(o, -o), c + Vector2(i, -i), col, 2.5, true)
		draw_line(c + Vector2(-o, o), c + Vector2(-i, i), col, 2.5, true)
		draw_line(c + Vector2(o, o), c + Vector2(i, i), col, 2.5, true)


## Directional damage indicator: red arc on a ring around the screen
## centre, pointing toward the direction the damage came from.
class DamageArcControl extends Control:
	var angle: float = 0.0
	var alpha: float = 0.0

	func _draw() -> void:
		if alpha <= 0.01:
			return
		var c: Vector2 = size * 0.5
		var r: float = minf(size.x, size.y) * 0.30
		draw_arc(c, r, angle - 0.45, angle + 0.45, 24, Color(1.0, 0.15, 0.1, alpha), 7.0, true)


func _ready() -> void:
	visible = false
	_settings = get_node_or_null("/root/Settings")
	_build_vignette_texture()
	_apply_fonts()
	# Custom-drawn controls (created here so no extra script files are needed).
	_radar = RadarControl.new()
	_radar.set_anchors_preset(Control.PRESET_FULL_RECT)
	_radar.mouse_filter = Control.MOUSE_FILTER_IGNORE
	_radar_anchor.add_child(_radar)
	_crosshair = CrosshairControl.new()
	_center_control(_crosshair, 64.0)
	_root.add_child(_crosshair)
	_hitmarker = HitmarkerControl.new()
	_center_control(_hitmarker, 48.0)
	_hitmarker.visible = false
	_root.add_child(_hitmarker)
	_damage_arc = DamageArcControl.new()
	_damage_arc.set_anchors_preset(Control.PRESET_FULL_RECT)
	_damage_arc.mouse_filter = Control.MOUSE_FILTER_IGNORE
	_root.add_child(_damage_arc)


func _center_control(ctrl: Control, px: float) -> void:
	ctrl.anchor_left = 0.5
	ctrl.anchor_right = 0.5
	ctrl.anchor_top = 0.5
	ctrl.anchor_bottom = 0.5
	ctrl.offset_left = -px * 0.5
	ctrl.offset_top = -px * 0.5
	ctrl.offset_right = px * 0.5
	ctrl.offset_bottom = px * 0.5
	ctrl.mouse_filter = Control.MOUSE_FILTER_IGNORE


## Main calls this when weapon spread changes; gap is in pixels.
func set_spread(px: float) -> void:
	_spread = px
	if _crosshair != null:
		_crosshair.gap = px
		_crosshair.queue_redraw()


func _connect_main_signals() -> void:
	_try_connect("hitmarker", _on_hitmarker)
	_try_connect("killfeed", _on_killfeed)
	_try_connect("damage_taken", _on_damage_taken)
	_try_connect("match_started", _on_match_started)
	_try_connect("match_ended", _on_match_ended)
	_try_connect("paused_changed", _on_paused_changed)


func _try_connect(sig: String, callable: Callable) -> void:
	if main.has_signal(sig) and not main.is_connected(sig, callable):
		main.connect(sig, callable)


func _process(delta: float) -> void:
	_pulse_time += delta
	if main == null:
		return
	var active: bool = bool(main.active) and not bool(main.over)
	visible = active
	if not active:
		return
	var paused: bool = bool(main.paused)
	if _crosshair != null:
		_crosshair.visible = not paused

	# Timer (red under 30 s) and score.
	var t: float = maxf(0.0, float(main.time_left))
	var mins: int = int(t) / 60
	var secs: int = int(t) % 60
	_timer_label.text = "%02d:%02d" % [mins, secs]
	_timer_label.add_theme_color_override("font_color", COLOR_RED if t < 30.0 else COLOR_TEXT)
	var sc: Dictionary = main.scores
	_score_label.text = "ALPHA %d  —  %d BRAVO" % [int(sc.get("alpha", 0)), int(sc.get("bravo", 0))]

	# Health + trailing ghost bar (drains slowly after damage).
	var hp: float = clampf(float(main.health.get("alpha", 100.0)), 0.0, 100.0)
	if hp > _last_hp:
		_ghost_hp = hp
	_last_hp = hp
	if _ghost_hp > hp:
		_ghost_hp = maxf(hp, _ghost_hp - 28.0 * delta)
	_health_bar.value = hp
	_ghost_bar.value = _ghost_hp
	_hp_label.text = "%d HP" % int(ceil(hp))
	# Shield: Main exposes no shield value in the spec API, so this stays
	# hidden unless Main later provides a `player_shield` property.
	var shield_val: float = float(main.player_shield)
	_shield_label.visible = shield_val > 0.0
	if _shield_label.visible:
		_shield_label.text = "SHIELD %d" % int(ceil(shield_val))

	# Weapon.
	_weapon_name_label.text = "%s  ·  %s" % [str(main.player_weapon_name), str(main.player_weapon_mode)]
	_ammo_label.text = "%d / %d" % [int(main.player_ammo), int(main.player_mag)]
	_reload_label.visible = bool(main.player_reloading)
	_update_slots(int(main.player_weapon_idx))

	# Respawn overlay.
	var alive: bool = bool(main.player_alive)
	_respawn_overlay.visible = not alive
	if not alive:
		_respawn_label.text = "TAGGED OUT — REDEPLOY IN %ds" % int(ceil(maxf(0.0, float(main.respawn_in))))

	# Low-health pulse.
	if hp < 30.0 and alive:
		_low_health.modulate.a = 0.10 + 0.07 * (0.5 + 0.5 * sin(_pulse_time * 6.0))
	else:
		_low_health.modulate.a = 0.0

	# Radar (honours Settings.radar_enabled).
	var radar_on: bool = true
	if _settings != null:
		radar_on = bool(_settings.radar_enabled)
	_radar_anchor.visible = radar_on
	if radar_on and _radar != null:
		_radar.player_pos = main.player_pos
		_radar.player_yaw = float(main.player_yaw)
		_radar.bot_pos = main.bot_pos
		_radar.bot_alive = bool(main.bot_alive)
		_radar.pickups = main.pickups
		_radar.queue_redraw()

	# FPS + ping. No ping value is exposed by Main, so ping is always "—".
	_fps_label.text = "FPS %d   PING —" % Engine.get_frames_per_second()

	# Timed effects.
	if _hitmarker_timer > 0.0:
		_hitmarker_timer -= delta
		if _hitmarker_timer <= 0.0 and _hitmarker != null:
			_hitmarker.visible = false
	if _vignette_alpha > 0.0:
		_vignette_alpha = maxf(0.0, _vignette_alpha - delta * 1.4)
		_vignette.modulate.a = _vignette_alpha
	if _arc_alpha > 0.0:
		_arc_alpha = maxf(0.0, _arc_alpha - delta)
		if _damage_arc != null:
			_damage_arc.alpha = _arc_alpha
			_damage_arc.queue_redraw()
	_update_killfeed(delta)


func _update_slots(active_idx: int) -> void:
	for i in _slot_labels.size():
		var lbl: Label = _slot_labels[i]
		lbl.text = SLOT_NAMES[i]
		if i == active_idx:
			lbl.add_theme_color_override("font_color", COLOR_ALPHA)
		else:
			lbl.add_theme_color_override("font_color", COLOR_DIM)


func _update_killfeed(delta: float) -> void:
	for e in _kill_entries:
		e["age"] = float(e["age"]) + delta
	while not _kill_entries.is_empty() and float(_kill_entries.back()["age"]) > 6.0:
		_kill_entries.pop_back()
	for i in _feed_labels.size():
		var lbl: Label = _feed_labels[i]
		if i < _kill_entries.size():
			lbl.text = String(_kill_entries[i]["text"])
			var age: float = float(_kill_entries[i]["age"])
			lbl.modulate.a = 1.0 if age < 3.0 else maxf(0.25, 1.0 - (age - 3.0) / 3.0)
		else:
			lbl.text = ""


func _build_vignette_texture() -> void:
	var grad := Gradient.new()
	grad.set_color(0, Color(1, 0, 0, 0))
	grad.add_point(0.55, Color(1, 0, 0, 0))
	grad.set_color(1, Color(0.9, 0.05, 0.05, 0.85))
	var tex := GradientTexture2D.new()
	tex.gradient = grad
	tex.fill = GradientTexture2D.FILL_RADIAL
	tex.fill_from = Vector2(0.5, 0.5)
	tex.fill_to = Vector2(1.0, 0.5)
	tex.width = 256
	tex.height = 256
	_vignette.texture = tex
	_vignette.modulate.a = 0.0


func _load_font(path: String) -> Font:
	if ResourceLoader.exists(path):
		var f: Resource = load(path)
		if f is Font:
			return f
	return null


func _apply_fonts() -> void:
	var title_font: Font = _load_font("res://assets/fonts/Orbitron-Bold.ttf")
	var body_font: Font = _load_font("res://assets/fonts/Rajdhani-SemiBold.ttf")
	for lbl in _root.find_children("*", "Label", true, false):
		var font: Font = title_font if lbl.name in ["TimerLabel", "ScoreLabel", "RespawnLabel"] else body_font
		if font != null:
			lbl.add_theme_font_override("font", font)


# --- Main signals -----------------------------------------------------------

func _on_hitmarker(kill: bool) -> void:
	if _hitmarker == null:
		return
	_hitmarker.is_kill = kill
	_hitmarker.queue_redraw()
	_hitmarker.visible = true
	_hitmarker_timer = HITMARKER_TIME


func _on_killfeed(text: String) -> void:
	_kill_entries.push_front({"text": text, "age": 0.0})
	while _kill_entries.size() > 4:
		_kill_entries.pop_back()


func _on_damage_taken(amount: float, from_pos: Vector3) -> void:
	_vignette_alpha = clampf(0.2 + amount / 60.0, 0.0, 0.75)
	_vignette.modulate.a = _vignette_alpha
	if main != null and _damage_arc != null:
		var d: Vector3 = from_pos - main.player_pos
		var yaw: float = float(main.player_yaw)
		var fwd := Vector2(-sin(yaw), -cos(yaw))
		var rgt := Vector2(cos(yaw), -sin(yaw))
		var rel := Vector2(d.x, d.z)
		_damage_arc.angle = atan2(-rel.dot(fwd), rel.dot(rgt))
		_arc_alpha = 1.0
		_damage_arc.alpha = 1.0
		_damage_arc.queue_redraw()


func _on_match_started(_mode: String) -> void:
	_last_hp = 100.0
	_ghost_hp = 100.0
	_kill_entries.clear()
	_respawn_overlay.visible = false
	visible = true


func _on_match_ended(_winner: String, _stats: Dictionary) -> void:
	visible = false


func _on_paused_changed(paused: bool) -> void:
	if _crosshair != null:
		_crosshair.visible = not paused
