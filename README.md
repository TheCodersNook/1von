# NORTH POLE SHOWDOWN — Open-World 1v1 Winter Arena (build 2.2)

A two-player online first-person arena game for the browser. Two people join the same room,
share a five-letter code, and fight in a snowbound arctic outpost.

The arena is lit like a photograph: real 2K texture sets with albedo, tangent-space normal and
roughness maps, an HDR winter sky for image-based lighting, a low sun with soft shadows, warm
practical lamps, falling snow and ACES filmic tonemapping. All files are served from this
repository.

**Play it here: https://thecodersnook.github.io/1von/**

No install, no account, no API keys. Open the link on two computers and play.

![North Pole Showdown arena](docs/arena-nps.jpg)

## What is new in 2.2

- **A 5.7× bigger open outpost.** The play space grows from 40 m to 95 m radius. A frozen
  lake, a snow maze, a lookout tower, six launch pads, ten snow mounds, outer cabins and a
  denser forest fill the field.
- **Slide and parkour.** Sprint and press `C` to slide. Jump at a ledge to mantle onto it.
  Jump on a wall to bounce off. Cabins, containers, crates, mounds and the tower are
  climbable platforms.
- **Magazines and reloads.** Every gun has a magazine. Press `R` to reload, or let it
  reload when the magazine is empty. The HUD shows the rounds and the reload bar.
- **Candy Cane Longshot.** A scoped sniper on `4`. Five rounds, 95 damage, a long reload
  and a tight aim-down-sights view.
- **Sandbox props.** Press `E` to grab a crate or barrel, carry it, and left click to throw
  it. Grenade blasts knock props away.
- **Snowflake Grenade** on `G`: two charges per life, arc throw, bounce, 1.5 s fuse and a
  7 m blast that draws a six-arm snowflake, shock rings and a blue-white snow burst.
- **Rebalanced arsenal.** Daggers 50 damage (two hits), pistol 30 (four hits), rifle 12
  (nine hits), sniper 95 (two hits). Melee needs you to face the target.
- **New loader and menu.** Cinematic key art, a six-arm crest, a live load bar with tips and
  a two-column command deck with mode cards and an arsenal panel.
- **Better models.** The rival wears a balaclava, goggles, a Santa hat and a scarf. Gloved
  hands hold the guns, the daggers are striped candy canes, cabins have side windows and a
  porch lamp, the pines have four tiers, a mountain ridge rings the arena and boots leave
  footprints in the snow.

## Graphics

- **Real PBR surfaces.** Snow, timber, weathered fence logs, painted steel, concrete and ice
  use diffuse + normal + roughness maps. The snow and timber sets are 2K, the rest 1K.
- **HDR sky lighting.** A 2K Radiance winter HDRI is converted to a prefiltered environment
  map, so metal and ice reflect the real sky and snow receives cold ambient bounce.
- **Low winter sun.** One directional light with a 2048 px soft shadow map (1024 on Medium),
  long shadows, a cool fill and a small bounce light. ACES filmic tone mapping at 0.94 exposure.
- **A real outpost.** Log palisade with a snow ridge, four timber cabins with warm windows,
  stove chimneys, icicles and wreaths, two shipping containers, ice boulders, barrels, supply
  crates, six lamp posts, fairy-light strings and a 12 m fir with 320 warm bulbs and 130 baubles.
- **Snow.** 2,400 drifting flakes that follow the camera, plus snow drifts, rocks and a
  normal-mapped snow field.
- **Animation.** The rival is the Soldier GLB with its idle, walk and run clips blended by
  speed. Weapons are modelled in code from beveled, metal-mapped parts.
- **Quality presets.** HIGH / MEDIUM / LOW change the render resolution and shadow map
  size. Resolution scale and shadows can be set separately. Settings persist.

Every texture, model, font and library is local and version-pinned. There is no runtime CDN.

## How to play online

1. Player 1 opens the link, presses **HOST FRIEND MATCH**, and gets a five-letter room code.
2. Player 1 sends the code to Player 2.
3. Player 2 presses **JOIN FRIEND**, types the code, and presses **CONNECT**.
4. Both players see **FIGHT!** and the match starts. Click the arena to capture the mouse.

The host owns the match. Shots, hits, tags, grenades and poses travel over a WebRTC data channel
(PeerJS). If the link closes, the survivor sees **RIVAL DISCONNECTED**.

## Solo

Choose **PLAY SOLO VS. BOT** for a practice match with one simulated operative. It closes on
you, strafes around cover, fires the same four weapons and throws grenades. Score and rules
are the same as online play. The bot can pick the sniper at long range.

## Game modes

| Mode | Rule |
| --- | --- |
| Classic 1v1 | Standard weapons and power-up drops |
| Mages | Adds the Frost Nova spell on `Q` |
| Chaos | Low gravity, faster Rudolph bombs, faster drops |

First to five tags wins.

## Controls

| Input | Action |
| --- | --- |
| `W A S D` / arrows | Move |
| Mouse | Look |
| Left click | Fire / melee |
| Right click | Aim (tighter spread, zoom) |
| `Shift` / `C` | Sprint / crouch |
| `Space` | Jump |
| `1` `2` `3` `4` / wheel | Daggers, Tree Pistol, Snowball Rifle, Candy Cane Longshot |
| `R` | Reload the current magazine |
| `Shift` + `C` | Slide (while sprinting) |
| `Space` near a ledge / wall | Mantle / wall jump |
| `E` / left click | Grab a crate or barrel / throw it |
| `G` / grenade button | Throw a Snowflake Grenade (2 per life) |
| `F` | Rudolph bomb |
| `Q` | Frost Nova (Mages) |
| `Esc` | Graphics, audio and pause menu |

## Arsenal

| Slot | Weapon | Behaviour |
| --- | --- | --- |
| 1 | Candy Cane Daggers | 50 damage, 3.6 m reach, 340 ms, two hits to tag |
| 2 | Christmas Tree Pistol | 30 damage, 12-round magazine, 270 ms, four hits to tag |
| 3 | Snowball Rifle | 12 damage automatic, 30-round magazine, 96 ms, nine hits |
| 4 | Candy Cane Longshot | 95 damage scoped sniper, 5-round magazine, 1.35 s cycle |
| `G` | Snowflake Grenade | 80 damage at the centre, falls to 24 at 7 m, 1.5 s fuse |

Power-ups: **Rudolph Bomb** (14 charging reindeer), **Eggnog Speed** (7 s boost) and
**Gingerbread** (+45 HP and one extra grenade). Health is 100. A tag respawns the player on
their side.

## Multiplayer privacy

There is no server and no database. The browsers connect directly with WebRTC, so the other
player can see your IP address. Do not share a room code in public. There is no report backend;
the pause menu can close the link at once, and the report is saved on your device only.

## Graphics settings that are saved

Quality preset, resolution scale, mouse sensitivity, shadows on/off and mute. They are stored
in this browser (`localStorage`, key `nps.settings`) and load again on the next visit.

## Browser support

Desktop Chrome, Edge, Firefox or Safari 15+ with WebGL 2 and WebRTC. A mouse and keyboard are
recommended; touch controls appear on coarse-pointer devices. Mobile is playable but not the
target.

## Files

```
index.html    page shell: loader, HUD, lobby, settings, results
styles.css    generated Tailwind utilities + the UI styles (source: ui.css)
ui.css        source for styles.css
game.js       renderer, outpost, weapons, character, audio, combat, networking
assets/       all libraries, models, textures, HDRI, fonts and UI key art (self-hosted, pinned)
lighttag/     the previous game, LIGHT TAG — Orbital Arena Protocol
docs/         screenshots
LICENSE       MIT licence for the game code
CREDITS.md    every third-party file, its source and its licence
```

`styles.css` is built from `ui.css` with Tailwind 3.4. The page does not use the Tailwind CDN.

## The previous game

LIGHT TAG, the orbital training arena, is still playable at
**https://thecodersnook.github.io/1von/lighttag/**. It keeps its own code, textures, pause menu
and JSFiddle panels under `lighttag/`.

## Assets and licences

The game code (`index.html`, `game.js`, `ui.css`, `styles.css`) is MIT licensed
([LICENSE](LICENSE)). Every third-party file is listed in [CREDITS.md](CREDITS.md).

| File | Source | Licence |
| --- | --- | --- |
| `assets/tex2/snow_02_*`, `wood_planks_*` (2K PBR) | [Poly Haven](https://polyhaven.com/) | CC0 |
| `assets/tex/*` (1K PBR concrete, metal, paint, wood) | Poly Haven | CC0 |
| `assets/hdr/winter_field_2k.hdr` (Horn-Koppe Snow) | Poly Haven | CC0 |
| `assets/models/Soldier.glb` | [three.js examples](https://github.com/mrdoob/three.js/tree/r147/examples/models/gltf) | MIT repository; character and clips made in Mixamo. Not an original character. |
| `assets/fonts/inter-*.woff2` | [Inter](https://rsms.me/inter/) | SIL OFL 1.1 |
| `assets/fonts/jetbrains-mono-*.woff2` | [JetBrains Mono](https://www.jetbrains.com/lp/mono/) | SIL OFL 1.1 |
| `assets/lib/three.min.js`, loaders, `RoundedBoxGeometry.js` | three.js r147 | MIT |
| `assets/lib/peerjs.min.js` | PeerJS 1.5.4 | MIT |
