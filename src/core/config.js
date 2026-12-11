/* Tuning values. Every number the game feels through lives in data/config.json;
   this module flattens it into CONFIG.<group>.<key> and keeps the defaults in
   code so the game still boots if the file is missing. */

const DEFAULTS = {
  move: { walkSpeed: 5.4, sprintSpeed: 8.6, crouchSpeed: 2.6, groundAccel: 62, airAccel: 24, gravity: 24, jumpSpeed: 7.6, stepHeight: 0.55 },
  body: { eyeHeight: 1.62, crouchEye: 1.08, radius: 0.34, height: 1.78 },
  slide: { time: 0.95, speed: 12.6, cooldown: 0.55, roll: 0.19 },
  parkour: { wallJumpUp: 7.1, wallJumpPush: 6.4, mantleTime: 0.4, mantleReach: 1.05, wallCooldown: 0.25 },
  sandbox: { grabRange: 3.6, throwSpeed: 16, holdDistance: 1.9, propMass: 1 },
  ammo: { pistolMag: 12, rifleMag: 30, sniperMag: 5 },
  world: { radius: 95, scoreToWin: 5 },
  look: { sensitivity: 1, fov: 75, scopeFov: 22 },
  audio: { volume: 0.55 }
};

export const CONFIG = structuredClone(DEFAULTS);

export async function loadConfig() {
  try {
    const res = await fetch('data/config.json?v=3', { cache: 'no-cache' });
    if (!res.ok) return CONFIG;
    const raw = await res.json();
    for (const group of Object.keys(raw)) {
      if (!CONFIG[group]) CONFIG[group] = {};
      for (const key of Object.keys(raw[group])) {
        const entry = raw[group][key];
        CONFIG[group][key] = typeof entry === 'object' && entry !== null ? entry.value : entry;
      }
    }
  } catch (err) {
    console.warn('config: using defaults', err);
  }
  return CONFIG;
}
