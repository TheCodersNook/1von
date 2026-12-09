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
| `Esc` | Release the mouse |

## Gear

| Key | Gear | Behaviour |
| --- | --- | --- |
| 1 | SPECTRA-9 PULSE | Fast cyan hitscan beam, 30 charges |
| 2 | HELIOS FLARE | Amber bolt with splash tag, 8 charges |
| 3 | NOVA SCATTER | Wide violet emitter, 7 pellets, short range |

Each hit adds 5 points. A tag-out adds 100 points and the tagged player redeploys after
3 seconds. The match lasts 3 minutes.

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

The whole scene is built from real PBR textures and real GLB models loaded from public HTTPS
CDNs.

## JSFiddle

The whole game also runs from three JSFiddle panels. The ready-made panel code is in
[`jsfiddle/`](jsfiddle):

- `jsfiddle/html-panel.html` → HTML panel
- `jsfiddle/css-panel.css` → CSS panel
- `jsfiddle/js-panel.js` → JavaScript panel

Add these five URLs to the JSFiddle **Resources** panel, in this order:

```
https://cdn.jsdelivr.net/npm/three@0.147.0/build/three.min.js
https://cdn.jsdelivr.net/npm/three@0.147.0/examples/js/loaders/GLTFLoader.js
https://cdn.jsdelivr.net/npm/three@0.147.0/examples/js/environments/RoomEnvironment.js
https://cdn.jsdelivr.net/npm/three@0.147.0/examples/js/utils/SkeletonUtils.js
https://cdn.jsdelivr.net/npm/peerjs@1.5.4/dist/peerjs.min.js
```

Then press **Run**. The page must be served over HTTPS for PeerJS to reach its cloud
signalling service, so use the JSFiddle result frame, not a local file.

## Assets and licences

| Asset | Source | Licence |
| --- | --- | --- |
| Concrete wall, worn concrete floor, metal plate, wood planks, painted concrete (1K PBR: diffuse, roughness, normal) | [Poly Haven](https://polyhaven.com/) | CC0 |
| Character `Soldier.glb` (idle, walk, run clips) | [three.js examples](https://github.com/mrdoob/three.js/tree/r147/examples/models/gltf) | MIT repository, character originally from Mixamo (free to use) |
| Character `Xbot.glb` (idle, walk, run clips) | [three.js examples](https://github.com/mrdoob/three.js/tree/r147/examples/models/gltf) | MIT repository, character originally from Mixamo (free to use) |
| Velvet sofa `GlamVelvetSofa.glb` | [Khronos glTF-Sample-Models](https://github.com/KhronosGroup/glTF-Sample-Models) | CC BY 4.0 |
| Three.js r147 | jsDelivr | MIT |
| PeerJS 1.5.4 | unpkg | MIT |

Textures and models load straight from the CDNs with real HTTPS URLs. If a character model
cannot load, the game builds a procedural humanoid instead, so nothing is ever left empty.

The jump pose is generated at runtime on the character skeleton, because the source clips
ship with idle, walk and run only.

## Performance

- Shadow map limited to one directional light; room lights do not cast shadows.
- Pixel ratio capped at 1.6, pixel ratio and canvas size follow the window.
- 1K textures, capped anisotropy, differing texture repeats per surface.
- Network traffic: pose packets at 20 Hz, host snapshots at 20 Hz, no per-frame chat.
- Furniture model loads after the arena is playable, so the first frame is not blocked.

## Files

```
index.html   page shell, HUD, menu (same content as the JSFiddle HTML panel)
styles.css   all styling (same content as the CSS panel)
game.js      the game: renderer, arena, characters, weapons, physics, networking
jsfiddle/    the three panels ready to paste
```

## Browser support

A desktop browser with WebGL 2 and WebRTC: Chrome, Edge, Firefox or Safari 15+. A mouse and
keyboard are needed. Mobile is not supported.
