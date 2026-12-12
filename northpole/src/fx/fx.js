/* Everything that is feedback and nothing else: tracer lines, impact puffs,
   snow spray, shock rings, footprints and floating damage numbers. */

import { view, softDot } from '../core/scene.js';

const MAX_PARTS = 700;
const parts = [];
let points = null;
let posAttr = null;
let colAttr = null;

const tracers = [];
const rings = [];
const prints = [];
const numbers = [];

export function initFx() {
  const geo = new THREE.BufferGeometry();
  const positions = new Float32Array(MAX_PARTS * 3);
  const colors = new Float32Array(MAX_PARTS * 3);
  for (let i = 0; i < MAX_PARTS; i++) {
    positions[i * 3 + 1] = -999;
    parts.push({ life: 0, max: 1, vx: 0, vy: 0, vz: 0, x: 0, y: -999, z: 0, drag: 1 });
  }
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  posAttr = geo.attributes.position;
  colAttr = geo.attributes.color;

  const mat = new THREE.PointsMaterial({
    size: 0.26, map: softDot(), vertexColors: true, transparent: true,
    depthWrite: false, opacity: 0.95, blending: THREE.AdditiveBlending, sizeAttenuation: true
  });
  points = new THREE.Points(geo, mat);
  points.frustumCulled = false;
  view.scene.add(points);

  for (let i = 0; i < 10; i++) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(6), 3));
    const line = new THREE.Line(g, new THREE.LineBasicMaterial({
      color: 0xfff3c4, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false
    }));
    line.frustumCulled = false;
    view.scene.add(line);
    tracers.push({ line, life: 0 });
  }

  for (let i = 0; i < 5; i++) {
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(0.9, 1.15, 40),
      new THREE.MeshBasicMaterial({ color: 0xdcf3ff, transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending })
    );
    ring.rotation.x = -Math.PI / 2;
    ring.visible = false;
    view.scene.add(ring);
    rings.push({ mesh: ring, life: 0, scale: 1 });
  }

  const printGeo = new THREE.PlaneGeometry(0.34, 0.5);
  for (let i = 0; i < 36; i++) {
    const m = new THREE.Mesh(printGeo, new THREE.MeshBasicMaterial({
      map: softDot(), color: 0x9fb3c6, transparent: true, opacity: 0, depthWrite: false
    }));
    m.rotation.x = -Math.PI / 2;
    m.visible = false;
    view.scene.add(m);
    prints.push({ mesh: m, life: 0 });
  }
}

let cursor = 0;

export function spawnBurst(pos, color, count, spread, speed, gravityScale) {
  const c = new THREE.Color(color);
  for (let i = 0; i < count; i++) {
    const p = parts[cursor];
    const idx = cursor;
    cursor = (cursor + 1) % MAX_PARTS;
    p.x = pos.x; p.y = pos.y; p.z = pos.z;
    p.vx = (Math.random() - 0.5) * spread;
    p.vy = (Math.random() - 0.3) * spread;
    p.vz = (Math.random() - 0.5) * spread;
    const s = (speed || 1);
    p.vx *= s; p.vy *= s; p.vz *= s;
    p.life = 0.4 + Math.random() * 0.7;
    p.max = p.life;
    p.drag = gravityScale === undefined ? 0.92 : gravityScale;
    colAttr.array[idx * 3] = c.r;
    colAttr.array[idx * 3 + 1] = c.g;
    colAttr.array[idx * 3 + 2] = c.b;
  }
  colAttr.needsUpdate = true;
}

export function spawnTracer(from, to, color) {
  const t = tracers.find((x) => x.life <= 0) || tracers[0];
  const arr = t.line.geometry.attributes.position.array;
  arr[0] = from.x; arr[1] = from.y; arr[2] = from.z;
  arr[3] = to.x; arr[4] = to.y; arr[5] = to.z;
  t.line.geometry.attributes.position.needsUpdate = true;
  t.line.material.color.set(color || 0xfff3c4);
  t.line.material.opacity = 0.85;
  t.line.visible = true;
  t.life = 0.09;
}

export function shockRing(pos, radius, color) {
  const r = rings.find((x) => x.life <= 0) || rings[0];
  r.mesh.position.set(pos.x, pos.y + 0.06, pos.z);
  r.mesh.visible = true;
  r.mesh.material.color.set(color || 0xdcf3ff);
  r.mesh.material.opacity = 0.85;
  r.mesh.scale.setScalar(0.2);
  r.scale = radius;
  r.life = 0.6;
}

export function footprint(x, z, yaw) {
  const p = prints.find((x2) => x2.life <= 0);
  if (!p) return;
  p.mesh.position.set(x, 0.03, z);
  p.mesh.rotation.z = yaw;
  p.mesh.visible = true;
  p.mesh.material.opacity = 0.4;
  p.life = 6;
}

export function damageNumber(worldPos, amount, crit) {
  const el = document.createElement('div');
  el.className = 'dmg-num' + (crit ? ' crit' : '');
  el.textContent = Math.round(amount);
  const layer = document.getElementById('damageLayer');
  if (!layer) return;
  layer.appendChild(el);
  numbers.push({ el, pos: worldPos.clone(), life: 0.9, drift: (Math.random() - 0.5) * 30 });
}

export function updateFx(dt) {
  if (!posAttr) return;
  let any = false;
  for (let i = 0; i < MAX_PARTS; i++) {
    const p = parts[i];
    if (p.life <= 0) continue;
    any = true;
    p.life -= dt;
    p.vy -= 9 * dt;
    const drag = Math.pow(p.drag, dt * 60);
    p.vx *= drag; p.vz *= drag;
    p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
    if (p.y < 0.02) { p.y = 0.02; p.vy *= -0.25; p.vx *= 0.6; p.vz *= 0.6; }
    posAttr.array[i * 3] = p.x;
    posAttr.array[i * 3 + 1] = p.life > 0 ? p.y : -999;
    posAttr.array[i * 3 + 2] = p.z;
  }
  if (any) posAttr.needsUpdate = true;

  for (const t of tracers) {
    if (t.life <= 0) continue;
    t.life -= dt;
    t.line.material.opacity = Math.max(0, t.life / 0.09) * 0.85;
    if (t.life <= 0) t.line.visible = false;
  }

  for (const r of rings) {
    if (r.life <= 0) continue;
    r.life -= dt;
    const k = 1 - r.life / 0.6;
    r.mesh.scale.setScalar(0.2 + k * r.scale);
    r.mesh.material.opacity = Math.max(0, 1 - k) * 0.8;
    if (r.life <= 0) r.mesh.visible = false;
  }

  for (const p of prints) {
    if (p.life <= 0) continue;
    p.life -= dt;
    p.mesh.material.opacity = Math.max(0, Math.min(0.4, p.life * 0.12));
    if (p.life <= 0) p.mesh.visible = false;
  }

  updateNumbers(dt);
}

function updateNumbers(dt) {
  if (!view.camera) return;
  const v = new THREE.Vector3();
  const w = window.innerWidth, h = window.innerHeight;
  for (let i = numbers.length - 1; i >= 0; i--) {
    const n = numbers[i];
    n.life -= dt;
    if (n.life <= 0) {
      n.el.remove();
      numbers.splice(i, 1);
      continue;
    }
    n.pos.y += dt * 0.7;
    v.copy(n.pos).project(view.camera);
    const x = (v.x * 0.5 + 0.5) * w + n.drift * (1 - n.life);
    const y = (-v.y * 0.5 + 0.5) * h;
    n.el.style.transform = `translate(-50%,-50%) translate(${x}px,${y}px)`;
    n.el.style.opacity = String(Math.min(1, n.life * 2.4));
  }
}

export function clearNumbers() {
  numbers.forEach((n) => n.el.remove());
  numbers.length = 0;
}
