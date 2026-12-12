/* The arsenal: what is in the hands, what a shot costs, and how long the
   reload takes. Damage numbers come from the brief's balance target: every
   weapon takes about a second of clean hits. */

import { CONFIG } from '../core/config.js';
import { view } from '../core/scene.js';
import { raycast } from './raycast.js';
import { spawnBurst, spawnTracer, damageNumber } from '../fx/fx.js';

export const ARSENAL = [
  {
    id: 0, key: 'daggers', name: 'Candy Cane Daggers', short: 'DAGGERS',
    damage: 50, cooldown: 0.34, mag: 0, reload: 0, melee: true, range: 3.2,
    recoil: 0.02, spread: 0, fov: 70, auto: false
  },
  {
    id: 1, key: 'pistol', name: 'Christmas Tree Pistol', short: 'PISTOL',
    damage: 30, cooldown: 0.27, mag: CONFIG.ammo.pistolMag, reload: 1.4,
    recoil: 0.028, spread: 0.006, fov: 58, auto: false, tracerColor: 0xffe08a
  },
  {
    id: 2, key: 'rifle', name: 'Snowball Rifle', short: 'RIFLE',
    damage: 12, cooldown: 0.096, mag: CONFIG.ammo.rifleMag, reload: 2.1,
    recoil: 0.013, spread: 0.017, fov: 54, auto: true, tracerColor: 0xdff3ff
  },
  {
    id: 3, key: 'sniper', name: 'Candy Cane Longshot', short: 'LONGSHOT',
    damage: 95, cooldown: 1.35, mag: CONFIG.ammo.sniperMag, reload: 3.0,
    recoil: 0.09, spread: 0.0016, fov: 0, scope: true, auto: false, tracerColor: 0xffd0d8
  }
];

export const GRENADE = { max: 2, fuse: 1.5, radius: 7, maxDamage: 80, minDamage: 22, throwSpeed: 14, gravity: 22 };

export const weapon = {
  idx: 0,
  ammo: ARSENAL.map((w) => w.mag || 0),
  cooldown: 0,
  reloading: false,
  reloadEnd: 0,
  reloadStart: 0,
  recoil: 0,
  aim: 0,
  scoped: false,
  swing: 0,
  flash: 0,
  grenades: GRENADE.max,
  grenadeCd: 0,
  models: [],
  lastShot: 0,
  shotCount: 0
};

const BASE_POS = new THREE.Vector3(0.34, -0.3, -0.72);

export function buildViewmodels() {
  const M = view.mats;
  const candyStripe = new THREE.MeshStandardMaterial({ color: 0xf4f7fb, roughness: 0.5 });
  const red = new THREE.MeshStandardMaterial({ color: 0xc0392b, roughness: 0.55 });
  const green = new THREE.MeshStandardMaterial({ color: 0x1f7a4d, roughness: 0.6 });
  const metal = new THREE.MeshStandardMaterial({ color: 0x3a4450, roughness: 0.45, metalness: 0.7 });

  const makeGroup = () => {
    const g = new THREE.Group();
    g.visible = false;
    view.viewmodel.add(g);
    return g;
  };
  const block = (g, w, h, d, mat, x, y, z, ry) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.set(x, y, z);
    if (ry) m.rotation.y = ry;
    g.add(m);
    return m;
  };

  // 0 — candy cane daggers
  const daggers = makeGroup();
  for (const s of [-1, 1]) {
    const knife = new THREE.Group();
    block(knife, 0.035, 0.035, 0.3, candyStripe, 0, 0, -0.1);
    block(knife, 0.045, 0.045, 0.1, red, 0, 0, 0.09);
    block(knife, 0.07, 0.06, 0.03, green, 0, 0, 0.15);
    knife.position.set(s * 0.13, 0, s * 0.03);
    knife.rotation.z = s * 0.18;
    knife.rotation.y = s * 0.1;
    daggers.add(knife);
  }
  weapon.models[0] = daggers;

  // 1 — Christmas tree pistol
  const pistol = makeGroup();
  block(pistol, 0.075, 0.1, 0.27, green, 0, 0, -0.06);
  block(pistol, 0.06, 0.14, 0.1, red, 0, -0.1, 0.05);
  block(pistol, 0.05, 0.05, 0.2, metal, 0, 0.02, -0.22);
  block(pistol, 0.02, 0.02, 0.06, candyStripe, 0, 0.07, -0.18);
  const star = new THREE.Mesh(new THREE.ConeGeometry(0.03, 0.05, 5), view.mats.gold);
  star.position.set(0, 0.09, -0.1);
  pistol.add(star);
  weapon.models[1] = pistol;

  // 2 — snowball rifle
  const rifle = makeGroup();
  block(rifle, 0.08, 0.11, 0.62, green, 0, 0, -0.14);
  block(rifle, 0.06, 0.08, 0.26, red, 0, -0.01, 0.28);
  block(rifle, 0.055, 0.055, 0.34, metal, 0, 0.015, -0.5);
  block(rifle, 0.05, 0.16, 0.09, metal, 0, -0.13, -0.02);
  block(rifle, 0.03, 0.05, 0.2, candyStripe, 0, 0.08, -0.12);
  block(rifle, 0.04, 0.03, 0.14, metal, 0, 0.1, -0.02);
  weapon.models[2] = rifle;

  // 3 — candy cane longshot with a real scope
  const sniper = makeGroup();
  block(sniper, 0.07, 0.1, 0.78, red, 0, 0, -0.16);
  block(sniper, 0.06, 0.07, 0.3, candyStripe, 0, -0.01, 0.34);
  block(sniper, 0.05, 0.05, 0.5, metal, 0, 0.01, -0.72);
  block(sniper, 0.045, 0.18, 0.1, metal, 0, -0.14, 0.0);
  block(sniper, 0.05, 0.16, 0.1, red, 0, -0.13, 0.2);
  const scope = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.28, 12), metal);
  scope.rotation.x = Math.PI / 2;
  scope.position.set(0, 0.115, -0.2);
  sniper.add(scope);
  const lens = new THREE.Mesh(new THREE.CircleGeometry(0.04, 14), new THREE.MeshBasicMaterial({ color: 0x9fd8ff }));
  lens.position.set(0, 0.115, -0.345);
  sniper.add(lens);
  for (const s of [-1, 1]) {
    const mount = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.06, 0.03), metal);
    mount.position.set(0, 0.06, -0.2 + s * 0.1);
    sniper.add(mount);
  }
  // Candy stripe rings on the barrel
  for (let i = 0; i < 3; i++) {
    const ring = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.035, 10), candyStripe);
    ring.rotation.x = Math.PI / 2;
    ring.position.set(0, 0.01, -0.6 - i * 0.08);
    sniper.add(ring);
  }
  weapon.models[3] = sniper;
  weapon.models[0].scale.setScalar(0.52);
  weapon.models[0].position.z = -0.02;
  for (let i = 1; i < 4; i++) weapon.models[i].scale.setScalar(0.62);

  const flash = new THREE.Sprite(new THREE.SpriteMaterial({
    map: makeFlashTexture(), color: 0xffd9a0, transparent: true, opacity: 0,
    blending: THREE.AdditiveBlending, depthWrite: false
  }));
  flash.scale.set(0.45, 0.45, 1);
  flash.position.set(0, -0.02, -0.55);
  view.viewmodel.add(flash);
  weapon.flashSprite = flash;

  applyWeaponVisibility();
  return weapon;
}

function makeFlashTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, 'rgba(255,255,235,1)');
  g.addColorStop(0.35, 'rgba(255,214,120,0.8)');
  g.addColorStop(1, 'rgba(255,180,80,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
}

export function applyWeaponVisibility() {
  weapon.models.forEach((m, i) => { if (m) m.visible = i === weapon.idx; });
}

export function selectWeapon(idx) {
  if (idx < 0 || idx >= ARSENAL.length || idx === weapon.idx) return;
  if (weapon.reloading) cancelReload();
  weapon.idx = idx;
  weapon.scoped = false;
  weapon.cooldown = Math.max(weapon.cooldown, 0.16);
  applyWeaponVisibility();
}

export function currentWeapon() { return ARSENAL[weapon.idx]; }

export function startReload() {
  const w = currentWeapon();
  if (!w.mag || weapon.reloading) return;
  if (weapon.ammo[weapon.idx] >= w.mag) return;
  weapon.reloading = true;
  weapon.reloadStart = performance.now();
  weapon.reloadEnd = weapon.reloadStart + w.reload * 1000;
  weapon.scoped = false;
}

export function cancelReload() {
  weapon.reloading = false;
}

function finishReload() {
  const w = currentWeapon();
  weapon.ammo[weapon.idx] = w.mag;
  weapon.reloading = false;
}

/* ------------------------------------------------------------------- firing */

export function updateWeapon(dt, input, ctx) {
  const w = currentWeapon();
  weapon.cooldown = Math.max(0, weapon.cooldown - dt);
  weapon.grenadeCd = Math.max(0, weapon.grenadeCd - dt);
  weapon.recoil = Math.max(0, weapon.recoil - dt * 3.6);
  weapon.flash = Math.max(0, weapon.flash - dt * 9);

  if (weapon.reloading && performance.now() >= weapon.reloadEnd) finishReload();

  // Aim / scope blend
  const wantAim = input.aim && !weapon.reloading;
  weapon.aim += ((wantAim ? 1 : 0) - weapon.aim) * Math.min(1, dt * 9);
  weapon.scoped = !!(w.scope && wantAim && weapon.aim > 0.65);

  // Reload and weapon keys
  if (input.reloadPressed) startReload();
  if (input.weaponSlot >= 0) selectWeapon(input.weaponSlot);
  if (input.scroll) {
    const next = (weapon.idx + (input.scroll > 0 ? 1 : -1) + ARSENAL.length) % ARSENAL.length;
    selectWeapon(next);
  }

  // Fire
  if (input.firePressed && !weapon.reloading && weapon.cooldown <= 0 && ctx.canFire) {
    fire(ctx);
  }
  if (input.fire && w.auto && !weapon.reloading && weapon.cooldown <= 0 && ctx.canFire) {
    fire(ctx);
  }

  if (input.grenadePressed && weapon.grenades > 0 && weapon.grenadeCd <= 0 && ctx.throwGrenade) {
    weapon.grenades--;
    weapon.grenadeCd = 0.8;
    ctx.throwGrenade();
  }

  weapon.swing = Math.max(0, weapon.swing - dt * 4);
  animateViewmodel(dt, input);
  applyFov(dt);
}

export function fire(ctx) {
  const w = currentWeapon();
  weapon.cooldown = w.cooldown;
  weapon.flash = 1;
  weapon.lastShot = performance.now();

  // Recoil into the camera
  ctx.recoil(w.recoil * (weapon.scoped ? 0.4 : 1));

  if (w.mag) {
    weapon.ammo[weapon.idx] = Math.max(0, weapon.ammo[weapon.idx] - 1);
    if (weapon.ammo[weapon.idx] === 0) startReload();
  }

  const origin = ctx.eye();
  const dir = ctx.forward();
  const spread = w.spread * (weapon.aim > 0.5 ? 0.35 : 1) * (ctx.moving ? 1.7 : 1);
  if (spread > 0) {
    dir.x += (Math.random() - 0.5) * spread;
    dir.y += (Math.random() - 0.5) * spread;
    dir.z += (Math.random() - 0.5) * spread;
    dir.normalize();
  }

  const range = w.melee ? w.range : 240;
  const hit = raycast(origin, dir, range, ctx.bodies ? ctx.bodies() : []);
  const end = hit ? hit.point : {
    x: origin.x + dir.x * range, y: origin.y + dir.y * range, z: origin.z + dir.z * range
  };

  if (w.melee) {
    weapon.swing = 1;
  } else {
    spawnTracer(muzzlePoint(), end, w.tracerColor);
  }

  if (!hit) { ctx.onMiss && ctx.onMiss(end); return null; }

  spawnBurst(hit.point, hit.kind === 'body' ? 0xff6b6b : 0xe8f4ff, hit.kind === 'prop' ? 8 : 5, 2.6, 1);

  if (hit.kind === 'body') {
    const crit = hit.crit;
    let dmg = w.damage * (crit ? 1.6 : 1);
    if (w.scope) dmg = Math.round(dmg);
    ctx.onBodyHit(hit.body, dmg, hit.point, crit);
    damageNumber(new THREE.Vector3(hit.point.x, hit.point.y + 0.3, hit.point.z), dmg, crit);
  } else if (hit.kind === 'prop' && ctx.onPropHit) {
    ctx.onPropHit(hit.prop, dir, w.damage);
  }

  ctx.onShot && ctx.onShot(hit);
  return hit;
}

function muzzlePoint() {
  const p = new THREE.Vector3(0.26, -0.18, -0.9);
  view.camera.updateMatrixWorld();
  return p.applyMatrix4(view.camera.matrixWorld);
}

/* ---------------------------------------------------------------- grenades */

export const grenades = [];

export function throwGrenade(origin, dir, owner) {
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(0.16, 12, 10), new THREE.MeshStandardMaterial({ color: 0x9fd8ff, emissive: 0x5aa9d6, emissiveIntensity: 0.5, roughness: 0.4 }));
  mesh.position.copy(origin);
  view.scene.add(mesh);
  grenades.push({
    mesh, x: origin.x, y: origin.y, z: origin.z,
    vx: dir.x * GRENADE.throwSpeed, vy: dir.y * GRENADE.throwSpeed + 2.4, vz: dir.z * GRENADE.throwSpeed,
    fuse: GRENADE.fuse, owner: owner || 'player'
  });
}

export function updateGrenades(dt, ctx) {
  for (let i = grenades.length - 1; i >= 0; i--) {
    const g = grenades[i];
    g.vy -= GRENADE.gravity * dt;
    g.x += g.vx * dt; g.y += g.vy * dt; g.z += g.vz * dt;
    if (g.y < 0.16) { g.y = 0.16; g.vy = Math.abs(g.vy) * 0.4; g.vx *= 0.72; g.vz *= 0.72; }
    for (const c of ctx.colliders()) {
      if (g.x > c.minX - 0.16 && g.x < c.maxX + 0.16 && g.z > c.minZ - 0.16 && g.z < c.maxZ + 0.16 && g.y < c.maxY + 0.16 && g.y > c.minY) {
        g.y = c.maxY + 0.17;
        g.vy = Math.abs(g.vy) * 0.35;
        g.vx *= 0.7; g.vz *= 0.7;
        break;
      }
    }
    g.mesh.position.set(g.x, g.y, g.z);
    g.fuse -= dt;
    const blink = g.fuse % 0.34 < 0.17;
    g.mesh.material.emissiveIntensity = blink ? 3 : 0.4;
    if (g.fuse <= 0) {
      view.scene.remove(g.mesh);
      grenades.splice(i, 1);
      ctx.onExplode({ x: g.x, y: g.y, z: g.z }, g.owner);
    }
  }
}

/* -------------------------------------------------------------- viewmodel */

function applyFov(dt) {
  const w = currentWeapon();
  const base = CONFIG.look.fov;
  const aimFov = w.scope ? CONFIG.look.scopeFov : w.fov;
  const want = base + (aimFov - base) * weapon.aim;
  const cam = view.camera;
  if (Math.abs(cam.fov - want) > 0.05) {
    cam.fov += (want - cam.fov) * Math.min(1, dt * 14);
    cam.updateProjectionMatrix();
  }
}

function animateViewmodel(dt, input) {
  const vm = view.viewmodel;
  if (!vm) return;
  vm.visible = weapon.idx >= 0;
  const model = weapon.models[weapon.idx];
  if (!model) return;

  const sway = Math.sin(performance.now() * 0.0016) * 0.006;
  const bobAmt = (input.forward || input.right) ? 0.012 : 0.004;
  const bob = Math.sin(performance.now() * 0.008) * bobAmt;

  const reloadT = weapon.reloading
    ? Math.min(1, (performance.now() - weapon.reloadStart) / ((weapon.reloadEnd - weapon.reloadStart) || 1))
    : 0;
  const reloadDip = weapon.reloading ? Math.sin(reloadT * Math.PI) : 0;

  const targetX = BASE_POS.x - weapon.aim * 0.17 + sway;
  const targetY = BASE_POS.y + bob - reloadDip * 0.22 - weapon.recoil * 0.08;
  const targetZ = BASE_POS.z + weapon.aim * 0.06 + weapon.recoil * 0.16;

  vm.position.x += (targetX - vm.position.x) * Math.min(1, dt * 14);
  vm.position.y += (targetY - vm.position.y) * Math.min(1, dt * 14);
  vm.position.z += (targetZ - vm.position.z) * Math.min(1, dt * 14);

  vm.rotation.x = weapon.recoil * 0.5 - reloadDip * 0.5;
  vm.rotation.z = weapon.swing * 0.5 - weapon.aim * 0.04;
  vm.rotation.y = -weapon.aim * 0.06;

  if (weapon.idx === 0) {
    model.position.z = -0.06 - weapon.swing * 0.28;
    model.position.x = -weapon.swing * 0.12;
  } else {
    model.position.z = -weapon.recoil * 0.09;
  }

  if (weapon.flashSprite) {
    weapon.flashSprite.material.opacity = weapon.flash * 0.9;
    weapon.flashSprite.position.set(0, -0.02, -0.8 - weapon.aim * 0.1);
  }
}

export function syncHud() {
  const w = currentWeapon();
  const magEl = document.getElementById('ammoMag');
  const capEl = document.getElementById('ammoCap');
  const stateEl = document.getElementById('ammoState');
  const bar = document.getElementById('reloadBar');
  const hud = document.getElementById('ammoHud');
  if (!magEl || !hud) return;

  if (!w.mag) {
    hud.style.opacity = '0.35';
    magEl.textContent = '∞';
    capEl.textContent = '/ ∞';
    stateEl.textContent = 'MELEE';
    bar.style.width = '0%';
    return;
  }
  hud.style.opacity = '1';
  magEl.textContent = String(weapon.ammo[weapon.idx]);
  capEl.textContent = '/ ' + w.mag;
  if (weapon.reloading) {
    const t = Math.min(1, (performance.now() - weapon.reloadStart) / ((weapon.reloadEnd - weapon.reloadStart) || 1));
    stateEl.textContent = 'RELOADING';
    bar.style.width = Math.round(t * 100) + '%';
  } else {
    stateEl.textContent = weapon.ammo[weapon.idx] === 0 ? 'PRESS R' : 'R RELOAD';
    bar.style.width = Math.round((weapon.ammo[weapon.idx] / w.mag) * 100) + '%';
  }
  const gEl = document.getElementById('grenadeCount');
  if (gEl) gEl.textContent = String(weapon.grenades);
  const mg = document.getElementById('mobileGrenadeCount');
  if (mg) mg.textContent = String(weapon.grenades);

  ARSENAL.forEach((arm, i) => {
    const btn = document.getElementById('slotBtn' + i);
    if (!btn) return;
    const on = i === weapon.idx;
    btn.style.opacity = on ? '1' : '0.65';
    btn.style.borderBottomColor = on ? (i === 3 ? '#fb7185' : '#f87171') : 'transparent';
  });
}
