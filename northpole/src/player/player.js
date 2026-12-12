/* First-person body: walk, sprint, slide, wall jump, mantle, and the two
   vertical exceptions the outpost is built around (jump pads, ice). */

import { CONFIG } from '../core/config.js';
import { world, nearestPad, inLake } from '../world/world.js';
import { view } from '../core/scene.js';

export const player = {
  x: 0, y: 0, z: 74,
  vx: 0, vy: 0, vz: 0,
  yaw: Math.PI, pitch: 0,
  hp: 100,
  grounded: true,
  sprinting: false,
  crouching: false,
  sliding: false,
  slideT: 0,
  slideCd: 0,
  eye: CONFIG.body.eyeHeight,
  eyeTarget: CONFIG.body.eyeHeight,
  roll: 0,
  bob: 0,
  stepPhase: 0,
  wallT: 0,
  wallNx: 0,
  wallNz: 0,
  wallCd: 0,
  mantling: 0,
  mantleFrom: null,
  mantleTo: null,
  onIce: false,
  inWater: false,
  speed: 0,
  moving: false,
  alive: true,
  hits: 0,
  damageFlash: 0
};

const HALF = () => CONFIG.body.radius;
const HEIGHT = () => CONFIG.body.height;

function overlapXZ(c, x, z, r) {
  return x + r > c.minX && x - r < c.maxX && z + r > c.minZ && z - r < c.maxZ;
}

export function resetPlayer(spawn) {
  player.x = spawn.x; player.y = spawn.y; player.z = spawn.z;
  player.vx = player.vy = player.vz = 0;
  player.yaw = spawn.yaw; player.pitch = 0;
  player.hp = 100;
  player.alive = true;
  player.sliding = false;
  player.slideT = 0;
  player.eye = CONFIG.body.eyeHeight;
  player.mantling = 0;
  player.grounded = true;
  player.speed = 0;
  player.damageFlash = 0;
}

/* ------------------------------------------------------------------ collision */

function resolveHorizontal(axis) {
  const r = HALF();
  const feet = player.y + 0.06;
  const head = player.y + HEIGHT();
  for (const c of world.colliders) {
    if (head < c.minY || feet > c.maxY) continue;
    if (!overlapXZ(c, player.x, player.z, r)) continue;

    // Step-up: a low lip is climbed instead of stopping the run.
    const lip = c.maxY - player.y;
    if (lip > 0 && lip <= CONFIG.move.stepHeight && player.vy <= 0.2) {
      const headroom = c.maxY + HEIGHT() < (c.maxY + 30);
      if (headroom) {
        player.y = c.maxY;
        player.vy = Math.max(0, player.vy);
        continue;
      }
    }

    if (axis === 'x') {
      const push = player.vx > 0 ? c.minX - r - player.x : c.maxX + r - player.x;
      player.x += push;
      player.wallNx = Math.sign(push);
      player.wallNz = 0;
      player.vx = 0;
    } else {
      const push = player.vz > 0 ? c.minZ - r - player.z : c.maxZ + r - player.z;
      player.z += push;
      player.wallNx = 0;
      player.wallNz = Math.sign(push);
      player.vz = 0;
    }
    player.wallT = 0.12;
  }
}

function resolveVertical(prevFeet) {
  const r = HALF();
  player.grounded = false;
  if (player.y <= 0) {
    player.y = 0;
    if (player.vy < 0) player.vy = 0;
    player.grounded = true;
  }
  for (const c of world.colliders) {
    if (!overlapXZ(c, player.x, player.z, r * 0.92)) continue;
    const head = player.y + HEIGHT();
    if (player.vy <= 0 && prevFeet >= c.maxY - 0.35 && player.y <= c.maxY) {
      player.y = c.maxY;
      player.vy = 0;
      player.grounded = true;
    } else if (player.vy > 0 && head > c.minY && head < c.maxY && prevFeet + HEIGHT() <= c.minY + 0.2) {
      player.vy = 0;
      player.y = c.minY - HEIGHT();
    }
  }
}

function wallAhead() {
  const r = HALF() + 0.22;
  const feet = player.y + 0.4;
  const headY = player.y + HEIGHT() * 0.85;
  const stepX = Math.cos(player.yaw) * r * -1;
  const stepZ = Math.sin(player.yaw) * r * -1;
  // Forward is -Z rotated by yaw.
  const fx = -Math.sin(player.yaw), fz = -Math.cos(player.yaw);
  const px = player.x + fx * r, pz = player.z + fz * r;
  for (const c of world.colliders) {
    if (headY < c.minY || feet > c.maxY) continue;
    if (px > c.minX && px < c.maxX && pz > c.minZ && pz < c.maxZ) return c;
  }
  return null;
}

/* ---------------------------------------------------------------------- main */

export function updatePlayer(dt, input, hooks) {
  const cfg = CONFIG.move;
  const sprintWanted = input.sprint && !player.crouching && input.forward > 0.2;

  if (player.mantling > 0) {
    player.mantling = Math.max(0, player.mantling - dt);
    const t = 1 - player.mantling / CONFIG.parkour.mantleTime;
    const e = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
    player.x = player.mantleFrom.x + (player.mantleTo.x - player.mantleFrom.x) * e;
    player.y = player.mantleFrom.y + (player.mantleTo.y - player.mantleFrom.y) * e;
    player.z = player.mantleFrom.z + (player.mantleTo.z - player.mantleFrom.z) * e;
    player.vx = player.vy = player.vz = 0;
    syncCamera(dt, input);
    return;
  }

  // Slide start / end
  player.slideCd = Math.max(0, player.slideCd - dt);
  if (input.crouchPressed && player.grounded && !player.sliding && player.slideCd <= 0 &&
      (sprintWanted || player.speed > cfg.walkSpeed * 1.02)) {
    player.sliding = true;
    player.slideT = CONFIG.slide.time;
    const speed = Math.max(player.speed, CONFIG.slide.speed);
    const fx = -Math.sin(player.yaw), fz = -Math.cos(player.yaw);
    player.vx = fx * speed;
    player.vz = fz * speed;
    if (hooks && hooks.onSlide) hooks.onSlide();
  }
  if (player.sliding) {
    player.slideT -= dt;
    player.eyeTarget = 0.95;
    if (player.slideT <= 0) {
      player.sliding = false;
      player.slideCd = CONFIG.slide.cooldown;
    }
  } else {
    player.eyeTarget = player.crouching ? CONFIG.body.crouchEye : CONFIG.body.eyeHeight;
  }

  player.crouching = input.crouch && !player.sliding;
  player.sprinting = sprintWanted && !player.sliding;
  player.onIce = inLake(player.x, player.z);

  // Desired horizontal velocity from input
  const maxSpeed = player.sliding ? CONFIG.slide.speed
    : player.crouching ? cfg.crouchSpeed
    : sprintWanted ? cfg.sprintSpeed
    : cfg.walkSpeed;

  const fwdX = -Math.sin(player.yaw), fwdZ = -Math.cos(player.yaw);
  const rightX = Math.cos(player.yaw), rightZ = -Math.sin(player.yaw);
  let dx = fwdX * input.forward + rightX * input.right;
  let dz = fwdZ * input.forward + rightZ * input.right;
  const len = Math.hypot(dx, dz);
  if (len > 1) { dx /= len; dz /= len; }

  const accel = player.grounded ? cfg.groundAccel * (player.onIce ? 0.22 : 1) : cfg.airAccel;
  if (!player.sliding) {
    const targetVx = dx * maxSpeed;
    const targetVz = dz * maxSpeed;
    const k = 1 - Math.exp(-accel * dt);
    player.vx += (targetVx - player.vx) * k;
    player.vz += (targetVz - player.vz) * k;
  } else {
    // Slide keeps its momentum, with a small steer and ice-like friction.
    player.vx *= 1 - 0.9 * dt;
    player.vz *= 1 - 0.9 * dt;
  }

  // Jump, wall jump, mantle. A low ledge in front takes the jump.
  if (input.jumpPressed) {
    const wall = wallAhead();
    const reachable = wall && wall.maxY - player.y > 0.5 && wall.maxY - player.y < 2.8;
    if (player.grounded && reachable) {
      startMantle(wall);
      if (hooks && hooks.onMantle) hooks.onMantle();
    } else if (player.grounded) {
      player.vy = cfg.jumpSpeed;
      player.grounded = false;
      if (hooks && hooks.onJump) hooks.onJump();
    } else if (player.wallT > 0 && player.wallCd <= 0) {
      player.vy = CONFIG.parkour.wallJumpUp;
      const nx = player.wallNx || fwdX, nz = player.wallNz || fwdZ;
      player.vx = nx * CONFIG.parkour.wallJumpPush;
      player.vz = nz * CONFIG.parkour.wallJumpPush;
      player.wallCd = CONFIG.parkour.wallCooldown;
      player.wallT = 0;
      if (hooks && hooks.onWallJump) hooks.onWallJump();
    } else if (reachable) {
      startMantle(wall);
      if (hooks && hooks.onMantle) hooks.onMantle();
    }
  }

  player.wallCd = Math.max(0, player.wallCd - dt);
  player.wallT = Math.max(0, player.wallT - dt);

  // Gravity
  player.vy -= cfg.gravity * dt;
  if (player.vy < -38) player.vy = -38;

  // Integrate + resolve
  const prevFeet = player.y;
  player.x += player.vx * dt;
  resolveHorizontal('x');
  player.z += player.vz * dt;
  resolveHorizontal('z');
  player.y += player.vy * dt;
  resolveVertical(prevFeet);

  // Jump pads
  if (player.grounded) {
    const pad = nearestPad(player.x, player.z);
    if (pad) {
      player.vy = pad.power;
      player.grounded = false;
      pad.kick = 0.35;
      if (hooks && hooks.onPad) hooks.onPad(pad);
    }
  }

  // The fence line is solid: stop at the rails and drop outward speed.
  const dist = Math.hypot(player.x, player.z);
  const limit = world.radius - 0.7;
  if (dist > limit) {
    const k = limit / dist;
    player.x *= k; player.z *= k;
    const nx = player.x / limit, nz = player.z / limit;
    const out = player.vx * nx + player.vz * nz;
    if (out > 0) { player.vx -= nx * out; player.vz -= nz * out; }
  }

  player.speed = Math.hypot(player.vx, player.vz);
  player.moving = player.speed > 0.6;

  // Head bob and stepping
  if (player.grounded && player.moving) {
    player.bob += dt * (4 + player.speed * 1.1);
    const prev = Math.floor(player.stepPhase);
    player.stepPhase += dt * player.speed * 0.95;
    if (Math.floor(player.stepPhase) !== prev && hooks && hooks.onStep) hooks.onStep(player.speed);
  } else {
    player.bob += dt * 0.8;
  }

  syncCamera(dt, input);
}

function startMantle(wall) {
  const fx = -Math.sin(player.yaw), fz = -Math.cos(player.yaw);
  const topY = wall.maxY;
  player.mantleFrom = { x: player.x, y: player.y, z: player.z };
  player.mantleTo = {
    x: player.x + fx * 0.55,
    y: topY + 0.05,
    z: player.z + fz * 0.55
  };
  player.mantling = CONFIG.parkour.mantleTime;
  player.vy = 0;
}

function syncCamera(dt, input) {
  if (!view.camera) return;
  const targetEye = player.mantling > 0 ? player.eye : player.eyeTarget;
  player.eye += (targetEye - player.eye) * Math.min(1, dt * 12);

  const bobAmt = player.grounded && player.moving ? Math.min(0.055, player.speed * 0.006) : 0;
  const bobY = Math.sin(player.bob * 2) * bobAmt;
  const bobX = Math.cos(player.bob) * bobAmt * 0.7;

  let roll = 0;
  if (player.sliding) roll = CONFIG.slide.roll * Math.min(1, player.slideT / CONFIG.slide.time + 0.2);
  roll += (input.right || 0) * 0.012;
  player.roll += (roll - player.roll) * Math.min(1, dt * 8);

  view.camera.position.set(player.x + bobX, player.y + player.eye + bobY, player.z);
  view.camera.rotation.set(player.pitch, player.yaw, player.roll);
}

export function eyePosition() {
  return new THREE.Vector3(player.x, player.y + player.eye, player.z);
}

export function forwardVector() {
  const cp = Math.cos(player.pitch);
  return new THREE.Vector3(-Math.sin(player.yaw) * cp, Math.sin(player.pitch), -Math.cos(player.yaw) * cp);
}

export function damagePlayer(amount) {
  if (!player.alive) return 0;
  const before = player.hp;
  player.hp = Math.max(0, player.hp - amount);
  player.damageFlash = Math.min(1, player.damageFlash + amount / 40);
  if (player.hp <= 0) player.alive = false;
  return before - player.hp;
}
