/* The outpost. Every solid thing is a box collider so movement can resolve on
   one rule, and every walkable top is a collider top the player can stand on. */

import { view, snowState, softDot } from '../core/scene.js';
import { CONFIG } from '../core/config.js';

export const world = {
  colliders: [],
  props: [],
  pads: [],
  lamps: [],
  signs: [],
  radius: CONFIG.world.radius,
  spawns: null,
  lake: null
};

const M = () => view.mats;

/* -------------------------------------------------------------------- helpers */

export function addCollider(x, y, z, w, h, d, tag) {
  const c = {
    minX: x - w / 2, maxX: x + w / 2,
    minY: y, maxY: y + h,
    minZ: z - d / 2, maxZ: z + d / 2,
    tag: tag || 'solid'
  };
  world.colliders.push(c);
  return c;
}

const boxGeo = new THREE.BoxGeometry(1, 1, 1);

export function addBox(x, y, z, w, h, d, mat, opts) {
  const o = opts || {};
  const mesh = new THREE.Mesh(boxGeo, mat);
  mesh.scale.set(w, h, d);
  mesh.position.set(x, y + h / 2, z);
  mesh.castShadow = o.shadow !== false;
  mesh.receiveShadow = true;
  if (o.rotY) mesh.rotation.y = o.rotY;
  view.scene.add(mesh);
  if (o.collide !== false) addCollider(x, y, z, w, h, d, o.tag);
  return mesh;
}

function group(x, z, rotY) {
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  g.rotation.y = rotY || 0;
  view.scene.add(g);
  return g;
}

function addTo(g, mesh, x, y, z) {
  mesh.position.set(x, y, z);
  g.add(mesh);
  return mesh;
}

/* --------------------------------------------------------------------- ground */

function buildGround() {
  const geo = new THREE.PlaneGeometry(620, 620, 96, 96);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i);
    const d = Math.hypot(x, y);
    const beyond = Math.max(0, d - world.radius);
    const ripple = Math.sin(x * 0.05) * Math.cos(y * 0.043) * 0.18;
    const rise = Math.min(26, beyond * 0.32);
    pos.setZ(i, (d < world.radius ? ripple * 0.35 : ripple + rise));
  }
  geo.computeVertexNormals();
  const mat = M().snow;
  mat.map = mat.map || null;
  if (mat.map) mat.map.repeat.set(60, 60);
  const mesh = new THREE.Mesh(geo, mat);
  mesh.rotation.x = -Math.PI / 2;
  mesh.receiveShadow = true;
  view.scene.add(mesh);
  world.ground = mesh;

  // A packed path cross through the village so the eye has a line to follow.
  const pathMat = M().snowTrack;
  if (pathMat.map) pathMat.map.repeat.set(2, 24);
  const pathA = new THREE.Mesh(new THREE.PlaneGeometry(7, 175), pathMat);
  pathA.rotation.x = -Math.PI / 2;
  pathA.position.set(0, 0.02, 0);
  pathA.receiveShadow = true;
  view.scene.add(pathA);
  const pathB = new THREE.Mesh(new THREE.PlaneGeometry(7, 150), pathMat);
  pathB.rotation.x = -Math.PI / 2;
  pathB.position.set(0, 0.021, 0);
  pathB.rotation.z = Math.PI / 2;
  pathB.receiveShadow = true;
  view.scene.add(pathB);
}

/* ------------------------------------------------------------------ perimeter */

function buildPerimeter() {
  const r = world.radius;
  const postGeo = new THREE.CylinderGeometry(0.16, 0.19, 2.7, 6);
  const posts = 54;
  for (let i = 0; i < posts; i++) {
    const a = (i / posts) * Math.PI * 2;
    const x = Math.cos(a) * r, z = Math.sin(a) * r;
    if (Math.abs(x) < 4 && z > 0) continue; // south gate
    const p = new THREE.Mesh(postGeo, M().woodDark);
    p.position.set(x, 1.35, z);
    p.castShadow = true;
    view.scene.add(p);
    addCollider(x, 0, z, 0.4, 2.7, 0.4, 'fence');
  }
  const railGeo = new THREE.BoxGeometry(r * 2 * Math.sin(Math.PI / posts), 0.09, 0.09);
  for (let i = 0; i < posts; i++) {
    const a = (i / posts) * Math.PI * 2;
    const a2 = ((i + 1) / posts) * Math.PI * 2;
    if (Math.abs(Math.cos(a) * r) < 4 && Math.sin(a) * r > 0) continue;
    const mx = Math.cos((a + a2) / 2) * r, mz = Math.sin((a + a2) / 2) * r;
    for (const h of [0.9, 1.8]) {
      const rail = new THREE.Mesh(railGeo, M().wood);
      rail.position.set(mx, h, mz);
      rail.rotation.y = -(a + a2) / 2 + Math.PI / 2;
      rail.castShadow = true;
      view.scene.add(rail);
    }
  }
  // Gate arch
  addBox(-4.2, 0, r, 1.1, 5.4, 1.1, M().woodDark);
  addBox(4.2, 0, r, 1.1, 5.4, 1.1, M().woodDark);
  addBox(0, 5.2, r, 9.4, 0.9, 1.2, M().woodDark, { collide: false });
  const sign = makeSign('OUTPOST 07', 5.4, 0.9, '#f8fafc', '#0b1219');
  sign.position.set(0, 4.4, r - 0.35);
  view.scene.add(sign);
}

/* --------------------------------------------------------------------- cabins */

const cabinGeo = {
  wall: new THREE.BoxGeometry(1, 1, 1),
  roof: new THREE.CylinderGeometry(1, 1, 1, 3)
};

function cabin(cx, cz, w, d, h, rotY, accent) {
  // Snap to a quarter turn so the axis-aligned collider matches the walls.
  const rot = Math.round((rotY || 0) / (Math.PI / 2)) * (Math.PI / 2);
  const turned = Math.abs(Math.sin(rot)) > 0.5;
  const cw = turned ? d : w;
  const cd = turned ? w : d;
  const g = group(cx, cz, rot);
  const wall = new THREE.Mesh(cabinGeo.wall, M().wood);
  wall.scale.set(w, h, d);
  wall.position.y = h / 2;
  wall.castShadow = wall.receiveShadow = true;
  g.add(wall);
  addCollider(cx, 0, cz, cw, h, cd, 'cabin');

  // Snow-hipped roof as two rotated slabs.
  const roofMat = M().snow;
  const half = w / 2 + 0.65;
  const slope = Math.atan2(1.9, half);
  for (const s of [-1, 1]) {
    const slab = new THREE.Mesh(new THREE.BoxGeometry(half * 1.08, 0.32, d + 1.3), roofMat);
    slab.position.set((s * half) / 2, h + 0.95, 0);
    slab.rotation.z = -s * slope;
    slab.castShadow = slab.receiveShadow = true;
    g.add(slab);
  }
  // Roof peak collider: one flat walkable box keeps the mantle honest.
  addCollider(cx, h + 1.5, cz, cw * 0.55, 0.4, cd + 1, 'roof');

  // Door and window on the south face
  const door = new THREE.Mesh(new THREE.BoxGeometry(1.05, 2.05, 0.12), M().woodDark);
  door.position.set(0, 1.02, d / 2 + 0.06);
  g.add(door);
  const win = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.85, 0.1), M().glass);
  win.position.set(-w / 3.1, h * 0.62, d / 2 + 0.06);
  g.add(win);
  const frame = new THREE.Mesh(new THREE.BoxGeometry(1.42, 1.06, 0.06), M().woodDark);
  frame.position.set(-w / 3.1, h * 0.62, d / 2 + 0.02);
  g.add(frame);
  // Warm window light
  const light = new THREE.PointLight(0xffb765, 0.55, 9, 2);
  light.position.set(-w / 3.1, h * 0.62, d / 2 + 0.5);
  g.add(light);

  // Corner beams
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const beam = new THREE.Mesh(new THREE.BoxGeometry(0.22, h, 0.22), M().beam);
    beam.position.set((sx * w) / 2 - sx * 0.12, h / 2, (sz * d) / 2 - sz * 0.12);
    g.add(beam);
  }
  // Festive trim over the door
  const trim = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.14, 0.16), accent === 'red' ? M().red : M().green);
  trim.position.set(0, 2.22, d / 2 + 0.08);
  g.add(trim);

  return g;
}

function buildVillage() {
  cabin(-24, -18, 10, 8, 3.4, 0.15, 'red');
  cabin(24, -20, 9, 8, 3.2, -0.25, 'green');
  cabin(-22, 24, 9, 9, 3.6, 0.5, 'green');
  cabin(26, 26, 11, 8, 3.3, -0.1, 'red');
  cabin(0, -34, 13, 9, 4.1, 0, 'red');
  // Outer cabins, each a fire position
  const outer = [
    [-70, -20, 0.9], [-64, 34, 1.9], [12, -74, 0.2], [74, -22, -0.8], [-36, 66, 2.6], [48, 68, -2.4]
  ];
  outer.forEach(([x, z, r], i) => cabin(x, z, 9 + (i % 2), 7.5, 3.2, r, i % 2 ? 'green' : 'red'));
}

/* --------------------------------------------------------------- other zones */

function buildContainers() {
  const spots = [
    [-46, 6, 0, 'metalRed'], [-46, 6, 6.4, 'metalGreen'], [-42, 14, 1.4, 'metal'],
    [40, 4, -0.6, 'metalGreen'], [44, 10, 1.2, 'metalRed'], [58, -8, 0.4, 'metal']
  ];
  spots.forEach(([x, z, rot, matName]) => {
    const snap = Math.round(rot / (Math.PI / 2)) * (Math.PI / 2);
    const turned = Math.abs(Math.sin(snap)) > 0.5;
    const cw = turned ? 2.6 : 6.2;
    const cd = turned ? 6.2 : 2.6;
    const g = group(x, z, snap);
    const body = new THREE.Mesh(new THREE.BoxGeometry(6.2, 2.7, 2.6), M()[matName]);
    body.position.y = 1.35;
    body.castShadow = body.receiveShadow = true;
    g.add(body);
    addCollider(x, 0, z, cw, 2.7, cd, 'container');
    for (let i = -2; i <= 2; i++) {
      const rib = new THREE.Mesh(new THREE.BoxGeometry(0.1, 2.5, 2.66), M().dark);
      rib.position.set(x + i * 1.2, 1.35, z);
      rib.rotation.y = rot;
      view.scene.add(rib);
    }
    // Stacked second box for vertical play
    const upper = new THREE.Mesh(new THREE.BoxGeometry(4.4, 2.5, 2.5), M()[matName === 'metal' ? 'metalRed' : 'metal']);
    upper.position.set(x - 0.7, 2.7 + 1.25, z + 0.05);
    upper.rotation.y = rot + 0.06;
    upper.castShadow = upper.receiveShadow = true;
    view.scene.add(upper);
    addCollider(x - 0.7, 2.82, z, turned ? 2.5 : 4.4, 2.5, turned ? 4.4 : 2.5, 'container-top');
  });
}

function buildTower() {
  const x = 62, z = 46, deckY = 9.4, half = 5.2;
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.5, deckY, 0.5), M().beam);
    leg.position.set(x + sx * (half - 0.4), deckY / 2, z + sz * (half - 0.4));
    leg.castShadow = true;
    view.scene.add(leg);
    addCollider(x + sx * (half - 0.4), 0, z + sz * (half - 0.4), 0.5, deckY, 0.5, 'tower');
  }
  // Braces
  for (const s of [-1, 1]) {
    const brace = new THREE.Mesh(new THREE.BoxGeometry(0.2, deckY * 1.1, 0.2), M().beam);
    brace.position.set(x + s * (half - 0.4), deckY / 2, z);
    brace.rotation.z = s * 0.32;
    view.scene.add(brace);
  }
  const deck = new THREE.Mesh(new THREE.BoxGeometry(half * 2, 0.36, half * 2), M().wood);
  deck.position.set(x, deckY, z);
  deck.castShadow = deck.receiveShadow = true;
  view.scene.add(deck);
  addCollider(x, deckY - 0.18, z, half * 2, 0.36, half * 2, 'deck');

  // Railings, with a gap on the west side for the jump pad landing.
  for (const [dx, dz, w, d] of [[0, half - 0.2, half * 2, 0.16], [0, -half + 0.2, half * 2, 0.16], [half - 0.2, 0, 0.16, half * 2]]) {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(w, 1.05, d), M().woodDark);
    rail.position.set(x + dx, deckY + 0.7, z + dz);
    rail.castShadow = true;
    view.scene.add(rail);
    addCollider(x + dx, deckY + 0.18, z + dz, w, 1.05, d, 'rail');
  }
  // Open lookout: four posts and a small snow cap, so the deck keeps its view.
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.22, 3.2, 0.22), M().beam);
    post.position.set(x + sx * (half - 0.6), deckY + 1.8, z + sz * (half - 0.6));
    view.scene.add(post);
  }
  const cap = new THREE.Mesh(new THREE.ConeGeometry(half * 0.55, 1.1, 4), M().snow);
  cap.position.set(x, deckY + 4.6, z);
  cap.rotation.y = Math.PI / 4;
  view.scene.add(cap);
  // Ladder up the north face: a run of steps the player can mantle.
  for (let i = 0; i < 5; i++) {
    addBox(x + 1.8, i * 1.85, z + half + 0.2, 1.6, 0.3, 0.7, M().woodDark, { tag: 'step' });
  }
  addPad(x - half - 2.2, z, 13.5);
}

function buildMaze() {
  const ox = 54, oz = -54, cell = 3.4, n = 7;
  const walls = [
    [0, 0, 1, 0], [1, 0, 1, 0], [3, 0, 1, 0], [4, 0, 0, 1], [4, 1, 1, 0],
    [0, 1, 0, 1], [2, 1, 1, 0], [2, 2, 0, 1], [2, 3, 1, 0], [4, 2, 0, 1],
    [1, 3, 1, 0], [3, 3, 0, 1], [4, 4, 1, 0], [1, 5, 0, 1], [2, 5, 1, 0]
  ];
  walls.forEach(([cx, cz, horiz]) => {
    const w = horiz ? cell : 0.45, d = horiz ? 0.45 : cell;
    const wx = ox + (cx - n / 2) * cell, wz = oz + (cz - n / 2) * cell;
    addBox(wx, 0, wz, w, 2.6, d, M().snow, { tag: 'maze' });
  });
  // A prize at the middle: a high platform with a sniper perch.
  addBox(ox, 0, oz, 3.2, 1.1, 3.2, M().wood, { tag: 'maze' });
  const flag = new THREE.Mesh(new THREE.BoxGeometry(0.1, 2.2, 0.1), M().metal);
  flag.position.set(ox, 2.2, oz);
  view.scene.add(flag);
  const cloth = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 0.9), M().red);
  cloth.position.set(ox + 0.78, 2.9, oz);
  view.scene.add(cloth);
}

function buildLake() {
  const x = -58, z = 40, r = 19;
  const ice = new THREE.Mesh(new THREE.CircleGeometry(r, 48), M().ice);
  ice.rotation.x = -Math.PI / 2;
  ice.position.set(x, 0.05, z);
  ice.receiveShadow = true;
  view.scene.add(ice);
  world.lake = { x, z, r };
  // Ice blocks and a fishing hut on the lake
  for (const [dx, dz, s] of [[-7, 5, 1.6], [8, -6, 2.1], [3, 9, 1.2]]) {
    addBox(x + dx, 0, z + dz, s, s * 0.9, s, M().ice, { tag: 'ice' });
  }
  cabin(x + 11, z + 8, 5.4, 4.4, 2.4, 0.6, 'red');
}

function buildForest() {
  const pineGeo = new THREE.ConeGeometry(1, 1, 7);
  const trunkGeo = new THREE.CylinderGeometry(0.18, 0.26, 1, 6);
  const rand = mulberry(1337);
  let placed = 0;
  const clusters = [
    { x: -20, z: -70, r: 16, n: 26 }, { x: 70, z: 30, r: 18, n: 22 },
    { x: -74, z: -46, r: 14, n: 16 }, { x: 30, z: 54, r: 13, n: 14 }
  ];
  const addPine = (x, z, scale) => {
    const h = (4.2 + rand() * 4.4) * scale;
    const trunk = new THREE.Mesh(trunkGeo, M().woodDark);
    trunk.scale.set(1.1 * scale, h * 0.34, 1.1 * scale);
    trunk.position.set(x, (h * 0.34) / 2, z);
    trunk.castShadow = true;
    view.scene.add(trunk);
    for (let i = 0; i < 3; i++) {
      const r = (1.9 - i * 0.45) * scale;
      const cone = new THREE.Mesh(pineGeo, i === 2 ? M().pineSnow : M().pine);
      cone.scale.set(r, h * 0.46, r);
      cone.position.set(x, h * 0.22 + i * h * 0.24, z);
      cone.castShadow = true;
      view.scene.add(cone);
    }
    addCollider(x, 0, z, 0.75 * scale, h * 0.55, 0.75 * scale, 'tree');
    placed++;
  };
  clusters.forEach((c) => {
    for (let i = 0; i < c.n; i++) {
      const a = rand() * Math.PI * 2, rr = Math.sqrt(rand()) * c.r;
      const x = c.x + Math.cos(a) * rr, z = c.z + Math.sin(a) * rr;
      if (Math.hypot(x, z) > world.radius - 4) continue;
      addPine(x, z, 0.85 + rand() * 0.5);
    }
  });
  // Ring of trees just inside the fence so the horizon reads as forest.
  for (let i = 0; i < 46; i++) {
    const a = (i / 46) * Math.PI * 2 + 0.05;
    const rr = world.radius - 3 - rand() * 7;
    addPine(Math.cos(a) * rr, Math.sin(a) * rr, 1 + rand() * 0.6);
  }
  world.trees = placed;
}

function buildMounds() {
  const rand = mulberry(99);
  const spots = [
    [-30, 44], [-12, 58], [16, 44], [34, 30], [-44, -30], [8, 20], [52, 18],
    [-60, 6], [68, -46], [20, -50], [-18, -54], [46, -20]
  ];
  spots.forEach(([x, z]) => {
    const r = 2.6 + rand() * 2.2, h = 1.1 + rand() * 0.9;
    const mound = new THREE.Mesh(new THREE.SphereGeometry(r, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2), M().snow);
    mound.scale.y = h / r;
    mound.position.set(x, 0, z);
    mound.castShadow = mound.receiveShadow = true;
    view.scene.add(mound);
    addCollider(x, 0, z, r * 1.2, h * 0.85, r * 1.2, 'mound');
  });
}

function addPad(x, z, power) {
  const g = new THREE.Group();
  g.position.set(x, 0.06, z);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(1.5, 0.16, 8, 28), M().green);
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.08;
  g.add(ring);
  const disc = new THREE.Mesh(new THREE.CircleGeometry(1.45, 24), new THREE.MeshStandardMaterial({ color: 0x1f7a4d, emissive: 0x2fbf71, emissiveIntensity: 0.9, roughness: 0.5, transparent: true, opacity: 0.55 }));
  disc.rotation.x = -Math.PI / 2;
  disc.position.y = 0.1;
  g.add(disc);
  const arrow = new THREE.Mesh(new THREE.ConeGeometry(0.5, 0.9, 4), M().gold);
  arrow.position.y = 0.75;
  g.add(arrow);
  view.scene.add(g);
  world.pads.push({ x, z, power: power || 17, mesh: g, ring, disc });
}

function buildPads() {
  addPad(-12, 10);
  addPad(18, 12);
  addPad(-40, 26);
  addPad(30, -34);
  addPad(-6, -18);
  addPad(4, 40);
}

function buildLamps() {
  const spots = [[-10, -2], [10, 6], [-30, 8], [30, -6], [-52, 20], [56, 12], [0, 30], [-4, -26]];
  spots.forEach(([x, z], i) => {
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.14, 5.2, 6), M().dark);
    pole.position.set(x, 2.6, z);
    pole.castShadow = true;
    view.scene.add(pole);
    addCollider(x, 0, z, 0.34, 5.2, 0.34, 'lamp');
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.34, 12, 10), M().lamp);
    head.position.set(x, 5.2, z);
    view.scene.add(head);
    if (i < 6) {
      const light = new THREE.PointLight(0xffc27a, 1.15, 22, 2);
      light.position.set(x, 5.1, z);
      view.scene.add(light);
      world.lamps.push(light);
    }
    const halo = new THREE.Sprite(new THREE.SpriteMaterial({
      map: softDot(), color: 0xffd79a, transparent: true, opacity: 0.32,
      blending: THREE.AdditiveBlending, depthWrite: false, fog: false
    }));
    halo.scale.set(1.7, 1.7, 1);
    halo.position.set(x, 5.2, z);
    view.scene.add(halo);
  });
}

function buildCentralTree() {
  const x = 0, z = 0;
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.85, 7, 8), M().woodDark);
  trunk.position.set(x, 3.5, z);
  trunk.castShadow = true;
  view.scene.add(trunk);
  addCollider(x, 0, z, 1.2, 7, 1.2, 'tree');
  for (let i = 0; i < 5; i++) {
    const r = 5.4 - i * 0.85;
    const cone = new THREE.Mesh(new THREE.ConeGeometry(r, 3.6, 9), i === 4 ? M().pineSnow : M().pine);
    cone.position.set(x, 5 + i * 2.1, z);
    cone.castShadow = true;
    view.scene.add(cone);
  }
  // String lights spiralling the tree
  const pts = [];
  for (let i = 0; i < 120; i++) {
    const t = i / 120;
    const a = t * Math.PI * 12;
    const rr = 4.6 * (1 - t) + 0.4;
    pts.push(new THREE.Vector3(Math.cos(a) * rr, 1.5 + t * 10.5, Math.sin(a) * rr));
  }
  const bulbGeo = new THREE.SphereGeometry(0.075, 6, 5);
  const colors = [0xff5d5d, 0xffd166, 0x6ee7b7, 0x93c5fd];
  pts.forEach((p, i) => {
    const bulb = new THREE.Mesh(bulbGeo, new THREE.MeshBasicMaterial({ color: colors[i % 4] }));
    bulb.position.copy(p);
    view.scene.add(bulb);
  });
  // Gifts at the base
  const giftMats = [M().red, M().green, M().gold];
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const s = 0.7 + (i % 3) * 0.2;
    addBox(Math.cos(a) * 2.6, 0, Math.sin(a) * 2.6, s, s, s, giftMats[i % 3], { tag: 'gift', collide: false });
  }
}

function makeSign(text, w, h, fg, bg) {
  const c = document.createElement('canvas');
  c.width = 512; c.height = Math.round(512 * (h / w));
  const ctx = c.getContext('2d');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, c.width, c.height);
  ctx.strokeStyle = fg;
  ctx.lineWidth = 10;
  ctx.strokeRect(12, 12, c.width - 24, c.height - 24);
  ctx.fillStyle = fg;
  ctx.font = 'bold 96px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, c.width / 2, c.height / 2);
  const tex = new THREE.CanvasTexture(c);
  tex.encoding = THREE.sRGBEncoding;
  return new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: tex, side: THREE.DoubleSide }));
}

function buildWayfinding() {
  const labels = [['LODGE', -12], ['TOWER', 96], ['MAZE', -62], ['LAKE', 180]];
  labels.forEach(([text, deg]) => {
    const a = (deg * Math.PI) / 180;
    const x = Math.cos(a) * 13, z = Math.sin(a) * 13;
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.14, 2.4, 0.14), M().woodDark);
    post.position.set(x, 1.2, z);
    view.scene.add(post);
    const sign = makeSign(text, 2.4, 0.6, '#f8fafc', '#16222c');
    sign.position.set(x, 2.1, z);
    sign.lookAt(0, 2.1, 0);
    view.scene.add(sign);
    addCollider(x, 0, z, 0.3, 2.4, 0.3, 'sign');
  });
}

/* ------------------------------------------------------------ dynamic props */

export function makeCrate(x, z, size, matName, y) {
  const s = size || 1.15;
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(s, s, s), M()[matName || 'wood']);
  mesh.castShadow = mesh.receiveShadow = true;
  mesh.position.set(x, (y || 0) + s / 2, z);
  mesh.rotation.y = Math.random() * 0.5 - 0.25;
  view.scene.add(mesh);
  // Corner battens so a crate reads as a crate at distance
  const trim = new THREE.Mesh(new THREE.BoxGeometry(s * 1.02, s * 0.09, s * 1.02), M().woodDark);
  trim.position.y = s * 0.32;
  mesh.add(trim);
  const trim2 = trim.clone();
  trim2.position.y = -s * 0.32;
  mesh.add(trim2);

  const prop = {
    mesh, size: s, kind: 'crate',
    x: mesh.position.x, y: mesh.position.y, z: mesh.position.z,
    vx: 0, vy: 0, vz: 0, held: false, mass: s * s,
    home: { x, z, y: (y || 0) + s / 2 }
  };
  world.props.push(prop);
  return prop;
}

export function makeBarrel(x, z, y) {
  const r = 0.46, h = 1.15;
  const mesh = new THREE.Group();
  const body = new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, 14), M().metalRed);
  body.castShadow = body.receiveShadow = true;
  mesh.add(body);
  for (const yy of [-0.3, 0.3]) {
    const band = new THREE.Mesh(new THREE.CylinderGeometry(r * 1.04, r * 1.04, 0.09, 14), M().dark);
    band.position.y = yy;
    mesh.add(band);
  }
  mesh.position.set(x, (y || 0) + h / 2, z);
  view.scene.add(mesh);
  const prop = {
    mesh, size: 0.95, kind: 'barrel', height: h, radius: r,
    x, y: (y || 0) + h / 2, z: mesh.position.z,
    vx: 0, vy: 0, vz: 0, held: false, mass: 1.4,
    home: { x, z, y: (y || 0) + h / 2 }
  };
  world.props.push(prop);
  return prop;
}

function buildProps() {
  const spots = [
    [-16, -8, 1.3], [-14.5, -9, 1.0], [16, -6, 1.2], [18, 8, 1.0], [4, 8, 1.3],
    [-8, 18, 1.1], [34, -2, 1.2], [-34, -6, 1.3], [10, -22, 1.2], [-26, 14, 1.0],
    [52, 22, 1.3], [-48, 12, 1.1], [22, 34, 1.2], [-62, -14, 1.0], [44, -26, 1.2]
  ];
  spots.forEach(([x, z, s]) => makeCrate(x, z, s, Math.random() > 0.45 ? 'wood' : 'paint'));
  // A short stack the player can climb and knock over
  makeCrate(6, -10, 1.3, 'wood', 1.35);
  makeCrate(-18, 22, 1.2, 'wood', 1.25);
  [[-20, -12], [20, 14], [-6, 26], [40, 18], [-44, 6], [56, -34], [12, -40], [-30, 52]].forEach(([x, z]) => makeBarrel(x, z));
}

/* ------------------------------------------------------------------- builder */

function mulberry(a) {
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function buildWorld() {
  buildGround();
  buildPerimeter();
  buildVillage();
  buildCentralTree();
  buildContainers();
  buildTower();
  buildMaze();
  buildLake();
  buildForest();
  buildMounds();
  buildPads();
  buildLamps();
  buildWayfinding();
  buildProps();

  world.spawns = {
    player: { x: -8, y: 0.1, z: 46, yaw: 0 },
    rival: { x: 0, y: 0.1, z: -16, yaw: 0 }
  };
  return world;
}

/* -------------------------------------------------------------- query helpers */

export function groundHeightAt(x, z) {
  return 0;
}

export function nearestPad(x, z) {
  for (const pad of world.pads) {
    if (Math.hypot(x - pad.x, z - pad.z) < 1.55) return pad;
  }
  return null;
}

export function inLake(x, z) {
  if (!world.lake) return false;
  return Math.hypot(x - world.lake.x, z - world.lake.z) < world.lake.r;
}
