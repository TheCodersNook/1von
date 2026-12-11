/* Lobby, settings and results wiring. The menu asks; the game decides. */

import { CONFIG } from '../core/config.js';
import { resumeAudio, setMuted, setVolume, isMuted } from '../audio/audio.js';

let api = {};

export function initMenu(callbacks) {
  api = callbacks;
  const $ = (id) => document.getElementById(id);

  // Mode cards
  const modes = { '1v1': 'modeCard_1v1', mages: 'modeCard_mages', chaos: 'modeCard_chaos' };
  Object.entries(modes).forEach(([mode, id]) => {
    const btn = $(id);
    if (!btn) return;
    btn.addEventListener('click', () => {
      resumeAudio();
      Object.values(modes).forEach((other) => $(other) && $(other).classList.toggle('is-on', other === id));
      if (api.onMode) api.onMode(mode);
    });
  });

  $('btnSolo') && $('btnSolo').addEventListener('click', () => {
    resumeAudio();
    if (api.onStart) api.onStart('solo');
  });

  // Host
  $('btnHost') && $('btnHost').addEventListener('click', () => {
    resumeAudio();
    if (!api.onHost) return;
    const code = api.onHost();
    $('lobbyMainActions').classList.add('hidden');
    $('lobbyJoinPanel').classList.add('hidden');
    $('lobbyHostPanel').classList.remove('hidden');
    if (code) $('roomCodeText').textContent = code;
    $('hostWaitMsg').textContent = 'Waiting for friend to join…';
  });

  $('btnHostBack') && $('btnHostBack').addEventListener('click', () => {
    $('lobbyHostPanel').classList.add('hidden');
    $('lobbyMainActions').classList.remove('hidden');
    if (api.onCancelNet) api.onCancelNet();
  });

  $('btnCopyCode') && $('btnCopyCode').addEventListener('click', async () => {
    const code = $('roomCodeText').textContent || '';
    try {
      await navigator.clipboard.writeText(code);
      $('copyMsg').textContent = 'Copied. Send it to your friend.';
    } catch (e) {
      $('copyMsg').textContent = 'Code: ' + code;
    }
  });

  // Join
  $('btnJoin') && $('btnJoin').addEventListener('click', () => {
    $('lobbyMainActions').classList.add('hidden');
    $('lobbyHostPanel').classList.add('hidden');
    $('lobbyJoinPanel').classList.remove('hidden');
    $('joinStatusMsg').textContent = '';
    const input = $('joinCodeInput');
    if (input) { input.value = ''; input.focus(); }
  });

  $('btnJoinBack') && $('btnJoinBack').addEventListener('click', () => {
    $('lobbyJoinPanel').classList.add('hidden');
    $('lobbyMainActions').classList.remove('hidden');
  });

  const doJoin = () => {
    const code = ($('joinCodeInput').value || '').toUpperCase().trim();
    if (code.length !== 5) { $('joinStatusMsg').textContent = 'A room code is 5 letters.'; return; }
    $('joinStatusMsg').textContent = 'Connecting…';
    if (api.onJoin) api.onJoin(code);
  };
  $('btnConnect') && $('btnConnect').addEventListener('click', doJoin);
  $('joinCodeInput') && $('joinCodeInput').addEventListener('keydown', (e) => {
    if (e.key === 'Enter') doJoin();
  });

  // Settings
  const openSettings = () => {
    const m = $('settingsModal');
    if (m) m.classList.remove('hidden');
  };
  const closeSettings = () => {
    const m = $('settingsModal');
    if (m) m.classList.add('hidden');
    if (api.onResume) api.onResume();
  };
  $('btnGraphics') && $('btnGraphics').addEventListener('click', () => { openSettings(); if (api.onPause) api.onPause(); });
  $('hudSettingsBtn') && $('hudSettingsBtn').addEventListener('click', () => { if (api.onPause) api.onPause(); });
  $('btnCloseSettings') && $('btnCloseSettings').addEventListener('click', closeSettings);
  $('btnResume') && $('btnResume').addEventListener('click', closeSettings);
  $('btnOverride') && $('btnOverride').addEventListener('click', () => {
    const label = $('inputOverrideLabel');
    if (label) label.textContent = label.textContent === 'AUTO' ? 'KEYBOARD' : 'AUTO';
  });

  // Quality
  [['qualLow', 'low'], ['qualMed', 'med'], ['qualHigh', 'high']].forEach(([id, preset]) => {
    const btn = $(id);
    if (!btn) return;
    btn.addEventListener('click', () => {
      ['qualLow', 'qualMed', 'qualHigh'].forEach((o) => {
        const el = $(o);
        if (el) el.className = 'btn-press py-2 rounded-lg bg-white/10 mono font-bold text-slate-300';
      });
      btn.className = 'btn-press py-2 rounded-lg bg-white/10 mono font-bold text-emerald-300';
      if (api.onQuality) api.onQuality(preset);
      const note = $('qualityNote');
      if (note) note.textContent = preset === 'low' ? 'Low: no shadows, 75% resolution.' : preset === 'med' ? 'Medium: hard shadows, 100% resolution.' : 'High: soft shadows, full snow.';
    });
  });

  // Sensitivity and volume
  const sens = $('sensInput');
  const sensLabel = $('sensLabel');
  if (sens) {
    sens.addEventListener('input', () => {
      const v = parseFloat(sens.value);
      CONFIG.look.sensitivity = v;
      if (sensLabel) sensLabel.textContent = v.toFixed(1) + 'x';
      try { localStorage.setItem('nps.sens', String(v)); } catch (e) { /* private mode */ }
    });
    try {
      const saved = parseFloat(localStorage.getItem('nps.sens') || '1');
      if (!Number.isNaN(saved)) { sens.value = String(saved); CONFIG.look.sensitivity = saved; if (sensLabel) sensLabel.textContent = saved.toFixed(1) + 'x'; }
    } catch (e) { /* ignore */ }
  }

  const muteBtn = $('muteToggleBtn');
  if (muteBtn) {
    const paint = () => {
      muteBtn.textContent = isMuted() ? 'MUTED' : 'UNMUTED';
      muteBtn.classList.toggle('text-emerald-300', !isMuted());
      muteBtn.classList.toggle('text-red-300', isMuted());
    };
    paint();
    muteBtn.addEventListener('click', () => { setMuted(!isMuted()); paint(); });
  }

  const shadowBtn = $('shadowToggleBtn');
  if (shadowBtn) {
    shadowBtn.addEventListener('click', () => {
      const on = shadowBtn.textContent === 'ENABLED';
      shadowBtn.textContent = on ? 'DISABLED' : 'ENABLED';
      shadowBtn.classList.toggle('text-emerald-300', !on);
      shadowBtn.classList.toggle('text-red-300', on);
      if (api.onQuality) api.onQuality(on ? 'low' : 'high');
    });
  }

  const res = $('resScaleInput');
  if (res) {
    res.addEventListener('input', () => {
      const el = $('resScaleLabel');
      if (el) el.textContent = Math.round(parseFloat(res.value) * 100) + '%';
      if (api.onResolution) api.onResolution(parseFloat(res.value));
    });
  }

  // Results
  $('btnLobby') && $('btnLobby').addEventListener('click', () => {
    $('endScreen').classList.add('hidden');
    if (api.onReturnLobby) api.onReturnLobby();
  });
  $('btnPlayAgain') && $('btnPlayAgain').addEventListener('click', () => {
    $('endScreen').classList.add('hidden');
    if (api.onStart) api.onStart(api.lastKind || 'solo');
  });
  $('returnLobbyBtn') && $('returnLobbyBtn').addEventListener('click', closeSettings);

  // Touch detection badge
  const touch = matchMedia('(pointer: coarse)').matches;
  const badge = $('inputModeBadge');
  if (badge) badge.textContent = touch ? 'TOUCH' : 'KEYBOARD + MOUSE';
  document.body.classList.toggle('is-touch', touch);
}

export function showLobby() {
  const lobby = document.getElementById('lobbyScreen');
  if (lobby) lobby.classList.remove('hidden');
  document.getElementById('lobbyMainActions').classList.remove('hidden');
  document.getElementById('lobbyHostPanel').classList.add('hidden');
  document.getElementById('lobbyJoinPanel').classList.add('hidden');
  document.getElementById('endScreen').classList.add('hidden');
  document.getElementById('settingsModal').classList.add('hidden');
}

export function setRoomCode(code) {
  const el = document.getElementById('roomCodeText');
  if (el) el.textContent = code;
}

export function setJoinStatus(text) {
  const el = document.getElementById('joinStatusMsg');
  if (el) el.textContent = text;
}

export function setHostStatus(text) {
  const el = document.getElementById('hostWaitMsg');
  if (el) el.textContent = text;
}
