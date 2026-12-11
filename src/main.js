/* Boot, match flow and the frame loop. Systems live beside this file; this is
   the place they are wired together and the only place that knows the score. */

import { CONFIG, loadConfig } from './core/config.js';
import { initView, loadAssets, view, updateSnowfall, clock } from './core/scene.js';
import { buildWorld, world, nearestPad } from './world/world.js';
import { player, updatePlayer, resetPlayer, eyePosition, forwardVector, damagePlayer } from './player/player.js';
import { initInput, pollInput, takeLookDelta, requestLock, releaseLock, input, queueAction } from './core/input.js';
import {
  weapon, buildViewmodels, updateWeapon, ARSENAL, selectWeapon, startReload,
  throwGrenade, updateGrenades, syncHud, GRENADE, currentWeapon
} from './combat/weapons.js';
import { rival, buildRival, resetRival, updateRival, damageRival } from './ai/rival.js';
import { initFx, updateFx, spawnBurst, spawnTracer, footprint, clearNumbers } from './fx/fx.js';
import {
  initHud, setInMatch, updateHud, hitmarker, callout, grabHint, flashDamage,
  setModeLabel, setLockOverlay, setMobileHud, setRivalName, scoreFx
} from './ui/hud.js';
import { updateProps, toggleGrab, throwProp, findGrabCandidate, grab, explode, hitProp } from './physics/props.js';
import { initMenu } from './ui/menu.js';
import { net, hostSession, joinSession, sendNet, closeNet } from './net/session.js';
import { initAudio, resumeAudio, sfx, setVolume, setMuted, isMuted } from './audio/audio.js';

export const game = {
  mode: '1v1',
  active: false,
  paused: true,
  over: false,
  score: 0,
  rivalScore: 0,
  online: false,
  role: 'solo',
  roomName: 'NORTH POLE',
  roundLock: 0,
  round: 1,
  remote: null,
  remoteGroup: null,
  lastNet: 0,
  booted: false,
  menuTime: 0
};

const bodies = [];

/* --------------------------------------------------------------------- boot */

async function boot() {
  await loadConfig();
  initView(document.getElementById('gameViewport'));
  initHud();
  initInput(view.renderer.domElement, {
    onLockChange: (locked) => {
      if (!locked && game.active && !game.over) openPause();
    }
  });

  setProgress(0.05, 'SURVEYING THE ICE FIELD');
  await loadAssets((frac, label) => setProgress(0.05 + frac * 0.75, label));

  setProgress(0.84, 'BUILDING THE OUTPOST');
  buildWorld();
  buildViewmodels();
  buildRival();
  initFx();
  game.remoteGroup = rival.group.clone(true);
  game.remoteGroup.visible = false;
  view.scene.add(game.remoteGroup);

  setProgress(0.95, 'ARMING THE LONG SHOT');
  initMenu({
    onStart: startMatch,
    onPause: openPause,
    onResume: closePause,
    onQuality: applyQuality,
    onMode: (mode) => { game.mode = mode; },
    onHost: () => hostSession(onNetEvent),
    onJoin: (code) => joinSession(code, onNetEvent),
    onCancelNet: () => closeNet(),
    onReturnLobby: returnToLobby,
    onResolution: (scale) => view.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75) * scale),
    get lastKind() { return game.role; }
  });
  setVolume(CONFIG.audio.volume);

  // Menu camera: a slow orbit of the village behind the lobby.
  view.camera.position.set(34, 11, 46);
  view.camera.lookAt(0, 3, 0);

  setProgress(1, 'READY');
  hideLoading();

  if (/[?&]low=1/.test(location.search)) applyQuality('low');
  window.__NPS = debugApi();
  game.booted = true;
  requestAnimationFrame(loop);
}

function setProgress(frac, label) {
  const bar = document.getElementById('loadBar');
  const pct = document.getElementById('loadPct');
  const msg = document.getElementById('loadMsg');
  if (bar) bar.style.width = Math.round(frac * 100) + '%';
  if (pct) pct.textContent = Math.round(frac * 100) + '%';
  if (msg && label) msg.textContent = label;
}

function hideLoading() {
  const screen = document.getElementById('loadingScreen');
  if (!screen) return;
  screen.classList.add('loaded');
  setTimeout(() => { screen.style.display = 'none'; }, 700);
}

/* -------------------------------------------------------------------- match */

export function startMatch(kind) {
  game.role = kind;
  game.online = kind === 'host' || kind === 'guest';
  game.active = true;
  game.over = false;
  game.paused = false;
  game.score = 0;
  game.rivalScore = 0;
  game.round = 1;
  game.roundLock = 0;
  game.remote = null;

  resetPlayer(world.spawns.player);
  resetRival(world.spawns.rival);
  rival.speed = 3.6;
  rival.group.visible = !game.online;
  if (game.remoteGroup) game.remoteGroup.visible = game.online;
  weapon.ammo = ARSENAL.map((w) => w.mag || 0);
  weapon.grenades = GRENADE.max;
  weapon.reloading = false;
  weapon.cooldown = 0;
  selectWeapon(0);
  game.spellCd = 0;
  world.props.forEach((p) => {
    p.held = false;
    p.x = p.home.x; p.z = p.home.z; p.y = p.home.y;
    p.vx = p.vy = p.vz = 0;
    p.mesh.position.set(p.x, p.y, p.z);
  });
  grab.prop = null;
  clearNumbers();

  document.getElementById('lobbyScreen').classList.add('hidden');
  document.getElementById('endScreen').classList.add('hidden');
  setInMatch(true);
  setModeLabel(modeLabel(), game.role === 'guest' ? 'GUEST' : game.role === 'host' ? 'HOST' : 'NORTH POLE');
  setRivalName(game.online ? (game.role === 'host' ? 'FRIEND' : 'HOST') : 'RIVAL');

  const touch = matchMedia('(pointer: coarse)').matches;
  setMobileHud(touch);
  if (!touch) requestLock(view.renderer.domElement);
  callout(game.online ? 'FRIEND MATCH · FIRST TO ' + CONFIG.world.scoreToWin : 'FIRST TO ' + CONFIG.world.scoreToWin);
  resumeAudio();
}

function modeLabel() {
  if (game.online) return 'FRIEND MATCH // FIRST TO ' + CONFIG.world.scoreToWin;
  return (game.mode === 'mages' ? 'MAGES' : game.mode === 'chaos' ? 'CHAOS' : 'CLASSIC 1V1') + ' // FIRST TO ' + CONFIG.world.scoreToWin;
}

function returnToLobby() {
  game.active = false;
  game.over = false;
  game.paused = true;
  game.online = false;
  game.remote = null;
  closeNet();
  releaseLock();
  setInMatch(false);
  grabHint(null);
  clearNumbers();
  rival.group.visible = true;
  if (game.remoteGroup) game.remoteGroup.visible = false;
  document.getElementById('lobbyScreen').classList.remove('hidden');
  document.getElementById('settingsModal').classList.add('hidden');
  document.getElementById('endScreen').classList.add('hidden');
  document.getElementById('lobbyMainActions').classList.remove('hidden');
  document.getElementById('lobbyHostPanel').classList.add('hidden');
  document.getElementById('lobbyJoinPanel').classList.add('hidden');
  game.menuTime = 0;
}

function openPause() {
  if (!game.active || game.over) return;
  game.paused = true;
  releaseLock();
  const modal = document.getElementById('settingsModal');
  if (modal) modal.classList.remove('hidden');
}

function closePause() {
  const modal = document.getElementById('settingsModal');
  if (modal) modal.classList.add('hidden');
  if (!game.active) return;
  game.paused = false;
  if (!matchMedia('(pointer: coarse)').matches) requestLock(view.renderer.domElement);
}

function endMatch(win) {
  game.over = true;
  game.active = false;
  releaseLock();
  const screen = document.getElementById('endScreen');
  const title = document.getElementById('endTitle');
  if (title) title.textContent = win ? 'VICTORY' : 'DEFEAT';
  document.getElementById('endScoreP1').textContent = String(game.score);
  document.getElementById('endScoreP2').textContent = String(game.rivalScore);
  if (screen) screen.classList.remove('hidden');
  setInMatch(false);
  if (win) sfx.roundWin(); else sfx.roundLose();

  if (game.online && game.role === 'host') {
    sendNet({ t: 'match', host: game.score, guest: game.rivalScore });
  }
}

function roundOver(playerWon) {
  if (game.roundLock > 0 || game.over) return;
  game.roundLock = 2.2;
  if (playerWon) {
    game.score++;
    callout('ROUND WON · ' + game.score + ' – ' + game.rivalScore);
    sfx.roundWin();
    scoreFx(true);
  } else {
    game.rivalScore++;
    callout('ROUND LOST · ' + game.score + ' – ' + game.rivalScore);
    sfx.roundLose();
    scoreFx(false);
  }
  if (game.online) {
    if (game.role === 'host') sendNet({ t: 'round', host: game.score, guest: game.rivalScore, reset: true });
    else sendNet({ t: 'died' });
  }
  if (game.score >= CONFIG.world.scoreToWin) setTimeout(() => endMatch(true), 1200);
  else if (game.rivalScore >= CONFIG.world.scoreToWin) setTimeout(() => endMatch(false), 1200);
}

function resetRound() {
  // Every spawn looks at the village centre.
  const spawns = [
    { x: 0, y: 0.1, z: 74, yaw: 0 },
    { x: -34, y: 0.1, z: 52, yaw: Math.atan2(34, 52) },
    { x: 40, y: 0.1, z: 58, yaw: Math.atan2(-40, -58) }
  ];
  const spawn = spawns[game.round % spawns.length];
  resetPlayer(spawn);
  resetRival({ x: 0, y: 0.1, z: -16, yaw: 0 });
  weapon.ammo = ARSENAL.map((w) => w.mag || 0);
  weapon.grenades = GRENADE.max;
  weapon.reloading = false;
  world.props.forEach((p) => {
    p.x = p.home.x; p.z = p.home.z; p.y = p.home.y;
    p.vx = p.vy = p.vz = 0; p.held = false;
    p.mesh.position.set(p.x, p.y, p.z);
  });
  grab.prop = null;
  game.round++;
  callout('ROUND ' + game.round, 1200);
}

function applyQuality(preset) {
  const r = view.renderer;
  if (preset === 'low') {
    r.shadowMap.enabled = false;
    r.setPixelRatio(0.75);
  } else if (preset === 'med') {
    r.shadowMap.enabled = true;
    r.shadowMap.type = THREE.PCFShadowMap;
    r.setPixelRatio(Math.min(1, window.devicePixelRatio || 1));
  } else {
    r.shadowMap.enabled = true;
    r.shadowMap.type = THREE.PCFSoftShadowMap;
    r.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
  }
  view.scene.traverse((o) => { if (o.isMesh && o.material) o.material.needsUpdate = true; });
  game.quality = preset;
}

/* --------------------------------------------------------------------- loop */

function loop() {
  requestAnimationFrame(loop);
  const dt = Math.min(0.05, clock.getDelta());
  game.menuTime += dt;

  if (game.active && !game.paused) simulate(dt);
  else idleCamera(dt);

  updateFx(dt);
  updateSnowfall(dt, game.active ? player : { x: 0, z: 0 });
  if (view.renderer) view.renderer.render(view.scene, view.camera);
}

function idleCamera(dt) {
  if (!view.camera) return;
  const t = game.menuTime * 0.09;
  view.camera.position.set(Math.cos(t) * 52, 13 + Math.sin(t * 0.7) * 2.5, Math.sin(t) * 52);
  view.camera.lookAt(0, 2.5, 0);
  view.camera.fov = 62;
  view.camera.updateProjectionMatrix();
  if (view.viewmodel) view.viewmodel.visible = false;
}

function simulate(dt) {
  const look = takeLookDelta();
  const sens = 0.0022 * CONFIG.look.sensitivity;
  if (look.dx || look.dy) {
    player.yaw -= look.dx * sens;
    player.pitch -= look.dy * sens;
    player.pitch = Math.max(-1.45, Math.min(1.45, player.pitch));
  }

  const inp = pollInput();

  // Mages mode: frost nova on Q, a short-range burst that slows the rival.
  game.spellCd = Math.max(0, (game.spellCd || 0) - dt);
  if (game.mode === 'mages' && inp.spellPressed && game.spellCd <= 0) {
    game.spellCd = 9;
    callout('FROST NOVA', 900);
    spawnBurst({ x: player.x, y: player.y + 1, z: player.z }, 0x9fe6ff, 40, 8, 1.6);
    const dist = Math.hypot(rival.x - player.x, rival.z - player.z);
    if (!game.online && rival.alive && dist < 9) {
      damageRival(35, { x: rival.x, y: 1.2, z: rival.z });
      rival.speed = 2.2;
      setTimeout(() => { rival.speed = 3.6; }, 2400);
      if (!rival.alive) roundOver(true);
    }
  }
  const spellBtn = document.getElementById('mageSpellHudBtn');
  if (spellBtn) spellBtn.classList.toggle('hidden', game.mode !== 'mages');
  const spellTxt = document.getElementById('mageSpellCdText');
  if (spellTxt) spellTxt.textContent = game.spellCd > 0 ? Math.ceil(game.spellCd) + 'S' : 'READY';

  if (inp.grabPressed) {
    const prop = toggleGrab(view.camera.position, forwardVector());
    if (prop) { sfx.grab(); callout('CRATE IN HAND · CLICK TO THROW', 1200); }
    else if (!grab.prop) callout('NOTHING TO GRAB', 800);
  }

  // Throw beats fire while a prop is held.
  let throwConsumed = false;
  if (grab.prop && inp.firePressed) {
    throwProp(forwardVector());
    sfx.throw_();
    throwConsumed = true;
  }

  updatePlayer(dt, inp, {
    onJump: () => sfx.jump(),
    onWallJump: () => sfx.wallJump(),
    onMantle: () => callout('MANTLE', 700),
    onSlide: () => sfx.slide(),
    onPad: () => { sfx.pad(); callout('LAUNCH', 600); },
    onStep: () => {
      sfx.step();
      if (player.grounded) footprint(player.x, player.z, player.yaw);
    }
  });

  if (throwConsumed) { inp.firePressed = false; inp.fire = false; }

  updateWeapon(dt, inp, weaponCtx());

  // Gravity mode tweak
  if (game.mode === 'chaos') CONFIG.move.gravity = 13;
  else CONFIG.move.gravity = 24;

  updateProps(dt);
  updateGrenades(dt, {
    colliders: () => world.colliders,
    onExplode: (pos, owner) => detonate(pos, owner)
  });

  if (game.online) updateRemote(dt);
  else updateRival(dt, player, rivalCtx());

  // Rival/prop interaction: props block the rival's path already; nothing else.
  world.pads.forEach((pad) => {
    pad.kick = Math.max(0, (pad.kick || 0) - dt);
    const k = pad.kick;
    pad.ring.scale.setScalar(1 + k * 1.4);
    pad.disc.material.opacity = 0.35 + Math.sin(performance.now() * 0.004) * 0.15 + k;
  });

  updateGrabHint();
  updateHudState();
  syncHud();

  if (game.roundLock > 0) {
    game.roundLock -= dt;
    if (game.roundLock <= 0 && !game.over) resetRound();
  }

  if (game.online) networkTick();

  if (player.hp <= 0) {
    if (grab.prop) { grab.prop.held = false; grab.prop = null; }
  }
}

/* ---------------------------------------------------------------- callbacks */

function rivalBody() {
  return {
    x: rival.x, y: 0, z: rival.z, alive: rival.alive,
    bounds: () => ({
      minX: rival.x - 0.38, maxX: rival.x + 0.38,
      minY: 0, maxY: 2.02,
      minZ: rival.z - 0.38, maxZ: rival.z + 0.38
    })
  };
}

function remoteBody() {
  if (!game.remote) return null;
  return {
    x: game.remote.x, y: 0, z: game.remote.z, alive: game.remote.alive,
    bounds: () => ({
      minX: game.remote.x - 0.38, maxX: game.remote.x + 0.38,
      minY: 0, maxY: 2.02,
      minZ: game.remote.z - 0.38, maxZ: game.remote.z + 0.38
    })
  };
}

function weaponCtx() {
  const w = currentWeapon();
  return {
    canFire: () => !game.over && !grab.prop,
    eye: eyePosition,
    forward: forwardVector,
    moving: player.moving,
    bodies: () => {
      if (game.online) return game.remote ? [remoteBody()] : [];
      return [rivalBody()];
    },
    recoil: (k) => {
      player.pitch = Math.min(1.45, player.pitch + k);
      player.yaw += (Math.random() - 0.5) * k * 0.5;
    },
    onBodyHit: (body, dmg, point, crit) => {
      hitmarker(crit);
      sfx.hit(crit);
      if (body.part === 'player') return;
      if (game.online) {
        sendNet({ t: 'hit', dmg: Math.round(dmg) });
      } else {
        damageRival(dmg, point);
        if (!rival.alive) roundOver(true);
      }
    },
    onPropHit: (prop, dir, dmg) => hitProp(prop, dir, dmg),
    onShot: () => sfx.shot(w.key),
    throwGrenade: () => {
      throwGrenade(eyePosition(), forwardVector(), 'player');
      callout('GRENADE OUT', 800);
    }
  };
}

function rivalCtx() {
  return {
    onRivalShot: (from, to) => { spawnTracer(from, to, 0xffc9c9); sfx.shot('rifle'); },
    onPlayerHit: (dmg, point) => hurtPlayer(dmg, point),
    throwRivalGrenade: (from, dir) => throwGrenade(new THREE.Vector3(from.x, from.y, from.z), dir, 'rival')
  };
}

function hurtPlayer(amount, point) {
  const taken = damagePlayer(amount);
  if (taken <= 0) return;
  sfx.hurt();
  flashDamage(amount);
  if (point) spawnBurst(point, 0xff8080, 5, 1.6, 0.7);
  if (player.hp <= 0) roundOver(false);
}

function detonate(pos, owner) {
  sfx.explosion();
  const r = GRENADE.radius;
  explode(pos, null, r, GRENADE.maxDamage, GRENADE.minDamage);

  const pd = Math.hypot(player.x - pos.x, player.y + 0.9 - pos.y, player.z - pos.z);
  if (pd < r) hurtPlayer(GRENADE.maxDamage * (1 - pd / r), { x: player.x, y: player.y + 1, z: player.z });

  if (!game.online && rival.alive && owner !== 'rival') {
    const rd = Math.hypot(rival.x - pos.x, 1 - pos.y + 0.9, rival.z - pos.z);
    if (rd < r) {
      damageRival(GRENADE.maxDamage * (1 - rd / r), { x: rival.x, y: 1, z: rival.z });
      if (!rival.alive) roundOver(true);
    }
  }
}

function updateGrabHint() {
  if (grab.prop) { grabHint('[E] DROP · [CLICK] THROW'); return; }
  const found = findGrabCandidate(view.camera.position, forwardVector());
  grab.hintProp = found ? found.prop : null;
  grabHint(found ? '[E] GRAB ' + (found.prop.kind === 'barrel' ? 'BARREL' : 'CRATE') : '');
}

function updateHudState() {
  const w = currentWeapon();
  updateHud({
    hp: player.hp,
    rivalHp: game.online ? (game.remote ? game.remote.hp : 100) : rival.hp,
    score: game.score,
    rivalScore: game.rivalScore,
    grounded: player.grounded,
    sprinting: player.sprinting,
    crouching: player.crouching,
    sliding: player.sliding,
    scoped: weapon.scoped,
    spread: Math.min(1.4, player.speed * 0.05 + (player.grounded ? 0 : 0.35) + w.recoil * 4)
  });
  if (weapon.scoped) grabHint(null);
}

/* -------------------------------------------------------------- online glue */

function updateRemote(dt) {
  if (!game.remote) return;
  const r = game.remote;
  const g = game.remoteGroup;
  if (!g) return;
  g.visible = r.alive !== false;
  const k = Math.min(1, dt * 12);
  g.position.x += (r.x - g.position.x) * k;
  g.position.z += (r.z - g.position.z) * k;
  g.position.y = 0;
  g.rotation.y += (r.yaw - g.rotation.y) * k;
}

function networkTick() {
  const now = performance.now();
  if (now - game.lastNet < 60) return;
  game.lastNet = now;
  sendNet({
    t: 'state',
    p: {
      x: player.x, y: player.y, z: player.z,
      yaw: player.yaw, hp: player.hp, alive: player.alive
    },
    score: game.score,
    rivalScore: game.rivalScore
  });
}

function onNetEvent(type, data) {
  if (type === 'connected') {
    startMatch(net.role);
    callout('FRIEND CONNECTED', 1600);
  } else if (type === 'state') {
    game.remote = data.p;
    if (game.role === 'guest') {
      // The host's score is the guest's rival score, and the other way round.
      game.score = data.rivalScore || 0;
      game.rivalScore = data.score || 0;
    }
    if (!game.active && !game.over) startMatch(net.role);
  } else if (type === 'hit') {
    hurtPlayer(data.dmg || 10, null);
    if (player.hp <= 0) roundOver(false);
  } else if (type === 'died') {
    if (net.role === 'host') {
      game.score++;
      sendNet({ t: 'round', host: game.score, guest: game.rivalScore, reset: true });
      callout('ROUND WON · ' + game.score + ' – ' + game.rivalScore);
      if (game.score >= CONFIG.world.scoreToWin) setTimeout(() => endMatch(true), 900);
      else { game.roundLock = 2; game.remote.alive = false; }
    }
  } else if (type === 'round') {
    game.score = data.host || 0;
    game.rivalScore = data.guest || 0;
    callout('SCORE ' + game.score + ' – ' + game.rivalScore);
    if (data.reset) resetRound();
    if (game.score >= CONFIG.world.scoreToWin) endMatch(false);
    else if (game.rivalScore >= CONFIG.world.scoreToWin && net.role === 'host') endMatch(true);
  } else if (type === 'match') {
    endMatch((data.host || 0) > (data.guest || 0) ? net.role === 'host' : net.role === 'guest');
  } else if (type === 'error') {
    callout(data.message || 'CONNECTION FAILED', 3600);
    const hostMsg = document.getElementById('hostWaitMsg');
    if (hostMsg) hostMsg.textContent = data.message;
    const joinMsg = document.getElementById('joinStatusMsg');
    if (joinMsg) joinMsg.textContent = data.message;
  } else if (type === 'closed') {
    callout('FRIEND LEFT THE MATCH', 2600);
    game.remote = null;
    if (game.remoteGroup) game.remoteGroup.visible = false;
  }
}

/* Test hook: everything a headless check needs to prove a mechanic works. */
function debugApi() {
  return {
    state: () => ({
      ready: game.booted,
      active: game.active,
      paused: game.paused,
      over: game.over,
      mode: game.mode,
      score: game.score,
      rivalScore: game.rivalScore,
      online: game.online,
      radius: world.radius,
      colliders: world.colliders.length,
      props: world.props.length,
      pads: world.pads.length,
      player: { x: player.x, y: player.y, z: player.z, hp: player.hp, grounded: player.grounded },
      rival: { x: rival.x, y: rival.y, z: rival.z, hp: rival.hp, alive: rival.alive },
      weapon: weapon.idx,
      ammo: weapon.ammo.slice(),
      reloading: weapon.reloading,
      scoped: weapon.scoped,
      slide: player.sliding,
      held: grab.prop ? grab.prop.kind : null,
      grenades: weapon.grenades
    }),
    start: (kind) => startMatch(kind || 'solo'),
    look: (yaw, pitch) => { player.yaw = yaw; player.pitch = pitch; },
    teleport: (x, y, z) => { player.x = x; player.y = y; player.z = z; },
    damageRival: (n) => damageRival(n || 10),
    hurt: (n) => hurtPlayer(n || 10, null),
    fire: () => { queueAction('fire'); input.fire = true; },
    jump: () => queueAction('jump'),
    crouch: () => queueAction('crouch'),
    reload: () => startReload(),
    select: (i) => selectWeapon(i),
    grabIt: () => toggleGrab(view.camera.position, forwardVector()),
    throwIt: () => throwProp(forwardVector()),
    startSlide: () => {
      player.yaw = player.yaw; player.sprinting = true;
      player.vx = -Math.sin(player.yaw) * 12; player.vz = -Math.cos(player.yaw) * 12;
      player.sliding = true; player.slideT = CONFIG.slide.time;
    },
    pads: () => world.pads.map((p) => ({ x: p.x, z: p.z, power: p.power })),
    config: CONFIG,
    net: net,
    startHost: () => hostSession(onNetEvent),
    joinNet: (code) => joinSession(code, onNetEvent),
    leave: () => { closeNet(); game.online = false; game.active = false; }
  };
}

window.addEventListener('keydown', (e) => {
  if (e.code === 'Escape') {
    if (game.active && !game.paused) openPause();
  }
});

document.addEventListener('visibilitychange', () => {
  if (document.hidden && game.active && !game.paused) openPause();
});

boot().catch((err) => {
  console.error(err);
  const box = document.getElementById('loadFail');
  if (box) { box.classList.remove('hidden'); box.textContent = 'STARTUP FAILED: ' + err.message; }
});
