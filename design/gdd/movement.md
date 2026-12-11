# GDD: Movement

## Purpose
Make the outpost feel like a place you can cross quickly and climb, not a flat
shooting gallery.

## Rules
- Walk 5.4 m/s, sprint 8.6 m/s, crouch 2.6 m/s.
- Gravity 24 m/s². Jump 7.6 m/s. Air control is weaker than ground control.
- Slide: sprint plus C. 0.95 s at 12.6 m/s, camera drops to 0.95 m, small roll.
  Cooldown 0.55 s. The slide keeps its momentum and steers a little.
- Wall jump: after touching a wall in the air, Space pushes away at 6.4 m/s and
  up at 7.1 m/s. Cooldown 0.25 s.
- Mantle: a wall in front whose top is 0.5 m to 2.8 m above the feet takes the
  jump. The body moves onto the top in 0.4 s.
- Jump pads throw the player up at 13.5 to 17 m/s.
- The frozen lake has 22% of normal ground grip.

## Feel
The camera bobs with steps, rolls in a slide, and dips when crouched. Footprints
stay in the snow for six seconds.

## Failure
If the player can cross the map in under 20 seconds, the radius is too small.
If a ledge under 2.8 m cannot be climbed, the mantle is too strict.

## Values
`data/config.json` → `move`, `body`, `slide`, `parkour`.
