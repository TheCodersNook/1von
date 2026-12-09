# CREDITS

LIGHT TAG — Orbital Arena Protocol, build 1.3.

The game code (`index.html`, `styles.css`, `game.js`) is MIT licensed. See [LICENSE](LICENSE).

Every third-party file ships under its own licence. The table below is the full list.

## Libraries

| File in this repo | Library | Version | Licence |
| --- | --- | --- | --- |
| `assets/lib/three.min.js` | [three.js](https://threejs.org/) | r147 (0.147.0) | MIT |
| `assets/lib/GLTFLoader.js` | three.js example loader | r147 | MIT |
| `assets/lib/RoomEnvironment.js` | three.js example environment | r147 | MIT |
| `assets/lib/SkeletonUtils.js` | three.js example utility | r147 | MIT |
| `assets/lib/peerjs.min.js` | [PeerJS](https://peerjs.com/) | 1.5.4 | MIT |

The licence text for three.js and PeerJS is in each project's repository. Keep it
if you copy these files into another project.

## Models

| File | Source | Licence | Credit line |
| --- | --- | --- | --- |
| `assets/models/GlamVelvetSofa.glb` | [Khronos glTF-Sample-Models](https://github.com/KhronosGroup/glTF-Sample-Models) | **CC BY 4.0** — attribution required | GlamVelvetSofa, Khronos Group glTF Sample Models, CC BY 4.0 |
| `assets/models/Soldier.glb` | [three.js examples](https://github.com/mrdoob/three.js/tree/r147/examples/models/gltf) | MIT repository. The character mesh and animation were made in Mixamo. | Soldier, three.js examples, via Mixamo |
| `assets/models/Xbot.glb` | [three.js examples](https://github.com/mrdoob/three.js/tree/r147/examples/models/gltf) | MIT repository. The character mesh and animation were made in Mixamo. | Xbot, three.js examples, via Mixamo |

### About the two characters

`Soldier.glb` and `Xbot.glb` are the three.js demo characters. The mesh and the
idle / walk / run clips were authored in [Mixamo](https://www.mixamo.com/). Mixamo
grants free use of characters and animations to Mixamo account holders under the
terms shown at sign-in; the clips were then re-distributed by the three.js project
under its MIT repository licence.

These are **not** original characters. They are the same models that appear in
three.js tutorials. If you need characters you own outright, replace them in
`assets/models/` and update the character table above.

## Textures

All 15 texture files in `assets/tex/` come from [Poly Haven](https://polyhaven.com/)
and are **CC0** (public domain, no attribution needed). Credit is given anyway.

| Set | Files used |
| --- | --- |
| `concrete_wall_008` | diffuse, roughness, normal (1K) |
| `concrete_floor_worn_001` | diffuse, roughness, normal (1K) |
| `metal_plate` | diffuse, roughness, normal (1K) |
| `wood_planks` | diffuse, roughness (1K) |
| `painted_concrete` | diffuse, roughness (1K) |

## Sound

Every sound is generated at run time with the Web Audio API in `game.js`
(oscillators and filtered noise). No audio files are downloaded, so there is no
third-party audio licence.

## Where credits appear in the game

- Menu footer.
- Post-game report.
- This file, and the game menu links to it from the footer text.

## Reporting a credit problem

If a file in this repository is credited wrongly, open an issue on
[TheCodersNook/1von](https://github.com/TheCodersNook/1von/issues) and it will be
fixed or the file removed.
