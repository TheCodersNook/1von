/* JSFiddle build: a fiddle has no local files, so assets load from the hosted site. */
window.LIGHTTAG_ASSET_BASE = 'https://thecodersnook.github.io/1von/northpole/assets/';

/* ============================================================================
   LIGHT TAG — 1v1 online first-person arena — BUILD 1.3
   ----------------------------------------------------------------------------
   Everything runs in the browser. Three.js and PeerJS are served from assets/lib,
   with the pinned CDN as a second try. Real GLB characters and a real PBR texture
   set are served from assets/ in this repository.
   Multiplayer is peer-to-peer (WebRTC) with the host as authority for
   damage, score, health and the match clock.
   ============================================================================ */
(function () {
  'use strict';

  /* ------------------------------------------------------------------ config */

  var CFG = {
    matchSeconds: 180,
    bodyHeight: 1.78,
    eyeHeight: 1.64,
    radius: 0.36,
    walkSpeed: 4.5,
    sprintSpeed: 7.6,
    focusSpeed: 2.7,
    accel: 14,
    jumpSpeed: 6.6,
    gravity: 20.5,
    stepHeight: 0.42,
    respawnDelay: 3.2,
    sendHz: 20,
    snapHz: 20,
    maxPingList: 6
  };

  // Build 1.3 serves every asset from this repository first. The pinned public CDN
  // is only a second try, so a slow or blocked CDN cannot stop the game from loading.
  // A JSFiddle build sets window.LIGHTTAG_ASSET_BASE to the hosted asset folder.
  var ASSET_BASE = (typeof window !== 'undefined' && window.LIGHTTAG_ASSET_BASE) || 'assets/';
  var ASSET_V = '?v=1.3';

  var ASSETS = {
    characters: {
      alpha: ASSET_BASE + 'models/Soldier.glb' + ASSET_V,
      bravo: ASSET_BASE + 'models/Xbot.glb' + ASSET_V
    },
    furniture: ASSET_BASE + 'models/GlamVelvetSofa.glb' + ASSET_V,
    cdn: {
      characters: {
        alpha: 'https://cdn.jsdelivr.net/gh/mrdoob/three.js@r147/examples/models/gltf/Soldier.glb',
        bravo: 'https://cdn.jsdelivr.net/gh/mrdoob/three.js@r147/examples/models/gltf/Xbot.glb'
      }
    },
    tex: function (set, map) {
      return ASSET_BASE + 'tex/' + set + '_' + map + '_1k.jpg' + ASSET_V;
    },
    texCdn: function (set, map) {
      return 'https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/' + set + '/' + set + '_' + map + '_1k.jpg';
    }
  };

  var WEAPONS = [
    {
      id: 'spectra',
      name: 'SPECTRA-9 PULSE',
      mode: 'HITSCAN BEAM',
      color: 0x4fd2ff,
      css: '#4fd2ff',
      damage: 11,
      rate: 0.13,
      mag: 30,
      reload: 1.55,
      spread: 0.0075,
      focusSpread: 0.0016,
      range: 70,
      pellets: 1,
      mode2: 'beam'
    },
    {
      id: 'helios',
      name: 'HELIOS FLARE',
      mode: 'BOLT · SPLASH TAG',
      color: 0xffb340,
      css: '#ffb340',
      damage: 24,
      splash: 14,
      splashRadius: 3.2,
      rate: 0.72,
      mag: 8,
      reload: 2.0,
      spread: 0.011,
      focusSpread: 0.003,
      range: 65,
      pellets: 1,
      mode2: 'bolt'
    },
    {
      id: 'nova',
      name: 'NOVA SCATTER',
      mode: 'WIDE EMITTER',
      color: 0xb784ff,
      css: '#b784ff',
      damage: 8,
      rate: 0.8,
      mag: 6,
      reload: 2.15,
      spread: 0.055,
      focusSpread: 0.032,
      range: 24,
      pellets: 7,
      mode2: 'spread'
    }
  ];

  var TEAM = {
    alpha: { color: 0xffb340, css: '#ffb340', name: 'ALPHA' },
    bravo: { color: 0x4fd2ff, css: '#4fd2ff', name: 'BRAVO' }
  };

  var SPAWNS = {
    alpha: { x: -4.5, z: 16.5, yaw: 0 },
    bravo: { x: 0, z: -18, yaw: Math.PI }
  };

  /* --------------------------------------------------------------------- dom */

  var $ = function (id) { return document.getElementById(id); };
  var el = {
    stage: $('stage'),
    hud: $('hud'),
    crosshair: $('crosshair'),
    chL: $('chL'), chR: $('chR'), chT: $('chT'), chB: $('chB'),
    loading: $('loading'),
    loadpct: $('loadpct'),
    loadtip: $('loadtip'),
    title: $('title'),
    btnTitle: $('btnTitle'),
    menu: $('menu'),
    lobby: $('sessionIdle'),
    roompanel: $('sessionCard'),
    callsign: $('callsign'),
    btnCreate: $('btnCreate'),
    btnJoin: $('btnJoin'),
    joinrow: $('joinrow'),
    codeInput: $('codeInput'),
    btnConnect: $('btnConnect'),
    btnCancel: $('btnCancel'),
    btnCopy: $('btnCopy'),
    roomcode: $('roomcode'),
    connmsg: $('connmsg'),
    connmsg2: $('connmsg2'),
    spinner: $('spinner'),
    loadtext: $('loadtext'),
    loadbar: document.querySelector('#loading .lbar i'),
    scoreA: $('scoreA'),
    scoreB: $('scoreB'),
    clock: $('clock'),
    clockbox: $('clockbox'),
    hpbar: $('hpbar'),
    hpghost: $('hpghost'),
    hpnum: $('hpnum'),
    hpstate: $('hpstate'),
    hpwrap: $('hpwrap'),
    netdot: $('netdot'),
    nettext: $('nettext'),
    pingtext: $('pingtext'),
    gearname: $('gearname'),
    gearmode: $('gearmode'),
    ammonum: $('ammonum'),
    ammomax: $('ammomax'),
    gearlist: document.querySelectorAll('#gearslots .slot'),
    radar: $('radar'),
    killfeed: $('killfeed'),
    hitmarker: $('hitmarker'),
    lockmsg: $('lockmsg'),
    damage: $('damage'),
    results: $('results'),
    resTitle: $('resTitle'),
    resSub: $('resSub'),
    resA: $('resA'),
    resB: $('resB'),
    btnBack: $('btnBack'),
    toast: $('toast'),
    vignette: $('vignette'),
    profName: $('profName'),
    menuLink: $('menuLink'),
    footstatus: $('footstatus'),
    stateAlpha: $('stateAlpha'),
    stateBravo: $('stateBravo'),
    slotAlpha: $('slotAlpha'),
    slotBravo: $('slotBravo'),
    sensRange: $('sensRange'),
    sensVal: $('sensVal'),
    btnSolo: $('btnSolo'),
    loaderr: $('loaderr'),
    loaderrlist: $('loaderrlist'),
    btnRetry: $('btnRetry'),
    btnContinue: $('btnContinue'),
    pause: $('pause'),
    pauseSub: $('pauseSub'),
    pauseSettings: $('pauseSettings'),
    pauseSens: $('pauseSens'),
    pauseSensVal: $('pauseSensVal'),
    btnResume: $('btnResume'),
    btnPauseSettings: $('btnPauseSettings'),
    btnReport: $('btnReport'),
    btnQuitMatch: $('btnQuitMatch')
  };

  /* ------------------------------------------------------------------- state */

  // Small safe wrapper around localStorage: a blocked store must never break the game.
  var STORE = {
    get: function (key, fallback) {
      try {
        var raw = window.localStorage.getItem('lighttag.' + key);
        return raw === null ? fallback : JSON.parse(raw);
      } catch (e) { return fallback; }
    },
    set: function (key, value) {
      try { window.localStorage.setItem('lighttag.' + key, JSON.stringify(value)); } catch (e) { /* private mode */ }
    }
  };

  var state = {
    booted: false,
    paused: false,
    assetsLoaded: false,
    mode: 'lobby',       // lobby | waiting | connecting | playing | ended
    role: null,          // host | guest
    solo: false,         // true while a practice match runs against the bot
    peer: null,
    conn: null,
    connected: false,
    pointerLocked: false,
    localSide: 'alpha',
    remoteSide: 'bravo',
    lastSnap: 0,
    lastSend: 0,
    lastPing: 0,
    ping: 0,
    pingSamples: [],
    reportedAssets: 0
  };

  var input = {
    keys: Object.create(null),
    yaw: 0,
    pitch: 0,
    firing: false,
    aiming: false,
    mouseDown: false,
    sens: 1
  };

  var local = {
    pos: new THREE.Vector3(0, 0, 12),
    vel: new THREE.Vector3(),
    vy: 0,
    grounded: true,
    yaw: 0,
    pitch: 0,
    speed: 0,
    side: 'alpha',
    alive: true,
    health: 100,
    score: 0,
    weapon: 0,
    ammo: [30, 8, 6],
    reloading: 0,
    cooldown: 0,
    jumpHeld: false,
    anim: 'idle',
    hitFlash: 0,
    bob: 0,
    recoil: 0,
    shake: 0,
    deathAt: 0
  };

  var remote = {
    pos: new THREE.Vector3(0, 0, -18),
    target: new THREE.Vector3(0, 0, -18),
    yaw: Math.PI,
    targetYaw: Math.PI,
    pitch: 0,
    side: 'bravo',
    alive: true,
    health: 100,
    anim: 'idle',
    speed: 0,
    lastSeen: 0,
    vel: new THREE.Vector3()
  };

  var soloSkill = 1;
  var bot = {
    active: false,
    skill: 1,
    cooldown: 1.2,
    strafeDir: 1,
    strafeTimer: 1.4,
    jumpCd: 1.5,
    lostTimer: 0,
    lastX: 0,
    lastZ: 0
  };

  var game = {
    running: false,
    timeLeft: CFG.matchSeconds,
    over: false,
    scores: { alpha: 0, bravo: 0 },
    health: { alpha: 100, bravo: 100 },
    deaths: { alpha: 0, bravo: 0 },
    lastFeed: 0
  };

  /* --------------------------------------------------------------- three core */

  var renderer, scene, camera, clock, pmrem, envRT;
  var colliders = [];
  var solids = [];          // meshes used for shot blocking
  var materials = {};
  var levelGroup, viewGroup, fxGroup;
  var weaponModels = [];
  var muzzleLight, muzzleFlash, muzzleTimer = 0;
  var texLoader;
  var avatarRig = { alpha: null, bravo: null };
  var maxAniso = 4;
  var tmpV = new THREE.Vector3();
  var tmpV2 = new THREE.Vector3();
  var tmpQ = new THREE.Quaternion();
  var raycaster = new THREE.Raycaster();

  function initRenderer() {
    renderer = new THREE.WebGLRenderer({
      antialias: true,
      powerPreference: 'high-performance',
      stencil: false
    });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.6));
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.outputEncoding = THREE.sRGBEncoding;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 0.8;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    el.stage.appendChild(renderer.domElement);
    renderer.domElement.setAttribute('aria-label', 'Light Tag arena view');

    scene = new THREE.Scene();
    scene.background = new THREE.Color(0x070b0f);
    scene.fog = new THREE.Fog(0x090f14, 22, 68);

    camera = new THREE.PerspectiveCamera(76, window.innerWidth / window.innerHeight, 0.06, 260);
    camera.rotation.order = 'YXZ';
    camera.position.set(0, CFG.eyeHeight, 16);

    clock = new THREE.Clock();
    maxAniso = Math.min(8, renderer.capabilities.getMaxAnisotropy());

    texLoader = new THREE.TextureLoader();
    texLoader.setCrossOrigin('anonymous');
  }

  /* ---------------------------------------------------------------- textures */

  /* A failed file is no longer silent. It is listed on the loading screen with a
     retry button, so a broken connection is visible to the player. */
  var loadFailures = [];

  function noteFailure(label, url) {
    console.warn('Asset failed:', label, url);
    for (var i = 0; i < loadFailures.length; i++) if (loadFailures[i].label === label) return;
    loadFailures.push({ label: label, url: url });
    renderLoadFailures();
  }

  function renderLoadFailures() {
    if (!el.loaderr || !el.loaderrlist) return;
    if (!loadFailures.length) { el.loaderr.classList.remove('on'); return; }
    var rows = '';
    for (var i = 0; i < loadFailures.length; i++) {
      rows += '<li>' + escapeHtml(loadFailures[i].label) + '</li>';
    }
    el.loaderrlist.innerHTML = rows;
    el.loaderr.classList.add('on');
  }

  function loadTexture(url, opts, fallbackUrl) {
    opts = opts || {};
    return new Promise(function (resolve) {
      attempt(url, false);

      function attempt(src, isFallback) {
        var settled = false;
        var timer = setTimeout(function () { if (!settled) { settled = true; fail(); } }, 15000);

        function fail() {
          clearTimeout(timer);
          if (!isFallback && fallbackUrl) { attempt(fallbackUrl, true); return; }
          noteFailure(opts.label || 'TEXTURE', src);
          resolve(null);
        }

        texLoader.load(src, function (tex) {
          if (settled) return;
          settled = true;
          clearTimeout(timer);
          tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
          tex.anisotropy = maxAniso;
          if (opts.srgb) tex.encoding = THREE.sRGBEncoding;
          if (opts.repeat) tex.repeat.set(opts.repeat[0], opts.repeat[1]);
          resolve(tex);
        }, undefined, fail);
      }
    });
  }

  var texJobs = [];
  function queueTex(set, map, srgb) {
    texJobs.push({
      key: set + ':' + map,
      url: ASSETS.tex(set, map),
      fallback: ASSETS.texCdn(set, map),
      label: 'TEXTURE ' + set + ' ' + map,
      srgb: srgb !== false
    });
  }

  function loadAllTextures(onStep) {
    queueTex('concrete_wall_008', 'diff');
    queueTex('concrete_wall_008', 'rough', false);
    queueTex('concrete_wall_008', 'nor_gl', false);
    queueTex('concrete_floor_worn_001', 'diff');
    queueTex('concrete_floor_worn_001', 'rough', false);
    queueTex('concrete_floor_worn_001', 'nor_gl', false);
    queueTex('metal_plate', 'diff');
    queueTex('metal_plate', 'rough', false);
    queueTex('metal_plate', 'nor_gl', false);
    queueTex('wood_planks', 'diff');
    queueTex('wood_planks', 'rough', false);
    queueTex('painted_concrete', 'diff');
    queueTex('painted_concrete', 'rough', false);

    var done = 0;
    return Promise.all(texJobs.map(function (job) {
      return loadTexture(job.url, { srgb: job.srgb, label: job.label }, job.fallback).then(function (tex) {
        done++;
        if (onStep) onStep(done, texJobs.length);
        return { key: job.key, tex: tex };
      });
    })).then(function (list) {
      var out = {};
      list.forEach(function (item) { out[item.key] = item.tex; });
      return out;
    });
  }

  /* --------------------------------------------------------------- materials */

  function pbr(opts) {
    var m = new THREE.MeshStandardMaterial({
      color: opts.color !== undefined ? opts.color : 0xffffff,
      map: opts.map || null,
      roughnessMap: opts.rough || null,
      normalMap: opts.normal || null,
      metalness: opts.metalness !== undefined ? opts.metalness : 0.0,
      roughness: opts.roughness !== undefined ? opts.roughness : 0.92,
      envMapIntensity: opts.envMapIntensity !== undefined ? opts.envMapIntensity : 0.5,
      transparent: !!opts.transparent,
      opacity: opts.opacity !== undefined ? opts.opacity : 1
    });
    if (m.normalMap) m.normalScale = new THREE.Vector2(0.7, 0.7);
    return m;
  }

  function buildMaterials(tex) {
    var wallDiff = tex['concrete_wall_008:diff'];
    var wallRough = tex['concrete_wall_008:rough'];
    var wallNor = tex['concrete_wall_008:nor_gl'];
    var floorDiff = tex['concrete_floor_worn_001:diff'];
    var floorRough = tex['concrete_floor_worn_001:rough'];
    var floorNor = tex['concrete_floor_worn_001:nor_gl'];
    var metalDiff = tex['metal_plate:diff'];
    var metalRough = tex['metal_plate:rough'];
    var metalNor = tex['metal_plate:nor_gl'];
    var woodDiff = tex['wood_planks:diff'];
    var woodRough = tex['wood_planks:rough'];
    var paintDiff = tex['painted_concrete:diff'];
    var paintRough = tex['painted_concrete:rough'];

    materials.concrete = pbr({ map: wallDiff, rough: wallRough, normal: wallNor, color: 0x9aa3a9, roughness: 0.95, envMapIntensity: 0.22 });
    materials.concreteDark = pbr({ map: wallDiff, rough: wallRough, normal: wallNor, color: 0x6f767c, roughness: 0.98, envMapIntensity: 0.2 });
    materials.floor = pbr({ map: floorDiff, rough: floorRough, normal: floorNor, color: 0xa8abab, roughness: 0.84, envMapIntensity: 0.3 });
    materials.floorPaint = pbr({ map: floorDiff, rough: floorRough, normal: floorNor, color: 0x7f878c, roughness: 0.72, envMapIntensity: 0.45 });
    materials.metal = pbr({ map: metalDiff, rough: metalRough, normal: metalNor, color: 0x9fa9b2, metalness: 0.82, roughness: 0.42, envMapIntensity: 1.0 });
    materials.metalDark = pbr({ map: metalDiff, rough: metalRough, normal: metalNor, color: 0x4a535c, metalness: 0.9, roughness: 0.44, envMapIntensity: 1.0 });
    materials.steel = pbr({ color: 0x7c868f, metalness: 0.9, roughness: 0.34, envMapIntensity: 0.8 });
    materials.wood = pbr({ map: woodDiff, rough: woodRough, color: 0x94714a, roughness: 0.82, envMapIntensity: 0.16 });
    materials.woodDark = pbr({ map: woodDiff, rough: woodRough, color: 0x6d5136, roughness: 0.86 });
    materials.ceiling = pbr({ map: floorDiff, rough: floorRough, color: 0x9aa1a5, roughness: 0.95, envMapIntensity: 0.3 });
    materials.weaponDark = pbr({ color: 0x14181c, metalness: 0.55, roughness: 0.45, envMapIntensity: 0.5 });
    materials.trim = pbr({ color: 0x1d2226, metalness: 0.6, roughness: 0.55 });
    materials.plant = pbr({ color: 0x2f4a2c, metalness: 0.0, roughness: 0.85 });
    materials.rubber = pbr({ color: 0x14181b, metalness: 0.1, roughness: 0.95 });

    materials.glass = new THREE.MeshPhysicalMaterial({
      color: 0xbcd7e4,
      metalness: 0.0,
      roughness: 0.06,
      transparent: true,
      opacity: 0.19,
      envMapIntensity: 1.6,
      clearcoat: 1.0,
      clearcoatRoughness: 0.05,
      side: THREE.DoubleSide,
      depthWrite: false
    });
    materials.screen = new THREE.MeshStandardMaterial({
      color: 0x071a24,
      emissive: 0x37c6f0,
      emissiveIntensity: 1.1,
      roughness: 0.35,
      metalness: 0.1
    });
    materials.lamp = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      emissive: 0xffe6bf,
      emissiveIntensity: 2.2,
      roughness: 0.5
    });
    materials.hazard = makeStripedMaterial();
    materials.sign = makeSignMaterial('LIGHT TAG', 'ARENA 04 · SECTOR 7');
  }

  function makeStripedMaterial() {
    var c = document.createElement('canvas');
    c.width = 128; c.height = 128;
    var g = c.getContext('2d');
    g.fillStyle = '#111417'; g.fillRect(0, 0, 128, 128);
    g.strokeStyle = '#d8b13a';
    g.lineWidth = 18;
    for (var i = -128; i < 256; i += 48) {
      g.beginPath(); g.moveTo(i, 0); g.lineTo(i + 128, 128); g.stroke();
    }
    var t = new THREE.CanvasTexture(c);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(2, 1);
    t.encoding = THREE.sRGBEncoding;
    return new THREE.MeshStandardMaterial({ map: t, roughness: 0.8, metalness: 0.1 });
  }

  function makeSignMaterial(title, sub) {
    var c = document.createElement('canvas');
    c.width = 1024; c.height = 512;
    var g = c.getContext('2d');
    g.fillStyle = '#0b1218'; g.fillRect(0, 0, 1024, 512);
    g.strokeStyle = '#2b6a80'; g.lineWidth = 10; g.strokeRect(18, 18, 988, 476);
    g.fillStyle = '#e9f7ff';
    g.font = 'bold 150px monospace';
    g.textAlign = 'center';
    g.fillText(title, 512, 240);
    g.fillStyle = '#4fd2ff';
    g.font = 'bold 52px monospace';
    g.fillText(sub, 512, 340);
    var t = new THREE.CanvasTexture(c);
    t.encoding = THREE.sRGBEncoding;
    return new THREE.MeshStandardMaterial({
      map: t,
      emissive: 0xffffff,
      emissiveMap: t,
      emissiveIntensity: 0.55,
      roughness: 0.6,
      metalness: 0.1
    });
  }

  /* ----------------------------------------------------------------- helpers */

  function addCollider(x, y, z, w, h, d) {
    colliders.push({
      minX: x - w / 2, maxX: x + w / 2,
      minY: y - h / 2, maxY: y + h / 2,
      minZ: z - d / 2, maxZ: z + d / 2
    });
  }

  // Box faces: +x, -x, +y, -y, +z, -z (4 verts each). Scale UVs so texel
  // density stays constant no matter how big the box is.
  function worldUVs(geo, w, h, d, tile) {
    var uv = geo.attributes.uv;
    var dims = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
    for (var f = 0; f < 6; f++) {
      for (var i = 0; i < 4; i++) {
        var idx = f * 4 + i;
        uv.setXY(idx, uv.getX(idx) * dims[f][0] / tile, uv.getY(idx) * dims[f][1] / tile);
      }
    }
    uv.needsUpdate = true;
    return geo;
  }

  function box(o) {
    var geo = worldUVs(new THREE.BoxGeometry(o.w, o.h, o.d), o.w, o.h, o.d, o.tile || 2.2);
    var mesh = new THREE.Mesh(geo, o.mat);
    mesh.position.set(o.x, o.y, o.z);
    if (o.rotY) mesh.rotation.y = o.rotY;
    if (o.rotX) mesh.rotation.x = o.rotX;
    mesh.castShadow = o.cast !== false;
    mesh.receiveShadow = o.receive !== false;
    (o.parent || levelGroup).add(mesh);
    if (o.collide !== false) addCollider(o.x, o.y, o.z, o.w, o.h, o.d);
    if (o.collide !== false) solids.push(mesh);
    return mesh;
  }

  function boxNoCollide(o) {
    o.collide = false;
    return box(o);
  }

  function wall(x, y, z, w, h, d, mat, tile) {
    return box({ x: x, y: y, z: z, w: w, h: h, d: d, mat: mat || materials.concrete, tile: tile || 2.4 });
  }

  function cylinder(o) {
    var geo = new THREE.CylinderGeometry(o.rt, o.rb, o.h, o.seg || 20, 1, !!o.open);
    var mesh = new THREE.Mesh(geo, o.mat);
    mesh.position.set(o.x, o.y, o.z);
    mesh.castShadow = o.cast !== false;
    mesh.receiveShadow = true;
    (o.parent || levelGroup).add(mesh);
    if (o.collide) {
      addCollider(o.x, o.y, o.z, o.rt * 2, o.h, o.rt * 2);
      solids.push(mesh);
    }
    return mesh;
  }

  function plane(o) {
    var geo = new THREE.PlaneGeometry(o.w, o.h, 1, 1);
    var mesh = new THREE.Mesh(geo, o.mat);
    mesh.position.set(o.x, o.y, o.z);
    mesh.rotation.set(o.rx || 0, o.ry || 0, o.rz || 0);
    mesh.receiveShadow = o.receive !== false;
    mesh.castShadow = !!o.cast;
    (o.parent || levelGroup).add(mesh);
    return mesh;
  }

  /* ------------------------------------------------------------------ arena */

  function buildArena(tex) {
    levelGroup = new THREE.Group();
    scene.add(levelGroup);
    buildMaterials(tex);
    buildShell();
    buildHall();
    buildOps();
    buildStorage();
    buildReadyRoom();
    buildLobby();
    buildDoorsAndDetails();
    buildLights();
  }

  function floorPlane(x, z, w, d, mat) {
    var geo = new THREE.PlaneGeometry(w, d, 1, 1);
    var mesh = new THREE.Mesh(geo, mat);
    var uv = geo.attributes.uv;
    for (var i = 0; i < uv.count; i++) {
      uv.setXY(i, uv.getX(i) * w / 2.6, uv.getY(i) * d / 2.6);
    }
    uv.needsUpdate = true;
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.set(x, 0.005, z);
    mesh.receiveShadow = true;
    levelGroup.add(mesh);
    return mesh;
  }

  function buildShell() {
    var H = 6.2, T = 0.6;
    // floor plates (different surface per zone)
    floorPlane(0, 0, 44, 15, materials.floor);
    floorPlane(0, 16.8, 44, 10.4, materials.floorPaint);
    floorPlane(0, -18, 44, 8, materials.floorPaint);
    floorPlane(17.9, 1.2, 8, 24, materials.floor);
    floorPlane(-17.9, 0, 7.5, 24, materials.floorPaint);

    // outer walls
    wall(0, H / 2, -21.8, 44, H, T);
    wall(0, H / 2, 21.8, 44, H, T);
    wall(-21.8, H / 2, 0, T, H, 44);
    wall(21.8, H / 2, 0, T, H, 44);

    // ceiling + beams
    plane({ x: 0, y: H, z: 0, w: 44, h: 44, rx: Math.PI / 2, mat: materials.ceiling });
    var b;
    for (b = -20; b <= 20; b += 5) {
      boxNoCollide({ x: 0, y: H - 0.32, z: b, w: 43, h: 0.55, d: 0.3, mat: materials.trim, tile: 4, cast: false });
    }
    for (b = -20; b <= 20; b += 6.5) {
      boxNoCollide({ x: b, y: H - 0.75, z: 0, w: 0.28, h: 0.4, d: 43, mat: materials.trim, tile: 4, cast: false });
    }

    // south windows (in the outer wall) with frames
    var wx;
    for (wx = -17; wx <= 17; wx += 4.8) {
      boxNoCollide({ x: wx, y: 2.3, z: 21.44, w: 4.1, h: 2.1, d: 0.06, mat: materials.glass, cast: false, receive: false });
      boxNoCollide({ x: wx, y: 2.3, z: 21.42, w: 0.09, h: 2.2, d: 0.16, mat: materials.metalDark, tile: 1 });
      boxNoCollide({ x: wx, y: 3.38, z: 21.42, w: 4.2, h: 0.12, d: 0.18, mat: materials.metalDark, tile: 1 });
      boxNoCollide({ x: wx, y: 1.22, z: 21.42, w: 4.2, h: 0.12, d: 0.18, mat: materials.metalDark, tile: 1 });
    }
    // west wall windows in storage side wall
    var wz;
    for (wz = -8; wz <= 8; wz += 5.4) {
      boxNoCollide({ x: -21.44, y: 2.5, z: wz, w: 0.06, h: 1.9, d: 4.0, mat: materials.glass, cast: false, receive: false });
      boxNoCollide({ x: -21.42, y: 2.5, z: wz, w: 0.16, h: 2.0, d: 0.09, mat: materials.metalDark, tile: 1 });
    }
  }

  function buildHall() {
    var H = 6.2;
    // hall walls with door gaps
    wall(-6.25, H / 2, -8.3, 7.5, H, 0.5);
    wall(6.25, H / 2, -8.3, 7.5, H, 0.5);
    wall(-7.5, H / 2, 8.3, 5, H, 0.5);
    wall(7.5, H / 2, 8.3, 5, H, 0.5);
    wall(-10.3, H / 2, -5, 0.5, H, 6);
    wall(-10.3, H / 2, 5, 0.5, H, 6);
    wall(10.3, H / 2, -5, 0.5, H, 6);
    wall(10.3, H / 2, 5, 0.5, H, 6);

    // north corridor and side corridors
    wall(-2.55, H / 2, -11.2, 0.35, H, 6.2);
    wall(2.55, H / 2, -11.2, 0.35, H, 6.2);
    wall(12.3, H / 2, -2.3, 4.2, H, 0.5);
    wall(12.3, H / 2, 2.3, 4.2, H, 0.5);
    wall(-12.3, H / 2, -2.3, 4.2, H, 0.5);
    wall(-12.3, H / 2, 2.3, 4.2, H, 0.5);

    // pillars
    var px, pz;
    for (px = -1; px <= 1; px += 2) {
      for (pz = -1; pz <= 1; pz += 2) {
        box({ x: px * 6.5, y: H / 2, z: pz * 5.4, w: 1.15, h: H, d: 1.15, mat: materials.concrete, tile: 2 });
        boxNoCollide({ x: px * 6.5, y: 0.12, z: pz * 5.4, w: 1.5, h: 0.24, d: 1.5, mat: materials.concreteDark, tile: 1.6, cast: false });
      }
    }

    // central wooden cover: stacked crates
    crateStack(-3.2, -3.4, 2, 2, [1.0, 0.9, 0.95]);
    crateStack(3.4, 2.2, 2, 1, [1.05, 0.95, 1.0]);
    crateStack(0.5, 5.2, 1, 3, [0.9, 0.85, 0.9]);
    crateStack(-4.6, 4.2, 1, 1, [1.1, 1.0, 1.0]);
    metalBarrier(-6.2, -1.2, 0);
    metalBarrier(5.6, -4.2, Math.PI / 2);

    // ceiling light rigs
    hangingLamp(-4, 0, -3);
    hangingLamp(4, 0, 3.5);
    // pipes along the east wall
    var pz2;
    for (pz2 = -6; pz2 <= 6; pz2 += 12) {
      var pipe = cylinder({ rt: 0.12, rb: 0.12, h: 14, x: 9.4, y: 5.1, z: pz2, mat: materials.metalDark, seg: 12, rotZ: Math.PI / 2 });
      pipe.rotation.z = Math.PI / 2;
    }
  }

  function crateStack(x, z, cols, rows, size) {
    var i, j;
    for (i = 0; i < cols; i++) {
      for (j = 0; j < rows; j++) {
        if (i === 1 && j === rows - 1 && rows > 1) continue;
        var s = size[Math.floor(Math.random() * size.length)];
        var cx = x + i * (s + 0.06);
        var cy = s / 2 + j * (s + 0.02);
        var cz = z + (Math.random() - 0.5) * 0.12;
        var m = box({
          x: cx, y: cy, z: cz, w: s, h: s, d: s,
          mat: Math.random() > 0.65 ? materials.woodDark : materials.wood,
          rotY: (Math.random() - 0.5) * 0.25, tile: 1.1
        });
        // metal banding on the crate
        boxNoCollide({ x: cx, y: cy + s * 0.3, z: cz, w: s + 0.02, h: 0.06, d: s + 0.02, mat: materials.trim, rotY: m.rotation.y, tile: 1, cast: false });
      }
    }
  }

  function metalBarrier(x, z, rotY) {
    var g = new THREE.Group();
    g.position.set(x, 0, z);
    g.rotation.y = rotY || 0;
    levelGroup.add(g);
    var frame = { parent: g, mat: materials.metal, tile: 1.2 };
    box(Object.assign({ x: 0, y: 0.55, z: 0, w: 2.1, h: 1.1, d: 0.1, collide: false, cast: true }, frame));
    box(Object.assign({ x: 0, y: 1.02, z: 0, w: 2.2, h: 0.1, d: 0.16, collide: false }, frame));
    box(Object.assign({ x: -1.02, y: 0.55, z: 0, w: 0.1, h: 1.2, d: 0.16, collide: false }, frame));
    box(Object.assign({ x: 1.02, y: 0.55, z: 0, w: 0.1, h: 1.2, d: 0.16, collide: false }, frame));
    box(Object.assign({ x: 0, y: 0.16, z: -0.35, w: 1.0, h: 0.08, d: 0.7, collide: false }, frame));
    addCollider(x, 0.6, z, Math.abs(Math.cos(rotY || 0)) * 2.1 + 0.3, 1.2, Math.abs(Math.sin(rotY || 0)) * 2.1 + 0.3);
  }

  function hangingLamp(x, z, z2) {
    var lx = x, lz = z || z2 || 0;
    cylinder({ rt: 0.035, rb: 0.035, h: 1.5, x: lx, y: 5.35, z: lz, mat: materials.metalDark, seg: 8, cast: false });
    boxNoCollide({ x: lx, y: 4.55, z: lz, w: 1.5, h: 0.14, d: 0.7, mat: materials.metalDark, tile: 1, cast: false });
    boxNoCollide({ x: lx, y: 4.45, z: lz, w: 1.3, h: 0.08, d: 0.55, mat: materials.lamp, tile: 1, cast: false });
    var pl = new THREE.PointLight(0xdfe9f5, 0.8, 13, 2);
    pl.position.set(lx, 4.3, lz);
    levelGroup.add(pl);
  }

  function buildOps() {
    var H = 6.2;
    // room walls
    wall(-7.25, H / 2, -14.3, 9.5, H, 0.5);
    wall(7.25, H / 2, -14.3, 9.5, H, 0.5);
    wall(-12.3, H / 2, -18, 0.5, H, 7.5);
    wall(12.3, H / 2, -18, 0.5, H, 7.5);
    // glass band across the office front
    boxNoCollide({ x: -7.25, y: 2.1, z: -14.28, w: 9.2, h: 1.9, d: 0.06, mat: materials.glass, cast: false, receive: false });
    boxNoCollide({ x: 7.25, y: 2.1, z: -14.28, w: 9.2, h: 1.9, d: 0.06, mat: materials.glass, cast: false, receive: false });
    // window frames
    var wx;
    for (wx = -11.6; wx <= 11.6; wx += 2.3) {
      if (Math.abs(wx) < 3) continue;
      boxNoCollide({ x: wx, y: 2.1, z: -14.25, w: 0.09, h: 1.95, d: 0.14, mat: materials.metalDark, tile: 1 });
    }
    boxNoCollide({ x: 0, y: 3.1, z: -14.25, w: 24, h: 0.12, d: 0.16, mat: materials.metalDark, tile: 1 });
    boxNoCollide({ x: 0, y: 1.12, z: -14.25, w: 24, h: 0.14, d: 0.16, mat: materials.metalDark, tile: 1 });

    // dropped ceiling
    plane({ x: 0, y: 3.55, z: -18, w: 24, h: 7.6, rx: Math.PI / 2, mat: materials.ceiling });
    var sx;
    for (sx = -11; sx <= 11; sx += 3.7) {
      boxNoCollide({ x: sx, y: 3.5, z: -18, w: 3.2, h: 0.1, d: 0.5, mat: materials.lamp, tile: 1, cast: false });
    }

    // desks, chairs, monitors
    desk(-7.4, -18.6, 0, 3.0);
    desk(7.4, -18.6, 0, 3.0);
    desk(0, -16.4, 0, 4.2);

    // filing cabinets and whiteboard
    lockerBank(-11.5, -16.2, 3, Math.PI / 2);
    box({ x: 0, y: 2.2, z: -21.4, w: 7.4, h: 2.2, d: 0.16, mat: materials.woodDark, tile: 1.4 });
    boxNoCollide({ x: 0, y: 2.2, z: -21.3, w: 6.9, h: 1.9, d: 0.08, mat: materials.sign, tile: 1, cast: false });
    // server rack
    box({ x: 11.5, y: 1.1, z: -20.4, w: 1.1, h: 2.2, d: 2.4, mat: materials.metalDark, tile: 1.4 });
    boxNoCollide({ x: 11.44, y: 1.4, z: -20.4, w: 0.06, h: 0.14, d: 2.0, mat: materials.screen, cast: false });
  }

  function desk(x, z, rotY, width) {
    var g = new THREE.Group();
    g.position.set(x, 0, z);
    g.rotation.y = rotY || 0;
    levelGroup.add(g);
    box({ parent: g, x: 0, y: 0.76, z: 0, w: width, h: 0.08, d: 1.1, mat: materials.wood, tile: 1.5, collide: false });
    box({ parent: g, x: -width / 2 + 0.16, y: 0.38, z: -0.42, w: 0.08, h: 0.76, d: 0.08, mat: materials.metalDark, tile: 1, collide: false });
    box({ parent: g, x: width / 2 - 0.16, y: 0.38, z: -0.42, w: 0.08, h: 0.76, d: 0.08, mat: materials.metalDark, tile: 1, collide: false });
    box({ parent: g, x: -width / 2 + 0.16, y: 0.38, z: 0.42, w: 0.08, h: 0.76, d: 0.08, mat: materials.metalDark, tile: 1, collide: false });
    box({ parent: g, x: width / 2 - 0.16, y: 0.38, z: 0.42, w: 0.08, h: 0.76, d: 0.08, mat: materials.metalDark, tile: 1, collide: false });
    // monitor
    box({ parent: g, x: -width * 0.22, y: 1.16, z: -0.22, w: 0.9, h: 0.56, d: 0.07, mat: materials.metalDark, tile: 1, collide: false });
    boxNoCollide({ parent: g, x: -width * 0.22, y: 1.16, z: -0.17, w: 0.82, h: 0.48, d: 0.03, mat: materials.screen, cast: false });
    box({ parent: g, x: -width * 0.22, y: 0.86, z: -0.22, w: 0.1, h: 0.22, d: 0.1, mat: materials.metalDark, tile: 1, collide: false });
    box({ parent: g, x: width * 0.16, y: 1.1, z: 0.1, w: 0.5, h: 0.36, d: 0.05, mat: materials.metalDark, tile: 1, collide: false });
    // desk collider
    addCollider(x, 0.4, z, width, 0.8, 1.1);
  }

  function buildStorage() {
    var H = 6.2;
    wall(14.3, H / 2, -7, 0.5, H, 10.5);
    wall(14.3, H / 2, 7, 0.5, H, 10.5);
    wall(18, H / 2, -12.3, 8, H, 0.5);
    wall(18, H / 2, 12.3, 8, H, 0.5);
    // mezzanine storage ceiling
    plane({ x: 18, y: 4.9, z: 0, w: 8, h: 24, rx: Math.PI / 2, mat: materials.ceiling });

    shelfUnit(20.4, -8.5, Math.PI / 2);
    shelfUnit(20.4, -2.5, Math.PI / 2);
    shelfUnit(20.4, 4.5, Math.PI / 2);
    shelfUnit(16.2, 10.4, 0);

    var b;
    for (b = 0; b < 5; b++) {
      barrel(15.6 + (b % 2) * 1.1, -9.6 + Math.floor(b / 2) * 1.35);
    }
    barrel(16.4, 7.6);
    barrel(17.6, 8.3);
    crateStack(15.6, -6.2, 2, 2, [0.95, 1.0]);
    crateStack(17.4, 1.6, 1, 2, [1.0]);
    pallet(17.2, -4.6);
    pallet(18.9, 6.2);
    lockerBank(14.9, -10.2, 2, 0);
  }

  function shelfUnit(x, z, rotY) {
    var g = new THREE.Group();
    g.position.set(x, 0, z);
    g.rotation.y = rotY || 0;
    levelGroup.add(g);
    var s, i;
    for (s = 0; s < 4; s++) {
      box({ parent: g, x: 0, y: 0.5 + s * 0.95, z: 0, w: 1.9, h: 0.08, d: 0.85, mat: materials.metal, tile: 1.2, collide: false });
    }
    for (i = -1; i <= 1; i += 2) {
      box({ parent: g, x: i * 0.92, y: 1.6, z: 0, w: 0.1, h: 3.2, d: 0.85, mat: materials.metalDark, tile: 1, collide: false });
    }
    // boxes on shelves
    for (s = 0; s < 3; s++) {
      for (i = -1; i <= 1; i += 2) {
        box({ parent: g, x: i * 0.45, y: 0.9 + s * 0.95, z: 0, w: 0.6, h: 0.5, d: 0.6, mat: materials.woodDark, tile: 0.9, collide: false });
      }
    }
    addCollider(x, 1.6, z, Math.abs(Math.cos(rotY || 0)) * 2 + 0.6, 3.2, Math.abs(Math.sin(rotY || 0)) * 2 + 0.9);
  }

  function barrel(x, z) {
    var m = cylinder({ rt: 0.34, rb: 0.34, h: 0.95, x: x, y: 0.475, z: z, mat: materials.metal, seg: 18, collide: true });
    cylinder({ rt: 0.36, rb: 0.36, h: 0.07, x: x, y: 0.28, z: z, mat: materials.metalDark, seg: 18, cast: false });
    cylinder({ rt: 0.36, rb: 0.36, h: 0.07, x: x, y: 0.72, z: z, mat: materials.metalDark, seg: 18, cast: false });
    return m;
  }

  function pallet(x, z) {
    var i;
    for (i = -1; i <= 1; i++) {
      box({ x: x, y: 0.08, z: z + i * 0.42, w: 1.2, h: 0.1, d: 0.16, mat: materials.wood, tile: 1, collide: false });
    }
    for (i = -1; i <= 1; i++) {
      box({ x: x + i * 0.45, y: 0.14, z: z, w: 0.14, h: 0.12, d: 1.1, mat: materials.wood, tile: 1, collide: false });
    }
    box({ x: x, y: 0.22, z: z, w: 1.2, h: 0.06, d: 1.1, mat: materials.wood, tile: 1, collide: false });
  }

  function lockerBank(x, z, count, rotY) {
    var g = new THREE.Group();
    g.position.set(x, 0, z);
    g.rotation.y = rotY || 0;
    levelGroup.add(g);
    var i;
    for (i = 0; i < count; i++) {
      var cx = (i - (count - 1) / 2) * 0.62;
      box({ parent: g, x: cx, y: 0.95, z: 0, w: 0.58, h: 1.9, d: 0.55, mat: materials.metal, tile: 1.1, collide: false });
      boxNoCollide({ parent: g, x: cx, y: 1.5, z: 0.29, w: 0.4, h: 0.05, d: 0.03, mat: materials.trim, tile: 1 });
      boxNoCollide({ parent: g, x: cx + 0.2, y: 1.0, z: 0.29, w: 0.05, h: 0.16, d: 0.03, mat: materials.steel, tile: 1 });
    }
    addCollider(x, 0.95, z, Math.abs(Math.cos(rotY || 0)) * count * 0.62 + (rotY ? 0.6 : 0.2), 1.9,
      Math.abs(Math.sin(rotY || 0)) * count * 0.62 + (rotY ? 0.2 : 0.6));
  }

  function buildReadyRoom() {
    var H = 6.2;
    wall(-14.3, H / 2, -7, 0.5, H, 10.5);
    wall(-14.3, H / 2, 7, 0.5, H, 10.5);
    wall(-18, H / 2, -12.3, 8, H, 0.5);
    wall(-18, H / 2, 12.3, 8, H, 0.5);

    // mezzanine platform + stairs (real walkable stairs)
    var platY = 3.0;
    box({ x: -18.1, y: platY - 0.15, z: -6.45, w: 6.9, h: 0.3, d: 10.5, mat: materials.floorPaint, tile: 2.4 });
    // support columns
    box({ x: -20.8, y: platY / 2, z: -1.6, w: 0.3, h: platY, d: 0.3, mat: materials.metalDark, tile: 1 });
    box({ x: -15.6, y: platY / 2, z: -1.6, w: 0.3, h: platY, d: 0.3, mat: materials.metalDark, tile: 1 });

    var steps = 15, rise = platY / steps, depth = 0.52;
    for (var i = 0; i < steps; i++) {
      var top = rise * (i + 1);
      var z = 6.6 - (i + 0.5) * depth;
      box({ x: -20.5, y: top / 2, z: z, w: 2.2, h: top, d: depth + 0.02, mat: materials.metalDark, tile: 1.2 });
      boxNoCollide({ x: -20.5, y: top, z: z + depth * 0.4, w: 2.2, h: 0.02, d: 0.08, mat: materials.hazard, cast: false });
    }
    // railing on the platform edge
    var railX;
    for (railX = -19.4; railX <= -15.2; railX += 1.05) {
      cylinder({ rt: 0.045, rb: 0.045, h: 1.05, x: railX, y: platY + 0.52, z: -1.2, mat: materials.steel, seg: 8, cast: false });
    }
    boxNoCollide({ x: -17.3, y: platY + 1.05, z: -1.2, w: 4.4, h: 0.07, d: 0.07, mat: materials.steel, tile: 1, cast: false });
    boxNoCollide({ x: -17.3, y: platY + 0.55, z: -1.2, w: 4.4, h: 0.05, d: 0.05, mat: materials.steel, tile: 1, cast: false });

    // equipment crates and benches
    bench(-15.6, 6.4, 0);
    bench(-15.6, 3.2, 0);
    lockerBank(-21.2, 2.6, 4, Math.PI / 2);
    lockerBank(-21.2, -1.2, 4, Math.PI / 2);
    crateStack(-16.6, 9.4, 2, 2, [0.95, 0.9]);
    boxNoCollide({ x: -19.6, y: 4.6, z: 11.9, w: 5.2, h: 1.6, d: 0.1, mat: materials.sign, tile: 1 });
    // stairs lighting
    var pl = new THREE.PointLight(0xffd7a8, 0.5, 12, 2);
    pl.position.set(-18, 4.2, 2);
    levelGroup.add(pl);
  }

  function bench(x, z, rotY) {
    var g = new THREE.Group();
    g.position.set(x, 0, z);
    g.rotation.y = rotY || 0;
    levelGroup.add(g);
    box({ parent: g, x: 0, y: 0.45, z: 0, w: 1.9, h: 0.12, d: 0.55, mat: materials.wood, tile: 1.2, collide: false });
    box({ parent: g, x: 0, y: 0.75, z: -0.24, w: 1.9, h: 0.4, d: 0.1, mat: materials.wood, tile: 1.2, collide: false });
    box({ parent: g, x: -0.75, y: 0.22, z: 0, w: 0.1, h: 0.45, d: 0.5, mat: materials.metalDark, tile: 1, collide: false });
    box({ parent: g, x: 0.75, y: 0.22, z: 0, w: 0.1, h: 0.45, d: 0.5, mat: materials.metalDark, tile: 1, collide: false });
    addCollider(x, 0.3, z, rotY ? 0.6 : 1.9, 0.6, rotY ? 1.9 : 0.6);
  }

  function buildLobby() {
    // reception desk
    box({ x: 0, y: 0.62, z: 19.2, w: 7.5, h: 1.24, d: 1.1, mat: materials.wood, tile: 1.6 });
    boxNoCollide({ x: 0, y: 1.28, z: 19.2, w: 7.7, h: 0.1, d: 1.25, mat: materials.woodDark, tile: 1.2, cast: false });
    boxNoCollide({ x: 0, y: 0.62, z: 18.63, w: 7.5, h: 0.35, d: 0.03, mat: materials.metalDark, tile: 1 });
    boxNoCollide({ x: 0, y: 4.5, z: 21.44, w: 7.2, h: 1.5, d: 0.06, mat: materials.sign, cast: false });

    // benches and planters
    bench(-10.5, 12.4, 0);
    bench(10.5, 12.4, 0);
    bench(-16.2, 19.5, Math.PI);
    planter(-19.4, 7.2);
    planter(19.4, 7.2);
    planter(-12.6, 20.6);
    planter(12.6, 20.6);

  }

  function planter(x, z) {
    box({ x: x, y: 0.3, z: z, w: 0.9, h: 0.6, d: 0.9, mat: materials.concreteDark, tile: 1.2 });
    var g = new THREE.Group();
    g.position.set(x, 0.6, z);
    levelGroup.add(g);
    var i;
    for (i = 0; i < 5; i++) {
      var a = (i / 5) * Math.PI * 2;
      boxNoCollide({
        parent: g, x: Math.cos(a) * 0.16, y: 0.32, z: Math.sin(a) * 0.16,
        w: 0.1, h: 0.66, d: 0.1, mat: materials.plant, rotY: a, tile: 1, cast: false
      });
    }
  }

  function buildDoorsAndDetails() {
    // metal door frames in the four main doorways
    doorFrame(-2.5, -8.3, 0);
    doorFrame(2.5, -8.3, 0);
    doorFrame(10.3, 2.1, Math.PI / 2);
    doorFrame(10.3, -2.1, Math.PI / 2);
    doorFrame(-10.3, 2.1, Math.PI / 2);
    doorFrame(-10.3, -2.1, Math.PI / 2);
    doorFrame(14.3, 2.1, Math.PI / 2);
    doorFrame(14.3, -2.1, Math.PI / 2);
    doorFrame(-14.3, 2.1, Math.PI / 2);
    doorFrame(-14.3, -2.1, Math.PI / 2);

    // open metal door leaves
    doorLeaf(-2.6, -8.15, 0.9);
    doorLeaf(2.6, -8.15, -0.9);
    doorLeaf(10.15, 2.7, Math.PI / 2 + 0.9);
    doorLeaf(-10.15, 2.7, Math.PI / 2 + 0.9);

    // wall signs and small details
    boxNoCollide({ x: 0, y: 3.4, z: -8.1, w: 3.4, h: 0.9, d: 0.08, mat: materials.sign, cast: false });
    boxNoCollide({ x: 10.1, y: 3.2, z: 0, w: 0.08, h: 1.0, d: 2.6, mat: materials.sign, cast: false, rotY: 0 });

    // floor hazard stripes at doorways
    var strips = [[0, -8.3, 5, 0.5], [0, 8.3, 8, 0.5], [10.3, 0, 0.5, 4], [-10.3, 0, 0.5, 4]];
    strips.forEach(function (s) {
      plane({ x: s[0], y: 0.02, z: s[1], w: s[2], h: s[3], rx: -Math.PI / 2, mat: materials.hazard });
    });
  }

  function doorFrame(x, z, rotY) {
    var g = new THREE.Group();
    g.position.set(x, 0, z);
    g.rotation.y = rotY || 0;
    levelGroup.add(g);
    boxNoCollide({ parent: g, x: 0, y: 2.15, z: 0, w: 2.9, h: 0.16, d: 0.75, mat: materials.metalDark, tile: 1.2 });
    boxNoCollide({ parent: g, x: -1.42, y: 1.1, z: 0, w: 0.14, h: 2.2, d: 0.75, mat: materials.metalDark, tile: 1.2 });
    boxNoCollide({ parent: g, x: 1.42, y: 1.1, z: 0, w: 0.14, h: 2.2, d: 0.75, mat: materials.metalDark, tile: 1.2 });
  }

  function doorLeaf(x, z, rotY) {
    var g = new THREE.Group();
    g.position.set(x, 0, z);
    g.rotation.y = rotY || 0;
    levelGroup.add(g);
    box({ parent: g, x: 0.7, y: 1.05, z: 0, w: 1.35, h: 2.05, d: 0.08, mat: materials.metal, tile: 1.4, collide: false });
    boxNoCollide({ parent: g, x: 1.32, y: 1.0, z: 0.08, w: 0.1, h: 0.12, d: 0.06, mat: materials.steel, tile: 1 });
    boxNoCollide({ parent: g, x: 0.7, y: 1.6, z: 0.06, w: 0.9, h: 0.34, d: 0.03, mat: materials.glass, cast: false });
  }

  function buildLights() {
    scene.add(new THREE.HemisphereLight(0x93b2c6, 0x2b3339, 0.3));

    var dir = new THREE.DirectionalLight(0xd8ecff, 1.05);
    dir.position.set(-16, 26, 22);
    dir.castShadow = true;
    dir.shadow.mapSize.set(2048, 2048);
    dir.shadow.camera.left = -30;
    dir.shadow.camera.right = 30;
    dir.shadow.camera.top = 30;
    dir.shadow.camera.bottom = -30;
    dir.shadow.camera.near = 1;
    dir.shadow.camera.far = 90;
    dir.shadow.bias = -0.0008;
    dir.shadow.normalBias = 0.03;
    scene.add(dir);

    // room fill lights (no shadows: keeps the frame cost low)
    var fills = [
      [0, 4.6, 0, 0x9fd8ff, 0.5, 20],
      [0, 3.0, -18, 0xcfe8ff, 0.75, 15],
      [18, 4.0, 0, 0xe6eef8, 0.5, 15],
      [-18, 4.0, 0, 0xe6eef8, 0.45, 15],
      [0, 4.2, 16, 0xbfe4ff, 0.5, 18]
    ];
    fills.forEach(function (f) {
      var l = new THREE.PointLight(f[3], f[4], f[5], 2);
      l.position.set(f[0], f[1], f[2]);
      scene.add(l);
    });
  }

  /* ============================================================== avatars == */

  var remoteAvatar = null;
  var labels = {};

  function cloneSkinned(source) {
    if (THREE.SkeletonUtils && THREE.SkeletonUtils.clone) return THREE.SkeletonUtils.clone(source);
    return source.clone(true);
  }

  function makeLabel(side) {
    var c = document.createElement('canvas');
    c.width = 256; c.height = 64;
    var ctx = c.getContext('2d');
    var tex = new THREE.CanvasTexture(c);
    tex.encoding = THREE.sRGBEncoding;
    var spr = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: true, depthWrite: false }));
    spr.scale.set(1.15, 0.29, 1);
    spr.position.y = 2.12;
    labels[side] = { ctx: ctx, tex: tex, canvas: c, sprite: spr };
    drawLabel(side, 100, true);
    return spr;
  }

  function drawLabel(side, hp, alive) {
    var l = labels[side];
    if (!l) return;
    var ctx = l.ctx, team = TEAM[side];
    ctx.clearRect(0, 0, 256, 64);
    ctx.fillStyle = 'rgba(4,8,11,0.72)';
    ctx.fillRect(0, 0, 256, 64);
    ctx.strokeStyle = team.css;
    ctx.lineWidth = 3;
    ctx.strokeRect(1.5, 1.5, 253, 61);
    ctx.fillStyle = team.css;
    ctx.font = 'bold 26px monospace';
    ctx.textAlign = 'left';
    ctx.fillText(team.name, 12, 30);
    ctx.fillStyle = alive ? '#e9f7ff' : '#ff5d5d';
    ctx.font = 'bold 18px monospace';
    ctx.textAlign = 'right';
    ctx.fillText(alive ? hp + '%' : 'OUT', 244, 30);
    ctx.fillStyle = 'rgba(255,255,255,0.16)';
    ctx.fillRect(12, 42, 232, 9);
    ctx.fillStyle = hp > 60 ? '#4ce6a4' : (hp > 30 ? '#ffcf5c' : '#ff5d5d');
    ctx.fillRect(12, 42, Math.max(0, 232 * (hp / 100)), 9);
    l.tex.needsUpdate = true;
  }

  function proceduralHuman(side) {
    var g = new THREE.Group();
    var accent = new THREE.MeshStandardMaterial({
      color: TEAM[side].color, emissive: TEAM[side].color, emissiveIntensity: 0.7,
      metalness: 0.3, roughness: 0.4
    });
    var skin = new THREE.MeshStandardMaterial({ color: 0xb98a6a, roughness: 0.75 });
    var suit = new THREE.MeshStandardMaterial({ color: 0x2c3238, metalness: 0.2, roughness: 0.7 });
    var parts = [
      [0, 0.95, 0, 0.42, 0.62, 0.26, suit],
      [0, 1.42, 0, 0.36, 0.34, 0.24, suit],
      [0, 1.66, 0, 0.22, 0.24, 0.22, skin],
      [-0.26, 1.32, 0, 0.14, 0.5, 0.16, suit],
      [0.26, 1.32, 0, 0.14, 0.5, 0.16, suit],
      [-0.13, 0.52, 0, 0.17, 0.72, 0.2, suit],
      [0.13, 0.52, 0, 0.17, 0.72, 0.2, suit],
      [0, 1.24, 0, 0.46, 0.16, 0.3, accent]
    ];
    parts.forEach(function (p) {
      var m = new THREE.Mesh(new THREE.BoxGeometry(p[3], p[4], p[5]), p[6]);
      m.position.set(p[0], p[1], p[2]);
      m.castShadow = true;
      m.receiveShadow = true;
      g.add(m);
    });
    return g;
  }

  function makeAvatar(side, gltf) {
    var root = new THREE.Group();
    var model, mixer = null, actions = {}, bones = {}, current = null, baseY = 0;

    if (gltf && gltf.scene) {
      model = cloneSkinned(gltf.scene);
      model.updateMatrixWorld(true);

      // Skinned meshes often report an empty bounding box, so measure the
      // skeleton in world space. That gives a reliable body height.
      var boneList = [];
      model.traverse(function (o) { if (o.isBone) boneList.push(o); });
      var measured = new THREE.Box3();
      var scratch = new THREE.Vector3();
      if (boneList.length) {
        boneList.forEach(function (b) { measured.expandByPoint(b.getWorldPosition(scratch)); });
      }
      var height = measured.max.y - measured.min.y;
      if (!isFinite(height) || height < 0.6) {
        measured.setFromObject(model);
        height = measured.max.y - measured.min.y;
      }
      if (!isFinite(height) || height < 0.6) height = CFG.bodyHeight;
      var s = (CFG.bodyHeight / height) * (boneList.length ? 1.04 : 1);
      model.scale.setScalar(s);
      model.updateMatrixWorld(true);
      measured.makeEmpty();
      if (boneList.length) {
        boneList.forEach(function (b) { measured.expandByPoint(b.getWorldPosition(scratch)); });
        baseY = -measured.min.y + 0.02;
      } else {
        measured.setFromObject(model);
        baseY = -measured.min.y;
      }
      model.position.y = baseY;
      model.traverse(function (o) {
        if (o.isMesh) {
          o.castShadow = true;
          o.receiveShadow = true;
          o.frustumCulled = false;
          if (o.material) {
            o.material = o.material.clone();
            o.material.envMapIntensity = 0.75;
            if (side === 'bravo' && o.material.color) {
              o.material.color.offsetHSL(0, 0.05, 0);
            }
          }
        }
        if (o.isBone) {
          var n = o.name.toLowerCase();
          if (n.indexOf('leftupleg') >= 0) bones.lUp = o;
          else if (n.indexOf('rightupleg') >= 0) bones.rUp = o;
          else if (n.indexOf('leftleg') >= 0) bones.lKnee = o;
          else if (n.indexOf('rightleg') >= 0) bones.rKnee = o;
          else if (n.indexOf('leftarm') >= 0) bones.lArm = o;
          else if (n.indexOf('rightarm') >= 0) bones.rArm = o;
          else if (n.indexOf('spine') >= 0) bones.spine = o;
        }
      });
      // Models without textures (bare mannequins) get a tactical suit so they
      // read as a real operative instead of a naked body.
      var hasTexture = false;
      model.traverse(function (o) { if (o.isMesh && o.material && o.material.map) hasTexture = true; });
      if (!hasTexture) {
        var suit = new THREE.MeshStandardMaterial({
          color: side === 'bravo' ? 0x2c343d : 0x3b332b,
          roughness: 0.85, metalness: 0.15, envMapIntensity: 0.08
        });
        var gearMat = new THREE.MeshStandardMaterial({ color: 0x171c21, roughness: 0.55, metalness: 0.5, envMapIntensity: 0.8 });
        var i2 = 0;
        model.traverse(function (o) {
          if (o.isMesh) { o.material = (i2++ % 3 === 0) ? gearMat : suit; }
        });
      }

      root.add(model);
      mixer = new THREE.AnimationMixer(model);
      var clips = gltf.animations || [];
      function pick(names) {
        for (var i = 0; i < clips.length; i++) {
          var cn = (clips[i].name || '').toLowerCase();
          for (var j = 0; j < names.length; j++) if (cn === names[j]) return clips[i];
        }
        for (var k = 0; k < clips.length; k++) {
          var c2 = (clips[k].name || '').toLowerCase();
          for (var m = 0; m < names.length; m++) if (c2.indexOf(names[m]) >= 0) return clips[k];
        }
        return null;
      }
      var idleClip = pick(['idle', 'stand']);
      var walkClip = pick(['walk']);
      var runClip = pick(['run', 'sprint']);
      if (idleClip) actions.idle = mixer.clipAction(idleClip);
      if (walkClip) actions.walk = mixer.clipAction(walkClip);
      if (runClip) actions.run = mixer.clipAction(runClip);
      if (!actions.idle && clips.length) actions.idle = mixer.clipAction(clips[0]);
      if (actions.idle) { actions.idle.play(); current = 'idle'; }
    } else {
      model = proceduralHuman(side);
      root.add(model);
    }

    // team identification markers
    var ringMat = new THREE.MeshBasicMaterial({
      color: TEAM[side].color, transparent: true, opacity: 0.75,
      side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending
    });
    var floorRing = new THREE.Mesh(new THREE.RingGeometry(0.42, 0.56, 32), ringMat);
    floorRing.rotation.x = -Math.PI / 2;
    floorRing.position.y = 0.02;
    root.add(floorRing);

    var halo = new THREE.Mesh(new THREE.RingGeometry(0.15, 0.24, 24), ringMat.clone());
    halo.rotation.x = -Math.PI / 2;
    halo.position.y = 2.02;
    root.add(halo);

    var bandMat = new THREE.MeshStandardMaterial({
      color: TEAM[side].color, emissive: TEAM[side].color, emissiveIntensity: 0.85,
      metalness: 0.3, roughness: 0.4
    });
    var band = new THREE.Mesh(new THREE.TorusGeometry(0.25, 0.028, 8, 26), bandMat);
    band.rotation.x = Math.PI / 2;
    band.position.y = 1.28;
    band.castShadow = false;
    root.add(band);

    var glow = new THREE.PointLight(TEAM[side].color, 0.45, 3.2, 2);
    glow.position.set(0, 1.2, 0);
    root.add(glow);

    root.add(makeLabel(side));

    var api = {
      root: root,
      side: side,
      mixer: mixer,
      actions: actions,
      bones: bones,
      current: current,
      airK: 0,
      baseY: baseY,
      hasModel: !!mixer,
      play: function (name, fade) {
        if (!actions[name] || api.current === name) return;
        var prev = actions[api.current];
        var next = actions[name];
        next.reset();
        next.enabled = true;
        next.setEffectiveWeight(1);
        next.setEffectiveTimeScale(1);
        if (prev && prev !== next) next.crossFadeFrom(prev, fade === undefined ? 0.22 : fade, true);
        next.play();
        api.current = name;
      },
      setMotion: function (speed, airborne, dt) {
        if (!mixer) return;
        var target = 'idle';
        if (airborne) target = 'idle';
        else if (speed > 6.2) target = actions.run ? 'run' : 'walk';
        else if (speed > 0.5) target = 'walk';
        api.play(target);
        if (api.actions.walk && target === 'walk') api.actions.walk.setEffectiveTimeScale(THREE.MathUtils.clamp(speed / 2.6, 0.6, 1.9));
        if (api.actions.run && target === 'run') api.actions.run.setEffectiveTimeScale(THREE.MathUtils.clamp(speed / 7.2, 0.7, 1.5));
        mixer.update(dt);
        api.airK += ((airborne ? 1 : 0) - api.airK) * Math.min(1, dt * 9);
        if (api.airK > 0.01) {
          var k = api.airK;
          if (bones.lUp) bones.lUp.quaternion.multiply(tmpQ.setFromAxisAngle(AXIS_X, -0.95 * k));
          if (bones.rUp) bones.rUp.quaternion.multiply(tmpQ.setFromAxisAngle(AXIS_X, -0.45 * k));
          if (bones.lKnee) bones.lKnee.quaternion.multiply(tmpQ.setFromAxisAngle(AXIS_X, 1.1 * k));
          if (bones.lArm) bones.lArm.quaternion.multiply(tmpQ.setFromAxisAngle(AXIS_X, 0.5 * k));
          if (bones.rArm) bones.rArm.quaternion.multiply(tmpQ.setFromAxisAngle(AXIS_X, 0.5 * k));
        }
      },
      setHealth: function (hp, alive) { drawLabel(side, Math.round(hp), alive); },
      setVisible: function (v) { root.visible = v; }
    };

    // held weapon so the marker reads as an armed player
    var gun = new THREE.Group();
    var gm = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.11, 0.42), materials.metalDark);
    gm.position.set(0.28, 1.16, -0.16);
    gm.castShadow = true;
    gun.add(gm);
    var gmAccent = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.03, 0.28), bandMat);
    gmAccent.position.set(0.28, 1.22, -0.2);
    gun.add(gmAccent);
    root.add(gun);

    return api;
  }

  var AXIS_X = new THREE.Vector3(1, 0, 0);

  /* ------------------------------------------------------------- view models */

  function partBox(group, mat, x, y, z, w, h, d) {
    var m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.set(x, y, z);
    m.castShadow = false;
    m.receiveShadow = false;
    group.add(m);
    return m;
  }

  function buildWeapons() {
    viewGroup = new THREE.Group();
    viewGroup.position.set(0, 0, 0);
    camera.add(viewGroup);
    scene.add(camera);

    weaponModels = WEAPONS.map(function (w, idx) {
      var g = new THREE.Group();
      var accent = new THREE.MeshStandardMaterial({
        color: w.color, emissive: w.color, emissiveIntensity: 1.5, metalness: 0.3, roughness: 0.35
      });
      var body = materials.weaponDark;
      var plate = materials.metalDark;
      if (idx === 0) {
        partBox(g, body, 0, 0, 0.12, 0.09, 0.11, 0.5);
        partBox(g, body, 0, 0.035, -0.22, 0.055, 0.055, 0.34);
        partBox(g, body, 0, -0.055, 0.02, 0.07, 0.13, 0.16);
        partBox(g, accent, 0, 0.062, 0.02, 0.052, 0.018, 0.3);
        partBox(g, accent, 0, -0.02, -0.3, 0.03, 0.03, 0.09);
        partBox(g, plate, 0, 0.12, 0.04, 0.03, 0.05, 0.2);
        partBox(g, materials.trim, 0, -0.1, 0.18, 0.05, 0.12, 0.08);
      } else if (idx === 1) {
        partBox(g, body, 0, 0, 0.08, 0.13, 0.14, 0.56);
        partBox(g, plate, 0, 0.02, -0.3, 0.12, 0.12, 0.2);
        partBox(g, accent, 0, 0.085, -0.06, 0.1, 0.04, 0.34);
        partBox(g, accent, 0, 0.02, -0.42, 0.09, 0.09, 0.05);
        partBox(g, materials.trim, 0, -0.09, 0.2, 0.06, 0.14, 0.1);
        partBox(g, plate, 0, -0.06, -0.16, 0.05, 0.06, 0.2);
      } else {
        partBox(g, body, 0, 0, 0.06, 0.16, 0.17, 0.46);
        partBox(g, plate, 0, 0.01, -0.26, 0.2, 0.09, 0.22);
        partBox(g, accent, 0, 0.06, -0.16, 0.18, 0.03, 0.26);
        partBox(g, accent, 0, 0.0, -0.38, 0.16, 0.06, 0.04);
        partBox(g, plate, -0.1, 0.03, -0.32, 0.03, 0.03, 0.14);
        partBox(g, plate, 0.1, 0.03, -0.32, 0.03, 0.03, 0.14);
        partBox(g, materials.trim, 0, -0.11, 0.16, 0.07, 0.16, 0.1);
      }
      g.position.set(0.28, -0.31, -0.76);
      g.scale.setScalar(0.55);
      g.rotation.set(0.02, -0.11, 0.02);
      g.visible = idx === 0;
      viewGroup.add(g);
      return g;
    });

    muzzleFlash = new THREE.Mesh(
      new THREE.SphereGeometry(0.09, 10, 8),
      new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false })
    );
    muzzleFlash.visible = false;
    camera.add(muzzleFlash);

    muzzleLight = new THREE.PointLight(0x9fe6ff, 0, 12, 2);
    camera.add(muzzleLight);
  }

  /* ----------------------------------------------------------------- effects */

  var effects = [];

  function initFx() {
    fxGroup = new THREE.Group();
    scene.add(fxGroup);
    initDust();
  }

  /* -------------------------------------------------------------------- audio */

  var audio = { ctx: null, master: null, noise: null };

  function initAudio() {
    if (audio.ctx) {
      if (audio.ctx.state === 'suspended') { try { audio.ctx.resume(); } catch (e) {} }
      return;
    }
    var AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    try {
      audio.ctx = new AC();
      audio.master = audio.ctx.createGain();
      audio.master.gain.value = 0.32;
      var comp = audio.ctx.createDynamicsCompressor();
      audio.master.connect(comp);
      comp.connect(audio.ctx.destination);
      var len = Math.floor(audio.ctx.sampleRate * 1.2);
      var buf = audio.ctx.createBuffer(1, len, audio.ctx.sampleRate);
      var data = buf.getChannelData(0);
      for (var i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
      audio.noise = buf;
    } catch (e) {
      audio.ctx = null;
    }
  }

  function audioNoise(dur, freq, gain, sweepTo, type) {
    if (!audio.ctx || !audio.noise) return;
    var t = audio.ctx.currentTime;
    var src = audio.ctx.createBufferSource();
    src.buffer = audio.noise;
    src.loop = true;
    var filt = audio.ctx.createBiquadFilter();
    filt.type = type || 'lowpass';
    filt.frequency.setValueAtTime(freq, t);
    if (sweepTo) filt.frequency.exponentialRampToValueAtTime(Math.max(40, sweepTo), t + dur);
    var g = audio.ctx.createGain();
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.0008, t + dur);
    src.connect(filt); filt.connect(g); g.connect(audio.master);
    src.start(t);
    src.stop(t + dur + 0.02);
  }

  function audioTone(type, f0, f1, dur, gain) {
    if (!audio.ctx) return;
    var t = audio.ctx.currentTime;
    var o = audio.ctx.createOscillator();
    o.type = type || 'sine';
    o.frequency.setValueAtTime(f0, t);
    if (f1 && f1 !== f0) o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
    var g = audio.ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(gain, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0006, t + dur);
    o.connect(g); g.connect(audio.master);
    o.start(t);
    o.stop(t + dur + 0.02);
  }

  function sfx(kind, opt) {
    if (!audio.ctx) return;
    opt = opt || {};
    var vol = opt.vol === undefined ? 1 : Math.max(0.04, Math.min(1, opt.vol));
    switch (kind) {
      case 'spectra':
        audioTone('square', 940, 340, 0.085, 0.05 * vol);
        audioNoise(0.05, 3200, 0.05 * vol, 900, 'highpass');
        break;
      case 'helios':
        audioTone('sine', 240, 70, 0.24, 0.1 * vol);
        audioNoise(0.18, 1500, 0.05 * vol, 260);
        break;
      case 'nova':
        audioNoise(0.24, 2600, 0.09 * vol, 380);
        audioTone('sawtooth', 170, 58, 0.2, 0.05 * vol);
        break;
      case 'hit':
        audioTone('triangle', 1500, 1150, 0.05, 0.05);
        break;
      case 'tagout':
        audioTone('square', 660, 110, 0.5, 0.09);
        audioNoise(0.45, 950, 0.07, 110);
        break;
      case 'explode':
        audioNoise(0.8, 1300, 0.3 * vol, 85);
        audioTone('sine', 92, 32, 0.75, 0.22 * vol);
        break;
      case 'hurt':
        audioNoise(0.2, 750, 0.075 * vol, 190);
        audioTone('sawtooth', 150, 78, 0.2, 0.05 * vol);
        break;
      case 'reload':
        audioTone('square', 430, 430, 0.05, 0.04);
        break;
      case 'ui':
        audioTone('sine', 900, 680, 0.07, 0.05);
        break;
      case 'jump':
        audioTone('sine', 300, 470, 0.1, 0.03);
        break;
      case 'land':
        audioNoise(0.1, 520, 0.06, 150);
        break;
    }
  }

  function sfxWeapon(w) {
    if (!w) return;
    sfx(w.mode2 === 'bolt' ? 'helios' : (w.mode2 === 'spread' ? 'nova' : 'spectra'));
  }

  function spawnTracer(from, to, color) {
    var geo = new THREE.BufferGeometry().setFromPoints([from.clone(), to.clone()]);
    var mat = new THREE.LineBasicMaterial({ color: color, transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending, depthWrite: false });
    var line = new THREE.Line(geo, mat);
    fxGroup.add(line);
    effects.push({ kind: 'tracer', obj: line, life: 0.13, max: 0.13 });
  }

  function spawnSparks(pos, color, count) {
    count = count || 10;
    var positions = new Float32Array(count * 3);
    var vel = [];
    for (var i = 0; i < count; i++) {
      positions[i * 3] = pos.x;
      positions[i * 3 + 1] = pos.y;
      positions[i * 3 + 2] = pos.z;
      vel.push(new THREE.Vector3(
        (Math.random() - 0.5) * 3.4,
        Math.random() * 2.6,
        (Math.random() - 0.5) * 3.4
      ));
    }
    var geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    var mat = new THREE.PointsMaterial({
      color: color, size: 0.075, transparent: true, opacity: 1,
      blending: THREE.AdditiveBlending, depthWrite: false, sizeAttenuation: true
    });
    var pts = new THREE.Points(geo, mat);
    fxGroup.add(pts);
    effects.push({ kind: 'sparks', obj: pts, vel: vel, life: 0.45, max: 0.45 });
  }

  function spawnBolt(from, dir, color) {
    var mesh = new THREE.Mesh(
      new THREE.SphereGeometry(0.085, 8, 8),
      new THREE.MeshBasicMaterial({ color: color, transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending })
    );
    mesh.position.copy(from);
    fxGroup.add(mesh);
    effects.push({ kind: 'bolt', obj: mesh, dir: dir.clone(), life: 1.6, max: 1.6, speed: 48 });
  }

  function spawnFlash(pos, color) {
    var mesh = new THREE.Mesh(
      new THREE.SphereGeometry(0.7, 10, 8),
      new THREE.MeshBasicMaterial({ color: color, transparent: true, opacity: 0.6, blending: THREE.AdditiveBlending, depthWrite: false })
    );
    mesh.position.copy(pos);
    fxGroup.add(mesh);
    effects.push({ kind: 'flash', obj: mesh, life: 0.22, max: 0.22 });
  }

  /* ---------------------------------------------------------- explosion physics */

  var smokeTex = null;
  var dust = null;
  var scorches = [];
  var boomLight = null;

  function smokeTexture() {
    if (smokeTex) return smokeTex;
    var c = document.createElement('canvas');
    c.width = 64; c.height = 64;
    var g = c.getContext('2d');
    var grd = g.createRadialGradient(32, 32, 2, 32, 32, 32);
    grd.addColorStop(0, 'rgba(255,255,255,0.95)');
    grd.addColorStop(0.45, 'rgba(255,255,255,0.38)');
    grd.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = grd;
    g.fillRect(0, 0, 64, 64);
    smokeTex = new THREE.CanvasTexture(c);
    return smokeTex;
  }

  function initDust() {
    var n = 240;
    var pos = new Float32Array(n * 3);
    for (var i = 0; i < n; i++) {
      pos[i * 3] = (Math.random() - 0.5) * 42;
      pos[i * 3 + 1] = Math.random() * 6.2;
      pos[i * 3 + 2] = (Math.random() - 0.5) * 42;
    }
    var geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    dust = new THREE.Points(geo, new THREE.PointsMaterial({
      color: 0x9fd8ff, size: 0.034, transparent: true, opacity: 0.42,
      depthWrite: false, blending: THREE.AdditiveBlending, sizeAttenuation: true
    }));
    scene.add(dust);
  }

  function updateDust(dt, t) {
    if (!dust) return;
    var arr = dust.geometry.attributes.position.array;
    for (var i = 0; i < arr.length; i += 3) {
      arr[i + 1] += dt * 0.09;
      arr[i] += Math.sin(t * 0.4 + i) * dt * 0.06;
      if (arr[i + 1] > 6.4) arr[i + 1] = 0.05;
    }
    dust.geometry.attributes.position.needsUpdate = true;
  }

  function addScorch(pos, radius) {
    var geo = new THREE.CircleGeometry(radius, 22);
    var mat = new THREE.MeshBasicMaterial({ color: 0x06080a, transparent: true, opacity: 0.5, depthWrite: false });
    var m = new THREE.Mesh(geo, mat);
    m.rotation.x = -Math.PI / 2;
    m.position.set(pos.x, groundAt(pos.x, pos.z, pos.y + 0.5) + 0.012, pos.z);
    scene.add(m);
    scorches.push({ mesh: m, life: 24, max: 24 });
    while (scorches.length > 12) {
      var old = scorches.shift();
      scene.remove(old.mesh);
      old.mesh.geometry.dispose();
      old.mesh.material.dispose();
    }
  }

  function updateScorches(dt) {
    for (var i = scorches.length - 1; i >= 0; i--) {
      var s = scorches[i];
      s.life -= dt;
      s.mesh.material.opacity = Math.max(0, Math.min(0.5, (s.life / s.max) * 0.9));
      if (s.life <= 0) {
        scene.remove(s.mesh);
        s.mesh.geometry.dispose();
        s.mesh.material.dispose();
        scorches.splice(i, 1);
      }
    }
  }

  function spawnExplosion(pos, color, power) {
    power = power || 1;
    var core = new THREE.Mesh(
      new THREE.SphereGeometry(0.34 * power, 12, 10),
      new THREE.MeshBasicMaterial({ color: 0xfff3dd, transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending, depthWrite: false })
    );
    core.position.copy(pos);
    fxGroup.add(core);
    effects.push({ kind: 'core', obj: core, life: 0.17, max: 0.17, power: power });

    var ball = new THREE.Mesh(
      new THREE.SphereGeometry(0.55 * power, 16, 12),
      new THREE.MeshBasicMaterial({ color: color, transparent: true, opacity: 0.6, blending: THREE.AdditiveBlending, depthWrite: false })
    );
    ball.position.copy(pos);
    fxGroup.add(ball);
    effects.push({ kind: 'flash', obj: ball, life: 0.42, max: 0.42, grow: 3.1 * power, alpha: 0.6 });

    var ring = new THREE.Mesh(
      new THREE.RingGeometry(0.22, 0.4, 34),
      new THREE.MeshBasicMaterial({ color: color, transparent: true, opacity: 0.5, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false })
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(pos.x, groundAt(pos.x, pos.z, pos.y + 0.4) + 0.035, pos.z);
    fxGroup.add(ring);
    effects.push({ kind: 'ring', obj: ring, life: 0.6, max: 0.6, power: power });

    spawnSparks(pos, color, Math.round(22 * power));
    spawnSparks(pos, 0xffd9a0, Math.round(12 * power));

    var tex = smokeTexture();
    for (var s = 0; s < 4; s++) {
      var mat = new THREE.MeshBasicMaterial({ map: tex, color: 0x8f99a1, transparent: true, opacity: 0.22, depthWrite: false });
      var puff = new THREE.Mesh(new THREE.PlaneGeometry(0.8, 0.8), mat);
      puff.position.copy(pos).add(new THREE.Vector3((Math.random() - 0.5) * 0.6, 0.12 + Math.random() * 0.35, (Math.random() - 0.5) * 0.6));
      fxGroup.add(puff);
      effects.push({
        kind: 'smoke', obj: puff, life: 1.2 + Math.random(), max: 2.1,
        rise: 0.5 + Math.random() * 0.6, grow: 1.1 + Math.random() * 1.1,
        spin: (Math.random() - 0.5) * 0.9, alpha: 0.22
      });
    }

    for (var d = 0; d < 8; d++) {
      var size = 0.05 + Math.random() * 0.09;
      var chunk = new THREE.Mesh(
        new THREE.BoxGeometry(size, size * 0.7, size * 1.3),
        new THREE.MeshStandardMaterial({
          color: 0x2f3539, roughness: 0.85, metalness: 0.25,
          emissive: new THREE.Color(color).multiplyScalar(0.35), transparent: true, opacity: 1
        })
      );
      chunk.position.copy(pos);
      chunk.castShadow = false;
      fxGroup.add(chunk);
      effects.push({
        kind: 'debris', obj: chunk, life: 1.7 + Math.random(), max: 2.4,
        vel: new THREE.Vector3((Math.random() - 0.5) * 7.5 * power, 2.6 + Math.random() * 4.8 * power, (Math.random() - 0.5) * 7.5 * power),
        spin: new THREE.Vector3((Math.random() - 0.5) * 9, (Math.random() - 0.5) * 9, (Math.random() - 0.5) * 9)
      });
    }

    if (!boomLight) { boomLight = new THREE.PointLight(0xffc080, 0, 16, 2); scene.add(boomLight); }
    boomLight.position.copy(pos);
    boomLight.color.setHex(color);
    boomLight.intensity = 10 * power;

    addScorch(pos, 0.75 + power * 0.45);

    var dist = camera.position.distanceTo(pos);
    var amp = Math.max(0, 1 - dist / 28) * Math.min(1.4, 0.55 + power * 0.45);
    local.shake = Math.min(1.7, local.shake + amp * 1.15);
    sfx('explode', { vol: Math.max(0.05, amp) });
  }

  function updateEffects(dt) {
    for (var i = effects.length - 1; i >= 0; i--) {
      var e = effects[i];
      e.life -= dt;
      if (e.kind === 'tracer') {
        e.obj.material.opacity = Math.max(0, e.life / e.max) * 0.95;
      } else if (e.kind === 'sparks') {
        var arr = e.obj.geometry.attributes.position.array;
        for (var p = 0; p < e.vel.length; p++) {
          e.vel[p].y -= 8 * dt;
          arr[p * 3] += e.vel[p].x * dt;
          arr[p * 3 + 1] += e.vel[p].y * dt;
          arr[p * 3 + 2] += e.vel[p].z * dt;
        }
        e.obj.geometry.attributes.position.needsUpdate = true;
        e.obj.material.opacity = Math.max(0, e.life / e.max);
      } else if (e.kind === 'bolt') {
        e.obj.position.addScaledVector(e.dir, e.speed * dt);
        e.obj.material.opacity = Math.min(1, e.life / 0.4);
      } else if (e.kind === 'flash') {
        var t = 1 - e.life / e.max;
        e.obj.scale.setScalar(1 + t * (e.grow || 3.4));
        e.obj.material.opacity = Math.max(0, (e.alpha || 0.6) * (1 - t));
      } else if (e.kind === 'core') {
        var ct = 1 - e.life / e.max;
        e.obj.scale.setScalar(1 + ct * (3.4 * e.power));
        e.obj.material.opacity = Math.max(0, 0.95 * (1 - ct));
      } else if (e.kind === 'ring') {
        var rt = 1 - e.life / e.max;
        e.obj.scale.setScalar(1 + rt * (4.2 * e.power));
        e.obj.material.opacity = Math.max(0, 0.5 * (1 - rt) * (1 - rt));
      } else if (e.kind === 'smoke') {
        var st = 1 - e.life / e.max;
        e.obj.position.y += e.rise * dt;
        e.obj.scale.setScalar(0.8 + st * e.grow);
        e.obj.rotation.z += e.spin * dt;
        e.obj.quaternion.copy(camera.quaternion);
        e.obj.material.opacity = Math.max(0, e.alpha * (1 - st) * (1 - st * 0.3));
      } else if (e.kind === 'debris') {
        e.vel.y -= CFG.gravity * 0.85 * dt;
        e.obj.position.addScaledVector(e.vel, dt);
        e.obj.rotation.x += e.spin.x * dt;
        e.obj.rotation.y += e.spin.y * dt;
        e.obj.rotation.z += e.spin.z * dt;
        var gh = groundAt(e.obj.position.x, e.obj.position.z, e.obj.position.y);
        if (e.obj.position.y < gh + 0.03 && e.vel.y < 0) {
          e.obj.position.y = gh + 0.03;
          e.vel.y *= -0.38;
          e.vel.x *= 0.62;
          e.vel.z *= 0.62;
          e.spin.multiplyScalar(0.55);
          if (Math.abs(e.vel.y) < 0.4) e.vel.set(e.vel.x * 0.4, 0, e.vel.z * 0.4);
        }
        if (e.obj.material) e.obj.material.opacity = Math.max(0, Math.min(1, e.life / 0.7));
      }
      if (e.life <= 0) {
        fxGroup.remove(e.obj);
        if (e.obj.geometry) e.obj.geometry.dispose();
        if (e.obj.material) e.obj.material.dispose();
        effects.splice(i, 1);
      }
    }
  }

  /* ----------------------------------------------------------------- physics */

  function overlapsXZ(x, z, r, c) {
    return x + r > c.minX && x - r < c.maxX && z + r > c.minZ && z - r < c.maxZ;
  }

  function isWall(c, feetY) {
    return c.maxY > feetY + CFG.stepHeight + 0.001 && c.minY < feetY + CFG.bodyHeight;
  }

  function groundAt(x, z, feetY) {
    var g = 0;
    for (var i = 0; i < colliders.length; i++) {
      var c = colliders[i];
      if (c.maxY <= feetY + CFG.stepHeight + 0.001 && c.maxY > g && overlapsXZ(x, z, CFG.radius, c)) g = c.maxY;
    }
    return g;
  }

  function moveAxis(axis, amount) {
    if (!amount) return;
    local.pos[axis] += amount;
    for (var i = 0; i < colliders.length; i++) {
      var c = colliders[i];
      if (!overlapsXZ(local.pos.x, local.pos.z, CFG.radius, c)) continue;
      if (!isWall(c, local.pos.y)) continue;
      if (axis === 'x') {
        local.pos.x = amount > 0 ? c.minX - CFG.radius - 0.002 : c.maxX + CFG.radius + 0.002;
      } else {
        local.pos.z = amount > 0 ? c.minZ - CFG.radius - 0.002 : c.maxZ + CFG.radius + 0.002;
      }
    }
  }

  function ceilingCheck() {
    if (local.vy <= 0) return;
    for (var i = 0; i < colliders.length; i++) {
      var c = colliders[i];
      if (!overlapsXZ(local.pos.x, local.pos.z, CFG.radius, c)) continue;
      if (c.minY > local.pos.y + 0.2 && local.pos.y + CFG.bodyHeight > c.minY) {
        local.pos.y = c.minY - CFG.bodyHeight - 0.01;
        local.vy = 0;
      }
    }
  }

  function respawnLocal(immediate) {
    var sp = SPAWNS[state.localSide];
    local.pos.set(sp.x, 0, sp.z);
    local.vy = 0;
    local.vel.set(0, 0, 0);
    local.yaw = sp.yaw;
    local.pitch = 0;
    local.health = 100;
    local.alive = true;
    input.yaw = sp.yaw;
    input.pitch = 0;
    local.ammo = [WEAPONS[0].mag, WEAPONS[1].mag, WEAPONS[2].mag];
    local.reloading = 0;
    if (remoteAvatar) remoteAvatar.setHealth(remote.health, remote.alive);
    updateHud(true);
  }

  /* ------------------------------------------------------------------ input */

  var dragLook = false;

  function setupInput() {
    var canvas = renderer.domElement;

    window.addEventListener('keydown', function (e) {
      var k = e.code;
      input.keys[k] = true;
      if (k === 'Digit1' || k === 'Digit2' || k === 'Digit3') {
        switchWeapon(parseInt(k.slice(5), 10) - 1);
      }
      if (k === 'KeyR') startReload();
      if (k === 'Space') e.preventDefault();
      if ((k === 'Escape' || k === 'KeyP') && state.mode === 'playing') {
        e.preventDefault();
        togglePause();
      }
    });
    window.addEventListener('keyup', function (e) { input.keys[e.code] = false; });

    window.addEventListener('blur', function () {
      input.keys = Object.create(null);
      input.mouseDown = false;
      input.firing = false;
    });

    canvas.addEventListener('mousedown', function (e) {
      if (!state.pointerLocked) {
        // Some hosts (for example an iframe sandbox) refuse pointer lock.
        // Holding the left button still lets the player look around.
        dragLook = true;
        requestLock();
      }
      if (e.button === 0) { input.mouseDown = true; input.firing = true; }
      if (e.button === 2) input.aiming = true;
    });
    window.addEventListener('mouseup', function (e) {
      dragLook = false;
      if (e.button === 0) { input.mouseDown = false; input.firing = false; }
      if (e.button === 2) input.aiming = false;
    });
    canvas.addEventListener('contextmenu', function (e) { e.preventDefault(); });

    document.addEventListener('mousemove', function (e) {
      if (!state.pointerLocked && !dragLook) return;
      var sens = (input.aiming ? 0.0011 : 0.0019) * (input.sens || 1);
      var dx = e.movementX || 0;
      var dy = e.movementY || 0;
      input.yaw -= dx * sens;
      input.pitch -= dy * sens;
      input.pitch = Math.max(-1.35, Math.min(1.35, input.pitch));
    });

    document.addEventListener('pointerlockchange', function () {
      state.pointerLocked = document.pointerLockElement === renderer.domElement;
      el.lockmsg.classList.toggle('on', !state.pointerLocked && state.mode === 'playing' && !state.paused);
      if (!state.pointerLocked) {
        input.mouseDown = false;
        input.firing = false;
        input.aiming = false;
      }
    });

    document.addEventListener('wheel', function (e) {
      if (!state.pointerLocked) return;
      switchWeapon((local.weapon + (e.deltaY > 0 ? 1 : 2)) % WEAPONS.length);
    }, { passive: true });

    window.addEventListener('resize', onResize);
  }

  function requestLock() {
    if (state.mode !== 'playing') return;
    var fn = renderer.domElement.requestPointerLock;
    if (!fn) return;
    try {
      var p = fn.call(renderer.domElement);
      if (p && p.catch) p.catch(function () { /* drag look stays available */ });
    } catch (e) { /* drag look stays available */ }
  }

  function onResize() {
    if (!renderer || !camera) return;
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
  }

  function resetWeaponVisibility() {
    if (!weaponModels.length) return;
    for (var i = 0; i < weaponModels.length; i++) weaponModels[i].visible = i === local.weapon;
  }

  function switchWeapon(idx) {
    if (idx === local.weapon || idx < 0 || idx >= WEAPONS.length) return;
    local.weapon = idx;
    local.reloading = 0;
    local.cooldown = 0.22;
    for (var i = 0; i < weaponModels.length; i++) weaponModels[i].visible = i === idx;
    updateHud(true);
    sfx('reload');
    showToast(WEAPONS[idx].name);
  }

  function startReload() {
    var w = WEAPONS[local.weapon];
    if (local.reloading > 0 || local.ammo[local.weapon] >= w.mag || !local.alive) return;
    local.reloading = w.reload;
    sfx('reload');
    showToast('RECHARGING ' + w.name);
  }

  /* ------------------------------------------------------------- local update */

  var wishV = new THREE.Vector3();
  var fwdV = new THREE.Vector3();
  var rightV = new THREE.Vector3();
  var eyeV = new THREE.Vector3();

  function updateLocal(dt) {
    var playing = state.mode === 'playing' && game.running && local.alive;

    var forwardInput = (input.keys.KeyW ? 1 : 0) - (input.keys.KeyS ? 1 : 0);
    var sideInput = (input.keys.KeyD ? 1 : 0) - (input.keys.KeyA ? 1 : 0);
    var sprinting = !!input.keys.ShiftLeft || !!input.keys.ShiftRight;
    var jumpPressed = !!input.keys.Space;

    fwdV.set(-Math.sin(input.yaw), 0, -Math.cos(input.yaw));
    rightV.set(Math.cos(input.yaw), 0, -Math.sin(input.yaw));

    wishV.set(0, 0, 0);
    if (playing) {
      wishV.addScaledVector(fwdV, forwardInput);
      wishV.addScaledVector(rightV, sideInput);
      if (wishV.lengthSq() > 0) wishV.normalize();
    }

    var speed = input.aiming ? CFG.focusSpeed : (sprinting && forwardInput > 0 ? CFG.sprintSpeed : CFG.walkSpeed);
    if (!local.grounded) speed *= 0.92;

    var targetX = wishV.x * speed;
    var targetZ = wishV.z * speed;
    var k = Math.min(1, CFG.accel * dt);
    local.vel.x += (targetX - local.vel.x) * k;
    local.vel.z += (targetZ - local.vel.z) * k;

    moveAxis('x', local.vel.x * dt);
    moveAxis('z', local.vel.z * dt);

    // arena bounds safety
    local.pos.x = THREE.MathUtils.clamp(local.pos.x, -21.4, 21.4);
    local.pos.z = THREE.MathUtils.clamp(local.pos.z, -21.4, 21.4);

    if (playing && jumpPressed && !local.jumpHeld && local.grounded) {
      local.vy = CFG.jumpSpeed;
      local.grounded = false;
      sfx('jump');
    }
    local.jumpHeld = jumpPressed;

    local.vy -= CFG.gravity * dt;
    local.pos.y += local.vy * dt;
    ceilingCheck();
    var gh = groundAt(local.pos.x, local.pos.z, local.pos.y);
    if (local.pos.y <= gh) {
      local.pos.y = gh;
      if (local.vy < -6) local.shake = Math.min(1, local.shake + 0.2);
      if (local.vy < -5) sfx('land');
      local.vy = 0;
      local.grounded = true;
    } else if (local.pos.y > gh + 0.04) {
      local.grounded = false;
    }

    local.speed = Math.sqrt(local.vel.x * local.vel.x + local.vel.z * local.vel.z);
    local.yaw = input.yaw;
    local.pitch = input.pitch;
    local.anim = !local.grounded ? 'air' : (local.speed > 6.2 ? 'run' : (local.speed > 0.6 ? 'walk' : 'idle'));

    // weapon timers
    local.cooldown = Math.max(0, local.cooldown - dt);
    if (local.reloading > 0) {
      local.reloading -= dt;
      if (local.reloading <= 0) {
        local.ammo[local.weapon] = WEAPONS[local.weapon].mag;
        local.reloading = 0;
        updateHud(true);
      }
    }

    if (input.mouseDown && playing) tryFire();

    // view / camera
    local.bob += dt * (2.6 + local.speed * 1.1);
    var bobAmt = local.grounded ? Math.min(1, local.speed / CFG.walkSpeed) : 0;
    var bobY = Math.sin(local.bob * 2) * 0.026 * bobAmt;
    var bobX = Math.cos(local.bob) * 0.018 * bobAmt;

    local.recoil = Math.max(0, local.recoil - dt * 5.5);
    local.shake = Math.max(0, local.shake - dt * 2.6);

    camera.position.set(
      local.pos.x + bobX,
      local.pos.y + CFG.eyeHeight + bobY,
      local.pos.z
    );
    camera.rotation.set(input.pitch + local.recoil * 0.035, input.yaw, Math.sin(local.bob) * 0.004 * bobAmt);
    camera.fov += ((input.aiming ? 54 : 76) - camera.fov) * Math.min(1, dt * 11);
    camera.updateProjectionMatrix();

    if (local.shake > 0) {
      camera.position.x += (Math.random() - 0.5) * local.shake * 0.12;
      camera.position.y += (Math.random() - 0.5) * local.shake * 0.12;
    }

    // weapon sway / aim-down-sights
    if (viewGroup) {
      var w = WEAPONS[local.weapon];
      var aim = input.aiming ? 1 : 0;
      var bx = 0.28 + bobX * 2.2, by = -0.31 + bobY * 1.6, bz = -0.76;
      var tx = THREE.MathUtils.lerp(bx, 0, aim);
      var ty = THREE.MathUtils.lerp(by, -0.215, aim);
      var tz = THREE.MathUtils.lerp(bz, -0.62, aim);
      var g = weaponModels[local.weapon];
      if (g) {
        g.position.x += (tx - g.position.x) * Math.min(1, dt * 13);
        g.position.y += (ty - g.position.y) * Math.min(1, dt * 13);
        g.position.z += (tz - g.position.z) * Math.min(1, dt * 13);
        g.position.z += local.recoil * 0.055;
        g.rotation.x += ((0.02 + local.recoil * 0.16) - g.rotation.x) * Math.min(1, dt * 16);
        g.rotation.y += ((-0.05 - aim * 0.02) - g.rotation.y) * Math.min(1, dt * 10);
      }
      var idleSway = Math.sin(performance.now() * 0.0011) * 0.006;
      viewGroup.rotation.z = idleSway * (1 - aim * 0.7);
      viewGroup.position.y = -local.recoil * 0.01;
      if (w.id === 'spectra' && local.ammo[local.weapon] === 0) viewGroup.rotation.z += Math.sin(performance.now() * 0.02) * 0.002;
    }

    if (muzzleTimer > 0) {
      muzzleTimer -= dt;
      if (muzzleTimer <= 0) {
        muzzleFlash.visible = false;
        muzzleLight.intensity = 0;
      }
    }
  }

  /* ------------------------------------------------------------------ firing */

  function currentSpread() {
    var w = WEAPONS[local.weapon];
    var base = input.aiming ? w.focusSpread : w.spread;
    var moving = Math.min(1, local.speed / CFG.sprintSpeed);
    return base * (1 + moving * 1.9) * (local.grounded ? 1 : 1.5);
  }

  function remoteChestBox() {
    return new THREE.Box3(
      new THREE.Vector3(remote.pos.x - 0.42, remote.pos.y + 0.05, remote.pos.z - 0.42),
      new THREE.Vector3(remote.pos.x + 0.42, remote.pos.y + CFG.bodyHeight, remote.pos.z + 0.42)
    );
  }

  function castRay(origin, dir, range, checkAvatar) {
    raycaster.set(origin, dir);
    raycaster.far = range;
    var hits = raycaster.intersectObjects(solids, false);
    var best = hits.length ? hits[0].distance : range;
    var point = origin.clone().addScaledVector(dir, best);
    var avatarHit = false;
    if (checkAvatar && remote.alive) {
      var box = remoteChestBox();
      var p = raycaster.ray.intersectBox(box, new THREE.Vector3());
      if (p) {
        var d = p.distanceTo(origin);
        if (d < best) { best = d; point = p; avatarHit = true; }
      }
    }
    return { point: point, distance: best, avatar: avatarHit };
  }

  function muzzleWorld() {
    var g = weaponModels[local.weapon];
    if (!g) return camera.position.clone();
    tmpV.set(0, 0.03, -0.42);
    g.localToWorld(tmpV);
    return tmpV.clone();
  }

  function tryFire() {
    var w = WEAPONS[local.weapon];
    if (local.cooldown > 0 || local.reloading > 0 || !local.alive) return;
    if (local.ammo[local.weapon] <= 0) { startReload(); return; }

    local.ammo[local.weapon]--;
    local.cooldown = w.rate;
    local.recoil = Math.min(1, local.recoil + 0.45);
    local.shake = Math.min(0.7, local.shake + 0.12);
    if (local.ammo[local.weapon] === 0) startReload();

    var origin = camera.position.clone();
    var baseDir = new THREE.Vector3();
    camera.getWorldDirection(baseDir);
    var spread = currentSpread();
    var mz = muzzleWorld();

    var lastPoint = null;
    for (var i = 0; i < w.pellets; i++) {
      var dir = baseDir.clone();
      dir.x += (Math.random() - 0.5) * spread * 2;
      dir.y += (Math.random() - 0.5) * spread * 2;
      dir.z += (Math.random() - 0.5) * spread * 2;
      dir.normalize();
      var res = castRay(origin, dir, w.range, true);
      lastPoint = res.point;
      spawnTracer(mz, res.point, w.color);
      if (res.avatar) {
        spawnSparks(res.point, TEAM[remote.side].color, 8);
        flashHitmarker(false);
        sfx('hit');
        if (state.role === 'host') hostShootResult(res.point);
      } else {
        spawnSparks(res.point, 0xffffff, 4);
        if (w.splash && state.role === 'host') applySplash(res.point, w, state.localSide);
      }
      if (w.mode2 === 'bolt' && i === 0) {
        spawnBolt(mz, baseDir.clone(), w.color);
        spawnExplosion(res.point, w.color, 1);
      }
      if (i === 0) sendShot(origin, dir, i);
    }

    if (w.mode2 === 'spread') spawnFlash(mz, w.color);
    sfxWeapon(w);
    if (state.role === 'host' && state.connected && lastPoint) {
      send({
        t: 'fx', w: local.weapon,
        o: [mz.x, mz.y, mz.z],
        p: [lastPoint.x, lastPoint.y, lastPoint.z],
        b: w.mode2 === 'bolt'
      });
    }

    muzzleFlash.visible = true;
    muzzleFlash.position.copy(camera.position).addScaledVector(baseDir, 0.75);
    muzzleFlash.material.color.setHex(w.color);
    muzzleFlash.scale.setScalar(0.7 + Math.random() * 0.6);
    muzzleLight.position.copy(muzzleFlash.position);
    muzzleLight.color.setHex(w.color);
    muzzleLight.intensity = 2.2;
    muzzleTimer = 0.055;

    updateHud(true);
  }

  function flashHitmarker(kill) {
    el.hitmarker.classList.remove('show', 'kill');
    void el.hitmarker.offsetWidth;
    if (kill) el.hitmarker.classList.add('kill');
    el.hitmarker.classList.add('show');
  }

  /* --------------------------------------------------------------- HUD/util */

  var toastTimer = null;
  var damageTimer = null;
  var gearKey = -1;

  function showToast(text) {
    if (!el.toast) return;
    el.toast.textContent = text;
    el.toast.classList.add('on');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.toast.classList.remove('on'); }, 1500);
  }

  function addFeed(html) {
    if (!el.killfeed) return;
    var d = document.createElement('div');
    d.className = 'feed';
    d.innerHTML = html;
    el.killfeed.insertBefore(d, el.killfeed.firstChild);
    while (el.killfeed.children.length > 4) el.killfeed.removeChild(el.killfeed.lastChild);
    setTimeout(function () { if (d.parentNode) d.parentNode.removeChild(d); }, 7000);
  }

  function flashDamage() {
    el.damage.style.opacity = '0.9';
    clearTimeout(damageTimer);
    damageTimer = setTimeout(function () { el.damage.style.opacity = '0'; }, 130);
  }

  function fmtClock(sec) {
    sec = Math.max(0, Math.ceil(sec));
    return Math.floor(sec / 60) + ':' + ('0' + (sec % 60)).slice(-2);
  }

  function myHealth() { return game.health[state.localSide] === undefined ? 100 : game.health[state.localSide]; }

  function updateHud(force) {
    if (!el.hud) return;
    var hp = Math.max(0, Math.round(myHealth()));
    if (force || hp !== updateHud.lastHp) {
      updateHud.lastHp = hp;
      el.hpbar.style.width = hp + '%';
      el.hpghost.style.width = hp + '%';
      el.hpnum.textContent = hp;
      el.hpbar.className = hp > 60 ? '' : (hp > 30 ? 'mid' : 'low');
      el.hpstate.textContent = hp > 60 ? 'SHIELDS NOMINAL' : (hp > 30 ? 'SHIELDS COMPROMISED' : 'SHIELDS CRITICAL');
    }

    el.scoreA.textContent = game.scores.alpha;
    el.scoreB.textContent = game.scores.bravo;
    el.clock.textContent = fmtClock(game.timeLeft);
    el.clockbox.classList.toggle('low', game.timeLeft <= 30);

    var w = WEAPONS[local.weapon];
    if (force || gearKey !== local.weapon) {
      gearKey = local.weapon;
      el.gearname.textContent = w.name.replace(' PULSE', '');
      el.gearname.style.color = w.css;
      el.gearmode.textContent = w.mode;
      for (var s = 0; s < el.gearlist.length; s++) el.gearlist[s].classList.toggle('active', s === local.weapon);
    }
    el.ammonum.textContent = local.ammo[local.weapon];
    el.ammomax.textContent = '/' + w.mag;

    var crossOn = state.pointerLocked && state.mode === 'playing' && local.alive;
    el.crosshair.classList.toggle('on', crossOn);
    var gap = 4 + currentSpread() * 420;
    el.chL.style.left = (-gap - 9) + 'px'; el.chL.style.top = '-1px';
    el.chR.style.left = gap + 'px'; el.chR.style.top = '-1px';
    el.chT.style.top = (-gap - 9) + 'px'; el.chT.style.left = '-1px';
    el.chB.style.top = gap + 'px'; el.chB.style.left = '-1px';

    drawRadar(performance.now());
  }

  var radarLast = 0;
  function drawRadar(now) {
    if (!el.radar || now - radarLast < 90) return;
    radarLast = now;
    var c = el.radar, g = c.getContext('2d');
    if (!g) return;
    var W = c.width, H = c.height, cx = W / 2, cy = H / 2, R = W * 0.42;
    g.clearRect(0, 0, W, H);
    g.save();
    g.beginPath(); g.arc(cx, cy, R, 0, Math.PI * 2); g.clip();
    g.fillStyle = 'rgba(9, 30, 40, 0.5)';
    g.fillRect(0, 0, W, H);
    g.strokeStyle = 'rgba(111, 230, 255, 0.16)';
    g.lineWidth = 1;
    [0.34, 0.67, 1].forEach(function (k) {
      g.beginPath(); g.arc(cx, cy, R * k, 0, Math.PI * 2); g.stroke();
    });
    g.beginPath();
    g.moveTo(cx - R, cy); g.lineTo(cx + R, cy);
    g.moveTo(cx, cy - R); g.lineTo(cx, cy + R);
    g.stroke();
    var ang = (now * 0.0009) % (Math.PI * 2);
    var grad = g.createLinearGradient(cx, cy, cx + Math.cos(ang) * R, cy + Math.sin(ang) * R);
    grad.addColorStop(0, 'rgba(111, 230, 255, 0.4)');
    grad.addColorStop(1, 'rgba(111, 230, 255, 0)');
    g.strokeStyle = grad; g.lineWidth = 2;
    g.beginPath(); g.moveTo(cx, cy); g.lineTo(cx + Math.cos(ang) * R, cy + Math.sin(ang) * R); g.stroke();

    if (state.connected && remote.alive) {
      var dx = remote.pos.x - local.pos.x;
      var dz = remote.pos.z - local.pos.z;
      var fwd = -dx * Math.sin(input.yaw) - dz * Math.cos(input.yaw);
      var right = dx * Math.cos(input.yaw) - dz * Math.sin(input.yaw);
      var range = 36;
      var bx = cx + (right / range) * R;
      var by = cy - (fwd / range) * R;
      var col = TEAM[remote.side].css;
      g.beginPath(); g.arc(bx, by, 4.5, 0, Math.PI * 2);
      g.fillStyle = col; g.fill();
      g.beginPath(); g.arc(bx, by, 9, 0, Math.PI * 2);
      g.strokeStyle = col; g.lineWidth = 1; g.globalAlpha = 0.6; g.stroke(); g.globalAlpha = 1;
    }
    g.restore();

    g.fillStyle = 'rgba(235, 250, 255, 0.9)';
    g.beginPath();
    g.moveTo(cx, cy - 6); g.lineTo(cx + 5, cy + 5); g.lineTo(cx, cy + 2); g.lineTo(cx - 5, cy + 5);
    g.closePath(); g.fill();
  }

  function setNet(stateText, live, pingText) {
    if (!el.nettext) return;
    el.nettext.textContent = stateText;
    el.netdot.className = 'dot' + (live ? ' live' : (stateText === 'LINKING' ? ' warn' : ''));
    el.pingtext.textContent = pingText || '';
    if (el.menuLink) {
      el.menuLink.textContent = stateText;
      el.menuLink.className = 'plink' + (live ? '' : ' off');
    }
    if (el.footstatus) el.footstatus.textContent = stateText;
  }

  function showScreen(name) {
    if (name !== 'game') forceUnpause();
    el.loading.classList.toggle('hidden', name !== 'loading');
    el.title.classList.toggle('hidden', name !== 'title');
    el.menu.classList.toggle('hidden', name !== 'menu');
    el.hud.classList.toggle('on', name === 'game');
    el.results.classList.toggle('on', name === 'results');
    el.lockmsg.classList.toggle('on', name === 'game' && !state.pointerLocked);
    if (name !== 'game' && weaponModels.length) {
      for (var i = 0; i < weaponModels.length; i++) weaponModels[i].visible = false;
    }
  }

  function setLoad(pct, text) {
    var p = Math.max(3, Math.min(100, pct));
    if (el.loadbar) el.loadbar.style.width = p + '%';
    if (el.loadpct) el.loadpct.textContent = Math.round(p) + '%';
    if (text) el.loadtext.textContent = text;
  }

  var LOAD_TIPS = [
    'TIP: SPRINT FIRST, THEN AIM. YOUR BEAM IS WIDE WHEN YOU MOVE.',
    'TIP: SHIELDS DO NOT REGENERATE. USE THE CRATES FOR COVER.',
    'TIP: THE READY ROOM STAIRS LEAD TO A MEZZANINE THAT OVERLOOKS THE HALL.',
    'TIP: THE MOTION TRACKER SHOWS THE OTHER OPERATIVE WITHIN 36 METRES.',
    'TIP: HELIOS FLARE TAGS A SMALL AREA. AIM AT THE FLOOR BESIDE COVER.',
    'TIP: A TAG-OUT IS WORTH 100 POINTS. EVERY HIT IS WORTH 5.',
    'TIP: SOLO TRAINING FIELDS ONE SIMULATED OPERATIVE. IT HUNTS YOU.',
    'TIP: HELIOS FLARE BLASTS BURN THE FLOOR AND SHAKE THE CAMERA.'
  ];
  var loadTipTimer = null;
  var loadTipIndex = 0;

  function startLoadTips() {
    stopLoadTips();
    loadTipIndex = Math.floor(Math.random() * LOAD_TIPS.length);
    if (el.loadtip) el.loadtip.textContent = LOAD_TIPS[loadTipIndex];
    loadTipTimer = setInterval(function () {
      loadTipIndex = (loadTipIndex + 1) % LOAD_TIPS.length;
      if (el.loadtip) el.loadtip.textContent = LOAD_TIPS[loadTipIndex];
    }, 4200);
  }

  function stopLoadTips() {
    if (loadTipTimer) { clearInterval(loadTipTimer); loadTipTimer = null; }
  }

  /* -------------------------------------------------------------- networking */

  function randomCode() {
    var A = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    var s = '';
    for (var i = 0; i < 5; i++) s += A.charAt(Math.floor(Math.random() * A.length));
    return s;
  }

  function send(msg) {
    if (state.conn && state.conn.open) {
      try { state.conn.send(msg); } catch (e) { console.warn('send failed', e); }
    }
  }

  function setConnMessage(text) {
    if (el.connmsg) el.connmsg.textContent = text;
    if (el.connmsg2) el.connmsg2.textContent = text;
  }

  function callsign() {
    var v = (el.callsign.value || '').toUpperCase().replace(/[^A-Z0-9_]/g, '').slice(0, 10);
    return v || 'OPERATIVE';
  }

  function createRoom() {
    if (!state.assetsLoaded) { showToast('STILL LOADING'); return; }
    initAudio();
    stopSolo();
    if (state.peer) { try { state.peer.destroy(); } catch (e) {} }
    state.role = 'host';
    state.localSide = 'alpha';
    state.remoteSide = 'bravo';
    state.mode = 'waiting';
    game.scores = { alpha: 0, bravo: 0 };
    game.health = { alpha: 100, bravo: 100 };
    prepRemoteForSide();

    showScreen('menu');
    el.lobby.classList.add('hidden');
    el.roompanel.classList.add('on');
    el.spinner.style.display = 'inline-block';
    el.roomcode.textContent = '·····';
    if (el.stateAlpha) el.stateAlpha.textContent = 'YOU · READY';
    if (el.stateBravo) el.stateBravo.textContent = 'WAITING';
    if (el.slotBravo) el.slotBravo.classList.add('empty');
    setConnMessage('RESERVING SESSION CODE…');
    setNet('LINKING', false, '');

    var attempt = 0;
    (function openPeer() {
      var code = randomCode();
      var peer = new Peer('lighttag-' + code, { debug: 0 });
      var settled = false;

      peer.on('open', function () {
        settled = true;
        state.peer = peer;
        state.roomCode = code;
        el.roomcode.textContent = code;
        setConnMessage('AWAITING SECOND OPERATIVE…');
        setNet('AWAITING LINK', false, '');
        peer.on('connection', function (conn) {
          if (state.conn && state.conn.open) { try { conn.close(); } catch (e) {} return; }
          acceptConnection(conn, true);
        });
        peer.on('disconnected', function () { try { peer.reconnect(); } catch (e) {} });
      });

      peer.on('error', function (err) {
        console.warn('Peer error', err && err.type);
        if (!settled && err && (err.type === 'unavailable-id' || err.type === 'network') && attempt < 6) {
          attempt++;
          try { peer.destroy(); } catch (e) {}
          setTimeout(openPeer, 400);
          return;
        }
        if (!state.connected) {
          setConnMessage('SIGNALLING ERROR (' + (err && err.type ? err.type : 'unknown') + '). TRY AGAIN.');
          setNet('OFFLINE', false, '');
        }
      });
    })();
  }

  function joinRoom(code) {
    if (!state.assetsLoaded) { showToast('STILL LOADING'); return; }
    initAudio();
    stopSolo();
    code = (code || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
    if (code.length !== 5) { setConnMessage('ENTER THE 5-CHARACTER SESSION CODE'); return; }
    if (state.peer) { try { state.peer.destroy(); } catch (e) {} }
    state.role = 'guest';
    state.localSide = 'bravo';
    state.remoteSide = 'alpha';
    prepRemoteForSide();
    state.mode = 'connecting';
    showScreen('menu');
    el.lobby.classList.add('hidden');
    el.roompanel.classList.add('on');
    el.roomcode.textContent = code;
    if (el.stateAlpha) el.stateAlpha.textContent = 'HOST';
    if (el.stateBravo) { el.stateBravo.textContent = 'YOU · LINKING'; el.slotBravo.classList.remove('empty'); }
    el.spinner.style.display = 'inline-block';
    el.btnConnect.disabled = true;
    setConnMessage('LINKING TO SESSION ' + code + '…');
    setNet('LINKING', false, '');

    var peer = new Peer(null, { debug: 0 });
    state.peer = peer;
    var opened = false;

    peer.on('open', function () {
      opened = true;
      var conn = peer.connect('lighttag-' + code, { reliable: true, serialization: 'json' });
      acceptConnection(conn, false);
      setTimeout(function () {
        if (!state.connected) {
          setConnMessage('NO ANSWER FROM SESSION ' + code + '. CHECK THE CODE AND ASK THE HOST TO CREATE A NEW SESSION.');
          setNet('OFFLINE', false, '');
          el.btnConnect.disabled = false;
          el.spinner.style.display = 'none';
          try { peer.destroy(); } catch (e) {}
          state.peer = null;
          state.mode = 'lobby';
        }
      }, 14000);
    });

    peer.on('error', function (err) {
      console.warn('Peer error', err && err.type);
      if (state.connected) return;
      setConnMessage('CONNECTION FAILED (' + (err && err.type ? err.type : 'unknown') + '). CHECK THE CODE AND TRY AGAIN.');
      setNet('OFFLINE', false, '');
      el.btnConnect.disabled = false;
      el.spinner.style.display = 'none';
      state.mode = 'lobby';
      if (opened) { /* keep peer alive for a retry */ }
    });
  }

  function acceptConnection(conn, asHost) {
    state.conn = conn;
    conn.on('open', function () {
      state.connected = true;
      el.spinner.style.display = 'none';
      setConnMessage('FIRE TEAM ASSEMBLED');
      setNet(asHost ? 'HOST · LINKED' : 'GUEST · LINKED', true, '');
      if (el.stateBravo && asHost) { el.stateBravo.textContent = 'LINKED'; el.slotBravo.classList.remove('empty'); }
      if (el.stateAlpha && !asHost) el.stateAlpha.textContent = 'LINKED';
      send({ t: 'hello', name: callsign(), side: state.localSide });
      if (asHost) {
        setTimeout(function () {
          if (state.connected) hostStartMatch();
        }, 700);
      }
    });
    conn.on('data', onData);
    conn.on('close', onDisconnect);
    conn.on('error', function (e) { console.warn('conn error', e); onDisconnect(); });
  }

  function onDisconnect() {
    if (!state.connected && state.mode === 'lobby') return;
    state.connected = false;
    setNet('LINK LOST', false, '');
    addFeed('SIGNAL LOST — OPPONENT DISCONNECTED');
    if (state.mode === 'playing') {
      game.running = false;
      state.mode = 'ended';
      showResults(null, 'SIGNAL LOST — OPPONENT LEFT THE ARENA');
      if (document.pointerLockElement) document.exitPointerLock();
    } else if (state.mode === 'waiting' || state.mode === 'connecting') {
      state.mode = 'lobby';
      el.btnConnect.disabled = false;
      el.lobby.classList.remove('hidden');
      el.roompanel.classList.remove('on');
      el.spinner.style.display = 'none';
      setConnMessage('LINK CLOSED. TRY AGAIN.');
    }
  }

  function onData(msg) {
    if (!msg || !msg.t) return;
    switch (msg.t) {
      case 'hello':
        state.remoteName = msg.name || 'OPERATIVE';
        addFeed('<b>' + escapeHtml(state.remoteName) + '</b> JOINED THE ARENA');
        break;
      case 'start':
        if (state.role === 'guest') guestStartMatch(msg);
        break;
      case 'pose':
        if (state.role === 'host') applyRemotePose(msg);
        break;
      case 'snap':
        if (state.role === 'guest') applySnapshot(msg);
        break;
      case 'fire':
        if (state.role === 'host') hostReceiveShot(msg);
        break;
      case 'hit':
        if (state.role === 'guest') guestReceiveHit(msg);
        break;
      case 'kill':
        if (state.role === 'guest') guestReceiveKill(msg);
        break;
      case 'respawn':
        if (state.role === 'guest') guestReceiveRespawn(msg);
        break;
      case 'end':
        if (state.role === 'guest') guestReceiveEnd(msg);
        break;
      case 'pause':
        if (state.mode === 'playing') setPaused(!!msg.on, true);
        break;
      case 'ping':
        send({ t: 'pong', ts: msg.ts });
        break;
      case 'fx':
        if (state.role === 'guest') showRemoteShot(msg);
        break;
      case 'pong':
        if (state.role === 'guest' && msg.ts) {
          var rtt = Math.max(1, Math.round(performance.now() - msg.ts));
          state.pingSamples.push(rtt);
          if (state.pingSamples.length > CFG.maxPingList) state.pingSamples.shift();
          var sum = 0;
          for (var i = 0; i < state.pingSamples.length; i++) sum += state.pingSamples[i];
          state.ping = Math.round(sum / state.pingSamples.length);
        }
        break;
    }
  }

  function escapeHtml(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c];
    });
  }

  function prepRemoteForSide() {
    var sp = SPAWNS[state.remoteSide];
    remote.side = state.remoteSide;
    remote.pos.set(sp.x, 0, sp.z);
    remote.target.set(sp.x, 0, sp.z);
    remote.yaw = sp.yaw;
    remote.targetYaw = sp.yaw;
    remote.health = 100;
    remote.alive = true;
    remote.anim = 'idle';
    buildRemoteAvatar();
    if (remoteAvatar) {
      remoteAvatar.root.position.copy(remote.pos);
      remoteAvatar.root.rotation.y = remote.yaw + Math.PI;
    }
  }

  function buildRemoteAvatar() {
    if (remoteAvatar) {
      scene.remove(remoteAvatar.root);
      remoteAvatar = null;
    }
    var source = state.remoteSide === 'alpha' ? avatarRig.alpha : avatarRig.bravo;
    remoteAvatar = makeAvatar(state.remoteSide, source);
    remoteAvatar.root.position.copy(remote.pos);
    remoteAvatar.root.rotation.y = remote.yaw + Math.PI;
    scene.add(remoteAvatar.root);
    drawLabel(state.remoteSide, remote.health, remote.alive);
  }

  /* ------------------------------------------------------------ match control */

  function hostStartMatch() {
    if (state.role !== 'host') return;
    game.running = true;
    game.over = false;
    game.timeLeft = CFG.matchSeconds;
    game.scores = { alpha: 0, bravo: 0 };
    game.health = { alpha: 100, bravo: 100 };
    game.deaths = { alpha: 0, bravo: 0 };
    local.side = 'alpha';
    respawnLocal();
    resetWeaponVisibility();
    remote.pos.set(SPAWNS.bravo.x, 0, SPAWNS.bravo.z);
    remote.target.copy(remote.pos);
    remote.yaw = SPAWNS.bravo.yaw;
    remote.targetYaw = SPAWNS.bravo.yaw;
    remote.alive = true;
    remote.health = 100;
    remote.anim = 'idle';
    if (remoteAvatar) {
      remoteAvatar.root.position.copy(remote.pos);
      remoteAvatar.setHealth(100, true);
    }
    state.mode = 'playing';
    showScreen('game');
    el.menu.classList.add('hidden');
    updateHud(true);
    send({ t: 'start', tm: CFG.matchSeconds, sp: SPAWNS.bravo });
    addFeed('MATCH STARTED — ' + fmtClock(CFG.matchSeconds));
    requestLock();
  }

  function guestStartMatch(msg) {
    game.running = true;
    game.over = false;
    game.timeLeft = (msg && msg.tm) || CFG.matchSeconds;
    game.scores = { alpha: 0, bravo: 0 };
    game.health = { alpha: 100, bravo: 100 };
    local.side = 'bravo';
    respawnLocal();
    resetWeaponVisibility();
    remote.pos.set(SPAWNS.alpha.x, 0, SPAWNS.alpha.z);
    remote.target.copy(remote.pos);
    remote.yaw = SPAWNS.alpha.yaw;
    remote.targetYaw = SPAWNS.alpha.yaw;
    remote.alive = true;
    remote.health = 100;
    if (remoteAvatar) remoteAvatar.setHealth(100, true);
    state.mode = 'playing';
    showScreen('game');
    updateHud(true);
    addFeed('MATCH STARTED — ' + fmtClock(game.timeLeft));
    requestLock();
  }

  function hostEndMatch() {
    if (state.role !== 'host' || game.over) return;
    game.over = true;
    game.running = false;
    state.mode = 'ended';
    var a = game.scores.alpha, b = game.scores.bravo;
    var winner = a === b ? 'draw' : (a > b ? 'alpha' : 'bravo');
    send({ t: 'end', a: a, b: b, winner: winner });
    showResults(winner, 'MATCH TIME EXPIRED');
    if (document.pointerLockElement) document.exitPointerLock();
  }

  function guestReceiveEnd(msg) {
    game.running = false;
    game.over = true;
    state.mode = 'ended';
    game.scores.alpha = msg.a;
    game.scores.bravo = msg.b;
    showResults(msg.winner || (msg.a === msg.b ? 'draw' : (msg.a > msg.b ? 'alpha' : 'bravo')), 'MATCH TIME EXPIRED');
    if (document.pointerLockElement) document.exitPointerLock();
  }

  function showResults(winner, sub) {
    var head = 'MATCH OVER';
    var colour = '#f2fbff';
    if (winner === 'draw') head = 'DRAW';
    else if (winner) {
      var won = winner === state.localSide;
      head = won ? 'VICTORY' : 'DEFEAT';
      colour = won ? '#9ef2ff' : '#ff8d86';
    } else {
      head = 'LINK LOST';
      colour = '#ffc568';
    }
    el.resTitle.textContent = head;
    el.resTitle.style.color = colour;
    el.resSub.textContent = sub || 'MATCH COMPLETE';
    el.resA.textContent = game.scores.alpha;
    el.resB.textContent = game.scores.bravo;
    showScreen('results');
    updateHud(true);
  }

  /* --------------------------------------------------------- host authority */

  function applyRemotePose(msg) {
    if (!msg.p || !msg.p.length) return;
    var p = msg.p;
    // light sanity clamp so a bad packet cannot teleport a player across the map
    var dx = p[0] - remote.target.x, dz = p[2] - remote.target.z;
    if (Math.sqrt(dx * dx + dz * dz) > 40) return;
    remote.target.set(
      THREE.MathUtils.clamp(p[0], -21.4, 21.4),
      THREE.MathUtils.clamp(p[1] || 0, 0, 6),
      THREE.MathUtils.clamp(p[2], -21.4, 21.4)
    );
    remote.targetYaw = msg.y || 0;
    remote.anim = msg.a || 'idle';
    remote.alive = msg.al !== false;
    remote.lastSeen = performance.now();
  }

  function hostReceiveShot(msg) {
    if (state.role !== 'host' || !game.running || game.over) return;
    var w = WEAPONS[msg.w];
    if (!w || !msg.o || !msg.d) return;
    var now = performance.now();
    hostReceiveShot.last = hostReceiveShot.last || {};
    var last = hostReceiveShot.last[msg.w] || 0;
    if (now - last < w.rate * 800) return; // basic rate limit
    hostReceiveShot.last[msg.w] = now;

    var origin = new THREE.Vector3(msg.o[0], msg.o[1], msg.o[2]);
    var dir = new THREE.Vector3(msg.d[0], msg.d[1], msg.d[2]).normalize();
    if (!isFinite(origin.x) || !isFinite(dir.x)) return;
    if (origin.distanceTo(new THREE.Vector3(remote.pos.x, remote.pos.y + 1.2, remote.pos.z)) > 6) return;

    raycaster.set(origin, dir);
    raycaster.far = w.range + 2;
    var walls = raycaster.intersectObjects(solids, false);
    var wallDist = walls.length ? walls[0].distance : w.range + 2;
    var wallPoint = origin.clone().addScaledVector(dir, wallDist);
    spawnTracer(origin, wallPoint.clone(), w.color);
    sfxWeapon(w);
    var meBox = new THREE.Box3(
      new THREE.Vector3(local.pos.x - 0.44, local.pos.y + 0.05, local.pos.z - 0.44),
      new THREE.Vector3(local.pos.x + 0.44, local.pos.y + CFG.bodyHeight, local.pos.z + 0.44)
    );
    var hit = raycaster.ray.intersectBox(meBox, new THREE.Vector3());
    if (!hit || hit.distanceTo(origin) > wallDist) {
      if (w.splash) applySplash(wallPoint, w, 'bravo');
      if (w.mode2 === 'bolt') spawnExplosion(wallPoint, w.color, 1);
      else spawnSparks(wallPoint, 0xffffff, 4);
      return;
    }
    var dist = hit.distanceTo(origin);

    // the host resolves every pellet of the guest's shot
    var pellets = w.pellets || 1;
    var damage = 0;
    for (var i = 0; i < pellets; i++) {
      if (i > 0) {
        raycaster.set(origin, dir.clone().add(new THREE.Vector3(
          (Math.random() - 0.5) * w.spread * 2,
          (Math.random() - 0.5) * w.spread * 2,
          (Math.random() - 0.5) * w.spread * 2
        )).normalize());
        raycaster.far = w.range + 2;
        hit = raycaster.ray.intersectBox(meBox, new THREE.Vector3());
        if (!hit) continue;
      }
      damage += w.damage;
    }
    if (damage <= 0) return;
    applyDamage('alpha', damage, 'bravo', hit);
    spawnSparks(hit, TEAM.bravo.color, 6);
    if (w.mode2 === 'bolt') spawnExplosion(hit, w.color, 1);
  }

  /* ------------------------------------------------------------- splash physics */

  function chestPoint(side) {
    if (side === state.localSide) return new THREE.Vector3(local.pos.x, local.pos.y + 1.15, local.pos.z);
    return new THREE.Vector3(remote.pos.x, remote.pos.y + 1.15, remote.pos.z);
  }

  function hasLineOfSight(from, to) {
    var dir = to.clone().sub(from);
    var dist = dir.length();
    if (dist < 0.3) return true;
    dir.normalize();
    raycaster.set(from, dir);
    raycaster.far = dist - 0.25;
    var hits = raycaster.intersectObjects(solids, false);
    return hits.length === 0;
  }

  function applySplash(center, w, bySide) {
    if (!w || !w.splash || !w.splashRadius) return;
    if (state.role !== 'host' || game.over || !game.running) return;
    var victim = bySide === 'alpha' ? 'bravo' : 'alpha';
    if (game.health[victim] <= 0) return;
    var p = chestPoint(victim);
    var d = p.distanceTo(center);
    if (d > w.splashRadius) return;
    if (!hasLineOfSight(center, p)) return;
    var falloff = 1 - d / w.splashRadius;
    var dmg = Math.round((w.damage * 0.2 + w.splash) * (0.4 + 0.6 * falloff));
    if (dmg <= 0) return;
    applyDamage(victim, dmg, bySide, p);
    spawnSparks(p, w.color, 5);
  }

  function hostShootResult(point) {
    if (state.role !== 'host' || !game.running || game.over) return;
    var w = WEAPONS[local.weapon];
    applyDamage('bravo', w.damage, 'alpha', point);
  }

  function applyDamage(victim, dmg, by, point) {
    if (game.over || !game.running) return;
    if (game.health[victim] <= 0) return;
    game.health[victim] = Math.max(0, Math.round((game.health[victim] - dmg) * 10) / 10);
    if (game.health[victim] > 0 && by && game.scores[by] !== undefined) game.scores[by] += 5;

    if (victim === 'alpha') {
      local.health = game.health.alpha;
    } else {
      remote.health = game.health.bravo;
      if (remoteAvatar) remoteAvatar.setHealth(remote.health, remote.health > 0);
    }
    if (victim === state.localSide) {
      flashDamage();
      sfx('hurt');
      local.shake = Math.min(1.4, local.shake + 0.4);
    }

    send({ t: 'hit', v: victim, by: by, hp: game.health[victim], dmg: dmg });

    if (by === state.localSide) flashHitmarker(false);

    if (game.health[victim] <= 0) eliminate(victim, by);
    updateHud(true);
  }

  function eliminate(victim, by) {
    sfx('tagout');
    game.health[victim] = 0;
    if (game.scores[by] !== undefined) game.scores[by] += 100;
    game.deaths[victim] = (game.deaths[victim] || 0) + 1;
    send({ t: 'kill', v: victim, by: by, respawnIn: CFG.respawnDelay });
    addFeed('<b style="color:' + TEAM[by].css + '">' + TEAM[by].name + '</b> TAGGED OUT <b style="color:' + TEAM[victim].css + '">' + TEAM[victim].name + '</b> &nbsp;+100');
    if (state.localSide === 'alpha') flashHitmarker(true);

    if (victim === 'alpha') {
      local.alive = false;
      local.vel.set(0, 0, 0);
      local.vy = 0;
      if (remoteAvatar) remoteAvatar.setHealth(remote.health, remote.health > 0);
      setTimeout(function () { hostRespawn('alpha'); }, CFG.respawnDelay * 1000);
    } else {
      remote.alive = false;
      if (remoteAvatar) {
        remoteAvatar.setHealth(0, false);
        remoteAvatar.setVisible(true);
      }
      setTimeout(function () { hostRespawn('bravo'); }, CFG.respawnDelay * 1000);
    }
    updateHud(true);
  }

  function hostRespawn(side) {
    if (state.role !== 'host' || game.over) return;
    game.health[side] = 100;
    var sp = SPAWNS[side];
    if (side === 'alpha') {
      respawnLocal();
    } else {
      remote.alive = true;
      remote.health = 100;
      remote.pos.set(sp.x, 0, sp.z);
      remote.target.copy(remote.pos);
      remote.yaw = sp.yaw;
      remote.targetYaw = sp.yaw;
      remote.anim = 'idle';
      if (remoteAvatar) {
        remoteAvatar.root.position.copy(remote.pos);
        remoteAvatar.setHealth(100, true);
      }
    }
    send({ t: 'respawn', side: side, sp: sp });
    addFeed(TEAM[side].name + ' REDEPLOYED');
    updateHud(true);
  }

  /* -------------------------------------------------------------- guest side */

  function applySnapshot(msg) {
    state.lastSnap = performance.now();
    if (typeof msg.tm === 'number') game.timeLeft = msg.tm;
    if (msg.sc) game.scores = { alpha: msg.sc.alpha || 0, bravo: msg.sc.bravo || 0 };
    if (msg.hp) {
      var before = game.health[state.localSide];
      game.health = { alpha: msg.hp.alpha, bravo: msg.hp.bravo };
      if (msg.hp[state.localSide] < before - 0.5) flashDamage();
      local.health = game.health[state.localSide];
      remote.health = game.health[state.remoteSide];
    }
    if (msg.h && msg.h.p) {
      remote.target.set(msg.h.p[0], msg.h.p[1], msg.h.p[2]);
      remote.targetYaw = msg.h.y || 0;
      remote.anim = msg.h.a || 'idle';
      remote.alive = msg.h.al !== false;
      remote.health = game.health.alpha;
      if (remoteAvatar) {
        remoteAvatar.setHealth(remote.health, remote.alive);
        remoteAvatar.setVisible(true);
      }
    }
    if (state.ping > 0) setNet('LIVE · P2P', true, 'PING ' + state.ping + 'MS');
  }

  function guestReceiveHit(msg) {
    if (msg.v === state.localSide) {
      flashDamage();
      local.shake = Math.min(1, local.shake + 0.5);
    }
  }

  function guestReceiveKill(msg) {
    addFeed('<b style="color:' + TEAM[msg.by].css + '">' + TEAM[msg.by].name + '</b> TAGGED OUT <b style="color:' + TEAM[msg.v].css + '">' + TEAM[msg.v].name + '</b> &nbsp;+100');
    if (msg.v === state.localSide) {
      local.alive = false;
      local.vel.set(0, 0, 0);
      if (document.pointerLockElement) document.exitPointerLock();
      showToast('TAGGED OUT — REDEPLOYING IN ' + Math.ceil(CFG.respawnDelay));
    } else if (remoteAvatar) {
      remoteAvatar.setHealth(0, false);
      remote.alive = false;
    }
  }

  function guestReceiveRespawn(msg) {
    if (msg.side === state.localSide) {
      respawnLocal();
      showToast('REDEPLOYED');
    } else {
      remote.alive = true;
      remote.health = 100;
      if (remoteAvatar) remoteAvatar.setHealth(100, true);
    }
  }

  function sendShot(origin, dir, pellet) {
    if (!state.connected || state.mode !== 'playing') return;
    send({
      t: 'fire',
      w: local.weapon,
      i: pellet,
      o: [Math.round(origin.x * 100) / 100, Math.round(origin.y * 100) / 100, Math.round(origin.z * 100) / 100],
      d: [Math.round(dir.x * 1000) / 1000, Math.round(dir.y * 1000) / 1000, Math.round(dir.z * 1000) / 1000]
    });
  }

  function hostShotCheck() {
    return null;
  }

  /* -------------------------------------------------------------- net ticking */

  function networkTick(dt) {
    if (!state.connected) return;
    var now = performance.now();

    if (state.role === 'host') {
      if (now - state.lastSnap > 1000 / CFG.snapHz) {
        state.lastSnap = now;
        send({
          t: 'snap',
          tm: game.timeLeft,
          sc: game.scores,
          hp: game.health,
          h: { p: [local.pos.x, local.pos.y, local.pos.z], y: local.yaw, a: local.anim, al: local.alive }
        });
        setNet('HOST · LIVE', true, 'SNAPSHOT ' + CFG.snapHz + 'HZ');
      }
    } else {
      if (now - state.lastSend > 1000 / CFG.sendHz) {
        state.lastSend = now;
        send({
          t: 'pose',
          p: [Math.round(local.pos.x * 100) / 100, Math.round(local.pos.y * 100) / 100, Math.round(local.pos.z * 100) / 100],
          y: Math.round(local.yaw * 100) / 100,
          a: local.anim,
          al: local.alive
        });
      }
      if (now - state.lastPing > 2000) {
        state.lastPing = now;
        send({ t: 'ping', ts: now });
      }
    }
  }

  /* ----------------------------------------------------------------- remote */

  var remotePrev = new THREE.Vector3();
  var remoteInit = false;

  function updateRemote(dt) {
    if (!remoteAvatar) return;
    var smooth = 1 - Math.pow(0.0016, dt);
    if (!remoteInit) {
      remote.pos.copy(remote.target);
      remote.yaw = remote.targetYaw;
      remoteInit = true;
    }
    remotePrev.copy(remote.pos);
    remote.pos.lerp(remote.target, Math.min(1, smooth * 1.15));
    var dy = Math.atan2(Math.sin(remote.targetYaw - remote.yaw), Math.cos(remote.targetYaw - remote.yaw));
    remote.yaw += dy * Math.min(1, smooth * 1.4);

    remoteAvatar.root.position.copy(remote.pos);
    remoteAvatar.root.rotation.y = remote.yaw + Math.PI;
    var speed = remote.anim === 'run' ? 7 : (remote.anim === 'walk' ? 2.6 : 0);
    remoteAvatar.setMotion(speed, remote.anim === 'air', dt);
    remote.speed = speed;
  }

  /* ------------------------------------------------------------- guest shot fx */

  function showRemoteShot(msg) {
    var w = WEAPONS[msg.w] || WEAPONS[0];
    if (!msg.o || !msg.p) return;
    var from = new THREE.Vector3(msg.o[0], msg.o[1], msg.o[2]);
    var to = new THREE.Vector3(msg.p[0], msg.p[1], msg.p[2]);
    spawnTracer(from, to, w.color);
    sfxWeapon(w);
    if (msg.b) spawnExplosion(to, w.color, 1);
    else spawnSparks(to, 0xffffff, 3);
  }

  /* -------------------------------------------------------------- solo training */

  var BOT_SKILL = [
    { name: 'RECRUIT', speed: 3.2, range: 11.5, accuracy: 0.3, dmg: 6, rate: 0.66, hop: 3.2 },
    { name: 'VETERAN', speed: 4.3, range: 9, accuracy: 0.46, dmg: 9, rate: 0.46, hop: 2.4 },
    { name: 'ELITE', speed: 5.5, range: 7.5, accuracy: 0.64, dmg: 11, rate: 0.32, hop: 1.7 }
  ];

  function moveRemoteAxis(axis, amount) {
    if (!amount) return;
    remote.pos[axis] += amount;
    for (var i = 0; i < colliders.length; i++) {
      var c = colliders[i];
      if (!overlapsXZ(remote.pos.x, remote.pos.z, CFG.radius, c)) continue;
      if (!isWall(c, remote.pos.y)) continue;
      if (axis === 'x') remote.pos.x = amount > 0 ? c.minX - CFG.radius - 0.002 : c.maxX + CFG.radius + 0.002;
      else remote.pos.z = amount > 0 ? c.minZ - CFG.radius - 0.002 : c.maxZ + CFG.radius + 0.002;
    }
  }

  function wallAhead(x, z, feetY) {
    for (var i = 0; i < colliders.length; i++) {
      var c = colliders[i];
      if (!overlapsXZ(x, z, CFG.radius + 0.12, c)) continue;
      if (!isWall(c, feetY)) continue;
      return true;
    }
    return false;
  }

  function startSolo() {
    if (!state.assetsLoaded) { showToast('STILL LOADING'); return; }
    initAudio();
    sfx('ui');
    stopSolo();
    if (state.conn) { try { state.conn.close(); } catch (e) {} state.conn = null; }
    if (state.peer) { try { state.peer.destroy(); } catch (e) {} state.peer = null; }
    state.solo = true;
    state.role = 'host';
    state.connected = false;
    state.localSide = 'alpha';
    state.remoteSide = 'bravo';
    state.roomCode = null;
    bot.active = true;
    bot.skill = soloSkill;
    bot.cooldown = 1.4;
    bot.strafeDir = Math.random() < 0.5 ? -1 : 1;
    bot.strafeTimer = 1.4;
    bot.jumpCd = 1.5;
    bot.lostTimer = 0;
    remote.side = 'bravo';
    remote.vy = 0;
    remoteInit = false;
    buildRemoteAvatar();
    hostStartMatch();
    setNet('SOLO · ' + BOT_SKILL[bot.skill].name, true, 'SIMULATION');
    addFeed('SOLO TRAINING — ' + BOT_SKILL[bot.skill].name + ' SIMULANT ON THE FLOOR');
  }

  function stopSolo() {
    bot.active = false;
    state.solo = false;
    remote.vy = 0;
  }

  function updateBot(dt) {
    if (!bot.active || state.mode !== 'playing' || game.over || !game.running) return;
    var skill = BOT_SKILL[bot.skill];
    if (!remote.alive) { bot.cooldown = Math.max(bot.cooldown, 0.8); return; }

    var dx = local.pos.x - remote.pos.x;
    var dz = local.pos.z - remote.pos.z;
    var dist = Math.sqrt(dx * dx + dz * dz) || 1;
    var fx = dx / dist, fz = dz / dist;

    var eye = new THREE.Vector3(remote.pos.x, remote.pos.y + 1.3, remote.pos.z);
    var aimPt = new THREE.Vector3(local.pos.x, local.pos.y + 1.1, local.pos.z);
    var sight = local.alive && hasLineOfSight(eye, aimPt);

    bot.strafeTimer -= dt;
    if (bot.strafeTimer <= 0) {
      bot.strafeTimer = 1.1 + Math.random() * 1.6;
      bot.strafeDir = Math.random() < 0.5 ? -1 : 1;
    }

    var sx = -fz * bot.strafeDir;
    var sz = fx * bot.strafeDir;
    var advance = 0;
    if (!sight || dist > skill.range + 3.5) advance = 1;
    else if (dist < skill.range - 3.5) advance = -0.8;

    var probe = 1.7;
    var blocked = wallAhead(remote.pos.x + fx * probe, remote.pos.z + fz * probe, remote.pos.y);
    var strafeBlocked = wallAhead(remote.pos.x + sx * probe, remote.pos.z + sz * probe, remote.pos.y);

    var mx = fx * advance + sx * 0.85;
    var mz = fz * advance + sz * 0.85;
    if (blocked) { mx = sx * 1.25; mz = sz * 1.25; }
    if (strafeBlocked) {
      bot.strafeDir *= -1;
      sx = -fz * bot.strafeDir;
      sz = fx * bot.strafeDir;
      mx = fx * 0.5 + sx;
      mz = fz * 0.5 + sz;
    }

    var len = Math.sqrt(mx * mx + mz * mz);
    if (len > 0.0001) { mx /= len; mz /= len; }

    var speed = skill.speed * (advance > 0 ? 1.1 : 1);
    if (dist < 3.2) speed *= 0.35;
    moveRemoteAxis('x', mx * speed * dt);
    moveRemoteAxis('z', mz * speed * dt);
    remote.pos.x = THREE.MathUtils.clamp(remote.pos.x, -21.4, 21.4);
    remote.pos.z = THREE.MathUtils.clamp(remote.pos.z, -21.4, 21.4);

    // gravity and ledges
    var gh = groundAt(remote.pos.x, remote.pos.z, remote.pos.y);
    remote.vy = remote.vy || 0;
    remote.vy -= CFG.gravity * dt;
    remote.pos.y += remote.vy * dt;
    if (remote.pos.y <= gh) {
      remote.pos.y = gh;
      remote.vy = 0;
    }
    bot.jumpCd -= dt;
    if ((blocked || strafeBlocked) && bot.jumpCd <= 0 && remote.pos.y <= gh + 0.02) {
      remote.vy = 5.2;
      bot.jumpCd = skill.hop + Math.random();
    }

    // stuck check: hop and change direction when the body stops moving
    var moved = Math.abs(remote.pos.x - bot.lastX) + Math.abs(remote.pos.z - bot.lastZ);
    bot.lastX = remote.pos.x;
    bot.lastZ = remote.pos.z;
    if (moved < 0.004 && (advance !== 0 || strafeBlocked)) bot.lostTimer += dt; else bot.lostTimer = Math.max(0, bot.lostTimer - dt * 2);
    if (bot.lostTimer > 1.1) {
      bot.strafeDir *= -1;
      bot.lostTimer = 0;
      if (remote.pos.y <= gh + 0.02) remote.vy = 5.6;
    }

    var aimYaw = Math.atan2(-dx, -dz);
    remote.targetYaw = aimYaw;
    remote.yaw = aimYaw;
    remote.target.copy(remote.pos);
    remote.speed = speed;
    remote.anim = remote.pos.y > gh + 0.06 ? 'air' : (speed > 3.4 ? 'run' : (speed > 0.4 ? 'walk' : 'idle'));

    bot.cooldown -= dt;
    if (sight && local.alive && dist < 30 && bot.cooldown <= 0) botShoot(eye, aimPt, dist, skill);
  }

  function botShoot(eye, target, dist, skill) {
    var useBolt = Math.random() < 0.22;
    var w = useBolt ? WEAPONS[1] : WEAPONS[0];
    var spread = 0.02 + (1 - skill.accuracy) * 0.11 + Math.min(0.045, dist * 0.0022);
    var dir = target.clone().sub(eye).normalize();
    dir.x += (Math.random() - 0.5) * spread * 2;
    dir.y += (Math.random() - 0.5) * spread * 2;
    dir.z += (Math.random() - 0.5) * spread * 2;
    dir.normalize();

    var res = castRay(eye, dir, w.range, false);
    var willHit = Math.random() < skill.accuracy * (1 - Math.min(0.45, dist / 55));
    var point = willHit ? target.clone() : res.point;

    spawnTracer(eye, point, w.color);
    if (useBolt) spawnExplosion(point, w.color, 1);
    else spawnSparks(point, w.color, 3);
    sfxWeapon(w);

    if (willHit) {
      spawnSparks(point, 0xffffff, 6);
      applyDamage('alpha', skill.dmg, 'bravo', point);
    } else if (useBolt) {
      applySplash(point, w, 'bravo');
    }
    bot.cooldown = skill.rate * (0.8 + Math.random() * 0.5);
  }

  /* -------------------------------------------------------------------- boot */

  function loadGLB(url, fallbackUrl, label) {
    return new Promise(function (resolve) {
      var done = false;
      attempt(url, false);

      function attempt(src, isFallback) {
        var loader = new THREE.GLTFLoader();
        loader.load(src, function (gltf) {
          if (done) return;
          done = true;
          resolve(gltf);
        }, undefined, function (err) {
          console.warn('Could not load model', src, err);
          if (done) return;
          if (!isFallback && fallbackUrl) { attempt(fallbackUrl, true); return; }
          done = true;
          noteFailure(label || 'MODEL', src);
          resolve(null);
        });
      }

      setTimeout(function () {
        if (done) return;
        done = true;
        noteFailure(label || 'MODEL', url);
        resolve(null);
      }, 25000);
    });
  }

  function placeFurniture(gltf) {
    if (!gltf || !gltf.scene) return;
    try {
      var sofa = cloneSkinned(gltf.scene);
      sofa.updateMatrixWorld(true);
      var bbox = new THREE.Box3().setFromObject(sofa);
      var size = new THREE.Vector3();
      bbox.getSize(size);
      var scale = 1.25 / Math.max(0.5, size.z);
      sofa.scale.setScalar(scale);
      sofa.updateMatrixWorld(true);
      bbox.setFromObject(sofa);
      sofa.position.set(-7.5, -bbox.min.y, 14.6);
      sofa.rotation.y = Math.PI * 0.06;
      sofa.traverse(function (o) {
        if (o.isMesh) {
          o.castShadow = true;
          o.receiveShadow = true;
          if (o.material) o.material.envMapIntensity = 0.8;
        }
      });
      scene.add(sofa);
      addCollider(-7.5, 0.45, 14.6, 2.1, 0.9, 1.1);
    } catch (e) {
      console.warn('Furniture placement failed', e);
    }
  }

  function setupEnvironment() {
    try {
      pmrem = new THREE.PMREMGenerator(renderer);
      if (THREE.RoomEnvironment) {
        var room = new THREE.RoomEnvironment();
        envRT = pmrem.fromScene(room, 0.05);
        scene.environment = envRT.texture;
        if (room.dispose) room.dispose();
      }
    } catch (e) {
      console.warn('Environment map unavailable', e);
    }
  }

  function boot() {
    initRenderer();
    setupEnvironment();
    initFx();
    setupInput();
    local.pos.set(SPAWNS.alpha.x, 0, SPAWNS.alpha.z);
    input.yaw = SPAWNS.alpha.yaw;
    camera.position.set(local.pos.x, local.pos.y + CFG.eyeHeight, local.pos.z);
    showScreen('loading');
    startLoadTips();
    setLoad(4, 'INITIALIZING SYSTEMS');
    el.btnCreate.disabled = true;
    el.btnJoin.disabled = true;
    el.btnConnect.disabled = true;

    loadAllTextures(function (done, total) {
      setLoad(4 + (done / total) * 44, 'LOADING MATERIALS ' + done + ' / ' + total);
    }).then(function (tex) {
      setLoad(50, 'BUILDING SECTOR 7 ARENA');
      buildArena(tex);
      buildWeapons();
      setLoad(62, 'DEPLOYING OPERATIVE MODELS');
      return Promise.all([
        loadGLB(ASSETS.characters.alpha, ASSETS.cdn.characters.alpha, 'CHARACTER ALPHA (Soldier.glb)'),
        loadGLB(ASSETS.characters.bravo, ASSETS.cdn.characters.bravo, 'CHARACTER BRAVO (Xbot.glb)')
      ]);
    }).then(function (models) {
      avatarRig.alpha = models[0];
      avatarRig.bravo = models[1];
      setLoad(88, 'CALIBRATING SIMULATION');
      buildRemoteAvatar();
      state.assetsLoaded = true;
      el.btnCreate.disabled = false;
      el.btnJoin.disabled = false;
      el.btnConnect.disabled = false;
      setLoad(100, loadFailures.length ? 'READY WITH MISSING FILES' : 'SYSTEMS READY');
      setNet('OFFLINE', false, '');
      setConnMessage('');
      loadGLB(ASSETS.furniture, null, 'PROP SOFA (GlamVelvetSofa.glb)').then(placeFurniture);
      clock.getDelta();
      animate();
      stopLoadTips();
      if (loadFailures.length) {
        renderLoadFailures();
        if (el.btnContinue) el.btnContinue.style.display = '';
      } else {
        setTimeout(function () { showScreen('title'); }, 320);
      }
      if (!avatarRig.alpha || !avatarRig.bravo) {
        console.warn('A character model failed to load; using the procedural fallback.');
      }
    }).catch(function (err) {
      console.error('Boot failed', err);
      noteFailure('ARENA STARTUP', 'boot');
      setLoad(100, 'LOAD ERROR — PRESS RETRY');
      if (el.btnContinue) el.btnContinue.style.display = 'none';
      renderLoadFailures();
    });
  }

  function animate() {
    requestAnimationFrame(animate);
    var dt = Math.min(0.05, clock.getDelta());

    if (state.mode === 'playing' || state.mode === 'ended') {
      if (!state.paused && (state.connected || state.mode === 'playing')) {
        updateLocal(dt);
        if (state.solo) updateBot(dt);
        updateRemote(dt);
        networkTick(dt);
        updateEffects(dt);
        updateHud(false);
      }
    } else {
      // slow lobby camera, so the arena is visible behind the menu
      var t = performance.now() * 0.00006;
      camera.position.set(Math.sin(t) * 3.4, 2.1, 13.5 + Math.cos(t) * 1.2);
      camera.rotation.set(-0.06, Math.sin(t) * 0.28, 0);
      if (weaponModels.length) for (var i = 0; i < weaponModels.length; i++) weaponModels[i].visible = false;
    }

    if (game.running && !game.over && !state.paused && (state.role === 'host' || state.solo)) {
      game.timeLeft -= dt;
      if (game.timeLeft <= 0) { game.timeLeft = 0; hostEndMatch(); }
    }
    var fxDt = state.paused ? 0 : dt;
    updateScorches(fxDt);
    updateDust(fxDt, performance.now() * 0.001);

    if (renderer && scene && camera) renderer.render(scene, camera);
  }

  /* ------------------------------------------------------------------- pause */

  // The host owns the clock, so a pause stops the clock on both machines.
  function setPaused(on, fromRemote) {
    if (state.mode !== 'playing') return;
    on = !!on;
    if (state.paused === on) return;
    state.paused = on;
    if (on) {
      input.mouseDown = false;
      input.firing = false;
      input.aiming = false;
      input.keys = Object.create(null);
      if (document.pointerLockElement) document.exitPointerLock();
      if (el.pause) el.pause.classList.add('on');
      if (el.pauseSub) {
        el.pauseSub.textContent = fromRemote
          ? 'THE OTHER OPERATIVE PAUSED THE MATCH.'
          : 'THE MATCH CLOCK IS STOPPED.';
      }
      if (el.btnReport) el.btnReport.style.display = (state.solo || !state.connected) ? 'none' : '';
      sfx('ui');
    } else {
      if (el.pause) el.pause.classList.remove('on');
      if (el.pauseSettings) el.pauseSettings.classList.remove('on');
      clock.getDelta();
      requestLock();
    }
  }

  function forceUnpause() {
    state.paused = false;
    if (el.pause) el.pause.classList.remove('on');
    if (el.pauseSettings) el.pauseSettings.classList.remove('on');
  }

  function togglePause() {
    if (state.mode !== 'playing') return;
    var want = !state.paused;
    if (state.role === 'host' || state.role === 'guest') send({ t: 'pause', on: want ? 1 : 0 });
    setPaused(want, false);
  }

  // There is no server to report to, so the report is kept on this device and
  // the link is dropped at once.
  function reportPeer() {
    var who = String(state.remoteName || 'THE OTHER OPERATIVE').slice(0, 20);
    var log = STORE.get('reports', []);
    if (!Array.isArray(log)) log = [];
    log.push({ name: who, at: Date.now() });
    while (log.length > 20) log.shift();
    STORE.set('reports', log);
    forceUnpause();
    backToLobby();
    showToast('REPORT LOGGED ON THIS DEVICE — LINK CLOSED');
  }

  function backToLobby() {
    forceUnpause();
    stopSolo();
    state.mode = 'lobby';
    state.connected = false;
    game.running = false;
    game.over = false;
    game.timeLeft = CFG.matchSeconds;
    game.scores = { alpha: 0, bravo: 0 };
    game.health = { alpha: 100, bravo: 100 };
    local.alive = true;
    local.health = 100;
    if (document.pointerLockElement) document.exitPointerLock();
    if (state.conn) { try { state.conn.close(); } catch (e) {} state.conn = null; }
    if (state.peer) { try { state.peer.destroy(); } catch (e) {} state.peer = null; }
    showScreen('menu');
    el.lobby.classList.remove('hidden');
    el.roompanel.classList.remove('on');
    el.roomcode.textContent = '-----';
    el.btnConnect.disabled = false;
    el.spinner.style.display = 'none';
    if (el.stateAlpha) el.stateAlpha.textContent = 'YOU';
    if (el.stateBravo) el.stateBravo.textContent = 'WAITING';
    if (el.slotBravo) el.slotBravo.classList.add('empty');
    setConnMessage('');
    setNet('OFFLINE', false, '');
    el.killfeed.innerHTML = '';
    remoteInit = false;
    prepRemoteForSide();
    updateHud(true);
  }

  /* ---------------------------------------------------------------- settings */

  function applySens(value) {
    var v = Math.max(0.4, Math.min(2, value || 1));
    input.sens = v;
    if (el.sensRange) el.sensRange.value = Math.round(v * 100);
    if (el.sensVal) el.sensVal.textContent = v.toFixed(2);
    if (el.pauseSens) el.pauseSens.value = Math.round(v * 100);
    if (el.pauseSensVal) el.pauseSensVal.textContent = v.toFixed(2);
    STORE.set('sens', v);
  }

  // Everything here is kept in this browser only. There is no account and no server.
  function initSettings() {
    applySens(typeof STORE.get('sens', 1) === 'number' ? STORE.get('sens', 1) : 1);

    var savedName = STORE.get('callsign', '');
    if (el.callsign && typeof savedName === 'string' && savedName) el.callsign.value = savedName;
    if (el.profName) el.profName.textContent = callsign();

    var skill = STORE.get('skill', 1);
    soloSkill = (typeof skill === 'number' && skill >= 0 && skill <= 2) ? skill : 1;
    Array.prototype.forEach.call(document.querySelectorAll('.diff'), function (b) {
      b.classList.toggle('on', parseInt(b.getAttribute('data-diff'), 10) === soloSkill);
    });
  }

  /* -------------------------------------------------------------------- wiring */

  initSettings();

  if (el.btnResume) el.btnResume.addEventListener('click', function () { if (state.paused) togglePause(); });
  if (el.btnQuitMatch) el.btnQuitMatch.addEventListener('click', function () { forceUnpause(); backToLobby(); });
  if (el.btnReport) el.btnReport.addEventListener('click', reportPeer);
  if (el.btnPauseSettings) el.btnPauseSettings.addEventListener('click', function () {
    if (el.pauseSettings) el.pauseSettings.classList.toggle('on');
    sfx('ui');
  });
  if (el.btnRetry) el.btnRetry.addEventListener('click', function () { window.location.reload(); });
  if (el.btnContinue) {
    el.btnContinue.addEventListener('click', function () {
      if (el.loaderr) el.loaderr.classList.remove('on');
      showScreen('title');
    });
  }

  el.btnCreate.addEventListener('click', createRoom);
  el.btnJoin.addEventListener('click', function () {
    el.joinrow.classList.toggle('on');
    if (el.joinrow.classList.contains('on')) { el.codeInput.focus(); el.codeInput.value = ''; }
  });
  el.btnConnect.addEventListener('click', function () {
    joinRoom(el.codeInput.value);
    el.codeInput.blur();
  });
  el.codeInput.addEventListener('keydown', function (e) {
    if (e.key === 'Enter') { joinRoom(el.codeInput.value); el.codeInput.blur(); }
  });
  el.codeInput.addEventListener('input', function () {
    el.codeInput.value = el.codeInput.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 5);
  });
  el.btnCopy.addEventListener('click', function () {
    var code = state.roomCode || '';
    if (!code) return;
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(code).then(function () { showToast('CODE COPIED'); }, function () { showToast('CODE: ' + code); });
    } else {
      showToast('CODE: ' + code);
    }
  });
  el.btnCancel.addEventListener('click', backToLobby);
  el.btnBack.addEventListener('click', backToLobby);

  if (el.btnSolo) {
    el.btnSolo.addEventListener('click', startSolo);
  }
  Array.prototype.forEach.call(document.querySelectorAll('.diff'), function (b) {
    b.addEventListener('click', function () {
      soloSkill = Math.max(0, Math.min(2, parseInt(b.getAttribute('data-diff'), 10) || 0));
      Array.prototype.forEach.call(document.querySelectorAll('.diff'), function (x) { x.classList.remove('on'); });
      b.classList.add('on');
      STORE.set('skill', soloSkill);
      sfx('ui');
    });
  });
  el.stage.addEventListener('click', function () {
    if (state.mode === 'playing' && !state.pointerLocked) requestLock();
  });

  if (el.btnTitle) {
    el.btnTitle.addEventListener('click', function () {
      initAudio();
      sfx('ui');
      showScreen('menu');
      showToast('SELECT MULTIPLAYER TO DEPLOY');
    });
  }

  Array.prototype.forEach.call(document.querySelectorAll('.mbtn, .mitem'), function (b) {
    b.addEventListener('mouseenter', function () { sfx('ui', { vol: 0.35 }); });
  });

  Array.prototype.forEach.call(document.querySelectorAll('.mitem'), function (item) {
    item.addEventListener('click', function () {
      Array.prototype.forEach.call(document.querySelectorAll('.mitem'), function (i) { i.classList.remove('on'); });
      item.classList.add('on');
      var view = item.getAttribute('data-view');
      Array.prototype.forEach.call(document.querySelectorAll('.mpanel'), function (p) {
        p.classList.toggle('on', p.id === 'panel-' + view);
      });
    });
  });

  if (el.sensRange) {
    el.sensRange.addEventListener('input', function () {
      applySens(parseFloat(el.sensRange.value) / 100);
    });
  }
  if (el.pauseSens) {
    el.pauseSens.addEventListener('input', function () {
      applySens(parseFloat(el.pauseSens.value) / 100);
    });
  }

  if (el.callsign) {
    el.callsign.addEventListener('input', function () {
      if (el.profName) el.profName.textContent = callsign();
    });
    el.callsign.addEventListener('blur', function () {
      el.callsign.value = callsign();
      if (el.profName) el.profName.textContent = callsign();
      STORE.set('callsign', el.callsign.value);
    });
  }

  // small read-only window into the simulation (handy for debugging / testing)
  window.__LIGHTTAG = {
    state: state, local: local, remote: remote, game: game, input: input, weapons: WEAPONS,
    get camera() { return camera; },
    get scene() { return scene; },
    get renderer() { return renderer; },
    get colliders() { return colliders; },
    get remoteAvatar() { return remoteAvatar; },
    get assets() { return { alpha: !!avatarRig.alpha, bravo: !!avatarRig.bravo }; },
    get paused() { return state.paused; },
    get loadFailures() { return loadFailures; },
    pause: togglePause
  };

  setLoad(2, 'WARMING UP RENDERER');

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', startBoot);
  } else {
    startBoot();
  }

  function startBoot() {
    if (state.booted) return;
    var tries = 0;
    (function waitForLibs() {
      if (window.THREE && window.Peer) {
        state.booted = true;
        try {
          boot();
        } catch (e) {
          console.error(e);
          el.loadtext.textContent = 'STARTUP ERROR — CHECK THE CONSOLE';
        }
        return;
      }
      tries++;
      if (tries > 80) {
        el.loadtext.textContent = 'COULD NOT LOAD THREE.JS OR PEERJS FROM THE CDN. CHECK YOUR CONNECTION AND RELOAD.';
        return;
      }
      setTimeout(waitForLibs, 100);
    })();
  }
})();
