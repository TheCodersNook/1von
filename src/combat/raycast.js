/* One ray, three kinds of target: the map, a loose prop, or a body.
   Boxes use the slab test so a shot through a window frame is honest. */

import { world } from '../world/world.js';

const EPS = 1e-4;

function rayBox(ox, oy, oz, dx, dy, dz, minX, minY, minZ, maxX, maxY, maxZ, maxDist) {
  let tmin = 0, tmax = maxDist;
  const axes = [
    [ox, dx, minX, maxX],
    [oy, dy, minY, maxY],
    [oz, dz, minZ, maxZ]
  ];
  for (const [o, d, lo, hi] of axes) {
    if (Math.abs(d) < EPS) {
      if (o < lo || o > hi) return null;
      continue;
    }
    let t1 = (lo - o) / d;
    let t2 = (hi - o) / d;
    if (t1 > t2) { const tmp = t1; t1 = t2; t2 = tmp; }
    if (t1 > tmin) tmin = t1;
    if (t2 < tmax) tmax = t2;
    if (tmin > tmax) return null;
  }
  return tmin;
}

export function propBounds(p) {
  const s = p.size;
  if (p.kind === 'barrel') {
    return { minX: p.x - 0.5, maxX: p.x + 0.5, minY: p.y - 0.6, maxY: p.y + 0.6, minZ: p.z - 0.5, maxZ: p.z + 0.5 };
  }
  return { minX: p.x - s / 2, maxX: p.x + s / 2, minY: p.y - s / 2, maxY: p.y + s / 2, minZ: p.z - s / 2, maxZ: p.z + s / 2 };
}

export function raycast(origin, dir, maxDist, bodies) {
  let best = null;

  for (const c of world.colliders) {
    const t = rayBox(origin.x, origin.y, origin.z, dir.x, dir.y, dir.z,
      c.minX, c.minY, c.minZ, c.maxX, c.maxY, c.maxZ, maxDist);
    if (t !== null && (!best || t < best.dist)) {
      best = { kind: 'world', dist: t, collider: c };
    }
  }

  for (const p of world.props) {
    if (p.held) continue;
    const b = propBounds(p);
    const t = rayBox(origin.x, origin.y, origin.z, dir.x, dir.y, dir.z,
      b.minX, b.minY, b.minZ, b.maxX, b.maxY, b.maxZ, maxDist);
    if (t !== null && (!best || t < best.dist)) {
      best = { kind: 'prop', dist: t, prop: p };
    }
  }

  (bodies || []).forEach((body) => {
    if (!body || !body.alive) return;
    const b = body.bounds ? body.bounds() : {
      minX: body.x - 0.36, maxX: body.x + 0.36,
      minY: body.y, maxY: body.y + 1.8,
      minZ: body.z - 0.36, maxZ: body.z + 0.36
    };
    const t = rayBox(origin.x, origin.y, origin.z, dir.x, dir.y, dir.z,
      b.minX, b.minY, b.minZ, b.maxX, b.maxY, b.maxZ, maxDist);
    if (t !== null && (!best || t < best.dist)) {
      best = { kind: 'body', dist: t, body, part: b.part || 'body', crit: origin.y + dir.y * t > b.minY + (b.maxY - b.minY) * 0.78 };
    }
  });

  if (!best) return null;
  best.point = {
    x: origin.x + dir.x * best.dist,
    y: origin.y + dir.y * best.dist,
    z: origin.z + dir.z * best.dist
  };
  return best;
}

export function lineOfSight(from, to) {
  const dx = to.x - from.x, dy = to.y - from.y, dz = to.z - from.z;
  const dist = Math.hypot(dx, dy, dz);
  if (dist < 0.01) return true;
  const dir = { x: dx / dist, y: dy / dist, z: dz / dist };
  const hit = raycast(from, dir, dist - 0.3, null);
  return !hit;
}
