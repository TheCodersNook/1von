# GDD: Physics sandbox

## Purpose
Let the player change the fight with their hands: pick up cover, throw it, and
blast a stack apart.

## Rules
- E grabs the nearest crate or barrel within 3.6 m and 55° of the view centre.
- A held prop floats 1.9 m in front of the camera and follows it.
- Left click throws it at 16 m/s plus 2.2 m/s upward. Throwing never fires the
  gun.
- Props fall, bounce, roll, stack and push each other apart.
- Props block bullets and sniper rays. A ray reports the prop before the wall.
- Grenade blasts push props outward with a falloff over 7 m.
- Props return to their start position at the start of each round.

## Failure
If a thrown crate cannot break a line of sight, the prop is too small. If a
player can hide a prop inside a wall, the separation step is too weak.

## Values
`data/config.json` → `sandbox`; `src/physics/props.js`.
