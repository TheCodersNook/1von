extends CanvasLayer
## Menu for LIGHT TAG — main menu, solo difficulty select, multiplayer
## host/join, briefing, settings, pause menu and results screen.
## Instanced by Main as a child named "Menu". Main sets `menu.main = self`.
## All match actions go through Main's methods; all match state arrives
## via Main's signals (connected lazily in the `main` setter, because Main
## assigns the reference in its own _ready, after this node's _ready).
## Nothing here assumes any node path except its own children.

const TITLE_FONT_PATH: String = "res://assets/fonts/Orbitron-Bold.ttf"
const BODY_FONT_PATH: String = "res://assets/fonts/Rajdhani-SemiBold.ttf"
const STATS_PATH: String = "user://stats.cfg"
const QUALITIES: Array[String] = ["low", "medium", "high"]
const DIFF_DESCS: Array[String] = [
	"RECRUIT — Slower, less accurate — learn the arena",
	"VETERAN — A fair fight",
	"ELITE — Fast, accurate, relentless",
]
const BRIEFING_TEXT: String = """[center][b][font_size=22]ORBITAL ARENA PROTOCOL — SECTOR 7[/font_size][/b][/center]

[b]MATCH RULES[/b]
• 3-minute match — highest score wins.
• Hit: +5 points. Tag-out: +100 points.
• After a tag-out you redeploy in 3.2 seconds.

[b]ARSENAL[/b]
• SPECTRA-9 PULSE — hitscan, 11 damage. Precise, no travel time.
• HELIOS FLARE — bolt + splash, 24 damage. Arc it around corners.
• NOVA SCATTER — 7 pellets x 8 damage. Devastating up close.

[b]CONTROLS[/b]
• WASD — move · Shift — sprint · Space — jump
• Mouse — aim · Left click — fire · Right click — focus aim
• R — reload · 1 / 2 / 3 — switch weapon · Esc — pause

[b]PICKUPS[/b]
• Health cell: +25 HP.
• Shield cell: temporary shield.
• Pickups respawn on the arena floor — control them, control the match.

[b]RADAR[/b]
• Top-right dial: you are the amber wedge at the centre, facing up.
• The cyan dot is your opponent. Green crosses are health, blue diamonds are shields.
• Toggle the radar in Settings if you prefer a clean screen.
"""

## Main / Settings / Audio are deliberately untyped: Main is written by
## another agent and its properties are accessed duck-typed (a `Node`
## type would make the compiler reject `main.active`, `main.scores`,
## `Settings.sensitivity`, etc.).
var main = null:
	set(value):
		main = value
		if main != null:
			_connect_main_signals()

var _settings = null
var _audio = null
var _panels: Dictionary = {}
var _current: String = "main"
var _difficulty: int = 1
var _settings_return: String = "main" # "main" or "pause"
var _wins: int = 0
var _losses: int = 0

@onready var _root: Control = $Root
# Main menu.
@onready var _stats_label: Label = $Root/MainMenu/StatsLabel
# Solo.
@onready var _diff_desc_label: Label = $Root/SoloPanel/DiffDescLabel
@onready var _diff_buttons: Array[Button] = [
	$Root/SoloPanel/DiffButtons/RecruitButton,
	$Root/SoloPanel/DiffButtons/VeteranButton,
	$Root/SoloPanel/DiffButtons/EliteButton,
]
# Multiplayer.
@onready var _code_label: Label = $Root/MultiPanel/PanelsRow/HostBox/CodeLabel
@onready var _waiting_label: Label = $Root/MultiPanel/PanelsRow/HostBox/WaitingLabel
@onready var _cancel_button: Button = $Root/MultiPanel/PanelsRow/HostBox/CancelButton
@onready var _host_button: Button = $Root/MultiPanel/PanelsRow/HostBox/HostButton
@onready var _code_edit: LineEdit = $Root/MultiPanel/PanelsRow/JoinBox/CodeEdit
@onready var _join_status_label: Label = $Root/MultiPanel/PanelsRow/JoinBox/JoinStatusLabel
# Briefing.
@onready var _briefing_text: RichTextLabel = $Root/BriefingPanel/BriefingScroll/BriefingText
# Settings.
@onready var _sens_slider: HSlider = $Root/SettingsPanel/SettingsList/SensRow/SensSlider
@onready var _sens_value: Label = $Root/SettingsPanel/SettingsList/SensRow/SensValue
@onready var _master_slider: HSlider = $Root/SettingsPanel/SettingsList/MasterRow/MasterSlider
@onready var _master_value: Label = $Root/SettingsPanel/SettingsList/MasterRow/MasterValue
@onready var _sfx_slider: HSlider = $Root/SettingsPanel/SettingsList/SfxRow/SfxSlider
@onready var _sfx_value: Label = $Root/SettingsPanel/SettingsList/SfxRow/SfxValue
@onready var _music_slider: HSlider = $Root/SettingsPanel/SettingsList/MusicRow/MusicSlider
@onready var _music_value: Label = $Root/SettingsPanel/SettingsList/MusicRow/MusicValue
@onready var _fov_slider: HSlider = $Root/SettingsPanel/SettingsList/FovRow/FovSlider
@onready var _fov_value: Label = $Root/SettingsPanel/SettingsList/FovRow/FovValue
@onready var _mute_check: CheckButton = $Root/SettingsPanel/SettingsList/MuteCheck
@onready var _quality_option: OptionButton = $Root/SettingsPanel/SettingsList/QualityRow/QualityOption
@onready var _shake_check: CheckButton = $Root/SettingsPanel/SettingsList/ShakeCheck
@onready var _radar_check: CheckButton = $Root/SettingsPanel/SettingsList/RadarCheck
# Results.
@onready var _result_label: Label = $Root/ResultsPanel/ResultLabel
@onready var _final_score_label: Label = $Root/ResultsPanel/FinalScoreLabel
@onready var _stat_shots: Label = $Root/ResultsPanel/StatsGrid/StatShots
@onready var _stat_hits: Label = $Root/ResultsPanel/StatsGrid/StatHits
@onready var _stat_accuracy: Label = $Root/ResultsPanel/StatsGrid/StatAccuracy
@onready var _stat_tagouts: Label = $Root/ResultsPanel/StatsGrid/StatTagouts
@onready var _stat_deaths: Label = $Root/ResultsPanel/StatsGrid/StatDeaths
# Buttons (typed refs so signal connects are statically safe).
@onready var _play_solo_button: Button = $Root/MainMenu/MenuButtons/PlaySoloButton
@onready var _multi_button: Button = $Root/MainMenu/MenuButtons/MultiButton
@onready var _briefing_button: Button = $Root/MainMenu/MenuButtons/BriefingButton
@onready var _settings_button: Button = $Root/MainMenu/MenuButtons/SettingsButton
@onready var _start_button: Button = $Root/SoloPanel/StartButton
@onready var _solo_back_button: Button = $Root/SoloPanel/SoloBackButton
@onready var _multi_back_button: Button = $Root/MultiPanel/MultiBackButton
@onready var _join_button: Button = $Root/MultiPanel/PanelsRow/JoinBox/JoinButton
@onready var _briefing_back_button: Button = $Root/BriefingPanel/BriefingBackButton
@onready var _reset_button: Button = $Root/SettingsPanel/SettingsBottom/ResetButton
@onready var _settings_back_button: Button = $Root/SettingsPanel/SettingsBottom/SettingsBackButton
@onready var _resume_button: Button = $Root/PausePanel/PauseButtons/ResumeButton
@onready var _pause_settings_button: Button = $Root/PausePanel/PauseButtons/PauseSettingsButton
@onready var _quit_button: Button = $Root/PausePanel/PauseButtons/QuitButton
@onready var _rematch_button: Button = $Root/ResultsPanel/ResultsBottom/RematchButton
@onready var _return_button: Button = $Root/ResultsPanel/ResultsBottom/ReturnButton


func _ready() -> void:
	_settings = get_node_or_null("/root/Settings")
	_audio = get_node_or_null("/root/Audio")
	_panels = {
		"main": $Root/MainMenu,
		"solo": $Root/SoloPanel,
		"multi": $Root/MultiPanel,
		"briefing": $Root/BriefingPanel,
		"settings": $Root/SettingsPanel,
		"pause": $Root/PausePanel,
		"results": $Root/ResultsPanel,
	}
	_apply_fonts()
	_briefing_text.text = BRIEFING_TEXT
	_load_local_stats()
	_update_stats_label()
	_connect_buttons()
	_connect_settings_controls()
	_refresh_settings_ui()
	if _settings != null and _settings.has_signal("settings_changed"):
		_settings.settings_changed.connect(_refresh_settings_ui)
	_show_panel("main")


func _process(_delta: float) -> void:
	# Main has no signal for "returned to menu", so poll for it: once a
	# match is over and Main is back at the menu state, swap results/pause
	# back to the main menu.
	if main != null and not bool(main.active) and not bool(main.over):
		if _current == "results" or _current == "pause" or _current == "":
			_show_panel("main")


func _unhandled_input(event: InputEvent) -> void:
	if event is InputEventKey and event.pressed and not event.echo and event.keycode == KEY_ESCAPE:
		if main == null or not bool(main.active) or bool(main.over):
			return
		if _current == "settings" and _settings_return == "pause":
			_show_panel("pause")
			return
		if bool(main.paused):
			main.resume_match()
		else:
			main.pause_match()


func _show_panel(panel_name: String) -> void:
	_current = panel_name
	for key in _panels:
		(_panels[key] as Control).visible = (key == panel_name)
	visible = panel_name != ""


# --- Main signals -----------------------------------------------------------

func _connect_main_signals() -> void:
	_try_connect("match_started", _on_match_started)
	_try_connect("match_ended", _on_match_ended)
	_try_connect("paused_changed", _on_paused_changed)
	_try_connect("net_code_ready", _on_net_code_ready)
	_try_connect("net_status", _on_net_status)


func _try_connect(sig: String, callable: Callable) -> void:
	if main.has_signal(sig) and not main.is_connected(sig, callable):
		main.connect(sig, callable)


func _on_match_started(_mode: String) -> void:
	_show_panel("")


func _on_match_ended(winner: String, stats: Dictionary) -> void:
	var shots: int = int(stats.get("shots", 0))
	var hits: int = int(stats.get("hits", 0))
	var accuracy: float = (100.0 * hits / shots) if shots > 0 else 0.0
	match winner:
		"alpha":
			_result_label.text = "VICTORY"
			_result_label.add_theme_color_override("font_color", Color(1.0, 0.702, 0.251))
		"bravo":
			_result_label.text = "DEFEAT"
			_result_label.add_theme_color_override("font_color", Color(1.0, 0.25, 0.2))
		_:
			_result_label.text = "DRAW"
			_result_label.add_theme_color_override("font_color", Color(0.92, 0.94, 0.96))
	if main != null:
		var sc: Dictionary = main.scores
		_final_score_label.text = "ALPHA %d  —  %d BRAVO" % [int(sc.get("alpha", 0)), int(sc.get("bravo", 0))]
	_stat_shots.text = str(shots)
	_stat_hits.text = str(hits)
	_stat_accuracy.text = "%d%%" % int(round(accuracy))
	_stat_tagouts.text = str(int(stats.get("tagouts", 0)))
	_stat_deaths.text = str(int(stats.get("deaths", 0)))
	_show_panel("results")


func _on_paused_changed(paused: bool) -> void:
	if main == null:
		return
	if paused and bool(main.active) and not bool(main.over):
		_show_panel("pause")
	elif not paused and _current == "pause":
		_show_panel("")


func _on_net_code_ready(code: String) -> void:
	var spaced: String = ""
	for i in code.length():
		if i > 0:
			spaced += " "
		spaced += code[i]
	_code_label.text = spaced
	_waiting_label.visible = true
	_cancel_button.visible = true
	_host_button.disabled = true


func _on_net_status(text: String) -> void:
	_join_status_label.text = text


# --- Buttons ----------------------------------------------------------------

func _connect_buttons() -> void:
	# Click sound on every button.
	for b in _root.find_children("*", "Button", true, false):
		if b is Button:
			(b as Button).pressed.connect(_sfx_click)
	# Main menu.
	_play_solo_button.pressed.connect(func() -> void: _show_panel("solo"))
	_multi_button.pressed.connect(func() -> void: _show_panel("multi"))
	_briefing_button.pressed.connect(func() -> void: _show_panel("briefing"))
	_settings_button.pressed.connect(_open_settings_from_main)
	# Solo.
	for i in _diff_buttons.size():
		_diff_buttons[i].toggled.connect(_on_diff_toggled.bind(i))
	_start_button.pressed.connect(_on_start_solo)
	_solo_back_button.pressed.connect(func() -> void: _show_panel("main"))
	# Multiplayer.
	_host_button.pressed.connect(_on_host_pressed)
	_cancel_button.pressed.connect(_on_host_cancel)
	_join_button.pressed.connect(_on_join_pressed)
	_code_edit.text_submitted.connect(func(_t: String) -> void: _on_join_pressed())
	_multi_back_button.pressed.connect(func() -> void: _show_panel("main"))
	# Briefing.
	_briefing_back_button.pressed.connect(func() -> void: _show_panel("main"))
	# Settings.
	_reset_button.pressed.connect(_on_reset_defaults)
	_settings_back_button.pressed.connect(_on_settings_back)
	# Pause.
	_resume_button.pressed.connect(_on_resume_pressed)
	_pause_settings_button.pressed.connect(_open_settings_from_pause)
	_quit_button.pressed.connect(_on_quit_pressed)
	# Results.
	_rematch_button.pressed.connect(_on_rematch_pressed)
	_return_button.pressed.connect(_on_quit_pressed)


func _sfx_click() -> void:
	if _audio != null and _audio.has_method("play_sfx"):
		_audio.play_sfx("ui_click")


func _on_diff_toggled(pressed: bool, idx: int) -> void:
	if not pressed:
		return
	_difficulty = idx
	_diff_desc_label.text = DIFF_DESCS[idx]


func _on_start_solo() -> void:
	if main != null:
		main.start_solo(_difficulty)


func _on_host_pressed() -> void:
	if main == null:
		return
	_code_label.text = "GENERATING..."
	_join_status_label.text = ""
	main.host_match()


func _on_host_cancel() -> void:
	if main != null:
		main.cancel_net()
	_reset_host_ui()


func _reset_host_ui() -> void:
	_code_label.text = "— — — — —"
	_waiting_label.visible = false
	_cancel_button.visible = false
	_host_button.disabled = false


func _on_join_pressed() -> void:
	if main == null:
		return
	var code: String = _code_edit.text.strip_edges().to_upper()
	if code.length() != 5:
		_join_status_label.text = "Enter a 5-letter code."
		return
	_join_status_label.text = "Connecting..."
	main.join_match(code)


func _on_resume_pressed() -> void:
	if main != null:
		main.resume_match()


func _on_quit_pressed() -> void:
	if main != null:
		main.quit_to_menu()


func _on_rematch_pressed() -> void:
	if main != null:
		main.rematch()


func _open_settings_from_main() -> void:
	_settings_return = "main"
	_show_panel("settings")


func _open_settings_from_pause() -> void:
	_settings_return = "pause"
	_show_panel("settings")


func _on_settings_back() -> void:
	_show_panel("pause" if _settings_return == "pause" else "main")


# --- Settings ---------------------------------------------------------------

func _connect_settings_controls() -> void:
	_sens_slider.value_changed.connect(_on_sens_changed)
	_master_slider.value_changed.connect(_on_volume_changed.bind("master"))
	_sfx_slider.value_changed.connect(_on_volume_changed.bind("sfx"))
	_music_slider.value_changed.connect(_on_volume_changed.bind("music"))
	_fov_slider.value_changed.connect(_on_fov_changed)
	_mute_check.toggled.connect(_on_mute_toggled)
	_quality_option.item_selected.connect(_on_quality_selected)
	_shake_check.toggled.connect(_on_shake_toggled)
	_radar_check.toggled.connect(_on_radar_toggled)
	_quality_option.clear()
	for q in QUALITIES:
		_quality_option.add_item(q.capitalize())


func _refresh_settings_ui() -> void:
	if _settings == null:
		return
	_sens_slider.set_value_no_signal(float(_settings.sensitivity))
	_sens_value.text = "%.2f" % float(_settings.sensitivity)
	_master_slider.set_value_no_signal(float(_settings.master_volume))
	_master_value.text = "%d%%" % int(round(float(_settings.master_volume) * 100.0))
	_sfx_slider.set_value_no_signal(float(_settings.sfx_volume))
	_sfx_value.text = "%d%%" % int(round(float(_settings.sfx_volume) * 100.0))
	_music_slider.set_value_no_signal(float(_settings.music_volume))
	_music_value.text = "%d%%" % int(round(float(_settings.music_volume) * 100.0))
	_fov_slider.set_value_no_signal(float(_settings.fov))
	_fov_value.text = "%d°" % int(round(float(_settings.fov)))
	_mute_check.set_pressed_no_signal(bool(_settings.muted))
	_quality_option.select(QUALITIES.find(String(_settings.quality)))
	_shake_check.set_pressed_no_signal(bool(_settings.shake_enabled))
	_radar_check.set_pressed_no_signal(bool(_settings.radar_enabled))


func _on_sens_changed(value: float) -> void:
	if _settings == null:
		return
	_settings.sensitivity = value
	_sens_value.text = "%.2f" % value
	_save_settings()


func _on_volume_changed(value: float, kind: String) -> void:
	if _settings == null:
		return
	match kind:
		"master":
			_settings.master_volume = value
			_master_value.text = "%d%%" % int(round(value * 100.0))
		"sfx":
			_settings.sfx_volume = value
			_sfx_value.text = "%d%%" % int(round(value * 100.0))
		"music":
			_settings.music_volume = value
			_music_value.text = "%d%%" % int(round(value * 100.0))
	_apply_audio()
	_save_settings()


func _on_fov_changed(value: float) -> void:
	if _settings == null:
		return
	_settings.fov = value
	_fov_value.text = "%d°" % int(round(value))
	_save_settings()


func _on_mute_toggled(pressed: bool) -> void:
	if _settings == null:
		return
	_settings.muted = pressed
	_apply_audio()
	_save_settings()


func _on_quality_selected(idx: int) -> void:
	if _settings == null:
		return
	_settings.quality = QUALITIES[idx]
	if _settings.has_method("apply_quality"):
		_settings.apply_quality()
	_save_settings()


func _on_shake_toggled(pressed: bool) -> void:
	if _settings == null:
		return
	_settings.shake_enabled = pressed
	_save_settings()


func _on_radar_toggled(pressed: bool) -> void:
	if _settings == null:
		return
	_settings.radar_enabled = pressed
	_save_settings()


func _on_reset_defaults() -> void:
	if _settings == null:
		return
	if _settings.has_method("reset_defaults"):
		_settings.reset_defaults()
	else:
		_settings.sensitivity = 1.0
		_settings.master_volume = 0.55
		_settings.sfx_volume = 0.8
		_settings.music_volume = 0.4
		_settings.fov = 75.0
		_settings.quality = "high"
		_settings.shake_enabled = true
		_settings.radar_enabled = true
		_settings.muted = false
		_save_settings()
	_apply_audio()
	_refresh_settings_ui()


func _save_settings() -> void:
	if _settings != null and _settings.has_method("save_settings"):
		_settings.save_settings()


func _apply_audio() -> void:
	if _audio != null and _audio.has_method("apply_volumes"):
		_audio.apply_volumes()


# --- Local stats + fonts ----------------------------------------------------

func _load_local_stats() -> void:
	var cfg := ConfigFile.new()
	if cfg.load(STATS_PATH) != OK:
		return
	_wins = int(cfg.get_value("stats", "wins", 0))
	_losses = int(cfg.get_value("stats", "losses", 0))


func _update_stats_label() -> void:
	_stats_label.text = "WINS %d · LOSSES %d" % [_wins, _losses]


func _load_font(path: String) -> Font:
	if ResourceLoader.exists(path):
		var f: Resource = load(path)
		if f is Font:
			return f
	return null


func _apply_fonts() -> void:
	var title_font: Font = _load_font(TITLE_FONT_PATH)
	var body_font: Font = _load_font(BODY_FONT_PATH)
	for lbl in _root.find_children("*", "Label", true, false):
		var is_title: bool = lbl.name.contains("Title") or lbl.name in ["ResultLabel", "CodeLabel"]
		var font: Font = title_font if is_title else body_font
		if font != null:
			lbl.add_theme_font_override("font", font)
	for b in _root.find_children("*", "Button", true, false):
		if body_font != null:
			b.add_theme_font_override("font", body_font)
	for le in _root.find_children("*", "LineEdit", true, false):
		if body_font != null:
			le.add_theme_font_override("font", body_font)
	if body_font != null:
		_briefing_text.add_theme_font_override("normal_font", body_font)
		_briefing_text.add_theme_font_override("bold_font", body_font)
	if title_font != null:
		_briefing_text.add_theme_font_override("bold_font", title_font)
