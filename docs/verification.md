# Verification — build 3.0

Checks were run in a headless Chromium tab against the local server, with the
page loaded at `?low=1` (no shadows) so the software renderer could keep up.
The frame rate there is about one frame per second, so every check waits for a
frame before it reads state.

## Boot

- Page loads with no console errors and no unhandled rejections.
- `window.__NPS.state()` reports `ready: true`.
- World: radius 95, 272 colliders, 25 loose props, 7 jump pads.

## Movement

- Slide: sprint plus C sets `slide: true`.
- Jump: Space raises the player from y 0 to y 0.58.
- Mantle: jumping at a 1.1 m platform lifts the player onto it (y 1.02, grounded).
- Jump pad: standing on a pad lifts the player (y 0.79, airborne).

## Combat

- Sniper (slot 4) hit on the rival: 100 → 0 health, round score 1.
- Reload: 3 rounds → `reloading: true` → 5 rounds after 3 s.
- Firing consumes one round per shot.

## Sandbox

- Grab: E on a crate sets `held: "crate"`.
- Throw: left click clears `held` and leaves the magazine unchanged (5).
- Prop blocking: a ray at a crate returns `kind: "prop"` at 2.35 m; the same ray
  above the crate hits nothing.

## Layout

- Ammo panel sits at the right edge (x 550, right 646 of a 656 px viewport) and
  no longer covers the weapon row.
- Scope overlay covers the screen, hides the HUD, and the field of view narrows.

## Not checked

- Two real players in a friend match. The host and guest code paths are written
  and the lobby is wired, but no two-peer run was made.
- Wall jump in a live jump. The wall detection and the mantle share the same
  probe, and the mantle was checked.
- Audio. The synthesiser starts on the first click; no listening test was made.
- Phone layout on a real phone. It was checked at a 656 px wide viewport only.
