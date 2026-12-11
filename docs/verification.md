# Verification — build 3.0

Checks were run in a headless Chromium tab against the local server, with the
page loaded at `?low=1` (no shadows) so the software renderer could keep up.
The frame rate there is about one frame per second, so every check waits for a
frame before it reads state.

## Boot

- Page loads with no console errors and no unhandled rejections.
- `window.__NPS.state()` reports `ready: true`.
- World: radius 95, 267 colliders, 25 loose props, 7 jump pads.

## Movement

- Slide: sprint plus C sets `slide: true`.
- Jump: Space raises the player from y 0 to y 0.58.
- Mantle: jumping at a 1.1 m platform lifts the player onto it (y 1.02, grounded, inside the platform footprint).
- Jump pad: standing on a pad lifts the player (y 0.79, airborne).

## Combat

- Sniper (slot 4) hit on the rival: 100 → 0 health and round score 1. A body hit does 95, so a clean kill is two body hits or one head hit (1.6×).
- Reload: 3 rounds → `reloading: true` → 5 rounds after 3 s.
- Firing consumes one round per shot.

## Sandbox

- Grab: E on a crate sets `held: "crate"`.
- Throw: left click clears `held` and leaves the magazine unchanged (5).
- Prop blocking: a ray at a crate returns `kind: "prop"` at 2.35 m; the same ray
  above the crate hits nothing.

## World integrity

- Fence: teleporting to 96 m from the centre is pushed back to 94.3 m, and
  outward speed is removed. The fence line is solid.
- Rotated cabins: the cabin at (-70, -20) is snapped to a quarter turn, so its
  collider matches its walls. Standing inside it is pushed out to x -65.91.

## Layout

- Ammo panel sits at the right edge (x 550, right 646 of a 656 px viewport).
- Short viewports: at 656 × 336 the panel moves under the score card and ends
  34 px above the weapon row. A real 390 × 844 phone was not available; the
  cloud browser reports 195 CSS px wide, which is not a phone layout.
- Scope overlay covers the screen, hides the HUD, and the field of view narrows.

## Not checked

- Two real players in a friend match. The host and guest code paths are written
  and the lobby is wired, but no two-peer run was made.
- Wall jump in a live jump. The wall detection and the mantle share the same
  probe, and the mantle was checked.
- Audio. The synthesiser starts on the first click; no listening test was made.
- Phone layout on a real phone. It was checked at a 656 px wide viewport only.
