/* The rival: a festive soldier who hunts the high ground, strafes in a fight,
   reloads honestly, and backs off when the sniper is the better answer. */

import { CONFIG } from '../core/config.js';
import { view } from '../core/scene.js';
import { world } from '../world/world.js';
import { raycast, lineOfSight } from '../combat/raycast.js';
import { spawnBurst } from '../fx/fx.js';

export const rival = {
  x: 0, y: 0, z: -16, yaw: 0,
  hp: 100, alive: true,
  cooldown: 0, reload: 0, ammo: 30,
  state: 'hunt', stateT: 0,
  strafeDir: 1, aimYaw: 0, aimPitch: 0,
  flash: 0, grenadeCd: 6, speed: 3.6,
  group: null, model: null, gun: null, deadT: 0
};

export function buildRival() {
  const M = view.mats;
  const g = new THREE.Group();
  const coat = new THREE.MeshStandardMaterial({ color: 0x9b2f2a, roughness: 0.8 });
  const trim = new THREE.MeshStandardMaterial({ color: 0xf2f5f8, roughness: 0.85 });
  const skin = new THREE.MeshStandardMaterial({ color: 0xe0b39a, roughness: 0.8 });
  const boot = new THREE.MeshStandardMaterial({ color: 0x2a2f36, roughness: 0.9 });

  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.32, 0.5, 4, 10), coat);
  torso.position.y = 1.15;
  torso.castShadow = true;
  g.add(torso);

  const belt = new THREE.Mesh(new THREE.CylinderGeometry(0.33, 0.33, 0.1, 12), trim);
  belt.position.y = 0.86;
  g.add(belt);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.22, 14, 12), skin);
  head.position.y = 1.63;
  head.castShadow = true;
  g.add(head);

  const beard = new THREE.Mesh(new THREE.ConeGeometry(0.2, 0.3, 8), trim);
  beard.position.set(0, 1.48, 0.1);
  beard.rotation.x = Math.PI;
  g.add(beard);

  const hat = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.42, 10), coat);
  hat.position.set(0, 1.86, 0);
  hat.castShadow = true;
  g.add(hat);
  const bobble = new THREE.Mesh(new THREE.SphereGeometry(0.07, 8, 6), trim);
  bobble.position.set(0, 2.08, 0);
  g.add(bobble);
  const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.26, 0.06, 12), trim);
  brim.position.y = 1.74;
  g.add(brim);

  for (const s of [-1, 1]) {
    const leg = new THREE.Mesh(new THREE.CapsuleGeometry(0.11, 0.55, 3, 8), boot);
    leg.position.set(s * 0.14, 0.45, 0);
    g.add(leg);
    const arm = new THREE.Mesh(new THREE.CapsuleGeometry(0.09, 0.42, 3, 8), coat);
    arm.position.set(s * 0.38, 1.2, 0.02);
    arm.rotation.z = s * 0.16;
    g.add(arm);
  }

  const gun = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.1, 0.7), M.dark);
  gun.position.set(0.2, 1.2, -0.36);
  g.add(gun);
  const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.5, 6), M.metal);
  barrel.rotation.x = Math.PI / 2;
  barrel.position.set(0.2, 1.24, -0.7);
  g.add(barrel);

  view.scene.add(g);
  rival.group = g;
  rival.gun = gun;
  return rival;
}

export function resetRival(spawn) {
  rival.x = spawn.x; rival.y = spawn.y; rival.z = spawn.z;
  rival.yaw = spawn.yaw;
  rival.hp = 100;
  rival.alive = true;
  rival.state = 'hunt';
  rival.stateT = 0;
  rival.ammo = 30;
  rival.reload = 0;
  rival.cooldown = 1;
  rival.deadT = 0;
  if (rival.group) {
    rival.group.visible = true;
    rival.group.rotation.set(0, 0, 0);
    rival.group.scale.setScalar(1);
  }
}

function blockedAt(x, z) {
  const r = 0.42;
  for (const c of world.colliders) {
    if (c.maxY < 0.5) continue;
    if (x + r > c.minX && x - r < c.maxX && z + r > c.minZ && z - r < c.maxZ && c.maxY > 0.6) return true;
  }
  return false;
}

function tryMove(nx, nz) {
  if (!blockedAt(nx, rival.z)) rival.x = nx;
  if (!blockedAt(rival.x, nz)) rival.z = nz;
  const d = Math.hypot(rival.x, rival.z);
  if (d > world.radius - 2) {
    rival.x *= (world.radius - 2) / d;
    rival.z *= (world.radius - 2) / d;
  }
}

export function damageRival(amount, point) {
  if (!rival.alive) return 0;
  const before = rival.hp;
  rival.hp = Math.max(0, rival.hp - amount);
  rival.flash = 1;
  if (rival.hp <= 0) rival.alive = false;
  if (point) spawnBurst(point, 0xff7b7b, 8, 2.6, 1);
  return before - rival.hp;
}

export function updateRival(dt, player, ctx) {
  if (!rival.group) return;
  if (!rival.alive) {
    rival.deadT += dt;
    rival.group.rotation.z = Math.min(1.45, rival.deadT * 2.2);
    rival.group.position.y = Math.max(-0.5, -rival.deadT * 0.4);
    rival.group.position.x = rival.x;
    rival.group.position.z = rival.z;
    return;
  }

  rival.cooldown = Math.max(0, rival.cooldown - dt);
  rival.grenadeCd = Math.max(0, rival.grenadeCd - dt);
  rival.flash = Math.max(0, rival.flash - dt * 3);
  rival.stateT += dt;

  const dx = player.x - rival.x;
  const dz = player.z - rival.z;
  const dist = Math.hypot(dx, dz);
  const eye = { x: player.x, y: player.y + CONFIG.body.eyeHeight, z: player.z };
  const from = { x: rival.x, y: 1.5, z: rival.z };
  const sight = lineOfSight(from, eye);

  // Choose a stance
  if (!sight) {
    rival.state = 'flank';
  } else if (dist > 34 && rival.state !== 'snipe') {
    rival.state = 'snipe';
    rival.stateT = 0;
  } else if (dist < 9 && rival.state !== 'close') {
    rival.state = 'close';
    rival.stateT = 0;
  } else if (dist > 34) {
    rival.state = 'snipe';
  } else if (rival.state === 'hunt' && sight) {
    rival.state = 'hold';
    rival.stateT = 0;
  }

  // Move
  let moveAngle;
  if (rival.state === 'hunt' || rival.state === 'flank') {
    moveAngle = Math.atan2(dx, dz);
    const nx = rival.x + Math.sin(moveAngle) * rival.speed * dt;
    const nz = rival.z + Math.cos(moveAngle) * rival.speed * dt;
    tryMove(nx, nz);
    // Slide around a corner when the straight line is blocked
    if (blockedAt(rival.x + Math.sin(moveAngle) * 0.9, rival.z + Math.cos(moveAngle) * 0.9)) {
      const side = rival.strafeDir;
      const alt = moveAngle + (Math.PI / 2) * side;
      tryMove(rival.x + Math.sin(alt) * rival.speed * dt, rival.z + Math.cos(alt) * rival.speed * dt);
      if (rival.stateT > 1.2) { rival.strafeDir *= -1; rival.stateT = 0; }
    }
  } else if (rival.state === 'hold' || rival.state === 'close') {
    const side = rival.stateT % 3.2 < 1.6 ? 1 : -1;
    const perp = Math.atan2(dx, dz) + (Math.PI / 2) * side;
    tryMove(rival.x + Math.sin(perp) * rival.speed * 0.55 * dt, rival.z + Math.cos(perp) * rival.speed * 0.55 * dt);
    // Close distance when very far, back off when very near
    if (dist > 22) tryMove(rival.x + Math.sin(Math.atan2(dx, dz)) * rival.speed * 0.7 * dt, rival.z + Math.cos(Math.atan2(dx, dz)) * rival.speed * 0.7 * dt);
    if (dist < 4.5) tryMove(rival.x - Math.sin(Math.atan2(dx, dz)) * rival.speed * 0.6 * dt, rival.z - Math.cos(Math.atan2(dx, dz)) * rival.speed * 0.6 * dt);
  } else if (rival.state === 'snipe') {
    if (dist < 26) rival.state = 'hold';
  }

  // Reload
  if (rival.ammo <= 0 && rival.reload <= 0) rival.reload = 2.4;
  if (rival.reload > 0) {
    rival.reload -= dt;
    if (rival.reload <= 0) rival.ammo = 30;
  }

  // Aim and fire
  rival.yaw = Math.atan2(dx, dz);
  const pitch = Math.atan2(eye.y - 1.45, Math.max(0.2, dist));
  rival.aimYaw += (rival.yaw - rival.aimYaw) * Math.min(1, dt * 6);
  rival.aimPitch += (pitch - rival.aimPitch) * Math.min(1, dt * 6);

  if (sight && rival.reload <= 0 && rival.ammo > 0 && rival.cooldown <= 0 && dist < 70) {
    shoot(dist, eye, ctx);
  }

  // Grenade on a cooldown when the player is behind cover
  if (!sight && dist < 26 && rival.grenadeCd <= 0 && ctx.throwRivalGrenade) {
    ctx.throwRivalGrenade(from, { x: dx / dist, y: 0.32, z: dz / dist });
    rival.grenadeCd = 8;
  }

  rival.group.position.set(rival.x, 0, rival.z);
  rival.group.rotation.y = rival.aimYaw;
  rival.gun.rotation.x = -rival.aimPitch * 0.7;

  // Muzzle light flash on the model when hit
  rival.group.scale.setScalar(1 + rival.flash * 0.03);
}

function shoot(dist, eye, ctx) {
  const accuracy = 0.055 + Math.min(0.09, dist * 0.0016);
  rival.cooldown = 0.52 + Math.random() * 0.5;
  rival.ammo--;
  const dir = new THREE.Vector3(
    eye.x - rival.x + (Math.random() - 0.5) * dist * accuracy,
    eye.y - 1.45 + (Math.random() - 0.5) * dist * accuracy * 0.6,
    eye.z - rival.z + (Math.random() - 0.5) * dist * accuracy
  ).normalize();

  const origin = { x: rival.x + dir.x * 0.5, y: 1.45, z: rival.z + dir.z * 0.5 };
  const hit = raycast(origin, { x: dir.x, y: dir.y, z: dir.z }, 120, [{ x: eye.x, y: eye.y - 0.7, z: eye.z, alive: true, part: 'player' }]);
  const end = hit ? hit.point : { x: origin.x + dir.x * 90, y: origin.y + dir.y * 90, z: origin.z + dir.z * 90 };
  ctx.onRivalShot(origin, end);
  if (hit && hit.kind === 'body') {
    ctx.onPlayerHit(18, hit.point);
  }
}
