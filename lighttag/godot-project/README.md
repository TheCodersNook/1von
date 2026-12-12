# LIGHT TAG — Godot 4.8 remake

A Godot 4.8 remake of LIGHT TAG, the 1v1 browser arena shooter by
The Coder's Nook. Same game (3 weapons, bot with 3 difficulties, tag-out
scoring, 3-minute matches, radar, hitmarkers, killfeed), rebuilt with real
free assets: 2K Poly Haven textures, a real HDRI, real prop models, real
Kenney sound files, Orbitron/Rajdhani fonts.

## How to run

- **Play the web build:** open `../web/index.html` from a web server
  (or the GitHub Pages site — see the zip README). It is single-threaded,
  so it works on GitHub Pages with no special headers.
- **Open in the Godot editor:** Godot 4.8, open `project.godot` in this
  folder. Press F5 (or the Play button) to run. Main scene is
  `scenes/main.tscn`.
- **Headless smoke test:** from this folder,
  `godot --headless --path . res://scenes/smoke_test.tscn`
  (22 checks: scene builds, bot moves/shoots/dies, weapons fire, match ends).
- **Balance simulation:** `res://scenes/balance_test.tscn` (bot difficulty
  vs a stationary player, 30 s per difficulty).
- **Screenshots:** `res://scenes/shot.tscn -- --name foo --pos x,y,z --yaw N`
  (under Xvfb for a real render).

## Multiplayer status

Solo/bot mode fully works. Online 1v1 is stubbed, not live: the
NetworkManager (`scripts/net_manager.gd`) has the WebRTC host/join flow and
the menu UI, but there is no signalling server configured. Set
`signalling_url` in Settings (or `user://settings.cfg`) to a Godot
WebSocket signalling server to enable it. The match logic is written
authority-agnostic so the online path can plug in. Solo play is the
shipped, verified mode.

## What is verified

See `qa-log.md` — five QA passes, all green (headless + screenshots):
boot/assets, core loop, menus/persistence, feel/balance, publish dry run.
What still needs a real browser playthrough: mouse-look/jump feel, bot
difficulty feel against a moving human, audio playback quality, and frame
time on a real GPU.

## Credits & licences

See `CREDITS.md` — every asset and its licence (all CC0, MIT, SIL OFL,
or CC-BY 4.0 for the Wayfair sofa only).

## Project layout

- `project.godot` — project settings, autoloads (Settings, Audio), input.
- `scenes/` — main, HUD, menu, props, and test scenes.
- `scripts/` — game_data, settings, audio_manager, combat, fighter,
  player, bot, fx, projectile, pickups, net_manager, main, arena, props,
  prop_root, and the test scripts.
- `assets/` — textures (2K Poly Haven), HDRI, prop models, audio (Kenney
  OGG), fonts (Orbitron/Rajdhani).
- `export_presets.cfg` — Web preset, **thread_support=false**
  (single-threaded, GitHub Pages-safe).
- `CREDITS.md`, `qa-log.md` — credits and the QA log.
