/* The HUD reads game state and writes DOM. It never changes the game. */

import { CONFIG } from '../core/config.js';

const els = {};
let calloutTimer = 0;

export function initHud() {
  const ids = [
    'hud', 'hudHpText', 'hudHpBarP1', 'hudHpBarP2', 'hudScoreP1', 'hudScoreP2',
    'hudStance', 'hudModeName', 'hudRoomLabel', 'calloutBanner', 'hitmarker',
    'crosshair', 'grabHint', 'scopeOverlay', 'lockOverlay', 'mobileHud',
    'ammoHud', 'damageLayer'
  ];
  ids.forEach((id) => { els[id] = document.getElementById(id); });
}

export function setInMatch(on) {
  if (els.hud) els.hud.classList.toggle('hidden', !on);
  if (els.crosshair) els.crosshair.classList.toggle('hidden', !on);
  if (els.ammoHud) els.ammoHud.classList.toggle('hidden', !on);
  if (els.lockOverlay) els.lockOverlay.classList.add('hidden');
}

export function updateHud(state) {
  if (!state) return;
  const hp = Math.max(0, Math.round(state.hp));
  if (els.hudHpText) els.hudHpText.textContent = String(hp);
  if (els.hudHpBarP1) {
    els.hudHpBarP1.style.width = hp + '%';
    els.hudHpBarP1.style.background = hp > 60 ? '#34d399' : hp > 30 ? '#fbbf24' : '#ef4444';
  }
  if (els.hudHpBarP2) els.hudHpBarP2.style.width = Math.max(0, Math.round(state.rivalHp)) + '%';
  if (els.hudScoreP1) els.hudScoreP1.textContent = String(state.score);
  if (els.hudScoreP2) els.hudScoreP2.textContent = String(state.rivalScore);
  if (els.hudStance) {
    els.hudStance.textContent = state.sliding ? 'SLIDE' : state.grounded ? (state.sprinting ? 'SPRINT' : state.crouching ? 'CROUCH' : 'STAND') : 'AIR';
  }

  // Crosshair spread follows movement and air state
  if (els.crosshair) {
    const spread = state.spread || 0;
    const s = 1 + spread * 0.9;
    els.crosshair.style.transform = `scale(${s.toFixed(2)})`;
    els.crosshair.style.opacity = state.scoped ? '0' : '1';
  }
  if (els.scopeOverlay) els.scopeOverlay.classList.toggle('on', !!state.scoped);
  document.body.classList.toggle('scoped', !!state.scoped);
}

export function hitmarker(crit) {
  if (!els.hitmarker) return;
  els.hitmarker.classList.remove('hit');
  void els.hitmarker.offsetWidth;
  els.hitmarker.style.color = crit ? '#fca5a5' : '#ef4444';
  els.hitmarker.classList.add('hit');
}

export function callout(text, ms) {
  if (!els.calloutBanner) return;
  els.calloutBanner.textContent = text;
  els.calloutBanner.style.opacity = '1';
  clearTimeout(calloutTimer);
  calloutTimer = setTimeout(() => { els.calloutBanner.style.opacity = '0'; }, ms || 1800);
}

export function grabHint(text) {
  if (!els.grabHint) return;
  els.grabHint.textContent = text;
  els.grabHint.classList.toggle('hidden', !text);
}

export function flashDamage(amount) {
  const el = document.createElement('div');
  el.className = 'dmg-flash';
  el.style.opacity = String(Math.min(0.65, 0.18 + amount / 90));
  (els.damageLayer || document.body).appendChild(el);
  setTimeout(() => el.remove(), 420);
}

export function setModeLabel(modeName, roomName) {
  if (els.hudModeName) els.hudModeName.textContent = modeName;
  if (els.hudRoomLabel) els.hudRoomLabel.textContent = roomName;
}

export function setRivalName(name) {
  const el = document.getElementById('hudP2Name');
  if (el) el.textContent = name;
}

export function setLockOverlay(on) {
  if (els.lockOverlay) els.lockOverlay.classList.toggle('hidden', !on);
}

export function setMobileHud(on) {
  if (els.mobileHud) els.mobileHud.classList.toggle('hidden', !on);
  document.body.classList.toggle('is-touch', on);
}

export function scoreFx(win) {
  document.body.classList.remove('flash-win', 'flash-lose');
  void document.body.offsetWidth;
  document.body.classList.add(win ? 'flash-win' : 'flash-lose');
}

export const hudConfig = CONFIG;
