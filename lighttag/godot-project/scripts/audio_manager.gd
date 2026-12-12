extends Node
## AudioManager autoload — real audio files, not synth beeps (HW-210/211).
## Sounds live in res://assets/audio/. Missing files log a warning and are
## skipped; the game never crashes on a missing sound.

const AUDIO_DIR: String = "res://assets/audio/"
const MUSIC_DIR: String = "res://assets/audio/music/"

# name -> file stem. Filled from disk at boot; add files to assets/audio/.
const SFX_FILES: Dictionary = {
	"shot_spectra": "shot_spectra",
	"shot_helios": "shot_helios",
	"shot_nova": "shot_nova",
	"hit": "hit",
	"tagout": "tagout",
	"hurt": "hurt",
	"reload": "reload",
	"jump": "jump",
	"land": "land",
	"step": "step",
	"explosion": "explosion",
	"ui_click": "ui_click",
	"round_win": "round_win",
	"round_lose": "round_lose",
	"pickup": "pickup",
	"denied": "denied",
}

var _sfx: Dictionary = {}
var _sfx_players: Array[AudioStreamPlayer] = []
var _music_player: AudioStreamPlayer
var _music_tracks: Array[String] = []
var _music_index: int = 0

func _ready() -> void:
	_ensure_bus("SFX")
	_ensure_bus("Music")
	_load_sfx()
	_music_player = AudioStreamPlayer.new()
	_music_player.bus = "Music"
	add_child(_music_player)
	_load_music()
	apply_volumes()
	Settings.settings_changed.connect(apply_volumes)

func _ensure_bus(bus_name: String) -> void:
	if AudioServer.get_bus_index(bus_name) >= 0:
		return
	var idx: int = AudioServer.bus_count
	AudioServer.add_bus(idx)
	AudioServer.set_bus_name(idx, bus_name)
	AudioServer.set_bus_send(idx, "Master")

func _load_sfx() -> void:
	for key in SFX_FILES.keys():
		var stem: String = SFX_FILES[key]
		var stream: AudioStream = _find_audio(AUDIO_DIR + stem)
		if stream:
			_sfx[key] = stream
		else:
			push_warning("AudioManager: missing sound file for '%s' (looked for %s.wav/.ogg)" % [key, AUDIO_DIR + stem])
	# Pool of players so overlapping shots don't cut each other off.
	for i in 12:
		var p := AudioStreamPlayer.new()
		p.bus = "SFX"
		add_child(p)
		_sfx_players.append(p)

func _find_audio(base_path: String) -> AudioStream:
	for ext in [".wav", ".ogg", ".mp3"]:
		var path: String = base_path + ext
		if ResourceLoader.exists(path):
			return load(path) as AudioStream
	return null

func _load_music() -> void:
	if not DirAccess.dir_exists_absolute(MUSIC_DIR):
		return
	var dir := DirAccess.open(MUSIC_DIR)
	if not dir:
		return
	for file in dir.get_files():
		if file.ends_with(".ogg") or file.ends_with(".wav") or file.ends_with(".mp3"):
			_music_tracks.append(MUSIC_DIR + file)
	_music_tracks.sort()

func play_sfx(sound_name: String, volume_db: float = 0.0, pitch: float = 1.0) -> void:
	if Settings.muted:
		return
	if not _sfx.has(sound_name):
		return
	for p in _sfx_players:
		if not p.playing:
			p.stream = _sfx[sound_name]
			p.volume_db = volume_db
			p.pitch_scale = pitch
			p.play()
			return
	# All busy: steal the first one.
	var p0: AudioStreamPlayer = _sfx_players[0]
	p0.stream = _sfx[sound_name]
	p0.volume_db = volume_db
	p0.pitch_scale = pitch
	p0.play()

func play_music() -> void:
	if _music_tracks.is_empty():
		return
	if _music_player.playing:
		return
	_music_index = 0
	_music_player.stream = load(_music_tracks[_music_index])
	_music_player.play()

func stop_music() -> void:
	_music_player.stop()

func _on_music_finished() -> void:
	if _music_tracks.is_empty():
		return
	_music_index = (_music_index + 1) % _music_tracks.size()
	_music_player.stream = load(_music_tracks[_music_index])
	_music_player.play()

func apply_volumes() -> void:
	var master: float = 0.0 if Settings.muted else Settings.master_volume
	AudioServer.set_bus_volume_db(AudioServer.get_bus_index("Master"), linear_to_db(maxf(master, 0.001)))
	if AudioServer.get_bus_index("SFX") >= 0:
		AudioServer.set_bus_volume_db(AudioServer.get_bus_index("SFX"), linear_to_db(maxf(Settings.sfx_volume, 0.001)))
	if AudioServer.get_bus_index("Music") >= 0:
		AudioServer.set_bus_volume_db(AudioServer.get_bus_index("Music"), linear_to_db(maxf(Settings.music_volume, 0.001)))

func _notification(what: int) -> void:
	if what == NOTIFICATION_READY:
		_music_player.finished.connect(_on_music_finished)
