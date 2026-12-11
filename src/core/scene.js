/* Renderer, camera, sky, light and materials.
   Owns everything that draws, nothing that decides. */

import { CONFIG } from './config.js';

export const view = {
  renderer: null,
  scene: null,
  camera: null,
  viewmodel: null,
  sun: null,
  hemi: null,
  mats: {},
  snow: null,
  maxAniso: 4,
  ready: false
};

const clock = new THREE.Clock();
export { clock };

export function initView(container) {
  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance', stencil: false });
  renderer.outputEncoding = THREE.sRGBEncoding;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.95;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
  renderer.setSize(window.innerWidth, window.innerHeight, false);
  container.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(0xc9d8e4, 0.0062);

  const camera = new THREE.PerspectiveCamera(CONFIG.look.fov, window.innerWidth / window.innerHeight, 0.06, 900);
  camera.rotation.order = 'YXZ';
  scene.add(camera);

  const viewmodel = new THREE.Group();
  viewmodel.visible = false;
  camera.add(viewmodel);

  view.renderer = renderer;
  view.scene = scene;
  view.camera = camera;
  view.viewmodel = viewmodel;
  view.maxAniso = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  view.ready = true;

  buildSky();
  buildLights();
  view.mats = buildMaterials();
  buildSnowfall();

  window.addEventListener('resize', resize);
  return view;
}

export function resize() {
  if (!view.renderer) return;
  view.camera.aspect = window.innerWidth / window.innerHeight;
  view.camera.updateProjectionMatrix();
  view.renderer.setSize(window.innerWidth, window.innerHeight, false);
}

/* ------------------------------------------------------------------- sky dome */

function buildSky() {
  const canvas = document.createElement('canvas');
  canvas.width = 32;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  const g = ctx.createLinearGradient(0, 0, 0, 256);
  g.addColorStop(0.0, '#33506b');
  g.addColorStop(0.18, '#3f5f7c');
  g.addColorStop(0.34, '#5b7c98');
  g.addColorStop(0.52, '#8ea8bd');
  g.addColorStop(0.62, '#b9cbd9');
  g.addColorStop(0.75, '#c9d8e4');
  g.addColorStop(1.0, '#dbe6ee');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 32, 256);
  const tex = new THREE.CanvasTexture(canvas);
  tex.encoding = THREE.sRGBEncoding;
  const sky = new THREE.Mesh(
    new THREE.SphereGeometry(620, 32, 24),
    new THREE.MeshBasicMaterial({ map: tex, side: THREE.BackSide, fog: false, depthWrite: false })
  );
  sky.renderOrder = -1;
  view.scene.add(sky);
  view.sky = sky;

  // Low sun disc behind the clouds: a soft glowing card, not a lamp.
  const glow = document.createElement('canvas');
  glow.width = glow.height = 128;
  const gc = glow.getContext('2d');
  const rg = gc.createRadialGradient(64, 64, 0, 64, 64, 64);
  rg.addColorStop(0, 'rgba(255,246,224,0.95)');
  rg.addColorStop(0.25, 'rgba(255,238,205,0.5)');
  rg.addColorStop(1, 'rgba(255,240,210,0)');
  gc.fillStyle = rg;
  gc.fillRect(0, 0, 128, 128);
  const sunSprite = new THREE.Sprite(new THREE.SpriteMaterial({
    map: new THREE.CanvasTexture(glow), blending: THREE.AdditiveBlending, depthWrite: false, fog: false, transparent: true
  }));
  sunSprite.scale.set(86, 86, 1);
  sunSprite.position.set(-220, 150, -420);
  view.scene.add(sunSprite);
}

/* -------------------------------------------------------------------- lights */

function buildLights() {
  const hemi = new THREE.HemisphereLight(0xdcecf8, 0x6a7583, 0.68);
  view.scene.add(hemi);
  view.hemi = hemi;

  const sun = new THREE.DirectionalLight(0xfff4e2, 1.35);
  sun.position.set(-70, 92, -120);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.camera.near = 10;
  sun.shadow.camera.far = 320;
  sun.shadow.camera.left = -110;
  sun.shadow.camera.right = 110;
  sun.shadow.camera.top = 110;
  sun.shadow.camera.bottom = -110;
  sun.shadow.bias = -0.0009;
  sun.shadow.normalBias = 0.04;
  view.scene.add(sun);
  view.scene.add(sun.target);
  view.sun = sun;
}

/* ----------------------------------------------------------------- materials */

let assetFailures = [];

function texUrl(rel) { return 'assets/' + rel + '?v=3'; }

function loadTexture(rel, srgb) {
  return new Promise((resolve) => {
    new THREE.TextureLoader().load(texUrl(rel), (tex) => {
      tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
      tex.encoding = srgb ? THREE.sRGBEncoding : THREE.LinearEncoding;
      tex.anisotropy = view.maxAniso;
      resolve(tex);
    }, undefined, () => { assetFailures.push(rel); resolve(null); });
  });
}

const SETS = {
  snow: ['tex2/snow_02_diff_2k.jpg', 'tex2/snow_02_nor_gl_2k.jpg', 'tex2/snow_02_rough_2k.jpg'],
  wood: ['tex2/wood_planks_diff_2k.jpg', 'tex2/wood_planks_nor_gl_2k.jpg', 'tex2/wood_planks_rough_2k.jpg'],
  metal: ['tex/metal_plate_diff_1k.jpg', 'tex/metal_plate_nor_gl_1k.jpg', 'tex/metal_plate_rough_1k.jpg'],
  paint: ['tex/painted_concrete_diff_1k.jpg', 'tex/painted_concrete_nor_gl_1k.jpg', 'tex/painted_concrete_rough_1k.jpg'],
  concrete: ['tex/concrete_wall_008_diff_1k.jpg', 'tex/concrete_wall_008_nor_gl_1k.jpg', 'tex/concrete_wall_008_rough_1k.jpg'],
  floor: ['tex/concrete_floor_worn_001_diff_1k.jpg', 'tex/concrete_floor_worn_001_nor_gl_1k.jpg', 'tex/concrete_floor_worn_001_rough_1k.jpg'],
  snowFine: ['tex2/snow_02_diff_2k.jpg', 'tex2/snow_02_nor_gl_2k.jpg', 'tex2/snow_02_rough_2k.jpg']
};

export const assets = { sets: {}, hdr: null };

export async function loadAssets(onProgress) {
  const names = Object.keys(SETS);
  const total = names.length * 3 + 1;
  let done = 0;
  const tick = (label) => {
    done++;
    if (onProgress) onProgress(done / total, label);
  };

  await Promise.all(names.map(async (name) => {
    const [diff, nor, rough] = await Promise.all(SETS[name].map((f, i) => loadTexture(f, i === 0)));
    assets.sets[name] = { map: diff, normal: nor, rough: rough };
    tick('SURFACES ' + Math.round((done / total) * 100) + '%');
  }));

  assets.hdr = await new Promise((resolve) => {
    new THREE.RGBELoader().load(texUrl('hdr/winter_field_2k.hdr'), (tex) => {
      tex.mapping = THREE.EquirectangularReflectionMapping;
      tick('SKY LIGHT');
      resolve(tex);
    }, undefined, () => { assetFailures.push('hdr'); tick('SKY LIGHT'); resolve(null); });
  });

  if (assets.hdr) {
    view.scene.environment = assets.hdr;
    view.scene.environmentIntensity = 0.7;
  }
  if (assetFailures.length) console.warn('assets missing:', assetFailures);
  rebuildMaterials();
  return assets;
}

export function rebuildMaterials() {
  view.mats = buildMaterials();
  return view.mats;
}

function repeatOf(tex, x, y) {
  if (!tex) return null;
  const t = tex.clone();
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(x, y);
  t.needsUpdate = true;
  return t;
}

export function stdMat(opts) {
  const rep = opts.repeat || [1, 1];
  const m = new THREE.MeshStandardMaterial({
    color: opts.color === undefined ? 0xffffff : opts.color,
    roughness: opts.roughness === undefined ? 0.86 : opts.roughness,
    metalness: opts.metalness === undefined ? 0 : opts.metalness,
    map: opts.map ? repeatOf(opts.map, rep[0], rep[1]) : null,
    normalMap: opts.normal ? repeatOf(opts.normal, rep[0], rep[1]) : null,
    roughnessMap: opts.rough ? repeatOf(opts.rough, rep[0], rep[1]) : null,
    envMapIntensity: opts.env === undefined ? 0.65 : opts.env,
    emissive: opts.emissive === undefined ? 0x000000 : opts.emissive,
    emissiveIntensity: opts.emissiveIntensity === undefined ? 1 : opts.emissiveIntensity,
    transparent: !!opts.transparent,
    opacity: opts.opacity === undefined ? 1 : opts.opacity,
    side: opts.side || THREE.FrontSide,
    flatShading: !!opts.flat,
    depthWrite: opts.depthWrite === undefined ? true : opts.depthWrite
  });
  return m;
}

function buildMaterials() {
  const s = assets.sets;
  const set = (name) => s[name] || {};
  return {
    snow: stdMat({ ...set('snow'), repeat: [1, 1], color: 0xffffff, roughness: 0.92, env: 0.5 }),
    snowTrack: stdMat({ ...set('snowFine'), repeat: [2, 2], color: 0xdfe9f2, roughness: 0.95 }),
    wood: stdMat({ ...set('wood'), repeat: [2, 1], color: 0xb98a5c, roughness: 0.8 }),
    woodDark: stdMat({ ...set('wood'), repeat: [2, 1], color: 0x7b5433, roughness: 0.85 }),
    beam: stdMat({ ...set('wood'), repeat: [1, 2], color: 0x8a6039, roughness: 0.88 }),
    metal: stdMat({ ...set('metal'), repeat: [2, 1], color: 0x9aa7b3, roughness: 0.55, metalness: 0.65 }),
    metalRed: stdMat({ ...set('metal'), repeat: [2, 1], color: 0xa3382f, roughness: 0.6, metalness: 0.4 }),
    metalGreen: stdMat({ ...set('metal'), repeat: [2, 1], color: 0x2f6b48, roughness: 0.6, metalness: 0.4 }),
    paint: stdMat({ ...set('paint'), repeat: [2, 1], color: 0xd7e0e8, roughness: 0.8 }),
    paintRed: stdMat({ ...set('paint'), repeat: [2, 1], color: 0xb63c33, roughness: 0.78 }),
    concrete: stdMat({ ...set('concrete'), repeat: [2, 1], color: 0x9aa3ab, roughness: 0.9 }),
    floor: stdMat({ ...set('floor'), repeat: [4, 4], color: 0x8b949c, roughness: 0.92 }),
    ice: new THREE.MeshStandardMaterial({ color: 0x9fc7dd, roughness: 0.14, metalness: 0.1, transparent: true, opacity: 0.86, envMapIntensity: 1.4 }),
    glass: new THREE.MeshStandardMaterial({ color: 0xcfe3ee, roughness: 0.08, metalness: 0.2, transparent: true, opacity: 0.35, envMapIntensity: 1.6 }),
    lamp: new THREE.MeshStandardMaterial({ color: 0xffe6b0, emissive: 0xffc861, emissiveIntensity: 2.4, roughness: 0.4 }),
    red: new THREE.MeshStandardMaterial({ color: 0xc0392b, roughness: 0.62 }),
    green: new THREE.MeshStandardMaterial({ color: 0x1f7a4d, roughness: 0.7 }),
    gold: new THREE.MeshStandardMaterial({ color: 0xd9b45a, roughness: 0.35, metalness: 0.7 }),
    dark: new THREE.MeshStandardMaterial({ color: 0x2b3138, roughness: 0.7, metalness: 0.3 }),
    pine: new THREE.MeshStandardMaterial({ color: 0x1d3b33, roughness: 0.9, flatShading: true }),
    pineSnow: new THREE.MeshStandardMaterial({ color: 0xe8f1f7, roughness: 0.95, flatShading: true }),
    rock: new THREE.MeshStandardMaterial({ color: 0x6d747c, roughness: 0.95, flatShading: true }),
    rope: new THREE.MeshStandardMaterial({ color: 0x4a3a2a, roughness: 0.95 })
  };
}

/* ------------------------------------------------------------------ snowfall */

const SNOW_COUNT = 2600;
export const snowState = { points: null, vel: null, count: SNOW_COUNT, box: 110 };

function buildSnowfall() {
  const positions = new Float32Array(SNOW_COUNT * 3);
  const vel = new Float32Array(SNOW_COUNT * 3);
  const box = snowState.box;
  for (let i = 0; i < SNOW_COUNT; i++) {
    positions[i * 3] = (Math.random() - 0.5) * box * 2;
    positions[i * 3 + 1] = Math.random() * 42;
    positions[i * 3 + 2] = (Math.random() - 0.5) * box * 2;
    vel[i * 3] = (Math.random() - 0.5) * 0.7;
    vel[i * 3 + 1] = -1.4 - Math.random() * 2.2;
    vel[i * 3 + 2] = (Math.random() - 0.5) * 0.7;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));

  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 32;
  const ctx = canvas.getContext('2d');
  const g = ctx.createRadialGradient(16, 16, 0, 16, 16, 16);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.45, 'rgba(255,255,255,0.7)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 32, 32);
  const tex = new THREE.CanvasTexture(canvas);

  const mat = new THREE.PointsMaterial({
    size: 0.19, map: tex, transparent: true, depthWrite: false,
    opacity: 0.85, sizeAttenuation: true, color: 0xffffff, fog: true
  });
  const points = new THREE.Points(geo, mat);
  points.frustumCulled = false;
  view.scene.add(points);
  snowState.points = points;
  snowState.vel = vel;
}

let dotTex = null;
export function softDot() {
  if (dotTex) return dotTex;
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, 'rgba(255,255,255,0.95)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 64);
  dotTex = new THREE.CanvasTexture(c);
  return dotTex;
}

export function updateSnowfall(dt, playerPos) {
  if (!snowState.points) return;
  const pos = snowState.points.geometry.attributes.position.array;
  const vel = snowState.vel;
  const box = snowState.box;
  const t = performance.now() * 0.0004;
  for (let i = 0; i < SNOW_COUNT; i++) {
    const i3 = i * 3;
    pos[i3] += (vel[i3] + Math.sin(t + i) * 0.25) * dt;
    pos[i3 + 1] += vel[i3 + 1] * dt;
    pos[i3 + 2] += (vel[i3 + 2] + Math.cos(t * 0.8 + i) * 0.25) * dt;
    if (pos[i3 + 1] < -2) pos[i3 + 1] += 44;
    if (pos[i3] - playerPos.x > box) pos[i3] -= box * 2;
    if (pos[i3] - playerPos.x < -box) pos[i3] += box * 2;
    if (pos[i3 + 2] - playerPos.z > box) pos[i3 + 2] -= box * 2;
    if (pos[i3 + 2] - playerPos.z < -box) pos[i3 + 2] += box * 2;
  }
  snowState.points.geometry.attributes.position.needsUpdate = true;
}
