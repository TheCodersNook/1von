/* Loose props: fall, roll, stack badly, and hit hard when thrown.
   They are also cover, because a shot asks the raycast about them first. */

import { CONFIG } from '../core/config.js';
import { view } from '../core/scene.js';
import { world } from '../world/world.js';
import { propBounds } from '../combat/raycast.js';
import { spawnBurst, shockRing } from '../fx/fx.js';

export const grab = { prop: null, cooldown: 0, hintProp: null };

export function updateProps(dt) {
  for (const p of world.props) {
    if (p.held) { holdProp(p, dt); continue; }

    if (Math.abs(p.vx) + Math.abs(p.vy) + Math.abs(p.vz) > 0.01) {
      p.vy -= 22 * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;

      const b = propBounds(p);
      const half = (b.maxY - b.minY) / 2;

      // Ground and box tops
      if (p.y - half < 0) {
        p.y = half;
        p.vy = Math.abs(p.vy) * 0.32;
        p.vx *= 0.72; p.vz *= 0.72;
        if (Math.abs(p.vy) < 0.4) p.vy = 0;
      }
      for (const c of world.colliders) {
        if (p.x < c.minX - half || p.x > c.maxX + half || p.z < c.minZ - half || p.z > c.maxZ + half) continue;
        if (p.y - half < c.maxY && p.y + half > c.minY) {
          if (p.y > c.maxY - 0.4 && p.vy <= 0) {
            p.y = c.maxY + half;
            p.vy = 0;
            p.vx *= 0.8; p.vz *= 0.8;
          } else if (p.y < c.maxY && p.y > c.minY + 0.2) {
            // Push out sideways, cheapest axis first
            const dx = Math.min(Math.abs(p.x - c.minX), Math.abs(p.x - c.maxX));
            const dz = Math.min(Math.abs(p.z - c.minZ), Math.abs(p.z - c.maxZ));
            if (dx < dz) {
              p.x = p.x < (c.minX + c.maxX) / 2 ? c.minX - half : c.maxX + half;
              p.vx *= -0.4;
            } else {
              p.z = p.z < (c.minZ + c.maxZ) / 2 ? c.minZ - half : c.maxZ + half;
              p.vz *= -0.4;
            }
          }
        }
      }

      if (Math.hypot(p.x, p.z) > world.radius) {
        p.x *= 0.98; p.z *= 0.98;
        p.vx *= -0.3; p.vz *= -0.3;
      }

      p.vx *= 1 - 0.9 * dt;
      p.vz *= 1 - 0.9 * dt;
    }

    p.mesh.position.set(p.x, p.y, p.z);
    if (p.kind === 'crate') {
      p.mesh.rotation.y += (p.vx + p.vz) * dt * 0.35;
    }
  }

  // Cheap prop separation so a thrown crate does not sink into a stack.
  for (let i = 0; i < world.props.length; i++) {
    const a = world.props[i];
    if (a.held) continue;
    for (let j = i + 1; j < world.props.length; j++) {
      const b = world.props[j];
      if (b.held) continue;
      const dx = b.x - a.x, dz = b.z - a.z;
      const d = Math.hypot(dx, dz);
      const minD = (a.size + b.size) * 0.5;
      if (d > 0.0001 && d < minD) {
        const push = (minD - d) / 2;
        a.x -= (dx / d) * push; a.z -= (dz / d) * push;
        b.x += (dx / d) * push; b.z += (dz / d) * push;
      }
    }
  }
}

function holdProp(p, dt) {
  const target = grabTarget();
  p.x += (target.x - p.x) * Math.min(1, dt * 16);
  p.y += (target.y - p.y) * Math.min(1, dt * 16);
  p.z += (target.z - p.z) * Math.min(1, dt * 16);
  p.vx = p.vy = p.vz = 0;
  p.mesh.position.set(p.x, p.y, p.z);
  p.mesh.rotation.y += dt * 0.7;
}

export function grabTarget() {
  const camera = view.camera;
  if (!camera) return { x: 0, y: 1, z: 0 };
  const dir = new THREE.Vector3(0, 0, -1).applyQuaternion(camera.quaternion);
  return {
    x: camera.position.x + dir.x * CONFIG.sandbox.holdDistance,
    y: camera.position.y + dir.y * CONFIG.sandbox.holdDistance - 0.15,
    z: camera.position.z + dir.z * CONFIG.sandbox.holdDistance
  };
}

export function findGrabCandidate(cameraPos, dir) {
  let best = null;
  for (const p of world.props) {
    if (p.held) continue;
    const dx = p.x - cameraPos.x, dy = p.y - cameraPos.y, dz = p.z - cameraPos.z;
    const dist = Math.hypot(dx, dy, dz);
    if (dist > CONFIG.sandbox.grabRange) continue;
    const dot = (dx * dir.x + dy * dir.y + dz * dir.z) / (dist || 1);
    if (dot < 0.55) continue;
    if (!best || dist < best.dist) best = { prop: p, dist };
  }
  return best;
}

export function toggleGrab(cameraPos, dir) {
  if (grab.prop) {
    throwProp(dir);
    return null;
  }
  const found = findGrabCandidate(cameraPos, dir);
  if (!found) return null;
  grab.prop = found.prop;
  grab.prop.held = true;
  grab.prop.vx = grab.prop.vy = grab.prop.vz = 0;
  return grab.prop;
}

export function throwProp(dir) {
  const p = grab.prop;
  if (!p) return;
  p.held = false;
  grab.prop = null;
  const speed = CONFIG.sandbox.throwSpeed;
  p.vx = dir.x * speed;
  p.vy = dir.y * speed + 2.2;
  p.vz = dir.z * speed;
}

export function hitProp(p, dir, damage) {
  const k = damage * 0.12;
  p.vx += dir.x * k;
  p.vy += dir.y * k + 0.6;
  p.vz += dir.z * k;
  spawnBurst({ x: p.x, y: p.y, z: p.z }, 0xffe6b8, 6, 2.6, 1);
}

export function explode(pos, onDamage, radius, maxDamage, minDamage) {
  const r = radius || 7;
  shockRing(pos, r, 0xfff0c8);
  spawnBurst(pos, 0xffc46b, 46, 9, 2.2);
  spawnBurst(pos, 0xffffff, 22, 5, 1.4);

  for (const p of world.props) {
    const dx = p.x - pos.x, dy = p.y - pos.y, dz = p.z - pos.z;
    const d = Math.hypot(dx, dy, dz);
    if (d > r) continue;
    const falloff = 1 - d / r;
    const k = 16 * falloff;
    p.held = false;
    p.vx += (dx / (d || 1)) * k;
    p.vy += (dy / (d || 1)) * k + 6 * falloff;
    p.vz += (dz / (d || 1)) * k;
  }

  if (onDamage) {
    const dmg = maxDamage - (maxDamage - minDamage) * 0.0;
    onDamage(pos, r, dmg, minDamage);
  }
}
