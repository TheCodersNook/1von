# Game Brief: North Pole Showdown — Redux

## In your words

> "Use https://github.com/Donchitos/Claude-Code-Game-Studios to redo the entire game."

Earlier brief, kept as written:

> "Make the game open world and cast make it so I can slide and I have to reload weapons and stop make it so I can do parkour and there is a festive sniper themed weapon and make the entire map more fun to play. And 5.7x bigger."

> "Also make it sorta like a sand box like Gary's mod where I can do basically any physics things like moving objects or crates or wall jumping you know anything."

**Pitch:** A scoped, sliding, wall-jumping snowball duel across a huge arctic outpost where every crate can be thrown and every roof is a firing position.

**Genre:** First-person arena shooter with a physics sandbox.

**Controls:** WASD to move, Shift to sprint, Space to jump, C to crouch (C while sprinting to slide), R to reload, 1-4 for weapons, right click to aim or scope, E to grab a prop, left click to fire or throw, G for a grenade, Esc to pause. Touch controls on phones.

**Question:** Is the outpost still fun in minute ten, when the gunfight, the slide and the thrown crate all compete for attention?

**Hooks:** Slide + wall jump movement in a first-person shooter. A five-round festive sniper that rewards high ground. Crates, barrels and grenades that move and block shots.

**Intent:** *(inferred (strong))* no download, no account — open the link and play.

## Look and references
- Look: photoreal winter outpost. Blue-grey snow, warm lamp pools, red and green festive accents, heavy sky, falling snow. Real textures and sky lighting; every figure drawn from geometry, no flat icons in the world.
- References: Garry's Mod (props you can pick up and throw), Titanfall 2 (slide and wall run), Counter-Strike (scoped duels and recoil), Sea of Thieves (readable landmark silhouettes).
- View: 3D · Camera: first-person, 75° field of view, 22° when scoped.

## First minute
You spawn at the gate of a snowbound outpost. A marker points to the rival's cabin. You run, tap Shift and C, and slide down the slope past a stack of crates. You grab a crate with E and throw it at the rival's cover. You climb the lookout tower with a jump at the ledge, pull the sniper on 4, and the scope drops the field of view to 22°.

## Challenge
The rival bot closes distance within 20 seconds and pushes you off open ground. A clean rifle burst takes about a second of hits; the sniper takes two body hits but three seconds to reload. Losing a round costs the point, not the match: first to five.

## Core loop
- Move: slide, mantle and wall jump to reach high ground or break a line of sight.
- Fight: four weapons with magazines, reloads and recoil; scope for the long shot.
- Manipulate: grab, throw, and blast crates and barrels to change cover.
- Score: win rounds, return to the lobby, pick a different loadout route.

## Goal & fail state
Win a round by dropping the rival, or lose it by taking 100 damage. First to 5 round wins takes the match. A session feels complete when a match ends and the score reads 5.

## Features
- [x] Open outpost, 95 m radius, with nine named zones and clear landmarks
- [x] Slide, wall jump, mantle and jump pads
- [x] Four weapons with magazines, reloads, recoil and a 22° scope
- [x] Grab, throw, and grenade-blast crates and barrels; props block shots
- [x] Rival bot that pushes, takes cover and uses the sniper
- [x] HUD: health, ammo, stance, grab hint, hitmarker, damage numbers
- [x] Menu, settings, results, touch controls
- [x] Friend matches over peer-to-peer

## Your systems
- Movement · in the slice
- Combat · in the slice
- Physics sandbox · in the slice
- Rival AI · in the slice
- Online duels · thin stand-in

## Keep
- The festive arsenal names and the warm/cold palette *(you said)*
- Open world, slide, reload, parkour, sniper, sandbox props *(you said)*

## Avoid
- No downloads, no installs, no account.
- No runtime CDN: every library and asset comes from this repository.
- No emoji art in the world.

## Out of scope
- More than two players in one match.
- A save system, progression, unlocks or a shop.
- Split screen or gamepad support.

## Build order
1. World, movement and the rifle duel. Prove the slide and the long sightline are fun.
2. Sniper, reloads and the scope.
3. Physics sandbox: grab, throw, prop blocking, grenades.
4. Rival AI and round flow.
5. Menu, settings, mobile controls, friend matches.
6. Polish: lighting, snow, audio, damage feedback.

---

**Kill condition:** if the outpost stops being readable at 95 m, cut the radius back to 60 m.
**Platform:** desktop and phone browsers, WebGL, self-hosted static site.
**Session length:** 4-8 minutes per match.
**Games you love / don't:** love Garry's Mod (throwing things), Titanfall 2 (movement); don't love slow military sims.
