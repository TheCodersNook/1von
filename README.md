# LIGHT TAG — 1v1 Online Arena

A two-player online first-person arena game for the browser. Two real people join the same
session, share a 5-letter code, and tag each other out with fictional light-tag gear.

The presentation is built like a big console arena shooter: a boot loading screen with a
progress readout and rotating tips, a title card, a command menu with MULTIPLAYER, BRIEFING
and SETTINGS panels, a two-slot fire team session lobby, a motion-tracker HUD, and a post-game
report. All names, factions and gear are original.

**Play it here: https://thecodersnook.github.io/1von/**

No install, no account, no API keys. Open the link on two computers and play.

![Light Tag arena](docs/arena.png)

## How to play online

1. Player 1 opens the link, clicks **INITIALIZE**, then **CREATE SESSION**. A 5-letter session code appears.
2. Player 1 sends the code to Player 2.
3. Player 2 opens the same link, clicks **INITIALIZE**, then **JOIN SESSION**, types the code, and clicks **CONNECT**.
4. The match starts as soon as the BRAVO slot shows LINKED. Click the arena to capture the mouse.

The host is the authority: it owns health, score, the match clock and hit detection. Every
shot, pose, hit and respawn travels over a WebRTC data channel (PeerJS), so both players see
the same match state.

## Safe play and privacy

There is no account, no database and no game server. Your browser links straight to the other
player with WebRTC, which means the other player can see your IP address. Do not put your real
name in the callsign and do not share a session code in public. Before you create a session the
menu shows this note. Inside a match, open the pause menu (`Esc`) and press **REPORT &
BLOCK PLAYER** to close the link at once. That report is saved on your own device only, because
there is no server to send it to.

## Solo training

No second player is needed. On the MULTIPLAYER panel pick `RECRUIT`, `VETERAN` or `ELITE`
and press **START SOLO MATCH**. One simulated operative enters the arena. It closes on you,
keeps its preferred range, strafes around crates, jumps low ledges and fires the same gear you
carry. RECRUIT is slow and misses often. ELITE moves fast and lands most shots. Score, timer
and rules are the same as online play.

## Controls

| Input | Action |
| --- | --- |
| `W A S D` | Move |
| Mouse | Look |
| Left click | Tag with the current gear |
| Right click | Focus aim (tighter spread, zoomed view) |
| `R` | Recharge the current gear |
| `Space` | Jump |
| `Shift` | Sprint |
| `1` `2` `3` or mouse wheel | Switch gear |
| `Esc` or `P` | Pause the match, or release the mouse |

## Gear

| Key | Gear | Behaviour |
| --- | --- | --- |
| 1 | SPECTRA-9 PULSE | Fast cyan hitscan beam, 30 charges |
| 2 | HELIOS FLARE | Amber bolt with splash tag, 8 charges |
| 3 | NOVA SCATTER | Wide violet emitter, 7 pellets, short range |

Each hit adds 5 points. A tag-out adds 100 points and the tagged player redeploys after
3 seconds. The match lasts 3 minutes.

## Settings that are saved

Mouse sensitivity, your callsign and the simulant difficulty are kept in this browser
(`localStorage`) and load again on the next visit. Sensitivity can be changed in the menu or in
the pause menu, and the change applies at once.

## Pause

`Esc` or `P` pauses a match. The match clock stops on both machines, because the host sends a
pause message to the guest. The pause menu offers RESUME MATCH, a sensitivity slider, REPORT &
BLOCK PLAYER, and QUIT TO MENU.

## Effects and physics

- HELIOS FLARE bolts explode on impact. A blast throws a shockwave ring, embers, smoke,
bouncing debris and a short light flash. It leaves a scorch mark on the floor.
- A close blast tags through open space even when the bolt misses. Damage falls off with
distance and a wall blocks it.
- Every blast shakes the camera. The shake grows as the blast gets closer.
- Sound is synthesized in the browser with the Web Audio API: each gear, hits, tag-outs,
recharges, impacts, jumps and explosions. No audio files are downloaded.

## The arena

One indoor arena with a central hall, a north operations room behind glass, a storage wing,
a ready room with a walkable mezzanine and stairs, and a south lobby. It contains concrete
walls, metal doors, wooden crates, windows, structural beams, desks, lockers, shelving,
barrels, benches, planters and a sofa.

The whole scene is built from real PBR textures and real GLB models. Every file is served from
this repository under `assets/`, so the game does not depend on a third-party CDN. If a file
still fails to load, the loading screen lists it and offers a RETRY button instead of leaving a
blank room. A pinned CDN is used as a second try for the textures and the two characters.

## JSFiddle

The whole game also runs from three JSFiddle panels. The ready-made panel code is in
[`jsfiddle/`](jsfiddle):

- `jsfiddle/html-panel.html` → HTML panel
- `jsfiddle/css-panel.css` → CSS panel
- `jsfiddle/js-panel.js` → JavaScript panel

Add these five URLs to the JSFiddle **Resources** panel, in this order. They are the same files
that ship in `assets/lib/`, served from the hosted site, so the fiddle loads the same pinned
versions as the live game:

```
https://thecodersnook.github.io/1von/assets/lib/three.min.js
https://thecodersnook.github.io/1von/assets/lib/GLTFLoader.js
https://thecodersnook.github.io/1von/assets/lib/RoomEnvironment.js
https://thecodersnook.github.io/1von/assets/lib/SkeletonUtils.js
https://thecodersnook.github.io/1von/assets/lib/peerjs.min.js
```

The JavaScript panel starts with one line that points the asset loader at the hosted `assets/`
folder, because a fiddle has no local files: `window.LIGHTTAG_ASSET_BASE`.

Then press **Run**. The page must be served over HTTPS for PeerJS to reach its cloud
signalling service, so use the JSFiddle result frame, not a local file.

## Assets and licences

The game code is MIT licensed ([LICENSE](LICENSE)). Every third-party file is listed with its
source and licence in [CREDITS.md](CREDITS.md).

| File | Source | Licence |
| --- | --- | --- |
| `assets/tex/*` — concrete wall, worn concrete floor, metal plate, wood planks, painted concrete (1K PBR: diffuse, roughness, normal) | [Poly Haven](https://polyhaven.com/) | CC0 |
| `assets/models/Soldier.glb` (idle, walk, run clips) | [three.js examples](https://github.com/mrdoob/three.js/tree/r147/examples/models/gltf) | MIT repository; character and clips made in Mixamo. Not an original character. |
| `assets/models/Xbot.glb` (idle, walk, run clips) | [three.js examples](https://github.com/mrdoob/three.js/tree/r147/examples/models/gltf) | MIT repository; character and clips made in Mixamo. Not an original character. |
| `assets/models/GlamVelvetSofa.glb` | [Khronos glTF-Sample-Models](https://github.com/KhronosGroup/glTF-Sample-Models) | CC BY 4.0 — credit shown in the menu and the post-game report |
| `assets/lib/three.min.js` and its example loaders | three.js r147 (0.147.0) | MIT |
| `assets/lib/peerjs.min.js` | PeerJS 1.5.4 | MIT |

All assets are served from this repository, and every version is pinned. If a character model
cannot load, the game builds a procedural humanoid instead, so nothing is ever left empty.

The jump pose is generated at runtime on the character skeleton, because the source clips
ship with idle, walk and run only.

## Performance

- Shadow map limited to one directional light; room lights do not cast shadows.
- Pixel ratio capped at 1.6, pixel ratio and canvas size follow the window.
- 1K textures, capped anisotropy, differing texture repeats per surface.
- Network traffic: pose packets at 20 Hz, host snapshots at 20 Hz, no per-frame chat.
- Furniture model loads after the arena is playable, so the first frame is not blocked.
- Every asset is local, so one request to this site replaces three CDN hosts.

## Files

```
index.html   page shell, HUD, menu (same content as the JSFiddle HTML panel)
styles.css   all styling (same content as the CSS panel)
game.js      the game: renderer, arena, characters, weapons, physics, networking
assets/      every library, model and texture the game loads (self-hosted, pinned)
jsfiddle/    the three panels ready to paste
LICENSE      MIT licence for the game code
CREDITS.md   every third-party file, its source and its licence
```

## Browser support

A desktop browser with WebGL 2 and WebRTC: Chrome, Edge, Firefox or Safari 15+. A mouse and
keyboard are needed. Mobile is not supported.
