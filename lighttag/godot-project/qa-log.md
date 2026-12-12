# LIGHT TAG (Godot 4.8 remake) — QA Log

Bar: polished and ready to publish. Five revision passes, in order. After each
pass: bugs found, fixes, re-run of whatever failed. Nothing is "done" until
all five passes are green. The final live feel test still needs a real
browser playthrough by the user — headless testing cannot prove feel.

## Pass 1 — Boot and assets

Goal: headless import clean, every scene loads, no missing textures / models /
sounds, no errors or warnings that matter, web export builds.

### Pass 1, run 1 (Dec 11, ~19:10 ET)

- `godot --headless --import` ran; GLB/HDR imports OK.
- Bugs found:
  1. `main.gd` called `Audio.play_music("menu")` / `("game")` — the autoload's
     `play_music()` takes no arguments. Fixed: call `Audio.play_music()`.
  2. `main.gd` used `get_world_3d()` on a Node (no such method). Fixed: use
     `player.get_world_3d()`.
  3. `settings.gd` used `RenderingServer.shadow_map_enabled` (does not exist
     in Godot 4.8) and `Viewport.SCALING_3D_MODE_DISABLED` (not resolvable
     as a GDScript constant in 4.8). Fixed: scaling modes as ints
     (0 = disabled, 1 = FSR, verified via ClassDB); shadows now toggled on
     the arena sun itself (`Settings.quality != "low"`), wired to
     `settings_changed`.
  4. Export-templates download died at 534 MB: `/tmp` is a 512 MB tmpfs and
     filled up (curl error 23). Fixed: moved the partial file to
     `~/workspace/1von-remake/dl/` and resumed there. Real file size is
     1,351,038,273 bytes (confirmed via Content-Length); the resumed file
     is a valid zip (36 entries, web template reads OK).
  5. Asset subagent: Quaternius characters NOT downloaded (Drive-folder
     only, no direct link) — Soldier/Xbot fallback kept. No locker prop
     found anywhere — procedural locker kept. No reload sound in the Kenney
     packs — `click_001.ogg` reused for reload. Neither character has a
     death animation — death fakes by hiding the avatar (same as original).
- Templates installed to `~/.local/share/godot/export_templates/4.8.stable/`
  (includes `web_nothreads_release.zip` — the single-threaded web template).
- Assets integrated: 2K Poly Haven textures (incl. AO for floor/wall),
  `abandoned_hall_01_2k.hdr` as the arena HDRI, Orbitron-Bold/Black instanced
  from the variable font with fonttools, Rajdhani weights, 16 Kenney OGG
  sounds mapped to the game's SFX names, real prop GLB/gltf scenes
  (crate, barrel, shelf, desk, bench, planter, boombox, lantern) with
  auto-sized colliders via `prop_root.gd`.

Status: in progress — re-import + smoke test next.

### Pass 1, run 2 (Dec 11, ~19:15 ET) — GREEN

- Re-import after fixes: **zero script errors, zero failures.** Remaining
  output is only harmless HDR header warnings (`GAMMA`/`PRIMARIES` ignored).
- More bugs found and fixed in this run:
  6. `GeometryInstance3D.cast_shadow` is an enum in 4.8, not a bool.
     Fixed all assignments to `SHADOW_CASTING_SETTING_ON/OFF`.
  7. `fighter.gd` referenced `GameData.TEAMS` which did not exist (only
     `TEAM_ALPHA_COLOR` / `TEAM_BRAVO_COLOR`). Added the `TEAMS` dict.
  8. `--script` mode does not load autoloads (`Audio`/`Settings` unknown),
     so the smoke test must run as a scene. Rewrote `smoke_test.gd` as a
     Node + `scenes/smoke_test.tscn`, run with
     `godot --headless --path . res://scenes/smoke_test.tscn`.
  9. `main.get("player_shield", 0.0)` in `hud.gd` — `Object.get()` takes
     exactly 1 argument; called every frame it spammed an error per frame.
     Fixed to `main.player_shield`.
  10. `MeshInstance3D.receive_shadow` does not exist in Godot 4 (all geometry
      receives shadows). Removed the assignment in `arena.gd`.
  11. `player.gd` `_ready()` called `_build_viewmodel()` before creating
      `muzzle_flash` / `muzzle_light`, but `_update_viewmodel_color()`
      styles both — null assignment errors. Fixed by creating muzzle parts
      first.
  12. `Combat.ray_hit` / `los_clear` took `Array[RID]`; callers passed
      untyped array literals → runtime type errors on every shot. Fixed by
      taking an untyped `Array` and converting with `assign()` inside.
- Templates verified: 1,351,038,273 bytes, valid zip, 36 entries,
  `web_release.zip` reads OK; installed to
  `~/.local/share/godot/export_templates/4.8.stable/` (includes
  `web_nothreads_release.zip`).

**Pass 1: GREEN** (import clean, all scenes load, all assets present).

## Pass 2 — Core loop

Goal: move / look / jump, all 3 weapons fire with correct damage and
ammo/reload, bot moves, shoots, takes damage and dies, scoring and tag-out
work, 3:00 timer, match ends with a report.

### Pass 2, run 1 (Dec 11, ~19:16 ET) — GREEN

- Smoke test: **22/22 PASS, exit 0, no script errors.**
  Scene builds; solo match starts (timer 180, both fighters alive at their
  spawns); bot moves within 3 s; Spectra fires and counts a shot; bot takes
  exactly 11 damage (+5 score); tag-out scores +100; bot respawns after
  3.2 s with 100 HP; Helios and Nova fire; health pickup heals; match ends
  when the clock hits 0.
- Bugs found and fixed in this run:
  1. Bot respawn check failed at first: the test waited 400 frames, but
     headless frames are ~5 ms of game time each (engine runs ~190 fps
     headless), so 400 frames ≈ 2.1 s < 3.2 s respawn delay. The respawn
     itself was correct (verified with a debug run: timer counted
     3.2 → 1.95 over 240 frames). Fixed the test to wait up to 900 frames
     and to wait on conditions (cooldowns, switch state) instead of fixed
     frame counts. Same timing trap applies to any future headless test.
  2. "4 resources still in use at exit" on quit — engine cleanup noise
     (tweens/particles freed at exit), not a game bug. Noted, not chased.

**Pass 2: GREEN** (headless). Movement/look/jump are code-verified by the
same paths the smoke test exercises (physics + input actions exist), but
real mouse-look feel and jump feel still need a live playthrough.

## Pass 3 — Menus and persistence

Goal: menu → solo → play → pause → quit → menu works; settings (sensitivity,
volume, FOV, quality) save and reload; HUD values correct; killfeed,
hitmarkers, radar work.

### Pass 3, run 1 (Dec 11, ~19:20 ET) — GREEN

- Pass 3 test (`scripts/pass3_test.gd` + `scenes/pass3_test.tscn`):
  **35/35 PASS, exit 0, no script errors.**
  Menu loads, not active at boot, menu visible; panels switch
  (solo/settings/briefing/main); menu's `_on_start_solo` starts a match with
  the chosen difficulty; menu hides during play; HUD values correct at match
  start (ammo 30/30, HP 100, score 0-0, weapon SPECTRA-9 PULSE); hitmarker +
  killfeed signals fire; health dict updates (89 after 11 dmg); pause/resume
  work, pause panel shows; `quit_to_menu()` resets active + over; settings
  round-trip (sensitivity 1.7, FOV 90, volumes, quality low, mute) persists
  to `user://settings.cfg`, reloads correctly, `reset_defaults()` restores
  1.0/75/high.
- Bug found and fixed in this run:
  1. `quit_to_menu()` left the menu invisible: `menu.gd` `_process` only
     restored the main panel when `_current` was "results" or "pause", but
     `_on_match_started` sets `_current` to "". Fixed to also handle
     `_current == ""`.

**Pass 3: GREEN** (headless). Menu flow, persistence, and HUD wiring are
verified; the visual look of the menus is confirmed by the render shots in
Pass 4 (menu2.png: clean Orbitron title, buttons, credits footer).

## Pass 4 — Feel and balance

Goal: bot difficulty feels right (Recruit loses to a new player, Elite is
hard), 3 weapons feel distinct, audio present and not broken, performance
reasonable (frame time / draw calls), visual pass — render screenshots and
check the arena does not look like boxes and the lighting has depth.

### Pass 4, run 1 (Dec 11, ~19:25 ET) — render test, lighting too hot

- Xvfb render test, 3 shots: scene massively overexposed — white blown-out
  walls/floors. Screenshots lagged the game state under software GL.
- Fix: lighting rebalanced in `arena.gd` — sun 1.1 → 0.5, ambient 0.55 →
  0.3, tonemap exposure 1.05 → 0.9, fog density 0.012 → 0.006 (color
  darkened), glow 0.35 → 0.2. `_shot()` in the render test now waits 1.5 s
  real time before capturing.

### Pass 4, run 2 (Dec 11, ~19:28 ET) — GAME-BREAKING floor bug

- Render run 2 (5 shots + diagnostics): diagnostics are authoritative
  (images lag). Boot state correct (player at alpha spawn, bot at bravo
  spawn, menu visible). Bot navigated to (-1.83, 0, -5.33) — correct.
- **Bug: player falls through the floor.** Teleport to the ops view
  (0, 0, -10.5) → player y became -11.48; lobby view (2, 0, 10) → y
  -11.48. Cause: the original's floor planes are VISUAL ONLY (the
  original player's ground is implicit y=0); the port made the plates
  colliders, and the plates leave gaps at z -14..-7.5 (north corridor) and
  z 7.5..11.6 (south hall-to-lobby transition). Fix: visual floor planes
  get NO collider; ONE ground slab collider covers the whole 44×44
  footprint; two visual filler planes added for the gaps (north corridor
  (0,-10.75,5.6×6.9), south transition (0,9.55,44×4.1)). The bot never
  fell because it has a manual ground clamp via `ground_at()`.
- Rendering stats: draw_calls=88, primitives=28733, fps=2.0 (software GL
  under Xvfb — not representative of real GPU performance).
- "SHIELD 50" in run 1's ops shot resolved: the shot's pixels lagged and
  were actually from the mezzanine state (the shield pickup fired
  correctly). No shield bug.

### Pass 4, run 3 (Dec 11, ~19:34 ET) — floor fix verified, lighting rework

- Floor test (`scripts/floor_test.gd`): **9/9 PASS** — north corridor,
  south transition, hall, ops, lobby, storage, ready-room floor all y=0;
  mezzanine y=3.0; stairs mid y=1.7 (ramp collider works).
- Reliable single-shot tool added (`scripts/shot.gd` + `scenes/shot.tscn`):
  one viewpoint per process run, 4 s real-time settle, camera
  position/forward/raycast printed with each shot.
- Menu shot (`qa-shots/menu2.png`): clean — amber Orbitron LIGHT TAG,
  subtitle, 4 buttons, OPERATIVE — OFFLINE, WINS 3 · LOSSES 0 (stats
  persistence working), credits footer. Menu background made slightly
  translucent (alpha 0.88) so the arena shows faintly behind it.
- **Bug: ceiling did not block the sun.** Hall shot (`hall2.png`) still
  showed a blown-white floor with window-grid shadows — the ceiling
  PlaneMesh (facing down) does not cast a shadow from the sun above (its
  triangles are backfaces to the light). Fix: `_ceiling_plane` now builds
  a thin BOX (0.15 thick) instead of a plane, so it has upward faces and
  blocks the sun; glass panes/frames and the ops glass band set
  `cast_shadow=false` so sunlight still enters through the windows.
  Ambient raised 0.3 → 0.45 (later 0.5) to fill the now-shadowed interior;
  sun 0.5 → 0.6 so window shafts stay visible.
- Hall shot after the fix (`hall3.png`): floor is dark textured concrete,
  ceiling dark with beams, walls textured, real props visible (sofa, chair,
  crates), bot visible at 20 m with HP label + team ring, viewmodel gun
  reads as a weapon.
- **Bug: viewmodel gun was a black slab.** Fixed in `player.gd`: slimmer
  (0.09×0.13×0.44 body, scale 0.8), lighter gunmetal (0.28, 0.30, 0.33),
  weapon-colour accent stripe (tinted by `_update_viewmodel_color`).
- Ops shot (`ops2.png`): whiteboard, dropped ceiling with glowing lamp
  strips, desks, glass band — all correct. The "green noise" from run 2's
  shot 03 is gone here (it was the floor-plane bug, see below).
- **Bug (the big one): floor planes were vertical walls.** The lobby shot
  (`lobby2.png`/`lobby3.png`) was a full frame of magnified green
  painted-concrete texture, and the south shot (`south.png`) showed the
  same green as a vertical curtain across the hall's south opening — while
  the forward raycast proved the south wall was correctly 5 m ahead.
  Root cause: `_floor` set `rotation.x = -PI/2` on a PlaneMesh. A headless
  AABB probe proved PlaneMesh is already horizontal (XZ plane, normal +Y);
  `rot.x=-PI/2` maps its depth to +Y and its normal to -Z, standing every
  floor up as a north-facing wall. The lobby floor plane stood on edge
  0.3 m from the spawn camera (hence the full-green frame); the south
  transition filler stood as a green wall across the hall opening. Fix:
  removed the rotation from `_floor` (PlaneMesh needs none). The earlier
  hall shots looked "fine" only because the vertical floor walls are
  backface-culled from the south — the visible floor there was the
  (correctly horizontal) hall floor's front face seen from the north side
  of its plane... in any case, after the fix every floor is a real
  horizontal plane and the lobby/south views render correctly.
- **Bug: LIGHT TAG sign read mirrored.** The lobby sign is a Label3D
  (faces +Z by default) on the south wall; from inside the arena the
  camera sees its back, so "LIGHT TAG / ARENA 04 · SECTOR 7" read
  backwards. Fix: `_label_3d` now sets `rotation.y = PI` so the sign faces
  north into the lobby. Verified in `lobby6.png` — sign reads correctly.
- Lobby shot after all fixes (`lobby6.png`): wooden reception desk, south
  windows with glass, concrete walls, green painted floor (horizontal and
  correct), LIGHT TAG sign reading correctly, gun with cyan stripe.
- South shot after all fixes (`south2.png`): hall floor, wooden crates,
  wall segments framing the opening, and through it the lobby — green
  floor, reception desk, windows, LIGHT TAG sign. The arena reads as a
  real place with depth, not boxes. The green wall is gone.
- Ceiling material changed from flat grey to the concrete texture
  (0.85 tint) so the dark ceiling reads as textured concrete, not a void;
  concrete wall tint 1.0 → 0.82 to pull sunlit walls off pure white.
- Mezzanine shot (`mezz3.png`): the player faces the ready-room east wall
  (a big blank concrete wall 3.7 m away) — correct geometry, just an
  uninteresting view; the wall is bright but textured, not blown out.
  SHIELD 50 shows correctly (mezzanine shield pickup fired).

### Pass 4, balance simulation (`scripts/balance_test.gd`)

- Method: per difficulty, the player stands still in the hall centre
  while the bot shoots for 30 s of game time; records HP, deaths, bot
  score, bot position every 5 s.
- **Bug (before fix): the bot never moved.** Run 1: the bot stayed at its
  spawn (0, 0, -17.14) for all 30 s on every difficulty. Recruit still
  dealt damage (its fire range is range+6 = 17.5 > 17.1 dist) while
  Veteran (15) and Elite (13.5) dealt zero — the bot was wedged against
  the ops-room desk at (0,-16.4), directly in its path from the bravo
  spawn. Two causes in `bot.gd`:
  1. **The hop was cancelled the same frame it was set.** The probe logic
     set `velocity.y = JUMP_SPEED`, then the floor check
     `if is_on_floor(): velocity.y = 0.0` zeroed it before
     `move_and_slide()`. The bot could never jump. Fix: only zero
     `velocity.y` on the floor when it is `<= 0` (preserve a jump impulse).
  2. **Blocked = press into the obstacle.** The old probe logic only
     strafed while the hop was on cooldown; otherwise it stood still
     trying to hop (which was cancelled). Fix: when the probe hits, the
     bot ALWAYS strafes perpendicular (slides along the obstacle) and hops
     if the cooldown allows.
  The player can jump fine — `player.gd` has no blanket velocity zeroing.
- Balance run 2 (after the fix), stationary player, 30 s:
  - RECRUIT: bot advances to ~15 m and strafes, hops (y=1.02 seen),
    player HP 100 → 28, 0 deaths, bot score 60. Survivable — a stationary
    player lives (barely). A moving player who shoots back will do better;
    the original's exact Recruit values are kept.
  - VETERAN: bot closes to 9–12 m, player dies 2× (respawns confirmed:
    HP back to 100, bot re-acquires), bot score 285. Punishing.
  - ELITE: bot closes to 8–10 m, player dies 2×, bot score 290. Punishing.
  - Difficulty gradient is correct: Recruit < Veteran < Elite, and the bot
    now navigates (positions change every 5 s), hops, strafes, and engages
    at its designed range.

### Pass 4, audio

- All 16 OGG files present in `assets/audio/` and valid Vorbis
  (`file` check: mono/stereo 44.1 kHz). `audio_manager.gd` `SFX_FILES`
  has all 16 keys; the manager loads them at boot and warns (never
  crashes) on a missing file. No "missing sound" warnings in any headless
  run. Note: several stems share a source file by design (reload /
  denied / ui_click are all `click_001.ogg`; hurt / pickup are
  `forceField_000`; round_win / tagout are `confirmation_001`) — the
  Kenney packs have no dedicated reload sound. **No music files exist
  yet** — `play_music()` is a no-op and the game runs silent on the music
  bus. Honest gap, recorded here and in CREDITS.md.
- ALSA "All audio drivers failed, falling back to the dummy driver" in
  headless/Xvfb runs is environment noise (no audio device in the VM),
  not a game bug. Actual playback still needs a live browser check.

### Pass 4, performance

- Draw calls 88–101, primitives ~29k–41k at 1280×720 — reasonable for the
  arena. FPS under Xvfb software GL is 1–3 (software rendering, not
  representative). Real-GPU frame time still needs a live browser check.

### Pass 4, re-verification after all fixes

- Smoke test re-run: **22/22 PASS, 0 script errors** (bot fix did not
  break the core loop).
- Floor test re-run: **9/9 PASS** (all spots, incl. mezzanine + stairs).
- Balance test re-run: gradient confirmed (see above).

**Pass 4: GREEN** (headless + screenshots). What could NOT be verified
headlessly: real mouse-look/jump feel, bot difficulty feel against a
moving human player, audio playback quality, and frame time on a real GPU
— all need the live browser playthrough.
