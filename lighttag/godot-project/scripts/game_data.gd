class_name GameData
extends RefCounted

## Static game data for LIGHT TAG — ported from the original lighttag/game.js
## (BUILD 1.3). Values are the originals unless noted.

const MATCH_SECONDS: float = 180.0
const PLAYER_HEALTH: float = 100.0
const HIT_SCORE: int = 5
const TAGOUT_SCORE: int = 100
const RESPAWN_DELAY: float = 3.2

const BODY_HEIGHT: float = 1.78
const EYE_HEIGHT: float = 1.64
const BODY_RADIUS: float = 0.36
const WALK_SPEED: float = 4.5
const SPRINT_SPEED: float = 7.6
const FOCUS_SPEED: float = 2.7
const ACCEL: float = 14.0
const JUMP_SPEED: float = 6.6
const GRAVITY: float = 20.5
const STEP_HEIGHT: float = 0.42

const TEAM_ALPHA_COLOR: Color = Color("#ffb340")
const TEAM_BRAVO_COLOR: Color = Color("#4fd2ff")

const TEAMS: Dictionary = {
	"alpha": {"color": Color("#ffb340")},
	"bravo": {"color": Color("#4fd2ff")},
}

# Weapon table — exact port of WEAPONS in lighttag/game.js.
# damage: per pellet for nova, per hit for spectra, direct hit for helios.
const WEAPONS: Array = [
	{
		"id": "spectra", "name": "SPECTRA-9 PULSE", "mode": "HITSCAN BEAM",
		"color": Color("#4fd2ff"), "damage": 11, "rate": 0.13, "mag": 30,
		"reload": 1.55, "spread": 0.0075, "focus_spread": 0.0016,
		"range": 70.0, "pellets": 1, "kind": "beam",
	},
	{
		"id": "helios", "name": "HELIOS FLARE", "mode": "BOLT · SPLASH TAG",
		"color": Color("#ffb340"), "damage": 24, "splash": 14, "splash_radius": 3.2,
		"rate": 0.72, "mag": 8, "reload": 2.0, "spread": 0.011,
		"focus_spread": 0.003, "range": 65.0, "pellets": 1, "kind": "bolt",
	},
	{
		"id": "nova", "name": "NOVA SCATTER", "mode": "WIDE EMITTER",
		"color": Color("#b784ff"), "damage": 8, "rate": 0.8, "mag": 6,
		"reload": 2.15, "spread": 0.055, "focus_spread": 0.032,
		"range": 24.0, "pellets": 7, "kind": "spread",
	},
]

# Bot difficulties — exact port of BOT_SKILL in lighttag/game.js.
const BOT_SKILLS: Array = [
	{ "name": "RECRUIT", "speed": 3.2, "range": 11.5, "accuracy": 0.30, "dmg": 6, "rate": 0.66, "hop": 3.2 },
	{ "name": "VETERAN", "speed": 4.3, "range": 9.0, "accuracy": 0.46, "dmg": 9, "rate": 0.46, "hop": 2.4 },
	{ "name": "ELITE", "speed": 5.5, "range": 7.5, "accuracy": 0.64, "dmg": 11, "rate": 0.32, "hop": 1.7 },
]

const BOT_DESCRIPTIONS: Array = [
	"Slower, less accurate — learn the arena",
	"A fair fight",
	"Fast, accurate, relentless",
]

const SPAWNS: Dictionary = {
	"alpha": { "pos": Vector3(-4.5, 0.0, 16.5), "yaw": 0.0 },
	"bravo": { "pos": Vector3(0.0, 0.0, -18.0), "yaw": PI },
}

# Pickups (new for the Godot remake — the original had none).
const PICKUP_HEALTH: int = 25
const PICKUP_SHIELD: int = 50
const PICKUP_RESPAWN: float = 20.0
# Fixed pickup pads: health in hall corners, shield on the ready-room mezzanine.
const PICKUP_SPOTS: Array = [
	{ "type": "health", "pos": Vector3(-8.5, 0.0, -6.5) },
	{ "type": "health", "pos": Vector3(8.5, 0.0, 6.5) },
	{ "type": "shield", "pos": Vector3(-18.1, 3.0, -6.45) },
]
