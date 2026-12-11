/* Synthesised sound. No audio files: every crack, click and thump is made
   from a noise buffer and an oscillator, so the site stays self-hosted. */

import { CONFIG } from '../core/config.js';

let ac = null;
let master = null;
let noiseBuf = null;
let muted = false;

export function initAudio() {
  if (ac) return ac;
  const Ctx = window.AudioContext || window.webkitAudioContext;
  if (!Ctx) return null;
  ac = new Ctx();
  master = ac.createGain();
  master.gain.value = CONFIG.audio.volume;
  master.connect(ac.destination);
  noiseBuf = ac.createBuffer(1, ac.sampleRate * 0.5, ac.sampleRate);
  const data = noiseBuf.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  return ac;
}

export function resumeAudio() {
  if (!ac) initAudio();
  if (ac && ac.state === 'suspended') ac.resume();
}

export function setVolume(v) {
  CONFIG.audio.volume = v;
  if (master) master.gain.value = muted ? 0 : v;
}

export function setMuted(m) {
  muted = m;
  if (master) master.gain.value = m ? 0 : CONFIG.audio.volume;
}

export function isMuted() { return muted; }

function noise(dur, gain, filterFreq, type) {
  if (!ac) return;
  const src = ac.createBufferSource();
  src.buffer = noiseBuf;
  const g = ac.createGain();
  g.gain.setValueAtTime(gain, ac.currentTime);
  g.gain.exponentialRampToValueAtTime(0.0001, ac.currentTime + dur);
  let node = src;
  if (filterFreq) {
    const f = ac.createBiquadFilter();
    f.type = type || 'lowpass';
    f.frequency.value = filterFreq;
    src.connect(f);
    node = f;
  }
  node.connect(g).connect(master);
  src.start();
  src.stop(ac.currentTime + dur);
}

function tone(freq, dur, type, gain, slideTo) {
  if (!ac) return;
  const o = ac.createOscillator();
  const g = ac.createGain();
  o.type = type || 'sine';
  o.frequency.setValueAtTime(freq, ac.currentTime);
  if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, ac.currentTime + dur);
  g.gain.setValueAtTime(gain || 0.15, ac.currentTime);
  g.gain.exponentialRampToValueAtTime(0.0001, ac.currentTime + dur);
  o.connect(g).connect(master);
  o.start();
  o.stop(ac.currentTime + dur);
}

export const sfx = {
  shot(kind) {
    if (kind === 'sniper') {
      noise(0.34, 0.55, 2600);
      tone(180, 0.28, 'sawtooth', 0.3, 60);
    } else if (kind === 'rifle') {
      noise(0.1, 0.26, 3400);
      tone(240, 0.09, 'square', 0.14, 120);
    } else if (kind === 'pistol') {
      noise(0.12, 0.3, 2400);
      tone(320, 0.1, 'square', 0.16, 160);
    } else {
      noise(0.08, 0.16, 1800);
    }
  },
  swing() { noise(0.16, 0.12, 1200, 'bandpass'); },
  reload() {
    noise(0.05, 0.14, 3000);
    setTimeout(() => noise(0.06, 0.12, 2000), 160);
  },
  reloadDone() { noise(0.07, 0.18, 2600); tone(600, 0.05, 'square', 0.08); },
  hit(crit) {
    tone(crit ? 1400 : 1000, 0.07, 'square', 0.13, crit ? 900 : 700);
  },
  hurt() {
    noise(0.18, 0.24, 600);
    tone(120, 0.2, 'sawtooth', 0.16, 60);
  },
  jump() { tone(320, 0.12, 'triangle', 0.1, 520); },
  land() { noise(0.1, 0.16, 480); },
  slide() { noise(0.5, 0.2, 1600, 'bandpass'); },
  wallJump() { tone(260, 0.14, 'triangle', 0.12, 640); },
  pad() { tone(300, 0.3, 'sine', 0.14, 900); },
  step() { noise(0.06, 0.07, 900); },
  explosion() {
    noise(0.7, 0.6, 900);
    tone(70, 0.6, 'sawtooth', 0.34, 30);
  },
  grab() { tone(420, 0.06, 'square', 0.08, 560); },
  throw_() { noise(0.12, 0.12, 1200, 'bandpass'); },
  roundWin() { tone(520, 0.18, 'triangle', 0.15); setTimeout(() => tone(780, 0.24, 'triangle', 0.15), 140); },
  roundLose() { tone(320, 0.22, 'sawtooth', 0.14, 180); }
};
