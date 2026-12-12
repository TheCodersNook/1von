# CREDITS

NORTH POLE SHOWDOWN — build 3.0 (studio rewrite: modular engine, design docs and tuning data). This game now lives in `northpole/`. The main game at the site root is LIGHT TAG, the Godot 4.8 remake; its credits are in the root `CREDITS.md`.

The build process follows [Claude Code Game Studios](https://github.com/Donchitos/Claude-Code-Game-Studios) by Donchitos (MIT): a one-page brief, a design document per system, then a build and a check. The studio template itself is not copied into this repository; only its process and document shapes are used.

The game code is MIT licensed. See [LICENSE](LICENSE). Every third-party file ships under its
own licence; this page lists all of them.

## Libraries

| File in this repo | Library | Version | Licence |
| --- | --- | --- | --- |
| `assets/lib/three.min.js` | [three.js](https://threejs.org/) | r147 (0.147.0) | MIT |
| `assets/lib/GLTFLoader.js` | three.js example loader | r147 | MIT |
| `assets/lib/RGBELoader.js` | three.js example loader | r147 | MIT |
| `assets/lib/RoundedBoxGeometry.js` | three.js example geometry | r147 | MIT |
| `assets/lib/RoomEnvironment.js` | three.js example environment (LIGHT TAG) | r147 | MIT |
| `assets/lib/SkeletonUtils.js` | three.js example utility (LIGHT TAG) | r147 | MIT |
| `assets/lib/peerjs.min.js` | [PeerJS](https://peerjs.com/) | 1.5.4 | MIT |

The licence text for three.js and PeerJS is in each project's repository.

## Fonts

| Files | Font | Licence |
| --- | --- | --- |
| `assets/fonts/inter-400/700/800.woff2` | [Inter](https://rsms.me/inter/) by Rasmus Andersson | SIL Open Font License 1.1 |
| `assets/fonts/jetbrains-mono-500/700.woff2` | [JetBrains Mono](https://www.jetbrains.com/lp/mono/) | SIL Open Font License 1.1 |

The fonts are subset to Latin and served locally. The OFL allows this; keep the licence notice
if you redistribute the files.

## Models

| File | Source | Licence | Credit line |
| --- | --- | --- | --- |
| `assets/models/Soldier.glb` | [three.js examples](https://github.com/mrdoob/three.js/tree/r147/examples/models/gltf) | MIT repository. Character and clips made in Mixamo. | Soldier, three.js examples, via Mixamo |
| `assets/models/GlamVelvetSofa.glb` | [Khronos glTF-Sample-Models](https://github.com/KhronosGroup/glTF-Sample-Models) | **CC BY 4.0** — attribution required | GlamVelvetSofa, Khronos Group glTF Sample Models, CC BY 4.0 |
| `assets/models/Xbot.glb` | [three.js examples](https://github.com/mrdoob/three.js/tree/r147/examples/models/gltf) | MIT repository. Character and clips made in Mixamo. | Xbot, three.js examples, via Mixamo |

`Soldier.glb` and `Xbot.glb` are demo characters. Their mesh and idle / walk / run clips were
authored in [Mixamo](https://www.mixamo.com/) and are redistributed by the three.js project
under its MIT repository licence. They are not original characters. Replace them in
`assets/models/` if you need characters you own outright.

## Textures

All texture files come from [Poly Haven](https://polyhaven.com/) and are **CC0** (public
domain). Credit is given anyway.

| Files | Set | Size |
| --- | --- | --- |
| `assets/tex2/snow_02_diff_2k.jpg`, `_nor_gl_2k`, `_rough_2k` | Snow 02 | 2K |
| `assets/tex2/wood_planks_diff_2k.jpg`, `_nor_gl_2k`, `_rough_2k` | Wood Planks | 2K |
| `assets/tex/metal_plate_*` | Metal Plate | 1K |
| `assets/tex/painted_concrete_*` | Painted Concrete | 1K |
| `assets/tex/concrete_floor_worn_001_*` | Worn Concrete Floor | 1K |
| `assets/tex/concrete_wall_008_*` | Concrete Wall 008 | 1K |

## HDRI

| File | Source | Licence |
| --- | --- | --- |
| `assets/hdr/winter_field_2k.hdr` (Horn-Koppe Snow, 2K Radiance) | [Poly Haven](https://polyhaven.com/a/horn-koppe_snow) | CC0 |

## Original art

| File | Source | Licence |
| --- | --- | --- |
| `assets/ui/key-art.jpg` | Made for this project with an image generation model. No third-party art. | Original work, MIT with the game code |

The loader crest, snowflake sprite, candy cane texture, footprints and all weapon and cabin
geometry are drawn in code or in a canvas at run time.

## Design reference

[claude-game-skills](https://github.com/Xyloforge/claude-game-skills) by Xyloforge was used as
a design checklist for feedback, menu hierarchy, telegraphs and 3D budget. No files from that
repository are copied into this game.

## Sound

Every sound is generated at run time with the Web Audio API in `game.js`: filtered noise,
oscillator bodies and an arctic wind bed. No audio files are downloaded, so there is no
third-party audio licence.

## Where credits appear in the game

- The lobby footer links to the previous game and shows the build number.
- This file is linked from the repository README.
- LIGHT TAG shows its own credits line in its menu footer and post-game report.
- The root `CREDITS.md` lists every asset in the LIGHT TAG Godot remake (Poly Haven and
  Kenney CC0, Godot MIT, Orbitron and Rajdhani under the SIL OFL, and the Wayfair sofa
  under CC BY 4.0). The full Godot source is in `lighttag/godot-project/`.

## Reporting a credit problem

Open an issue on [TheCodersNook/1von](https://github.com/TheCodersNook/1von/issues) and it
will be fixed, or the file removed.
