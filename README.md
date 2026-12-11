# North Pole Showdown — build 3.0

A first-person winter shooter in the browser. One open outpost, four festive
weapons, a scoped sniper, slide and wall-jump movement, and crates you can pick
up and throw.

Play: https://thecodersnook.github.io/1von/

No install. No account. Every library and asset is served from this repository.

## What is new in 3.0

Build 3.0 is a full rewrite of the game code on the Claude Code Game Studios
pipeline (https://github.com/Donchitos/Claude-Code-Game-Studios). The design
work is in `design/`, the tuning values are in `data/config.json`, and the game
is split into small modules under `src/`.

- `src/core/` — renderer, sky, lights, materials, snowfall, input, config
- `src/world/` — the outpost: ground, fence, cabins, tower, maze, lake, forest, pads, props
- `src/player/` — movement, slide, wall jump, mantle, camera
- `src/combat/` — arsenal, viewmodels, reloads, scope, grenades, raycast
- `src/physics/` — loose props, grab and throw, explosions
- `src/ai/` — the rival
- `src/ui/` — HUD and menu
- `src/net/` — friend matches over PeerJS
- `src/audio/` — synthesised sound, no audio files
- `src/fx/` — tracers, puffs, snow spray, damage numbers

## Controls

| Action | Key |
| --- | --- |
| Move | WASD or arrows |
| Sprint | Shift |
| Jump | Space |
| Crouch | C |
| Slide | Sprint, then C |
| Wall jump | Jump into a wall, then Space |
| Mantle | Jump at a low ledge |
| Fire / aim | Left click / right click |
| Reload | R |
| Weapons | 1, 2, 3, 4 or the mouse wheel |
| Grab a crate or barrel | E |
| Throw what you hold | Left click |
| Grenade | G |
| Frost nova (Mages mode) | Q |
| Pause and settings | Esc |

On a phone, use the stick on the left, drag on the right to look, and the
buttons for fire, aim, jump, crouch, grenade and spell.

## The outpost

95 m radius, nine named zones: the gate and village, the lodge, the frozen lake,
the snow maze, the lookout tower, the container yard, the forest, the snow
mounds, and the jump-pad ring. Every cabin roof, container top and mound is
walkable.

## Rules

- First to 5 round wins takes the match.
- A round ends when one fighter reaches 0 health.
- Weapons have magazines. You always have reserve rounds, so a reload is a
  pause, not a loss.
- Crates and barrels block shots. Grenades and thrown props move them.

## Run it locally

The game is static files. Serve the folder, then open `index.html`:

```sh
python3 -m http.server 3000
```

## Checks

`docs/verification.md` lists what was tested and how. The page exposes
`window.__NPS` for scripted checks: `__NPS.state()`, `__NPS.start('solo')`,
`__NPS.fire()`, `__NPS.reload()`, `__NPS.grabIt()`, `__NPS.throwIt()`.

## Credits

See `CREDITS.md`. Textures, sky and models come from Poly Haven and
three.js examples under their own licences.
