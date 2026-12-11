# GDD: World

## Purpose
A 95 m outpost where every zone is visible from the centre and every zone gives
a different kind of fight.

## Zones
- Gate and village: spawn, four cabins, the central tree, lamps, signposts.
- Lodge: the long cabin at the north of the village.
- Frozen lake: open ground, low grip, ice blocks, a fishing hut.
- Snow maze: 15 walls, a raised platform in the middle.
- Lookout tower: 9.4 m deck, ladder steps, a jump pad at the west face.
- Container yard: six containers, two stacked, walkable tops.
- Forest: four clusters plus a ring of pines inside the fence.
- Snow mounds: twelve low domes, each a firing step.
- Jump-pad ring: six pads that link the zones.

## Rules
- The fence at 95 m is solid. The player cannot leave.
- Every solid thing is an axis-aligned box collider.
- Every roof, container top and mound top can be stood on.
- Trees have trunk colliders, so they stop a body but not a bullet at head
  height.
- The ground rises outside the fence to hide the edge of the world.

## Failure
If a landmark cannot be named from the centre, it is too small or too far.

## Values
`data/config.json` → `world`; `src/world/world.js`.
