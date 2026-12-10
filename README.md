# NORTH POLE SHOWDOWN — Realistic 1v1 Winter Arena

A two-player online first-person arena game for the browser. Two people join the same room,
share a five-letter code, and fight in a snowbound arctic outpost.

The arena is lit like a photograph: real 2K texture sets with albedo, tangent-space normal and
roughness maps, an HDR winter sky for image-based lighting, a low sun with soft shadows, warm
practical lamps, falling snow and ACES filmic tonemapping. All files are served from this
repository.

**Play it here: https://thecodersnook.github.io/1von/**

No install, no account, no API keys. Open the link on two computers and play.

![North Pole Showdown arena](docs/arena-nps.jpg)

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
- **Quality presets.** HIGH / MEDIUM / LOW change resolution, shadow map, snowfall and
  practicals. Resolution scale and shadows can be set separately. Settings persist.

Every texture, model, font and library is local and version-pinned. There is no runtime CDN.

## How to play online

1. Player 1 opens the link, presses **HOST FRIEND MATCH**, and gets a five-letter room code.
2. Player 1 sends the code to Player 2.
3. Player 2 presses **JOIN FRIEND**, types the code, and presses **CONNECT**.
4. Both players see **FIGHT!** and the match starts. Click the arena to capture the mouse.

The host owns the match. Shots, hits, tags and poses travel over a WebRTC data channel
(PeerJS). If the link closes, the survivor sees **RIVAL DISCONNECTED**.

## Solo

Choose **PLAY SOLO VS. BOT** for a practice match with one simulated operative. It closes on
you, strafes around cover and fires the same three weapons. Score and rules are the same as
online play.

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
| `1` `2` `3` / wheel | Candy Cane Daggers, Tree Pistol, Snowball Rifle |
| `F` | Rudolph bomb |
| `Q` | Frost Nova (Mages) |
| `Esc` | Graphics, audio and pause menu |

## Arsenal

| Slot | Weapon | Behaviour |
| --- | --- | --- |
| 1 | Candy Cane Daggers | 45 damage, 4.3 m reach, 300 ms |
| 2 | Christmas Tree Pistol | 28 damage projectile, one shot per click |
| 3 | Snowball Rifle | 15 damage automatic, spreads more while moving |

Power-ups: **Rudolph Bomb** (14 charging reindeer), **Eggnog Speed** (7 s boost) and
**Gingerbread** (+45 HP). Health is 100. A tag respawns the player on their side.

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
assets/       all libraries, models, textures, HDRI and fonts (self-hosted, pinned)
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
