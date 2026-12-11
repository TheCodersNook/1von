# GDD: Combat

## Purpose
Four weapons that each answer a different distance, and a reload that makes the
player move instead of holding a line.

## Rules
- Every weapon kills in about one second of clean hits.
- Daggers: 50 damage, 0.34 s cycle, 3.2 m reach.
- Pistol: 30 damage, 0.27 s cycle, 12-round magazine, 1.4 s reload.
- Rifle: 12 damage, 0.096 s cycle, 30-round magazine, 2.1 s reload.
- Sniper: 95 damage, 1.35 s cycle, 5-round magazine, 3 s reload, 22° scope.
- Head hits do 1.6× damage.
- Reserve ammunition is unlimited. An empty magazine reloads itself.
- Recoil pushes the camera up; movement widens the spread.
- Grenades: 2 per life, 1.5 s fuse, 7 m radius, 80 damage at the centre.

## Failure
If a weapon has no reason to be picked, cut it or move its range. If a fight
ends in under 0.4 s at close range, the damage is too high.

## Values
`data/config.json` → `ammo`, `look`; `src/combat/weapons.js` → `ARSENAL`.
