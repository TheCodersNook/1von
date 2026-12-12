# LIGHT TAG — Godot 4.8 remake

The main game of this repository: a 1v1 first-person arena game in the browser,
built in Godot 4.8 and exported for the web.

Play: https://thecodersnook.github.io/1von/

No install. No account. The web export loads `index.pck` and `index.wasm` from
this folder.

## Controls

| Action | Key |
| --- | --- |
| Move | WASD |
| Look | Mouse |
| Jump | Space |
| Sprint | Shift |
| Fire | Left click |
| Aim | Right click |
| Reload | R |
| Pause and settings | Esc |

## Where things are

- `index.html`, `index.js`, `index.pck`, `index.wasm` — the web export served at
  the site root.
- `lighttag/godot-project/` — the full Godot source: `project.godot`, `scenes/`,
  `scripts/`, `assets/`, `export_presets.cfg` and `qa-log.md`. The main scene is
  `res://scenes/main.tscn`.
- `lighttag/` — a small redirect page, so the old address still opens the game.
- `northpole/` — North Pole Showdown, the earlier three.js winter shooter (build
  3.0). Still playable at https://thecodersnook.github.io/1von/northpole/
- `CREDITS.md` — every asset and licence for LIGHT TAG.

## Run it locally

The export is static files. Serve this folder, then open the site root:

```sh
python3 -m http.server 3000
```

The export is single-threaded, so it does not need COOP or COEP headers.

## Build the export from source

1. Install Godot 4.8 with the web export templates.
2. Open `lighttag/godot-project/project.godot`.
3. Use Project → Export → Web with `export_presets.cfg`, and write the files
   into this folder (the export preset already targets it).

Smoke test:

```sh
godot --headless --path lighttag/godot-project res://scenes/smoke_test.tscn
```

## Notes

- Solo play against the bot works now.
- Online 1v1 needs a signalling server: set `signalling_url` in the game's
  Settings screen before you create or join a match.
