extends Node
## Settings autoload — persists to user://settings.cfg (HW-104 from the audit:
## the original saved nothing; every setting reset on load).

signal settings_changed

const SAVE_PATH: String = "user://settings.cfg"

var sensitivity: float = 1.0
var master_volume: float = 0.55
var sfx_volume: float = 0.8
var music_volume: float = 0.4
var fov: float = 75.0
var quality: String = "high" # low / medium / high
var shake_enabled: bool = true
var radar_enabled: bool = true
var muted: bool = false
var signalling_url: String = "" # WebRTC signalling server for online 1v1; empty = solo only

func _ready() -> void:
	load_settings()
	apply_quality()

func load_settings() -> void:
	var cfg := ConfigFile.new()
	if cfg.load(SAVE_PATH) != OK:
		return
	sensitivity = float(cfg.get_value("controls", "sensitivity", sensitivity))
	master_volume = float(cfg.get_value("audio", "master_volume", master_volume))
	sfx_volume = float(cfg.get_value("audio", "sfx_volume", sfx_volume))
	music_volume = float(cfg.get_value("audio", "music_volume", music_volume))
	fov = float(cfg.get_value("video", "fov", fov))
	quality = String(cfg.get_value("video", "quality", quality))
	shake_enabled = bool(cfg.get_value("gameplay", "shake_enabled", shake_enabled))
	radar_enabled = bool(cfg.get_value("gameplay", "radar_enabled", radar_enabled))
	muted = bool(cfg.get_value("audio", "muted", muted))
	signalling_url = String(cfg.get_value("network", "signalling_url", signalling_url))
	_clamp_all()

func save_settings() -> void:
	var cfg := ConfigFile.new()
	cfg.set_value("controls", "sensitivity", sensitivity)
	cfg.set_value("audio", "master_volume", master_volume)
	cfg.set_value("audio", "sfx_volume", sfx_volume)
	cfg.set_value("audio", "music_volume", music_volume)
	cfg.set_value("video", "fov", fov)
	cfg.set_value("video", "quality", quality)
	cfg.set_value("gameplay", "shake_enabled", shake_enabled)
	cfg.set_value("gameplay", "radar_enabled", radar_enabled)
	cfg.set_value("audio", "muted", muted)
	cfg.set_value("network", "signalling_url", signalling_url)
	cfg.save(SAVE_PATH)
	settings_changed.emit()

func reset_defaults() -> void:
	sensitivity = 1.0
	master_volume = 0.55
	sfx_volume = 0.8
	music_volume = 0.4
	fov = 75.0
	quality = "high"
	shake_enabled = true
	radar_enabled = true
	muted = false
	apply_quality()
	save_settings()

func apply_quality() -> void:
	# Rendering quality presets. Low drops the viewport scale (FSR upscaling);
	# Medium/High render at native resolution. (Godot 4.8 exposes these
	# Viewport scaling modes as ints here: 0 = disabled, 1 = FSR. There is
	# no global shadow toggle on RenderingServer; the arena sun disables
	# its own shadows on Low — see arena.gd.)
	var vp := get_viewport()
	match quality:
		"low":
			vp.scaling_3d_mode = 1
			vp.scaling_3d_scale = 0.75
		_:
			vp.scaling_3d_mode = 0
			vp.scaling_3d_scale = 1.0
	settings_changed.emit()

func _clamp_all() -> void:
	sensitivity = clampf(sensitivity, 0.4, 2.2)
	master_volume = clampf(master_volume, 0.0, 1.0)
	sfx_volume = clampf(sfx_volume, 0.0, 1.0)
	music_volume = clampf(music_volume, 0.0, 1.0)
	fov = clampf(fov, 60.0, 100.0)
	if quality != "low" and quality != "medium" and quality != "high":
		quality = "high"
