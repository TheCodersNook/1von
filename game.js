/* ============================================================================
   NORTH POLE SHOWDOWN — BUILD 2.0 (REALISM PASS)
   ----------------------------------------------------------------------------
   A photoreal 1v1 winter arena. Three.js renders a snowbound outpost with
   tiled PBR texture sets (albedo + tangent-space normal + roughness), an HDR
   sky for image-based lighting, sun shadows, warm practical lamps, snow
   particles and a physically tonemapped frame.

   Everything is served from this repository: three.js r147, PeerJS 1.5.4,
   RGBELoader, RoundedBoxGeometry, the HDRI, the texture sets, the Soldier
   character and the UI faces. No runtime CDN and no build step is needed to
   play. Multiplayer is peer-to-peer (PeerJS/WebRTC).
   ========================================================================== */
(function () {
    'use strict';

    /* ------------------------------------------------------------------ config */

    const ARENA_RADIUS = 95;
    const SCORE_TO_WIN = 5;
    const BUILD_TAG = '2.2.3';
    const ASSET_V = '?v=' + BUILD_TAG;

    /* Balance targets: every weapon kills in about one second of clean hits.
       Daggers: 2 hits at 3.6 m. Pistol: 4 hits. Rifle: 9 hits. Sniper: 2 hits
       but a long reload. Grenade: 80 at the core down to 24 at the rim. */
    const ARSENAL = [
        { id: 0, name: 'Candy Cane Daggers', damage: 50, cooldownMs: 340, range: 3.6, recoil: 0.02, aimFov: 70, mag: 0, reloadMs: 0 },
        { id: 1, name: 'Christmas Tree Pistol', damage: 30, cooldownMs: 270, speed: 72, recoil: 0.028, aimFov: 58, mag: 12, reloadMs: 1400 },
        { id: 2, name: 'Snowball Automatic Rifle', damage: 12, cooldownMs: 96, speed: 82, recoil: 0.013, aimFov: 54, mag: 30, reloadMs: 2100 },
        { id: 3, name: 'Candy Cane Longshot', damage: 95, cooldownMs: 1350, speed: 190, recoil: 0.09, aimFov: 22, mag: 5, reloadMs: 3000, scope: true }
    ];
    const MAG_SIZES = ARSENAL.map(function (s) { return s.mag || 0; });
    const GRENADE = {
        max: 2, fuse: 1.5, radius: 7, maxDamage: 80, minDamage: 24,
        throwSpeed: 13, cooldown: 0.8, gravity: 22
    };

    const $ = function (id) { return document.getElementById(id); };
    const clamp = function (v, a, b) { return Math.max(a, Math.min(b, v)); };

    /* ------------------------------------------------------------------- state */

    let activeGameMode = '1v1';
    let matchActive = false;
    let matchOver = false;
    let soloBot = false;
    let isRoomHost = true;
    let activeRoomCode = '';
    let menuPaused = false;
    let settingsOpen = false;

    const player = {
        x: -28, y: 1.8, z: 0,
        vx: 0, vy: 0, vz: 0,
        yaw: -Math.PI / 2, pitch: 0,
        hp: 100, score: 0,
        weaponIdx: 0,
        grounded: true,
        isCrouching: false,
        isSprinting: false,
        isAiming: false,
        aimBlend: 0,
        recoilOffset: 0,
        swingProgress: 0,
        bobClock: 0,
        stepClock: 0,
        lastShotMs: 0,
        hasRudolphBomb: false,
        speedTimer: 0,
        spellCd: 0,
        grenades: GRENADE.max,
        grenadeCd: 0,
        stepSide: 1,
        ammo: MAG_SIZES.slice(),
        reloading: false,
        reloadEnd: 0,
        reloadStart: 0,
        slideTimer: 0,
        slideCd: 0,
        slideSpray: 0,
        wallJumpX: 0,
        wallJumpZ: 0,
        wallJumpTimer: 0,
        wallCd: 0,
        heldProp: null
    };

    const rival = {
        x: 28, y: 0, z: 0,
        targetX: 28, targetZ: 0,
        yaw: Math.PI / 2,
        hp: 100, score: 0,
        lastShotMs: 0,
        grenadeCd: 7,
        moveSpeed: 0
    };

    const heldKeys = {};
    let triggerHeld = false;
    let pistolUnlocked = true;

    const activeShots = [];
    const activeRudolphs = [];
    const activePickups = [];
    const burstParticles = [];
    const activeGrenades = [];
    const snowflakeFx = [];
    const shockRings = [];
    const footprints = [];
    const jumpPads = [];
    const dynamicProps = [];
    let cameraShake = 0;

    const colliders = [];

    /* --------------------------------------------------------------- settings */

    const SETTINGS_KEY = 'nps.settings';
    const QUALITY = {
        low: { maxDpr: 1.0, shadows: false, shadowMap: 1024, snow: false, lamps: false, note: 'Low: no shadows, no snowfall, cheaper lamps.' },
        med: { maxDpr: 1.5, shadows: true, shadowMap: 1024, snow: true, lamps: true, note: 'Medium: 1K shadow map, light snowfall, warm lamps.' },
        high: { maxDpr: 2.0, shadows: true, shadowMap: 2048, snow: true, lamps: true, note: 'High: soft 2K shadows, full snow, all practicals.' }
    };
    const settings = {
        quality: 'high',
        scale: 1,
        sens: 1,
        muted: false,
        shadows: true,
        override: 'auto'
    };

    function loadSettings() {
        try {
            const raw = localStorage.getItem(SETTINGS_KEY);
            if (raw) {
                const s = JSON.parse(raw);
                if (s && typeof s === 'object') {
                    if (s.quality && QUALITY[s.quality]) settings.quality = s.quality;
                    if (typeof s.scale === 'number') settings.scale = clamp(s.scale, 0.5, 1);
                    if (typeof s.sens === 'number') settings.sens = clamp(s.sens, 0.4, 2.2);
                    if (typeof s.muted === 'boolean') settings.muted = s.muted;
                    if (typeof s.shadows === 'boolean') settings.shadows = s.shadows;
                    if (s.override) settings.override = s.override;
                }
            }
        } catch (e) { /* private mode */ }
    }

    function saveSettings() {
        try { localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings)); } catch (e) { /* ignore */ }
    }

    function preset() { return QUALITY[settings.quality] || QUALITY.high; }

    function applyResolution() {
        if (!renderer) return;
        const dpr = Math.min(window.devicePixelRatio || 1, preset().maxDpr) * settings.scale;
        renderer.setPixelRatio(Math.max(0.5, dpr));
        renderer.setSize(window.innerWidth, window.innerHeight, false);
    }

    function applyShadows() {
        if (!renderer) return;
        const q = preset();
        const on = settings.shadows && q.shadows;
        renderer.shadowMap.enabled = on;
        if (dirLight) {
            dirLight.castShadow = on;
            const size = q.shadowMap;
            if (dirLight.shadow.mapSize.x !== size) {
                dirLight.shadow.mapSize.set(size, size);
                if (dirLight.shadow.map) {
                    dirLight.shadow.map.dispose();
                    dirLight.shadow.map = null;
                }
            }
        }
        if (snowPoints) snowPoints.visible = q.snow && settings.quality !== 'low';
        lampLights.forEach(function (l) { l.visible = q.lamps; });
        const btn = $('shadowToggleBtn');
        if (btn) {
            btn.innerText = on ? 'ENABLED' : 'DISABLED';
            btn.className = on
                ? 'btn-press px-3 py-1.5 rounded-lg bg-white/10 mono font-bold text-emerald-300'
                : 'btn-press px-3 py-1.5 rounded-lg bg-white/10 mono font-bold text-slate-400';
        }
        renderer.shadowMap.needsUpdate = true;
    }

    function applyAllSettings() {
        applyResolution();
        applyShadows();
        updateSettingsUI();
        saveSettings();
    }

    function updateSettingsUI() {
        const q = preset();
        const note = $('qualityNote');
        if (note) note.innerText = q.note;
        const buttons = { low: $('qualLow'), med: $('qualMed'), high: $('qualHigh') };
        Object.keys(buttons).forEach(function (k) {
            const b = buttons[k];
            if (!b) return;
            const active = settings.quality === k;
            b.className = active
                ? 'btn-press py-2 rounded-lg bg-emerald-500/20 border border-emerald-400/50 mono font-bold text-emerald-300'
                : 'btn-press py-2 rounded-lg bg-white/10 mono font-bold text-slate-300';
        });
        const scaleInput = $('resScaleInput');
        const sensInput = $('sensInput');
        if (scaleInput) scaleInput.value = String(settings.scale);
        if (sensInput) sensInput.value = String(settings.sens);
        if ($('resScaleLabel')) $('resScaleLabel').innerText = Math.round(settings.scale * 100) + '%';
        if ($('sensLabel')) $('sensLabel').innerText = settings.sens.toFixed(1) + 'x';
        if ($('muteToggleBtn')) {
            $('muteToggleBtn').innerText = settings.muted ? 'MUTED' : 'UNMUTED';
            $('muteToggleBtn').className = settings.muted
                ? 'btn-press px-3 py-1.5 rounded-lg bg-white/10 mono font-bold text-amber-300'
                : 'btn-press px-3 py-1.5 rounded-lg bg-white/10 mono font-bold text-emerald-300';
        }
        applyShadows();
    }

    /* -------------------------------------------------------------- renderer */

    let renderer = null;
    let scene = null;
    let camera = null;
    let viewmodelRoot = null;
    let dirLight = null;
    let hemiLight = null;
    let snowPoints = null;
    let snowVel = null;
    let groundMesh = null;
    let rivalGroup = null;
    let rivalModel = null;
    let rivalMixer = null;
    let rivalActions = {};
    let rivalFall = null;
    let playerDeathFx = 0;
    const lampLights = [];
    const clock = new THREE.Clock();

    try {
        renderer = new THREE.WebGLRenderer({
            antialias: true,
            powerPreference: 'high-performance',
            stencil: false
        });
    } catch (err) {
        showFatal('WebGL is not available in this browser. Enable hardware acceleration and reload.');
        return;
    }

    renderer.outputEncoding = THREE.sRGBEncoding;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 0.94;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.setSize(window.innerWidth, window.innerHeight, false);
    $('gameViewport').appendChild(renderer.domElement);
    const maxAniso = Math.min(8, renderer.capabilities.getMaxAnisotropy());

    scene = new THREE.Scene();
    scene.fog = new THREE.FogExp2(0xc6d7e6, 0.0085);

    camera = new THREE.PerspectiveCamera(75, window.innerWidth / window.innerHeight, 0.06, 700);
    camera.rotation.order = 'YXZ';
    scene.add(camera);

    viewmodelRoot = new THREE.Group();
    viewmodelRoot.visible = false;
    camera.add(viewmodelRoot);

    loadSettings();
    applyResolution();

    /* ---------------------------------------------------------------- helpers */

    function showFatal(msg) {
        const box = $('loadFail');
        if (box) {
            box.classList.remove('hidden');
            box.innerText = msg;
        }
        const msgEl = $('loadMsg');
        if (msgEl) msgEl.innerText = 'STARTUP FAILED';
        const screen = $('loadingScreen');
        if (screen) screen.classList.remove('loaded');
    }

    function setLoadProgress(frac, label) {
        const bar = $('loadBar');
        const pct = $('loadPct');
        const msg = $('loadMsg');
        if (bar) bar.style.width = clamp(frac, 0, 1) * 100 + '%';
        if (pct) pct.innerText = Math.round(clamp(frac, 0, 1) * 100) + '%';
        if (msg && label) msg.innerText = label;
    }

    function makeCanvasTexture(w, h, draw) {
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        draw(ctx, w, h);
        const tex = new THREE.CanvasTexture(canvas);
        tex.encoding = THREE.sRGBEncoding;
        tex.anisotropy = maxAniso;
        return tex;
    }

    let softSprite = null;
    function getSoftSprite() {
        if (softSprite) return softSprite;
        softSprite = makeCanvasTexture(64, 64, function (ctx, w, h) {
            const g = ctx.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
            g.addColorStop(0, 'rgba(255,255,255,1)');
            g.addColorStop(0.35, 'rgba(255,255,255,0.75)');
            g.addColorStop(1, 'rgba(255,255,255,0)');
            ctx.fillStyle = g;
            ctx.fillRect(0, 0, w, h);
        });
        return softSprite;
    }

    function makeGlowSprite(color, size, opacity) {
        const mat = new THREE.SpriteMaterial({
            map: getSoftSprite(),
            color: color,
            transparent: true,
            opacity: opacity === undefined ? 0.8 : opacity,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
            fog: false
        });
        const s = new THREE.Sprite(mat);
        s.scale.set(size, size, 1);
        return s;
    }

    /* ------------------------------------------------------------ asset loading */

    const assets = {
        hdr: null,
        tex: {},
        soldier: null,
        failures: []
    };

    function texUrl(rel) { return 'assets/' + rel + ASSET_V; }

    function loadTexture(rel, srgb) {
        return new Promise(function (resolve) {
            new THREE.TextureLoader().load(texUrl(rel), function (tex) {
                tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
                tex.encoding = srgb ? THREE.sRGBEncoding : THREE.LinearEncoding;
                tex.anisotropy = maxAniso;
                resolve(tex);
            }, undefined, function () {
                assets.failures.push(rel);
                resolve(null);
            });
        });
    }

    function loadHdr() {
        return new Promise(function (resolve) {
            new THREE.RGBELoader().load(texUrl('hdr/winter_field_2k.hdr'), function (tex) {
                tex.mapping = THREE.EquirectangularReflectionMapping;
                resolve(tex);
            }, undefined, function () {
                assets.failures.push('hdr/winter_field_2k.hdr');
                resolve(null);
            });
        });
    }

    function loadRivalModel() {
        return new Promise(function (resolve) {
            new THREE.GLTFLoader().load(texUrl('models/Soldier.glb'), function (gltf) {
                resolve(gltf);
            }, undefined, function () {
                assets.failures.push('models/Soldier.glb');
                resolve(null);
            });
        });
    }

    async function loadAssetBundle() {
        const jobs = [
            ['snow', 'tex2/snow_02_diff_2k.jpg', true],
            ['snowNor', 'tex2/snow_02_nor_gl_2k.jpg', false],
            ['snowRough', 'tex2/snow_02_rough_2k.jpg', false],
            ['wood', 'tex2/wood_planks_diff_2k.jpg', true],
            ['woodNor', 'tex2/wood_planks_nor_gl_2k.jpg', false],
            ['woodRough', 'tex2/wood_planks_rough_2k.jpg', false],
            ['metal', 'tex/metal_plate_diff_1k.jpg', true],
            ['metalNor', 'tex/metal_plate_nor_gl_1k.jpg', false],
            ['metalRough', 'tex/metal_plate_rough_1k.jpg', false],
            ['paint', 'tex/painted_concrete_diff_1k.jpg', true],
            ['paintNor', 'tex/painted_concrete_nor_gl_1k.jpg', false],
            ['paintRough', 'tex/painted_concrete_rough_1k.jpg', false],
            ['floor', 'tex/concrete_floor_worn_001_diff_1k.jpg', true],
            ['floorNor', 'tex/concrete_floor_worn_001_nor_gl_1k.jpg', false],
            ['floorRough', 'tex/concrete_floor_worn_001_rough_1k.jpg', false]
        ];

        let done = 0;
        const total = jobs.length + 2;
        setLoadProgress(0.02, 'SURVEYING THE ICE FIELD');

        const tasks = jobs.map(function (job) {
            return loadTexture(job[1], job[2]).then(function (tex) {
                assets.tex[job[0]] = tex;
                done++;
                setLoadProgress(0.02 + (done / total) * 0.72, 'LOADING SURFACE ' + done + ' / ' + jobs.length);
            });
        });

        const hdrTask = loadHdr().then(function (tex) {
            assets.hdr = tex;
            done++;
            setLoadProgress(0.02 + (done / total) * 0.72, 'FITTING THE SKY DOME');
        });

        const modelTask = loadRivalModel().then(function (gltf) {
            assets.soldier = gltf;
            done++;
            setLoadProgress(0.02 + (done / total) * 0.72, 'WAKING THE RIVAL');
        });

        await Promise.all(tasks.concat([hdrTask, modelTask]));
        setLoadProgress(0.82, 'BUILDING THE OUTPOST');
        await new Promise(function (r) { setTimeout(r, 30); });

        if (assets.failures.length) {
            const box = $('loadFail');
            if (box) {
                box.classList.remove('hidden');
                box.innerText = 'MISSING: ' + assets.failures.slice(0, 4).join(' · ') + ' — running with fallback surfaces.';
            }
        }
    }

    /* ------------------------------------------------------------- materials */

    const T = assets.tex;
    const texSets = {};

    function repeatOf(tex, x, y) {
        if (!tex) return null;
        const t = tex.clone();
        t.wrapS = t.wrapT = THREE.RepeatWrapping;
        t.repeat.set(x, y);
        t.needsUpdate = true;
        return t;
    }

    function stdMat(opts) {
        const o = opts || {};
        const rep = o.repeat || [1, 1];
        const mat = new THREE.MeshStandardMaterial({
            color: o.color === undefined ? 0xffffff : o.color,
            roughness: o.roughness === undefined ? 0.82 : o.roughness,
            metalness: o.metalness === undefined ? 0 : o.metalness,
            map: o.map ? repeatOf(o.map, rep[0], rep[1]) : null,
            normalMap: o.normal ? repeatOf(o.normal, rep[0], rep[1]) : null,
            roughnessMap: o.rough ? repeatOf(o.rough, rep[0], rep[1]) : null,
            envMapIntensity: o.env === undefined ? 0.8 : o.env,
            emissive: o.emissive === undefined ? 0x000000 : o.emissive,
            emissiveIntensity: o.emissiveIntensity === undefined ? 1 : o.emissiveIntensity,
            flatShading: !!o.flat,
            transparent: !!o.transparent,
            opacity: o.opacity === undefined ? 1 : o.opacity,
            side: o.side || THREE.FrontSide,
            depthWrite: o.depthWrite === undefined ? true : o.depthWrite
        });
        if (mat.normalMap) {
            const ns = o.normalScale === undefined ? 1 : o.normalScale;
            mat.normalScale.set(ns, ns);
        }
        return mat;
    }

    let MAT = null;

    /* ------------------------------------------------------- snowflake blast FX */

    let snowflakeTexture = null;
    function getSnowflakeTexture() {
        if (snowflakeTexture) return snowflakeTexture;
        snowflakeTexture = makeCanvasTexture(256, 256, function (ctx, w, h) {
            ctx.clearRect(0, 0, w, h);
            ctx.translate(w / 2, h / 2);
            ctx.lineCap = 'round';
            ctx.strokeStyle = 'rgba(238, 250, 255, 1)';
            ctx.shadowColor = 'rgba(166, 224, 255, .95)';
            ctx.shadowBlur = 12;
            for (let i = 0; i < 6; i++) {
                ctx.save();
                ctx.rotate((i * Math.PI) / 3);
                ctx.lineWidth = 5;
                ctx.beginPath();
                ctx.moveTo(0, 0);
                ctx.lineTo(0, -100);
                ctx.stroke();
                const branches = [[-32, 27], [-57, 22], [-80, 15]];
                for (let b = 0; b < branches.length; b++) {
                    const by = branches[b][0];
                    const bl = branches[b][1];
                    ctx.lineWidth = 3.2;
                    ctx.beginPath();
                    ctx.moveTo(0, by);
                    ctx.lineTo(-bl, by - bl * 0.9);
                    ctx.moveTo(0, by);
                    ctx.lineTo(bl, by - bl * 0.9);
                    ctx.stroke();
                    ctx.lineWidth = 1.7;
                    ctx.beginPath();
                    ctx.moveTo(-bl * 0.55, by - bl * 0.55);
                    ctx.lineTo(-bl * 0.88, by - bl * 0.3);
                    ctx.moveTo(bl * 0.55, by - bl * 0.55);
                    ctx.lineTo(bl * 0.88, by - bl * 0.3);
                    ctx.stroke();
                }
                ctx.restore();
            }
            ctx.lineWidth = 4;
            ctx.beginPath();
            ctx.arc(0, 0, 15, 0, Math.PI * 2);
            ctx.stroke();
        });
        return snowflakeTexture;
    }

    function spawnSnowflakeExplosion(x, y, z) {
        const tex = getSnowflakeTexture();

        // Six big arms fly out in a ring, with smaller flakes between them.
        for (let i = 0; i < 18; i++) {
            const big = i < 6;
            const ang = big ? (i / 6) * Math.PI * 2 : Math.random() * Math.PI * 2;
            const spd = big ? 9.4 : 4.2 + Math.random() * 4.2;
            const mat = new THREE.SpriteMaterial({
                map: tex, color: big ? 0x9fd8ff : 0xbfe8ff,
                transparent: true, opacity: 0.95, depthWrite: false,
                blending: THREE.AdditiveBlending, fog: false
            });
            const sprite = new THREE.Sprite(mat);
            const sc = big ? 1.7 : 0.5 + Math.random() * 0.35;
            sprite.scale.setScalar(sc);
            sprite.position.set(x, y, z);
            scene.add(sprite);
            snowflakeFx.push({
                sprite: sprite,
                vx: Math.cos(ang) * spd,
                vy: (big ? 0.9 : 0.4) + Math.random() * 2.4,
                vz: Math.sin(ang) * spd,
                spin: (Math.random() - 0.5) * 3.2,
                ttl: big ? 1.05 : 0.75 + Math.random() * 0.45,
                life: big ? 1.05 : 1.1,
                grow: big ? 0.9 : 0.25,
                base: sc,
                drag: 0.90
            });
        }

        // Central flash.
        const flashMat = new THREE.SpriteMaterial({
            map: getSoftSprite(), color: 0xdff4ff, transparent: true, opacity: 0.95,
            depthWrite: false, blending: THREE.AdditiveBlending, fog: false
        });
        const flash = new THREE.Sprite(flashMat);
        flash.position.set(x, y, z);
        flash.scale.setScalar(1.2);
        scene.add(flash);
        snowflakeFx.push({ sprite: flash, vx: 0, vy: 0, vz: 0, spin: 0, ttl: 0.2, life: 0.2, grow: 7, base: 1.2, drag: 1 });

        // Two expanding rings: one flat on the snow, one upright.
        const ringMat = new THREE.MeshBasicMaterial({
            color: 0xbfe8ff, transparent: true, opacity: 0.85, side: THREE.DoubleSide,
            depthWrite: false, blending: THREE.AdditiveBlending, fog: false
        });
        const ring = new THREE.Mesh(new THREE.RingGeometry(0.62, 0.69, 56), ringMat.clone());
        ring.rotation.x = -Math.PI / 2;
        ring.position.set(x, Math.max(0.09, y - 0.55), z);
        ring.material.color.setHex(0x9fd8ff);
        scene.add(ring);
        shockRings.push({ mesh: ring, ttl: 0.55, life: 0.55, grow: 7, base: 1 });

        const ring2 = new THREE.Mesh(new THREE.RingGeometry(0.5, 0.62, 48), ringMat.clone());
        ring2.position.set(x, y, z);
        ring2.rotation.set(1.2, 0.4, 0.2);
        scene.add(ring2);
        shockRings.push({ mesh: ring2, ttl: 0.5, life: 0.5, grow: 6, base: 1 });

        spawnBurst(x, y, z, 0xdff4ff, 30, { speed: 13, size: 0.12, life: 1.15, additive: true, gravity: 7 });
        spawnBurst(x, y, z, 0x9fd8ff, 14, { speed: 7.5, size: 0.17, life: 1.4, additive: true, gravity: 4 });
        spawnBurst(x, Math.max(0.2, y - 0.6), z, 0xffffff, 12, { speed: 5.5, size: 0.16, life: 1.0, gravity: 5 });

        const light = new THREE.PointLight(0xbfe6ff, 16, 28, 2);
        light.position.set(x, y + 0.3, z);
        scene.add(light);
        setTimeout(function () { scene.remove(light); }, 190);
    }

    function updateSnowflakeFx(dt) {
        for (let i = snowflakeFx.length - 1; i >= 0; i--) {
            const p = snowflakeFx[i];
            p.ttl -= dt;
            p.sprite.position.x += p.vx * dt;
            p.sprite.position.y += p.vy * dt;
            p.sprite.position.z += p.vz * dt;
            p.vx *= p.drag;
            p.vz *= p.drag;
            p.vy = p.vy * p.drag - 1.6 * dt;
            p.sprite.material.rotation += p.spin * dt;
            const k = 1 - Math.max(0, p.ttl) / p.life;
            p.sprite.scale.setScalar(p.base + k * p.grow);
            p.sprite.material.opacity = Math.max(0, p.ttl / p.life) * 0.95;
            if (p.ttl <= 0) {
                scene.remove(p.sprite);
                p.sprite.material.dispose();
                snowflakeFx.splice(i, 1);
            }
        }
        for (let i = shockRings.length - 1; i >= 0; i--) {
            const r = shockRings[i];
            r.ttl -= dt;
            const k = 1 - Math.max(0, r.ttl) / r.life;
            r.mesh.scale.setScalar(r.base + k * r.grow);
            r.mesh.material.opacity = Math.max(0, 1 - k) * 0.5;
            if (r.ttl <= 0) {
                scene.remove(r.mesh);
                r.mesh.geometry.dispose();
                r.mesh.material.dispose();
                shockRings.splice(i, 1);
            }
        }
    }

    /* --------------------------------------------------------- damage numbers */

    function showDamageNumber(x, y, z, amount, kind) {
        const layer = $('damageLayer');
        if (!layer) return;
        const v = new THREE.Vector3(x, y, z).project(camera);
        if (v.z > 1) return;
        const el = document.createElement('div');
        el.className = 'dmg-num' + (kind === 'big' ? ' big' : (kind === 'ice' ? ' ice' : ''));
        el.textContent = amount;
        el.style.left = (v.x * 0.5 + 0.5) * window.innerWidth + 'px';
        el.style.top = (-v.y * 0.5 + 0.5) * window.innerHeight + 'px';
        layer.appendChild(el);
        setTimeout(function () { if (el.parentNode) el.parentNode.removeChild(el); }, 920);
    }

    /* -------------------------------------------------------------- footfalls */

    let footprintTexture = null;
    function getFootprintTexture() {
        if (footprintTexture) return footprintTexture;
        footprintTexture = makeCanvasTexture(64, 64, function (ctx, w, h) {
            const g = ctx.createRadialGradient(w / 2, h / 2, 2, w / 2, h / 2, w / 2);
            g.addColorStop(0, 'rgba(24, 38, 54, .85)');
            g.addColorStop(0.55, 'rgba(38, 56, 74, .5)');
            g.addColorStop(1, 'rgba(60, 80, 100, 0)');
            ctx.fillStyle = g;
            ctx.beginPath();
            ctx.ellipse(w / 2, h / 2, w * 0.3, h * 0.44, 0, 0, Math.PI * 2);
            ctx.fill();
        });
        return footprintTexture;
    }

    function stampFootprint(x, z, yaw, side) {
        if (footprints.length >= 44) {
            const old = footprints.shift();
            scene.remove(old.mesh);
            old.mesh.material.dispose();
        }
        const mat = new THREE.MeshBasicMaterial({
            map: getFootprintTexture(), transparent: true, opacity: 0.14,
            depthWrite: false, color: 0xc4d6e4, fog: true,
            polygonOffset: true, polygonOffsetFactor: -3
        });
        const mesh = new THREE.Mesh(new THREE.PlaneGeometry(0.19, 0.3), mat);
        mesh.rotation.x = -Math.PI / 2;
        mesh.rotation.z = -yaw;
        const rx = Math.cos(yaw), rz = -Math.sin(yaw);
        mesh.position.set(x + rx * 0.15 * side, 0.035, z + rz * 0.15 * side);
        scene.add(mesh);
        footprints.push({ mesh: mesh, ttl: 11, life: 11 });
    }

    function updateFootprints(dt) {
        for (let i = footprints.length - 1; i >= 0; i--) {
            const f = footprints[i];
            f.ttl -= dt;
            if (f.ttl < 3) f.mesh.material.opacity = Math.max(0, f.ttl / 3) * 0.2;
            if (f.ttl <= 0) {
                scene.remove(f.mesh);
                f.mesh.geometry.dispose();
                f.mesh.material.dispose();
                footprints.splice(i, 1);
            }
        }
    }

    /* --------------------------------------------------------------- grenades */

    function spawnGrenade(x, y, z, vx, vy, vz, fromLocal) {
        const g = new THREE.Group();
        const ball = new THREE.Mesh(
            new THREE.IcosahedronGeometry(0.165, 2),
            stdMat({ color: 0xeaf6ff, roughness: 0.6, metalness: 0.05, emissive: 0x2c5570, emissiveIntensity: 0.6, env: 0.7 })
        );
        ball.castShadow = true;
        g.add(ball);
        const band = new THREE.Mesh(
            new THREE.TorusGeometry(0.17, 0.018, 6, 20),
            stdMat({ color: 0xbfe7ff, metalness: 0.45, roughness: 0.3, emissive: 0x2d7ea8, emissiveIntensity: 1.1 })
        );
        band.rotation.x = Math.PI / 2;
        g.add(band);
        const spark = makeGlowSprite(0xbfe8ff, 0.3, 0.95);
        spark.position.set(0, 0.22, 0);
        g.add(spark);
        g.position.set(x, y, z);
        scene.add(g);
        activeGrenades.push({
            mesh: g, spark: spark, x: x, y: y, z: z,
            vx: vx, vy: vy, vz: vz,
            fromLocal: fromLocal, ttl: GRENADE.fuse,
            spin: (Math.random() - 0.5) * 9
        });
    }

    function throwGrenade() {
        if (!matchActive || matchOver || settingsOpen) return;
        if (player.grenadeCd > 0 || player.grenades <= 0) return;
        initAudio();
        player.grenades -= 1;
        player.grenadeCd = GRENADE.cooldown;
        player.recoilOffset = Math.min(1, player.recoilOffset + 0.22);
        updateGrenadeHud();
        sfx('grenade_throw', 0);
        const yaw = player.yaw;
        const pitch = player.pitch + 0.11;
        const dx = -Math.sin(yaw) * Math.cos(pitch);
        const dy = Math.sin(pitch);
        const dz = -Math.cos(yaw) * Math.cos(pitch);
        spawnGrenade(
            player.x + dx * 0.55, player.y - 0.1, player.z + dz * 0.55,
            dx * GRENADE.throwSpeed, dy * GRENADE.throwSpeed + 2.2, dz * GRENADE.throwSpeed,
            true
        );
        showCallout('SNOWFLAKE OUT', 700);
        if (!soloBot) {
            sendPeerMsg({ type: 'grenade', x: player.x, y: player.y, z: player.z, yaw: player.yaw, pitch: player.pitch });
        }
    }

    function blastBlocked(x, z, target) {
        const dx = target.x - x, dz = target.z - z;
        const d = Math.hypot(dx, dz);
        if (d < 0.75) return false;
        const steps = Math.max(2, Math.ceil(d / 0.4));
        for (let i = 1; i < steps; i++) {
            const t = i / steps;
            const px = x + dx * t, pz = z + dz * t;
            for (let c = 0; c < colliders.length; c++) {
                const col = colliders[c];
                if (Math.hypot(px - col.x, pz - col.z) < col.r * 0.85) return true;
            }
        }
        return false;
    }

    function grenadeDamageAt(x, z, target) {
        const d = Math.hypot(target.x - x, target.z - z);
        if (d > GRENADE.radius) return 0;
        if (blastBlocked(x, z, target)) return 0;
        const f = 1 - d / GRENADE.radius;
        return Math.round(GRENADE.minDamage + (GRENADE.maxDamage - GRENADE.minDamage) * Math.pow(f, 0.8));
    }

    function explodeGrenade(g) {
        const ex = g.x, ey = Math.max(0.3, g.y), ez = g.z;
        const distToPlayer = Math.hypot(ex - player.x, ez - player.z);
        explodeGrenadeFx(ex, ey, ez);
        sfx('grenade_boom', distToPlayer);
        cameraShake = Math.max(cameraShake, clamp(1 - distToPlayer / 22, 0, 1) * 0.85);
        if (distToPlayer < 9) flashScreen('rgba(190, 232, 255, 0.28)');

        for (let i = 0; i < dynamicProps.length; i++) {
            const p = dynamicProps[i];
            if (p.held) continue;
            const d = Math.hypot(p.x - ex, p.z - ez);
            if (d < GRENADE.radius * 1.3 && d > 0.01) {
                const f = 1 - d / (GRENADE.radius * 1.3);
                p.vx += ((p.x - ex) / d) * f * 17;
                p.vz += ((p.z - ez) / d) * f * 17;
                p.vy += 5 + f * 9;
                p.spin = (Math.random() - 0.5) * 12;
            }
        }

        if (g.fromLocal) {
            if (soloBot) {
                const dmg = grenadeDamageAt(ex, ez, rival);
                if (dmg > 0) {
                    showHitmarker();
                    showDamageNumber(rival.x, 1.7, rival.z, dmg, 'ice');
                    inflictRivalDamage(dmg);
                    showCallout('SNOWFLAKE BLAST  -' + dmg, 1300);
                }
            }
        } else {
            const dmg = grenadeDamageAt(ex, ez, player);
            if (dmg > 0) {
                inflictLocalDamage(dmg);
                showCallout('FROSTBITE  -' + dmg, 1200);
            }
        }
    }

    function explodeGrenadeFx(x, y, z) {
        spawnSnowflakeExplosion(x, y, z);
        // A low ground burst so the snow itself reacts.
        spawnBurst(x, 0.15, z, 0xf4fbff, 24, { speed: 8.5, size: 0.2, life: 0.9, gravity: 6 });
        spawnBurst(x, 0.1, z, 0xcfe9ff, 10, { speed: 4.2, size: 0.26, life: 1.3, gravity: 2 });
    }

    function updateGrenades(dt) {
        for (let i = activeGrenades.length - 1; i >= 0; i--) {
            const g = activeGrenades[i];
            g.ttl -= dt;
            g.vy -= GRENADE.gravity * dt;
            g.x += g.vx * dt;
            g.y += g.vy * dt;
            g.z += g.vz * dt;
            const bound = ARENA_RADIUS - 0.8;
            if (Math.abs(g.x) > bound) { g.x = clamp(g.x, -bound, bound); g.vx *= -0.32; }
            if (Math.abs(g.z) > bound) { g.z = clamp(g.z, -bound, bound); g.vz *= -0.32; }
            if (g.y < 0.16) {
                g.y = 0.16;
                if (g.vy < -1.4) {
                    g.vy = -g.vy * 0.4;
                    g.vx *= 0.7;
                    g.vz *= 0.7;
                    sfx('grenade_bounce', 0);
                } else {
                    g.vy = 0;
                    g.vx *= 0.8;
                    g.vz *= 0.8;
                }
            }
            if (g.y < 4.2) {
                for (let c = 0; c < colliders.length; c++) {
                    const col = colliders[c];
                    const dx = g.x - col.x;
                    const dz = g.z - col.z;
                    const d = Math.hypot(dx, dz);
                    if (d < col.r * 0.9 && d > 0.0001) {
                        g.x = col.x + (dx / d) * col.r * 0.9;
                        g.z = col.z + (dz / d) * col.r * 0.9;
                        g.vx *= -0.3;
                        g.vz *= -0.3;
                        break;
                    }
                }
            }
            g.mesh.position.set(g.x, g.y, g.z);
            g.mesh.rotation.x += g.spin * dt;
            g.mesh.rotation.z += g.spin * 0.6 * dt;
            g.spark.material.opacity = 0.55 + Math.sin(g.ttl * 34) * 0.35;

            if (g.ttl <= 0) {
                explodeGrenade(g);
                scene.remove(g.mesh);
                activeGrenades.splice(i, 1);
            }
        }
    }

    function updateGrenadeHud() {
        const count = Math.max(0, player.grenades);
        if ($('grenadeCount')) $('grenadeCount').innerText = String(count);
        if ($('mobileGrenadeCount')) $('mobileGrenadeCount').innerText = String(count);
        const btn = $('grenadeBtn');
        if (btn) {
            btn.classList.toggle('is-empty', count <= 0);
            btn.classList.toggle('is-ready', count > 0);
        }
    }

    function buildMaterials() {
        const snow = assets.tex.snow, snowNor = assets.tex.snowNor, snowRough = assets.tex.snowRough;
        const wood = assets.tex.wood, woodNor = assets.tex.woodNor, woodRough = assets.tex.woodRough;
        const metal = assets.tex.metal, metalNor = assets.tex.metalNor, metalRough = assets.tex.metalRough;
        const paint = assets.tex.paint, paintNor = assets.tex.paintNor, paintRough = assets.tex.paintRough;
        const floor = assets.tex.floor, floorNor = assets.tex.floorNor, floorRough = assets.tex.floorRough;

        const snowMat = stdMat({
            map: snow, normal: snowNor, rough: snowRough, repeat: [210, 210],
            color: 0xf1f6fd, roughness: 0.96, metalness: 0.0, normalScale: 0.18, env: 0.32
        });
        const snowCapMat = stdMat({
            map: snow, normal: snowNor, rough: snowRough, repeat: [2.6, 2.6],
            color: 0xffffff, roughness: 0.93, normalScale: 0.28, env: 0.4
        });
        const woodMat = stdMat({
            map: wood, normal: woodNor, rough: woodRough, repeat: [2.4, 1.4],
            color: 0xffffff, roughness: 0.82, normalScale: 1.0, env: 0.42
        });
        const woodWallMat = stdMat({
            map: wood, normal: woodNor, rough: woodRough, repeat: [11, 5.6],
            color: 0xd8c3a8, roughness: 0.86, normalScale: 1.15, env: 0.38
        });
        const woodDarkMat = stdMat({
            map: wood, normal: woodNor, rough: woodRough, repeat: [3, 1.6],
            color: 0x7a5c43, roughness: 0.88, normalScale: 1.0, env: 0.45
        });
        const barkMat = stdMat({
            map: wood, normal: woodNor, rough: woodRough, repeat: [2, 5],
            color: 0x4a3121, roughness: 0.95, normalScale: 1.2, env: 0.35
        });
        const metalMat = stdMat({
            map: metal, normal: metalNor, rough: metalRough, repeat: [2, 2],
            color: 0xb8c0c8, metalness: 0.82, roughness: 0.52, normalScale: 0.9, env: 1.0
        });
        const steelMat = stdMat({
            map: metal, normal: metalNor, rough: metalRough, repeat: [1.4, 1.4],
            color: 0xe2e8ee, metalness: 0.95, roughness: 0.26, normalScale: 0.5, env: 1.25
        });
        const darkSteel = stdMat({
            map: metal, normal: metalNor, rough: metalRough, repeat: [2, 2],
            color: 0x2c333b, metalness: 0.78, roughness: 0.55, normalScale: 0.9, env: 1.0
        });
        const containerRed = stdMat({
            map: metal, normal: metalNor, rough: metalRough, repeat: [3, 1.4],
            color: 0x7f2a25, metalness: 0.55, roughness: 0.66, normalScale: 1.0, env: 0.8
        });
        const containerGreen = stdMat({
            map: metal, normal: metalNor, rough: metalRough, repeat: [3, 1.4],
            color: 0x1f4a3b, metalness: 0.55, roughness: 0.66, normalScale: 1.0, env: 0.8
        });
        const stoneMat = stdMat({
            map: floor, normal: floorNor, rough: floorRough, repeat: [3, 3],
            color: 0x8d949a, roughness: 0.94, normalScale: 0.8, env: 0.3
        });
        const concreteMat = stdMat({
            map: floor, normal: floorNor, rough: floorRough, repeat: [2.4, 2.4],
            color: 0x8f969c, roughness: 0.9, normalScale: 0.9, env: 0.45
        });
        const iceMat = new THREE.MeshPhysicalMaterial({
            color: 0xa9d4e8,
            roughness: 0.09,
            metalness: 0.0,
            clearcoat: 1.0,
            clearcoatRoughness: 0.07,
            envMapIntensity: 1.7,
            normalMap: repeatOf(snowNor, 3, 3),
            normalScale: new THREE.Vector2(0.22, 0.22),
            flatShading: true
        });
        const glassMat = new THREE.MeshPhysicalMaterial({
            color: 0x0b1622,
            roughness: 0.06,
            metalness: 0.15,
            clearcoat: 1.0,
            envMapIntensity: 1.4,
            transparent: true,
            opacity: 0.65
        });
        const windowMat = new THREE.MeshStandardMaterial({
            color: 0x1a1008,
            emissive: 0xff9a42,
            emissiveIntensity: 0.8,
            roughness: 0.42,
            metalness: 0
        });
        const emberMat = new THREE.MeshStandardMaterial({
            color: 0xffd28a,
            emissive: 0xffb45c,
            emissiveIntensity: 4.2,
            roughness: 0.30
        });
        const goldMat = stdMat({ color: 0xffc75c, metalness: 0.92, roughness: 0.24, env: 1.3 });
        const redMat = stdMat({ color: 0xc22f2a, metalness: 0.18, roughness: 0.55, env: 0.8 });
        const greenMat = stdMat({ color: 0x24513a, metalness: 0.1, roughness: 0.68, env: 0.6 });
        const needleMat = stdMat({
            map: snow, normal: snowNor, rough: snowRough, repeat: [4, 4],
            color: 0x1b3324, roughness: 1.0, metalness: 0.0, normalScale: 1.1, env: 0.18
        });
        const pineMat = stdMat({
            color: 0x1a2b1f, roughness: 1.0, metalness: 0, env: 0.15, flat: true
        });
        const fenceWoodMat = stdMat({
            map: wood, normal: woodNor, rough: woodRough, repeat: [3.4, 1.4],
            color: 0x8f8578, roughness: 0.9, normalScale: 1.3, env: 0.28
        });
        const pineSnowMat = stdMat({
            map: snow, normal: snowNor, repeat: [4, 4], color: 0xe8f2fb, roughness: 0.92, env: 0.4, flat: true
        });
        const mountainMat = stdMat({
            map: snow, normal: snowNor, repeat: [22, 22], color: 0x5a6f86, roughness: 0.98, env: 0.3, flat: true
        });
        const glowWarm = new THREE.MeshBasicMaterial({ color: 0xffc47a, fog: false });
        const glowRed = new THREE.MeshBasicMaterial({ color: 0xff5a3c, fog: false });

        MAT = {
            snow: snowMat, snowCap: snowCapMat, wood: woodMat, woodWall: woodWallMat, woodDark: woodDarkMat, fenceWood: fenceWoodMat, bark: barkMat,
            metal: metalMat, steel: steelMat, darkSteel: darkSteel, containerRed: containerRed,
            containerGreen: containerGreen, stone: stoneMat, concrete: concreteMat, ice: iceMat,
            glass: glassMat, window: windowMat, ember: emberMat, gold: goldMat, red: redMat,
            green: greenMat, needle: needleMat, pine: pineMat, pineSnow: pineSnowMat,
            mountain: mountainMat, glowWarm: glowWarm, glowRed: glowRed
        };
    }

    /* ------------------------------------------------------------ world helpers */

    function addMesh(geo, mat, x, y, z, opts) {
        const o = opts || {};
        const m = new THREE.Mesh(geo, mat);
        m.position.set(x || 0, y || 0, z || 0);
        if (o.rotX) m.rotation.x = o.rotX;
        if (o.rotY) m.rotation.y = o.rotY;
        if (o.rotZ) m.rotation.z = o.rotZ;
        if (o.scale) m.scale.set(o.scale[0], o.scale[1], o.scale[2]);
        m.castShadow = o.cast !== false;
        m.receiveShadow = o.receive !== false;
        scene.add(m);
        return m;
    }

    function addCollider(x, z, r, top) { colliders.push({ x: x, z: z, r: r, top: top || 0 }); }

    function rbox(w, h, d, radius, segments) {
        if (THREE.RoundedBoxGeometry) return new THREE.RoundedBoxGeometry(w, h, d, segments || 2, radius === undefined ? 0.035 : radius);
        return new THREE.BoxGeometry(w, h, d);
    }

    function pseudoNoise(x, y) {
        return (
            Math.sin(x * 0.9 + Math.sin(y * 0.7)) * 0.5 +
            Math.sin(y * 1.3 + Math.sin(x * 1.1)) * 0.3 +
            Math.sin((x + y) * 2.1) * 0.2
        );
    }

    function makeSign(text) {
        return makeCanvasTexture(512, 256, function (ctx, w, h) {
            ctx.fillStyle = '#5a3d26';
            ctx.fillRect(0, 0, w, h);
            for (let i = 0; i < 120; i++) {
                ctx.fillStyle = 'rgba(0,0,0,' + (Math.random() * 0.12) + ')';
                ctx.fillRect(Math.random() * w, Math.random() * h, Math.random() * 90 + 10, 2);
            }
            ctx.strokeStyle = 'rgba(20,12,6,0.85)';
            ctx.lineWidth = 14;
            ctx.strokeRect(12, 12, w - 24, h - 24);
            ctx.fillStyle = '#f5e6c8';
            ctx.font = 'bold 74px Inter, sans-serif';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText(text, w / 2, h / 2 + 4);
        });
    }

    /* ---------------------------------------------------------------- lighting */

    function buildLighting() {
        if (assets.hdr) {
            scene.background = assets.hdr;
            const pmrem = new THREE.PMREMGenerator(renderer);
            pmrem.compileEquirectangularShader();
            const target = pmrem.fromEquirectangular(assets.hdr);
            scene.environment = target.texture;
            pmrem.dispose();
        } else {
            const skyGeo = new THREE.SphereGeometry(400, 32, 16);
            const skyMat = new THREE.ShaderMaterial({
                side: THREE.BackSide,
                depthWrite: false,
                uniforms: {
                    top: { value: new THREE.Color(0x3f6d9e) },
                    bottom: { value: new THREE.Color(0xc9d9e6) }
                },
                vertexShader: 'varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
                fragmentShader: 'varying vec3 vP; uniform vec3 top; uniform vec3 bottom; void main(){ float h = clamp(normalize(vP).y*1.4+0.15, 0.0, 1.0); gl_FragColor = vec4(mix(bottom, top, h), 1.0); }'
            });
            scene.add(new THREE.Mesh(skyGeo, skyMat));
            scene.background = new THREE.Color(0xb9cde0);
        }

        hemiLight = new THREE.HemisphereLight(0x9dc4ea, 0x3b4a58, 0.22);
        scene.add(hemiLight);

        // Low winter sun. Long shadows and a warm key against the cool snow bounce.
        dirLight = new THREE.DirectionalLight(0xffd7a3, 3.55);
        dirLight.position.set(-78, 27, -46);
        dirLight.castShadow = true;
        dirLight.shadow.mapSize.set(preset().shadowMap, preset().shadowMap);
        dirLight.shadow.camera.near = 1;
        dirLight.shadow.camera.far = 230;
        dirLight.shadow.camera.left = -82;
        dirLight.shadow.camera.right = 82;
        dirLight.shadow.camera.top = 82;
        dirLight.shadow.camera.bottom = -82;
        dirLight.shadow.bias = -0.00035;
        dirLight.shadow.normalBias = 0.045;
        dirLight.shadow.radius = 2.6;
        scene.add(dirLight);
        scene.add(dirLight.target);

        const fill = new THREE.DirectionalLight(0x9fc2e6, 0.16);
        fill.position.set(30, 22, 44);
        scene.add(fill);

        const bounce = new THREE.DirectionalLight(0x8fb4d6, 0.10);
        bounce.position.set(12, -20, 18);
        scene.add(bounce);
    }

    /* ------------------------------------------------------------------ ground */

    function buildGround() {
        const size = 620;
        const geo = new THREE.PlaneGeometry(size, size, 140, 140);
        const pos = geo.attributes.position;
        for (let i = 0; i < pos.count; i++) {
            const x = pos.getX(i);
            const y = pos.getY(i);
            const d = Math.hypot(x, y);
            let h = 0;
            if (d > 100) {
                const k = Math.min(2.6, (d - 100) * 0.055);
                h = (pseudoNoise(x * 0.035, y * 0.035) * 0.5 + 0.5) * k;
            } else {
                h = pseudoNoise(x * 0.05, y * 0.05) * 0.012;
            }
            pos.setZ(i, h);
        }
        geo.computeVertexNormals();
        groundMesh = new THREE.Mesh(geo, MAT.snow);
        groundMesh.rotation.x = -Math.PI / 2;
        groundMesh.receiveShadow = true;
        groundMesh.castShadow = false;
        scene.add(groundMesh);
    }

    /* ------------------------------------------------------- perimeter and gate */

    function buildFence() {
        const dummy = new THREE.Object3D();
        const spacing = 0.46;
        const positions = [];
        for (let t = -ARENA_RADIUS; t <= ARENA_RADIUS; t += spacing) {
            if (!(t > -3.2 && t < 3.2)) positions.push([t, ARENA_RADIUS + 0.9, 0]);
            positions.push([t, -ARENA_RADIUS - 0.9, 0]);
            positions.push([ARENA_RADIUS + 0.9, t, Math.PI / 2]);
            positions.push([-ARENA_RADIUS - 0.9, t, Math.PI / 2]);
        }

        const logGeo = new THREE.CylinderGeometry(0.19, 0.22, 3.0, 7, 1);
        const logs = new THREE.InstancedMesh(logGeo, MAT.fenceWood, positions.length);
        logs.castShadow = true;
        logs.receiveShadow = true;
        const caps = new THREE.InstancedMesh(new THREE.SphereGeometry(0.23, 7, 5), MAT.snowCap, positions.length);
        caps.castShadow = false;
        caps.receiveShadow = true;
        for (let i = 0; i < positions.length; i++) {
            const p = positions[i];
            const h = 2.85 + Math.random() * 0.3;
            dummy.position.set(p[0], h / 2, p[1]);
            dummy.rotation.set(0, p[2] + Math.random() * 0.06, (Math.random() - 0.5) * 0.02);
            dummy.scale.set(1.15, h / 3.0, 1.15);
            dummy.updateMatrix();
            logs.setMatrixAt(i, dummy.matrix);
            dummy.position.y = h + 0.02;
            dummy.rotation.set(0, p[2], 0);
            dummy.scale.set(1.05, 0.5, 1.05);
            dummy.updateMatrix();
            caps.setMatrixAt(i, dummy.matrix);
        }
        logs.instanceMatrix.needsUpdate = true;
        caps.instanceMatrix.needsUpdate = true;
        scene.add(logs, caps);

        // Horizontal rails behind the palisade.
        const railGeo = new THREE.BoxGeometry(ARENA_RADIUS * 2 + 1.8, 0.11, 0.11);
        [1.0, 2.3].forEach(function (y) {
            addMesh(railGeo, MAT.fenceWood, 0, y, ARENA_RADIUS + 1.15, { cast: false });
            addMesh(railGeo, MAT.fenceWood, 0, y, -ARENA_RADIUS - 1.15, { cast: false });
            addMesh(railGeo, MAT.fenceWood, ARENA_RADIUS + 1.15, y, 0, { cast: false, rotY: Math.PI / 2 });
            addMesh(railGeo, MAT.fenceWood, -ARENA_RADIUS - 1.15, y, 0, { cast: false, rotY: Math.PI / 2 });
        });

        // Continuous snow ridge along the top of the palisade.
        const ridgeGeo = new THREE.BoxGeometry(ARENA_RADIUS * 2 + 2.4, 0.2, 0.62);
        addMesh(ridgeGeo, MAT.snowCap, 0, 2.98, -ARENA_RADIUS - 0.9, { cast: false });
        addMesh(ridgeGeo, MAT.snowCap, 0, 2.98, ARENA_RADIUS + 0.9, { cast: false });
        addMesh(ridgeGeo, MAT.snowCap, ARENA_RADIUS + 0.9, 2.98, 0, { cast: false, rotY: Math.PI / 2 });
        addMesh(ridgeGeo, MAT.snowCap, -ARENA_RADIUS - 0.9, 2.98, 0, { cast: false, rotY: Math.PI / 2 });

        // Snow drifts banked against the fence.
        const driftGeo = new THREE.IcosahedronGeometry(1, 1);
        const drifts = new THREE.InstancedMesh(driftGeo, MAT.snowCap, 120);
        drifts.receiveShadow = true;
        for (let i = 0; i < 120; i++) {
            const side = i % 4;
            const t = (Math.random() * 2 - 1) * (ARENA_RADIUS - 2);
            let x = 0, z = 0;
            if (side === 0) { x = t; z = ARENA_RADIUS - 0.6; }
            if (side === 1) { x = t; z = -ARENA_RADIUS + 0.6; }
            if (side === 2) { x = ARENA_RADIUS - 0.6; z = t; }
            if (side === 3) { x = -ARENA_RADIUS + 0.6; z = t; }
            dummy.position.set(x, 0.1, z);
            dummy.rotation.set(0, Math.random() * Math.PI, 0);
            dummy.scale.set(1.6 + Math.random() * 1.8, 0.22 + Math.random() * 0.24, 0.8 + Math.random() * 1.1);
            dummy.updateMatrix();
            drifts.setMatrixAt(i, dummy.matrix);
        }
        drifts.instanceMatrix.needsUpdate = true;
        scene.add(drifts);

        // Gate and hand-painted sign.
        const postGeo = rbox(0.55, 4.8, 0.55, 0.05, 2);
        const gateGroup = new THREE.Group();
        [-3.1, 3.1].forEach(function (x) {
            const post = new THREE.Mesh(postGeo, MAT.fenceWood);
            post.position.set(x, 2.4, ARENA_RADIUS + 1.1);
            post.castShadow = true;
            post.receiveShadow = true;
            gateGroup.add(post);
            const cap = new THREE.Mesh(new THREE.BoxGeometry(0.78, 0.14, 0.78), MAT.snowCap);
            cap.position.set(x, 4.86, ARENA_RADIUS + 1.1);
            gateGroup.add(cap);
        });
        const lintel = new THREE.Mesh(new THREE.BoxGeometry(7.4, 0.5, 0.5), MAT.fenceWood);
        lintel.position.set(0, 4.55, ARENA_RADIUS + 1.1);
        lintel.castShadow = true;
        gateGroup.add(lintel);
        const signMat = new THREE.MeshStandardMaterial({
            map: makeSign('OUTPOST 07'),
            roughness: 0.82,
            metalness: 0.05,
            envMapIntensity: 0.4,
            color: 0xffffff
        });
        const sign = new THREE.Mesh(new THREE.BoxGeometry(5.2, 1.35, 0.16), signMat);
        sign.position.set(0, 3.55, ARENA_RADIUS + 1.16);
        sign.rotation.y = Math.PI;
        sign.castShadow = true;
        gateGroup.add(sign);
        const signCap = new THREE.Mesh(new THREE.BoxGeometry(5.4, 0.12, 0.3), MAT.snowCap);
        signCap.position.set(0, 4.26, ARENA_RADIUS + 1.16);
        gateGroup.add(signCap);
        scene.add(gateGroup);

        addMesh(new THREE.BoxGeometry(0.16, 0.16, 6.6), MAT.fenceWood, 0, 2.6, ARENA_RADIUS + 1.1, { cast: false });
    }

    /* ------------------------------------------------------------------ cabins */

    function buildCabin(cx, cz, rotY) {
        const g = new THREE.Group();
        g.position.set(cx, 0, cz);
        g.rotation.y = rotY;
        scene.add(g);

        function part(geo, mat, x, y, z, rot) {
            const m = new THREE.Mesh(geo, mat);
            m.position.set(x, y, z);
            if (rot) m.rotation.set(rot[0] || 0, rot[1] || 0, rot[2] || 0);
            m.castShadow = true;
            m.receiveShadow = true;
            g.add(m);
            return m;
        }

        const W = 6.4, D = 4.9, H = 3.0;
        part(rbox(W + 0.7, 0.45, D + 0.7, 0.04, 2), MAT.stone, 0, 0.22, 0);

        // Front wall with a door opening.
        part(rbox(2.05, H, 0.22, 0.02, 1), MAT.woodDark, -2.18, 0.45 + H / 2, -D / 2);
        part(rbox(2.05, H, 0.22, 0.02, 1), MAT.woodDark, 2.18, 0.45 + H / 2, -D / 2);
        part(rbox(2.2, 0.9, 0.22, 0.02, 1), MAT.woodDark, 0, 0.45 + H - 0.45, -D / 2);

        // Side and back walls.
        part(rbox(0.22, H, D, 0.02, 1), MAT.woodWall, -W / 2, 0.45 + H / 2, 0);
        part(rbox(0.22, H, D, 0.02, 1), MAT.woodWall, W / 2, 0.45 + H / 2, 0);
        part(rbox(W, H, 0.22, 0.02, 1), MAT.woodWall, 0, 0.45 + H / 2, D / 2);

        // Gable ends close the attic so the roof is not an open shell.
        const gableShape = new THREE.Shape();
        gableShape.moveTo(-W / 2, 0);
        gableShape.lineTo(W / 2, 0);
        gableShape.lineTo(0, 1.92);
        gableShape.closePath();
        const gableGeo = new THREE.ExtrudeGeometry(gableShape, { depth: 0.2, bevelEnabled: false });
        [-1, 1].forEach(function (s) {
            const gable = new THREE.Mesh(gableGeo, MAT.woodWall);
            gable.position.set(0, 0.45 + H, s * (D / 2) - 0.1);
            gable.castShadow = true;
            gable.receiveShadow = true;
            g.add(gable);
        });

        // Door and frame.
        part(rbox(1.25, 2.35, 0.12, 0.03, 1), MAT.woodDark, 0, 0.45 + 1.18, -D / 2 - 0.08);
        part(rbox(0.1, 2.5, 0.16, 0.02, 1), MAT.wood, -0.7, 0.45 + 1.22, -D / 2 - 0.1);
        part(rbox(0.1, 2.5, 0.16, 0.02, 1), MAT.wood, 0.7, 0.45 + 1.22, -D / 2 - 0.1);
        part(new THREE.SphereGeometry(0.055, 8, 6), MAT.steel, 0.42, 1.35, -D / 2 - 0.17);

        // Wreath.
        const wreathMat = new THREE.MeshStandardMaterial({ color: 0x14251a, roughness: 0.96, metalness: 0, envMapIntensity: 0.15 });
        const wreath = part(new THREE.TorusGeometry(0.36, 0.1, 8, 18), wreathMat, 0, 2.15, -D / 2 - 0.18);
        wreath.rotation.y = 0;
        for (let b = 0; b < 6; b++) {
            const a = (b / 6) * Math.PI * 2;
            const berry = part(new THREE.SphereGeometry(0.045, 6, 5), MAT.red, Math.cos(a) * 0.33, 2.15 + Math.sin(a) * 0.33, -D / 2 - 0.06);
            berry.castShadow = false;
        }

        // Corner posts make the shell read as stacked logs, not a box.
        [-1, 1].forEach(function (sx) {
            [-1, 1].forEach(function (sz) {
                part(rbox(0.17, H + 0.06, 0.17, 0.02, 1), MAT.woodDark, sx * (W / 2), 0.45 + H / 2, sz * (D / 2));
            });
        });

        // Side windows with sills, so every approach sees a lit cabin.
        [-1, 1].forEach(function (s) {
            const wx = s * (W / 2 + 0.14);
            part(new THREE.BoxGeometry(0.06, 0.95, 1.15), MAT.window, wx, 2.0, 0);
            part(new THREE.BoxGeometry(0.045, 0.95, 0.05), MAT.woodDark, wx + s * 0.02, 2.0, 0);
            part(new THREE.BoxGeometry(0.045, 0.05, 1.15), MAT.woodDark, wx + s * 0.02, 2.0, 0);
            part(rbox(0.14, 0.09, 1.32, 0.01, 1), MAT.wood, wx, 2.52, 0);
            part(rbox(0.16, 0.08, 1.36, 0.01, 1), MAT.snowCap, wx, 2.6, 0);
            part(rbox(0.14, 0.09, 1.32, 0.01, 1), MAT.wood, wx, 1.48, 0);
            const glow = makeGlowSprite(0xffb066, 0.8, 0.18);
            glow.position.set(s * (W / 2 + 0.42), 2.0, 0);
            g.add(glow);
        });

        // Porch lamp beside the door.
        const lampBracket = part(new THREE.BoxGeometry(0.07, 0.07, 0.28), MAT.darkSteel, 0.95, 2.62, -D / 2 - 0.16);
        lampBracket.castShadow = false;
        const porchBulb = part(new THREE.SphereGeometry(0.075, 10, 8), MAT.ember, 0.95, 2.5, -D / 2 - 0.32);
        porchBulb.castShadow = false;
        const porchGlow = makeGlowSprite(0xffb066, 0.55, 0.45);
        porchGlow.position.set(0.95, 2.5, -D / 2 - 0.34);
        g.add(porchGlow);

        // Windows, frames and warm interior light.
        [-2.0, 2.0].forEach(function (x) {
            part(new THREE.BoxGeometry(1.25, 0.95, 0.06), MAT.window, x, 2.0, -D / 2 - 0.16);
            part(new THREE.BoxGeometry(0.05, 0.95, 0.045), MAT.woodDark, x, 2.0, -D / 2 - 0.19);
            part(new THREE.BoxGeometry(1.25, 0.05, 0.045), MAT.woodDark, x, 2.0, -D / 2 - 0.19);
            part(rbox(1.4, 0.1, 0.14, 0.01, 1), MAT.wood, x, 2.5, -D / 2 - 0.18);
            part(rbox(1.4, 0.1, 0.14, 0.01, 1), MAT.wood, x, 1.5, -D / 2 - 0.18);
            part(rbox(0.1, 1.05, 0.14, 0.01, 1), MAT.wood, x - 0.64, 2.0, -D / 2 - 0.18);
            part(rbox(0.1, 1.05, 0.14, 0.01, 1), MAT.wood, x + 0.64, 2.0, -D / 2 - 0.18);
            const glow = makeGlowSprite(0xffb066, 0.9, 0.22);
            glow.position.set(x, 2.0, -D / 2 - 0.4);
            g.add(glow);
        });

        // Gable roof with snow load.
        const roofLen = D * 0.72;
        [-1, 1].forEach(function (s) {
            const panel = part(new THREE.BoxGeometry(W + 1.3, 0.2, roofLen), MAT.woodDark, 0, 0.45 + H + 1.03, s * (D * 0.27));
            panel.rotation.x = s * 0.58;
            const snow = part(rbox(W + 1.42, 0.26, roofLen * 1.02, 0.06, 2), MAT.snowCap, 0, 0.45 + H + 1.18, s * (D * 0.275));
            snow.rotation.x = s * 0.58;
        });
        part(rbox(W + 1.45, 0.24, 0.3, 0.03, 1), MAT.woodDark, 0, 0.45 + H + 1.98, 0);
        part(rbox(W + 1.5, 0.16, 0.4, 0.03, 1), MAT.snowCap, 0, 0.45 + H + 2.13, 0);

        // Icicles along the front eave.
        const icicleGeo = new THREE.ConeGeometry(0.014, 0.11, 5);
        const icicles = new THREE.InstancedMesh(icicleGeo, MAT.ice, 10);
        const dummy = new THREE.Object3D();
        for (let i = 0; i < 10; i++) {
            dummy.position.set(-W / 2 - 0.3 + (i / 9) * (W + 0.6), 0.45 + H + 0.58, -D / 2 - 0.5);
            dummy.rotation.set(Math.PI, 0, 0);
            dummy.scale.set(1, 0.35 + Math.random() * 0.6, 1);
            dummy.updateMatrix();
            icicles.setMatrixAt(i, dummy.matrix);
        }
        icicles.instanceMatrix.needsUpdate = true;
        g.add(icicles);

        // Chimney.
        part(rbox(0.8, 2.5, 0.8, 0.03, 1), MAT.stone, -1.65, 2.7, 0.9);
        part(rbox(0.94, 0.14, 0.94, 0.02, 1), MAT.snowCap, -1.65, 3.99, 0.9);

        // Festive bulbs under the eave.
        const bulbGeo = new THREE.SphereGeometry(0.045, 6, 5);
        const bulbs = new THREE.InstancedMesh(bulbGeo, MAT.ember, 12);
        for (let i = 0; i < 12; i++) {
            const x = -W / 2 + 0.2 + (i / 11) * (W - 0.4);
            dummy.position.set(x, 0.45 + H + 0.44, -D / 2 - 0.62);
            dummy.rotation.set(0, 0, 0);
            dummy.scale.set(1, 1, 1);
            dummy.updateMatrix();
            bulbs.setMatrixAt(i, dummy.matrix);
        }
        bulbs.instanceMatrix.needsUpdate = true;
        g.add(bulbs);

        // Snow drift against the base.
        const drift = new THREE.Mesh(new THREE.IcosahedronGeometry(1, 1), MAT.snowCap);
        drift.scale.set(W * 0.46, 0.3, 1.0);
        drift.position.set(0, 0.12, -D / 2 - 0.35);
        drift.receiveShadow = true;
        g.add(drift);

        addCollider(cx, cz, 3.6, 3.55);
    }

    /* --------------------------------------------------------------- containers */

    function buildContainer(cx, cz, rotY, mat) {
        const g = new THREE.Group();
        g.position.set(cx, 0, cz);
        g.rotation.y = rotY;
        scene.add(g);

        const body = new THREE.Mesh(rbox(6.3, 2.55, 2.45, 0.05, 2), mat);
        body.position.y = 1.35;
        body.castShadow = true;
        body.receiveShadow = true;
        g.add(body);

        const ribGeo = new THREE.BoxGeometry(0.1, 2.3, 0.09);
        const dummy = new THREE.Object3D();
        const ribs = new THREE.InstancedMesh(ribGeo, mat, 44);
        for (let i = 0; i < 22; i++) {
            const x = -2.95 + (i / 21) * 5.9;
            dummy.position.set(x, 1.35, 1.245);
            dummy.rotation.set(0, 0, 0);
            dummy.scale.set(1, 1, 1);
            dummy.updateMatrix();
            ribs.setMatrixAt(i, dummy.matrix);
            dummy.position.z = -1.245;
            dummy.updateMatrix();
            ribs.setMatrixAt(i + 22, dummy.matrix);
        }
        ribs.instanceMatrix.needsUpdate = true;
        ribs.castShadow = false;
        g.add(ribs);

        // Door bars at one end.
        [-0.85, 0, 0.85].forEach(function (z) {
            const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 2.3, 8), MAT.darkSteel);
            bar.position.set(3.16, 1.35, z);
            bar.castShadow = true;
            g.add(bar);
        });
        const lock = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.4, 0.14), MAT.steel);
        lock.position.set(3.24, 1.15, 0);
        g.add(lock);

        const snow = new THREE.Mesh(rbox(6.45, 0.26, 2.6, 0.06, 2), MAT.snowCap);
        snow.position.y = 2.72;
        snow.castShadow = true;
        snow.receiveShadow = true;
        g.add(snow);

        const drift = new THREE.Mesh(new THREE.IcosahedronGeometry(1, 1), MAT.snowCap);
        drift.scale.set(3.6, 0.4, 0.9);
        drift.position.set(0, 0.1, 1.6);
        g.add(drift);

        addCollider(cx, cz, 3.15, 2.6);
    }

    /* --------------------------------------------------------------- small props */

    function buildBarrel(x, z) {
        const g = new THREE.Group();
        g.position.set(x, 0, z);
        scene.add(g);
        const body = new THREE.Mesh(new THREE.CylinderGeometry(0.56, 0.62, 1.45, 18, 1), MAT.wood);
        body.position.y = 0.72;
        body.castShadow = true;
        body.receiveShadow = true;
        g.add(body);
        [0.18, 0.72, 1.26].forEach(function (y) {
            const hoop = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.6, 0.07, 18), MAT.steel);
            hoop.position.y = y;
            hoop.castShadow = true;
            g.add(hoop);
        });
        const lid = new THREE.Mesh(new THREE.CylinderGeometry(0.56, 0.56, 0.06, 18), MAT.snowCap);
        lid.position.y = 1.47;
        g.add(lid);
        addCollider(x, z, 0.8, 1.45);
    }

    function buildIceBoulder(x, z) {
        const geo = new THREE.IcosahedronGeometry(1, 3);
        const pos = geo.attributes.position;
        for (let i = 0; i < pos.count; i++) {
            const n = 0.86 + pseudoNoise(pos.getX(i) * 2.1, pos.getZ(i) * 2.4) * 0.12;
            pos.setXYZ(i, pos.getX(i) * n, pos.getY(i) * n, pos.getZ(i) * n);
        }
        geo.computeVertexNormals();
        const m = new THREE.Mesh(geo, MAT.ice);
        m.scale.set(2.0, 1.05, 1.6);
        m.position.set(x, 0.6, z);
        m.rotation.y = Math.random() * Math.PI;
        m.castShadow = true;
        m.receiveShadow = true;
        scene.add(m);

        const cap = new THREE.Mesh(new THREE.IcosahedronGeometry(1, 1), MAT.snowCap);
        cap.scale.set(1.15, 0.14, 0.85);
        cap.position.set(x, 1.48, z);
        cap.rotation.y = m.rotation.y;
        cap.castShadow = true;
        cap.receiveShadow = true;
        scene.add(cap);

        addCollider(x, z, 1.8, 1.5);
    }

    function buildCrateStack(x, z, rotY) {
        const g = new THREE.Group();
        g.position.set(x, 0, z);
        g.rotation.y = rotY;
        scene.add(g);

        const stencil = makeCanvasTexture(256, 192, function (ctx, w, h) {
            ctx.clearRect(0, 0, w, h);
            ctx.strokeStyle = 'rgba(32,22,12,0.75)';
            ctx.lineWidth = 5;
            ctx.strokeRect(10, 10, w - 20, h - 20);
            ctx.fillStyle = 'rgba(32,22,12,0.75)';
            ctx.font = 'bold 26px Inter, sans-serif';
            ctx.textAlign = 'center';
            ctx.fillText('OUTPOST 07', w / 2, 62);
            ctx.font = 'bold 17px Inter, sans-serif';
            ctx.fillText('FROZEN GOODS', w / 2, 96);
            ctx.fillText('KEEP DRY', w / 2, 122);
            ctx.font = 'bold 34px Inter, sans-serif';
            ctx.fillText('↑ ↑', w / 2, 160);
        });
        const stencilMat = new THREE.MeshStandardMaterial({
            map: stencil, transparent: true, roughness: 0.85, metalness: 0,
            envMapIntensity: 0.3, polygonOffset: true, polygonOffsetFactor: -2
        });

        function crate(cx, cy, cz, s, ry) {
            const box = new THREE.Mesh(rbox(1.25 * s, 1.05 * s, 1.25 * s, 0.03, 2), MAT.wood);
            box.position.set(cx, cy, cz);
            box.rotation.y = ry;
            box.castShadow = true;
            box.receiveShadow = true;
            g.add(box);
            const label = new THREE.Mesh(new THREE.PlaneGeometry(0.95 * s, 0.7 * s), stencilMat);
            label.position.set(cx + Math.sin(ry) * 0.66 * s, cy + 0.05, cz + Math.cos(ry) * 0.66 * s);
            label.rotation.y = ry;
            g.add(label);
            const cap = new THREE.Mesh(rbox(1.3 * s, 0.1 * s, 1.3 * s, 0.02, 1), MAT.snowCap);
            cap.position.set(cx, cy + 0.56 * s, cz);
            cap.rotation.y = ry;
            g.add(cap);
        }
        crate(0, 0.55, 0, 1, 0);
        crate(0.08, 1.62, 0.04, 0.92, 0.24);
        crate(1.3, 0.5, 0.1, 0.78, -0.3);

        addCollider(x, z, 1.5, 2.0);
    }

    function buildLamp(x, z, withLight) {
        const g = new THREE.Group();
        g.position.set(x, 0, z);
        scene.add(g);

        const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.11, 5.4, 12), MAT.darkSteel);
        pole.position.y = 2.7;
        pole.castShadow = true;
        g.add(pole);

        const arm = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.08, 0.08), MAT.darkSteel);
        arm.position.set(0.42, 5.32, 0);
        arm.castShadow = true;
        g.add(arm);

        const cage = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.5, 0.34), MAT.darkSteel);
        cage.position.set(0.82, 5.12, 0);
        cage.castShadow = true;
        g.add(cage);

        const glass = new THREE.Mesh(new THREE.BoxGeometry(0.27, 0.4, 0.27), MAT.window);
        glass.position.set(0.82, 5.12, 0);
        g.add(glass);

        const cap = new THREE.Mesh(new THREE.ConeGeometry(0.3, 0.22, 4), MAT.darkSteel);
        cap.position.set(0.82, 5.46, 0);
        cap.rotation.y = Math.PI / 4;
        g.add(cap);
        const snowCap = new THREE.Mesh(new THREE.ConeGeometry(0.31, 0.15, 4), MAT.snowCap);
        snowCap.position.set(0.82, 5.56, 0);
        snowCap.rotation.y = Math.PI / 4;
        g.add(snowCap);

        const glow = makeGlowSprite(0xffb668, 1.3, 0.45);
        glow.position.set(0.82, 5.12, 0);
        g.add(glow);

        if (withLight) {
            const spot = new THREE.SpotLight(0xffb877, 2.4, 22, 0.82, 0.75, 1.4);
            spot.position.set(0.82, 5.0, 0);
            spot.target.position.set(0.82, 0, 0);
            spot.castShadow = false;
            g.add(spot);
            g.add(spot.target);
            lampLights.push(spot);
        }
        addCollider(x, z, 0.45);
    }

    /* -------------------------------------------------------------- central tree */

    function buildTree() {
        const g = new THREE.Group();
        scene.add(g);

        const plinth = new THREE.Mesh(new THREE.CylinderGeometry(3.9, 4.15, 0.5, 30), MAT.stone);
        plinth.position.y = 0.25;
        plinth.receiveShadow = true;
        plinth.castShadow = true;
        g.add(plinth);

        const ring = new THREE.Mesh(new THREE.CylinderGeometry(4.0, 4.0, 0.08, 30), MAT.snowCap);
        ring.position.y = 0.53;
        ring.receiveShadow = true;
        g.add(ring);

        const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.44, 0.72, 4.4, 12), MAT.bark);
        trunk.position.y = 2.4;
        trunk.castShadow = true;
        trunk.receiveShadow = true;
        g.add(trunk);

        const tiers = 11;
        for (let i = 0; i < tiers; i++) {
            const t = i / (tiers - 1);
            const r = 3.25 * (1 - t * 0.84) + 0.16;
            const h = 2.05 - t * 0.52;
            const y = 2.35 + i * 0.84;

            const geo = new THREE.ConeGeometry(r, h, 26, 3);
            const pos = geo.attributes.position;
            for (let v = 0; v < pos.count; v++) {
                const px = pos.getX(v), py = pos.getY(v), pz = pos.getZ(v);
                const ang = Math.atan2(pz, px);
                const n = 1 + Math.sin(ang * 9 + py * 5.3) * 0.055 + Math.sin(ang * 17 - py * 8.1) * 0.035;
                pos.setX(v, px * n);
                pos.setZ(v, pz * n);
                pos.setY(v, py + Math.sin(ang * 5) * 0.05);
            }
            geo.computeVertexNormals();
            const tier = new THREE.Mesh(geo, MAT.needle);
            tier.position.y = y;
            tier.castShadow = true;
            tier.receiveShadow = true;
            g.add(tier);

            const snowGeo = new THREE.ConeGeometry(r * 0.72, h * 0.34, 22, 2);
            const snow = new THREE.Mesh(snowGeo, MAT.snowCap);
            snow.position.y = y + h * 0.37;
            snow.castShadow = false;
            snow.receiveShadow = true;
            g.add(snow);
        }

        // Rough branch tips break the perfect cone silhouette.
        const tipGeo = new THREE.ConeGeometry(0.055, 0.6, 5);
        const tips = new THREE.InstancedMesh(tipGeo, MAT.needle, 420);
        const up = new THREE.Vector3(0, 1, 0);
        const dir = new THREE.Vector3();
        const tipDummy = new THREE.Object3D();
        for (let i = 0; i < 420; i++) {
            const t = Math.random();
            const y = 2.3 + t * 8.2;
            const r = Math.max(0.3, 3.2 * (1 - (y - 2.2) / 9.6));
            const a = Math.random() * Math.PI * 2;
            const rr = r * (0.78 + Math.random() * 0.28);
            tipDummy.position.set(Math.cos(a) * rr, y, Math.sin(a) * rr);
            dir.set(Math.cos(a), -0.3 - Math.random() * 0.3, Math.sin(a)).normalize();
            tipDummy.quaternion.setFromUnitVectors(up, dir);
            const s = 0.7 + Math.random() * 0.9;
            tipDummy.scale.set(s, s, s);
            tipDummy.updateMatrix();
            tips.setMatrixAt(i, tipDummy.matrix);
        }
        tips.instanceMatrix.needsUpdate = true;
        tips.castShadow = true;
        g.add(tips);

        // Ornaments.
        const ornamentGeo = new THREE.SphereGeometry(0.105, 12, 10);
        const ornamentMat = new THREE.MeshStandardMaterial({ color: 0xffffff, metalness: 0.7, roughness: 0.18, envMapIntensity: 1.4 });
        const ornaments = new THREE.InstancedMesh(ornamentGeo, ornamentMat, 130);
        const dummy = new THREE.Object3D();
        const colors = [new THREE.Color(0xc62424), new THREE.Color(0xf0c14a), new THREE.Color(0xe9f1f7), new THREE.Color(0x2f7a4f)];
        for (let i = 0; i < 130; i++) {
            const t = Math.pow(Math.random(), 0.8);
            const y = 2.55 + t * 7.7;
            const r = Math.max(0.45, 3.15 * (1 - (y - 2.2) / 9.7)) * 0.93;
            const a = Math.random() * Math.PI * 2;
            dummy.position.set(Math.cos(a) * r, y, Math.sin(a) * r);
            dummy.quaternion.identity();
            dummy.scale.setScalar(0.75 + Math.random() * 0.85);
            dummy.updateMatrix();
            ornaments.setMatrixAt(i, dummy.matrix);
            ornaments.setColorAt(i, colors[i % colors.length]);
        }
        ornaments.instanceMatrix.needsUpdate = true;
        if (ornaments.instanceColor) ornaments.instanceColor.needsUpdate = true;
        ornaments.castShadow = true;
        g.add(ornaments);

        // Warm fairy lights, as bulbs plus an additive glow cloud.
        const bulbGeo = new THREE.SphereGeometry(0.034, 6, 5);
        const bulbs = new THREE.InstancedMesh(bulbGeo, MAT.ember, 320);
        const lightPositions = new Float32Array(320 * 3);
        for (let i = 0; i < 320; i++) {
            const t = i / 319;
            const y = 2.5 + t * 7.8;
            const r = Math.max(0.3, 3.2 * (1 - (y - 2.2) / 9.8)) * (0.94 + 0.05 * Math.sin(i));
            const a = t * Math.PI * 31;
            const x = Math.cos(a) * r;
            const z = Math.sin(a) * r;
            dummy.position.set(x, y, z);
            dummy.updateMatrix();
            bulbs.setMatrixAt(i, dummy.matrix);
            lightPositions[i * 3] = x;
            lightPositions[i * 3 + 1] = y;
            lightPositions[i * 3 + 2] = z;
        }
        bulbs.instanceMatrix.needsUpdate = true;
        bulbs.castShadow = false;
        g.add(bulbs);

        const glowGeo = new THREE.BufferGeometry();
        glowGeo.setAttribute('position', new THREE.BufferAttribute(lightPositions, 3));
        const glowMat = new THREE.PointsMaterial({
            color: 0xffb35e,
            size: 0.3,
            map: getSoftSprite(),
            transparent: true,
            opacity: 0.75,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
            sizeAttenuation: true
        });
        const lightCloud = new THREE.Points(glowGeo, glowMat);
        g.add(lightCloud);

        // Star topper: a real five-point star with a beveled edge.
        const starShape = new THREE.Shape();
        for (let si = 0; si < 10; si++) {
            const sr = si % 2 === 0 ? 0.64 : 0.26;
            const sa = -Math.PI / 2 + (si * Math.PI) / 5;
            if (si === 0) starShape.moveTo(Math.cos(sa) * sr, Math.sin(sa) * sr);
            else starShape.lineTo(Math.cos(sa) * sr, Math.sin(sa) * sr);
        }
        starShape.closePath();
        const starGeo = new THREE.ExtrudeGeometry(starShape, {
            depth: 0.12, steps: 1, bevelEnabled: true, bevelSegments: 1,
            bevelSize: 0.028, bevelThickness: 0.028
        });
        starGeo.center();
        const star = new THREE.Mesh(starGeo, MAT.gold);
        star.position.y = 11.65;
        star.castShadow = true;
        treeStar = star;
        g.add(star);
        const halo = makeGlowSprite(0xffd38a, 1.9, 0.34);
        halo.position.y = 11.65;
        g.add(halo);

        const starLight = new THREE.PointLight(0xffc672, 0.55, 18, 1.8);
        starLight.position.set(0, 11.2, 0);
        g.add(starLight);

        // Presents around the plinth.
        const giftColors = [
            stdMat({ color: 0xd42626, roughness: 0.36, env: 0.9 }),
            stdMat({ color: 0x166b45, roughness: 0.42, env: 0.8 }),
            stdMat({ color: 0xf0b43c, metalness: 0.35, roughness: 0.3, env: 1.1 })
        ];
        for (let i = 0; i < 9; i++) {
            const a = (i / 9) * Math.PI * 2 + 0.3;
            const r = 4.35 + (i % 3) * 0.35;
            const s = 0.55 + (i % 4) * 0.2;
            const gift = new THREE.Group();
            const box = new THREE.Mesh(rbox(s * 1.4, s, s * 1.4, 0.03, 2), giftColors[i % 3]);
            box.position.y = s / 2 + 0.02;
            box.castShadow = true;
            box.receiveShadow = true;
            gift.add(box);
            const ribbon = new THREE.Mesh(new THREE.BoxGeometry(s * 1.44, s * 1.02, s * 0.18), MAT.gold);
            ribbon.position.y = s / 2 + 0.02;
            gift.add(ribbon);
            const ribbon2 = new THREE.Mesh(new THREE.BoxGeometry(s * 0.18, s * 1.02, s * 1.44), MAT.gold);
            ribbon2.position.y = s / 2 + 0.02;
            gift.add(ribbon2);
            gift.position.set(Math.cos(a) * r, 0, Math.sin(a) * r);
            gift.rotation.y = -a;
            g.add(gift);
        }

        addCollider(0, 0, 3.6);
    }

    /* ----------------------------------------------------------- forest and hills */

    function buildBackdrop() {
        const dummy = new THREE.Object3D();
        const count = 330;
        const tiers = 4;
        const trunkGeo = new THREE.CylinderGeometry(0.12, 0.24, 2.4, 5);
        const coneGeo = new THREE.ConeGeometry(1, 1, 7, 1);
        const trunks = new THREE.InstancedMesh(trunkGeo, MAT.bark, count);
        const foliage = new THREE.InstancedMesh(coneGeo, MAT.pine, count * tiers);
        const snowCaps = new THREE.InstancedMesh(coneGeo, MAT.pineSnow, count * tiers);

        const clearings = [
            [0, 0, 18], [58, -52, 22], [-58, -50, 20], [52, 52, 20], [55, -20, 14], [-58, 48, 14],
            [70, 30, 13], [-45, -72, 13], [-72, 18, 12], [64, -72, 12], [-18, 72, 12],
            [-28, 0, 10], [28, 0, 10], [0, 28, 10], [0, -28, 10],
            [17, 13, 9], [-17, 13, 9], [17, -13, 9], [-17, -13, 9],
            [36, 36, 11], [-36, -36, 11], [0, 60, 8], [60, 0, 8], [-60, 0, 8], [0, -60, 8],
            [25, 20, 7], [-25, -20, 7]
        ];
        function inClearing(x, z) {
            for (let i = 0; i < clearings.length; i++) {
                const c = clearings[i];
                if (Math.hypot(x - c[0], z - c[1]) < c[2]) return true;
            }
            return false;
        }
        for (let i = 0; i < count; i++) {
            const near = i < 230;
            const a = (i / count) * Math.PI * 2 + Math.random() * 0.09;
            let r = near ? 30 + Math.random() * 58 : 100 + Math.random() * 120;
            let x = Math.cos(a) * r;
            let z = Math.sin(a) * r;
            for (let tries = 0; tries < 3 && inClearing(x, z); tries++) {
                r += 12;
                x = Math.cos(a + tries * 0.08) * r;
                z = Math.sin(a + tries * 0.08) * r;
            }
            const h = near ? (7.5 + Math.random() * 5.5) : (6 + Math.random() * 9);
            const w = near ? (1.6 + Math.random() * 1.1) : (1.5 + Math.random() * 1.4);
            if (near) addCollider(x, z, 0.55);
            const snowTop = Math.random() > 0.15;

            dummy.position.set(x, 1.15, z);
            dummy.rotation.set(0, Math.random() * Math.PI, 0);
            dummy.scale.set(1, 1, 1);
            dummy.updateMatrix();
            trunks.setMatrixAt(i, dummy.matrix);

            for (let t = 0; t < tiers; t++) {
                const tf = t / tiers;
                const tierW = w * (1 - tf * 0.56) * (0.92 + Math.random() * 0.16);
                const tierH = h * (0.56 - tf * 0.07);
                const cy = 0.62 + h * (0.2 + tf * 0.21);
                const jx = Math.cos(i * 1.7 + t * 2.3) * w * 0.09;
                const jz = Math.sin(i * 2.1 + t * 1.3) * w * 0.09;

                dummy.position.set(x + jx, cy, z + jz);
                dummy.rotation.set(0, Math.random() * Math.PI, 0);
                dummy.scale.set(tierW, tierH, tierW);
                dummy.updateMatrix();
                foliage.setMatrixAt(i * tiers + t, dummy.matrix);

                dummy.position.set(x + jx, cy + tierH * 0.30, z + jz);
                const snowScale = (snowTop && t >= tiers - 2) ? (0.4 - t * 0.03) : 0.001;
                dummy.scale.set(tierW * snowScale, tierH * 0.11, tierW * snowScale);
                dummy.updateMatrix();
                snowCaps.setMatrixAt(i * tiers + t, dummy.matrix);
            }
        }
        trunks.instanceMatrix.needsUpdate = true;
        foliage.instanceMatrix.needsUpdate = true;
        snowCaps.instanceMatrix.needsUpdate = true;
        foliage.castShadow = false;
        snowCaps.castShadow = false;
        scene.add(trunks, foliage, snowCaps);

        // Real ridgelines instead of a flat horizon.
        const peakGeo = new THREE.ConeGeometry(1, 1, 6, 1);
        const peaks = new THREE.InstancedMesh(peakGeo, MAT.mountain, 58);
        for (let p = 0; p < 58; p++) {
            const a = (p / 58) * Math.PI * 2 + (Math.random() - 0.5) * 0.14;
            const r = 175 + Math.random() * 85;
            const ph = 18 + Math.random() * 24;
            const pw = 38 + Math.random() * 42;
            dummy.position.set(Math.cos(a) * r, ph * 0.5 - 5, Math.sin(a) * r);
            dummy.rotation.set(0, Math.random() * Math.PI, 0);
            dummy.scale.set(pw, ph, pw * (0.7 + Math.random() * 0.4));
            dummy.updateMatrix();
            peaks.setMatrixAt(p, dummy.matrix);
        }
        peaks.instanceMatrix.needsUpdate = true;
        peaks.castShadow = false;
        peaks.receiveShadow = false;
        scene.add(peaks);
    }

    /* ------------------------------------------------------------ ground detail */

    function scatterDrifts() {
        const dummy = new THREE.Object3D();
        const rocks = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 0), MAT.stone, 12);
        rocks.castShadow = true;
        rocks.receiveShadow = true;
        for (let i = 0; i < 12; i++) {
            const a = Math.random() * Math.PI * 2;
            const r = 9 + Math.random() * 29;
            const x = Math.cos(a) * r;
            const z = Math.sin(a) * r;
            const s = 0.25 + Math.random() * 0.5;
            dummy.position.set(x, s * 0.25, z);
            dummy.rotation.set(Math.random() * 0.5, Math.random() * Math.PI, Math.random() * 0.5);
            dummy.scale.set(s, s * 0.65, s * 0.8);
            dummy.updateMatrix();
            rocks.setMatrixAt(i, dummy.matrix);
        }
        rocks.instanceMatrix.needsUpdate = true;
        scene.add(rocks);
    }

    /* ---------------------------------------------------------------- open world */

    function buildFrozenLake(cx, cz, r) {
        const ice = new THREE.Mesh(
            new THREE.CircleGeometry(r, 56),
            stdMat({ color: 0xa9d8ee, roughness: 0.12, metalness: 0.32, env: 1.7, transparent: true, opacity: 0.94 })
        );
        ice.rotation.x = -Math.PI / 2;
        ice.position.set(cx, 0.035, cz);
        ice.receiveShadow = true;
        scene.add(ice);

        const rim = new THREE.Mesh(new THREE.RingGeometry(r - 0.5, r + 0.2, 56), MAT.snowCap);
        rim.rotation.x = -Math.PI / 2;
        rim.position.set(cx, 0.045, cz);
        scene.add(rim);

        const crackMat = new THREE.LineBasicMaterial({ color: 0xd8f2ff, transparent: true, opacity: 0.65 });
        for (let i = 0; i < 9; i++) {
            const a = (i / 9) * Math.PI * 2 + 0.3;
            const p1 = new THREE.Vector3(cx + Math.cos(a) * r * 0.18, 0.055, cz + Math.sin(a) * r * 0.18);
            const p2 = new THREE.Vector3(cx + Math.cos(a + 0.15) * r * 0.55, 0.055, cz + Math.sin(a + 0.15) * r * 0.55);
            const p3 = new THREE.Vector3(cx + Math.cos(a + 0.05) * r * 0.9, 0.055, cz + Math.sin(a + 0.05) * r * 0.9);
            scene.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints([p1, p2, p3]), crackMat));
        }

        // A small fishing hut and a sled give the lake a landmark.
        const hut = new THREE.Group();
        hut.position.set(cx - r * 0.55, 0, cz + r * 0.4);
        scene.add(hut);
        const hutBody = new THREE.Mesh(rbox(2.6, 2.2, 2.4, 0.04, 2), MAT.woodDark);
        hutBody.position.y = 1.1;
        hutBody.castShadow = true;
        hut.add(hutBody);
        const hutRoof = new THREE.Mesh(rbox(3.1, 0.18, 2.9, 0.03, 2), MAT.snowCap);
        hutRoof.position.y = 2.28;
        hutRoof.rotation.x = 0.1;
        hut.add(hutRoof);
        const hutWindow = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.5, 0.05), MAT.window);
        hutWindow.position.set(0, 1.3, -1.23);
        hut.add(hutWindow);
        addCollider(cx - r * 0.55, cz + r * 0.4, 1.7, 2.3);
    }

    function buildSnowMaze(cx, cz) {
        const blocks = [
            [-2, -2], [-1, -2], [0, -2], [1, -2], [2, -2],
            [2, -1], [2, 0], [2, 1], [2, 2],
            [0, -1], [0, 1], [0, 2],
            [-2, 0], [-2, 1], [-2, 2],
            [-1, 1], [1, 1]
        ];
        const step = 5.2;
        blocks.forEach(function (b, i) {
            const x = cx + b[0] * step;
            const z = cz + b[1] * step;
            const wall = new THREE.Mesh(rbox(4.4, 1.9 + (i % 3) * 0.25, 4.4, 0.05, 2), MAT.snowCap);
            wall.position.set(x, 0.95, z);
            wall.castShadow = true;
            wall.receiveShadow = true;
            scene.add(wall);
            const stripe = new THREE.Mesh(new THREE.BoxGeometry(4.5, 0.18, 0.25), MAT.red);
            stripe.position.set(x, 1.55, z - 2.2);
            scene.add(stripe);
            addCollider(x, z, 2.2, 1.9 + (i % 3) * 0.25);
        });
        buildJumpPad(cx, cz);
    }

    function buildWatchtower(cx, cz) {
        const g = new THREE.Group();
        g.position.set(cx, 0, cz);
        scene.add(g);
        const legGeo = new THREE.CylinderGeometry(0.18, 0.24, 5.7, 8);
        [-1, 1].forEach(function (sx) {
            [-1, 1].forEach(function (sz) {
                const leg = new THREE.Mesh(legGeo, MAT.woodDark);
                leg.position.set(sx * 2.4, 2.85, sz * 2.4);
                leg.castShadow = true;
                g.add(leg);
                addCollider(cx + sx * 2.4, cz + sz * 2.4, 0.35);
            });
        });
        [2.8, 4.3].forEach(function (y, li) {
            const size = li === 0 ? 6.4 : 4.6;
            const deck = new THREE.Mesh(rbox(size, 0.24, size, 0.04, 2), MAT.wood);
            deck.position.set(cx, y, cz);
            deck.castShadow = true;
            deck.receiveShadow = true;
            scene.add(deck);
            const snow = new THREE.Mesh(rbox(size, 0.1, size, 0.03, 1), MAT.snowCap);
            snow.position.set(cx, y + 0.16, cz);
            scene.add(snow);
            if (li === 1) {
                const railGeo = new THREE.BoxGeometry(size, 0.1, 0.1);
                [[0, -size / 2], [0, size / 2]].forEach(function (p) {
                    const rail = new THREE.Mesh(railGeo, MAT.woodDark);
                    rail.position.set(cx + p[0], y + 0.65, cz + p[1]);
                    g.add(rail);
                });
                const roof = new THREE.Mesh(new THREE.ConeGeometry(3.6, 1.3, 4), MAT.woodDark);
                roof.position.set(cx, 5.55, cz);
                roof.rotation.y = Math.PI / 4;
                roof.castShadow = true;
                scene.add(roof);
                const roofSnow = new THREE.Mesh(new THREE.ConeGeometry(3.5, 0.32, 4), MAT.snowCap);
                roofSnow.position.set(cx, 5.85, cz);
                roofSnow.rotation.y = Math.PI / 4;
                scene.add(roofSnow);
            }
        });
        addCollider(cx, cz, 3.1, 2.8);
        addCollider(cx, cz, 2.2, 4.3);
        const glow = makeGlowSprite(0xffb666, 0.8, 0.35);
        glow.position.set(cx, 4.3, cz);
        scene.add(glow);
    }

    function buildSnowSteps(x, z) {
        const heights = [0.7, 1.4, 2.1];
        heights.forEach(function (h, i) {
            const step = new THREE.Mesh(rbox(2.2, h, 2.2, 0.04, 2), MAT.snowCap);
            step.position.set(x + i * 2.1, h / 2, z);
            step.castShadow = true;
            step.receiveShadow = true;
            scene.add(step);
            addCollider(x + i * 2.1, z, 1.15, h);
        });
    }

    function buildSnowMound(x, z, r, h) {
        const dome = new THREE.Mesh(new THREE.SphereGeometry(1, 18, 10, 0, Math.PI * 2, 0, Math.PI / 2), MAT.snowCap);
        dome.scale.set(r, h, r * 0.82);
        dome.position.set(x, 0, z);
        dome.rotation.y = Math.random() * Math.PI;
        dome.receiveShadow = true;
        dome.castShadow = true;
        scene.add(dome);
        addCollider(x, z, r * 0.82, h * 0.92);
    }

    function buildJumpPad(x, z) {
        const g = new THREE.Group();
        g.position.set(x, 0, z);
        scene.add(g);
        const pad = new THREE.Mesh(new THREE.CylinderGeometry(1.25, 1.45, 0.22, 24), stdMat({ color: 0x1f6b4a, metalness: 0.25, roughness: 0.4, env: 0.9 }));
        pad.position.y = 0.12;
        pad.receiveShadow = true;
        g.add(pad);
        const ring = new THREE.Mesh(new THREE.TorusGeometry(1.0, 0.08, 8, 28), new THREE.MeshStandardMaterial({ color: 0x7dffc0, emissive: 0x2ee88a, emissiveIntensity: 1.8, roughness: 0.3 }));
        ring.rotation.x = Math.PI / 2;
        ring.position.y = 0.26;
        g.add(ring);
        const arrow = new THREE.Mesh(new THREE.ConeGeometry(0.32, 0.6, 4), MAT.gold);
        arrow.position.y = 0.7;
        g.add(arrow);
        const glow = makeGlowSprite(0x6dffb4, 0.9, 0.4);
        glow.position.y = 0.4;
        g.add(glow);
        jumpPads.push({ x: x, z: z, r: 1.55, cd: 0 });
    }

    function buildDynamicProp(x, z, kind) {
        const g = new THREE.Group();
        g.position.set(x, kind === 'barrel' ? 0.56 : 0.45, z);
        scene.add(g);
        if (kind === 'barrel') {
            const body = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.5, 1.12, 16), MAT.wood);
            body.castShadow = true;
            body.receiveShadow = true;
            g.add(body);
            const lid = new THREE.Mesh(new THREE.CylinderGeometry(0.44, 0.44, 0.06, 16), MAT.snowCap);
            lid.position.y = 0.59;
            g.add(lid);
            [0.34, -0.34].forEach(function (y) {
                const hoop = new THREE.Mesh(new THREE.CylinderGeometry(0.48, 0.48, 0.06, 16), MAT.steel);
                hoop.position.y = y;
                g.add(hoop);
            });
            g.rotation.y = Math.random() * Math.PI;
        } else {
            const box = new THREE.Mesh(rbox(0.9, 0.9, 0.9, 0.03, 2), MAT.wood);
            box.castShadow = true;
            box.receiveShadow = true;
            g.add(box);
            const ribbon = new THREE.Mesh(new THREE.BoxGeometry(0.94, 0.2, 0.94), MAT.gold);
            g.add(ribbon);
            const cap = new THREE.Mesh(rbox(0.94, 0.08, 0.94, 0.02, 1), MAT.snowCap);
            cap.position.y = 0.48;
            g.add(cap);
            g.rotation.y = Math.random() * Math.PI;
        }
        dynamicProps.push({
            mesh: g, kind: kind, x: x, z: z, y: kind === 'barrel' ? 0.56 : 0.45,
            homeX: x, homeZ: z,
            vx: 0, vy: 0, vz: 0, size: kind === 'barrel' ? 0.56 : 0.45,
            held: false, spin: 0
        });
    }

    /* -------------------------------------------------------------- string lights */

    function buildStringLights() {
        const pairs = [
            [[-36, -36], [36, -36]],
            [[36, -36], [36, 36]],
            [[36, 36], [-36, 36]],
            [[-36, 36], [-36, -36]]
        ];
        const bulbGeo = new THREE.SphereGeometry(0.05, 6, 5);
        const bulbs = new THREE.InstancedMesh(bulbGeo, MAT.ember, pairs.length * 26);
        const posArr = new Float32Array(pairs.length * 26 * 3);
        const dummy = new THREE.Object3D();
        let idx = 0;
        pairs.forEach(function (pair) {
            const ax = pair[0][0], az = pair[0][1] + 1;
            const bx = pair[1][0], bz = pair[1][1] + 1;
            const points = [];
            for (let i = 0; i <= 26; i++) {
                const t = i / 26;
                const x = ax + (bx - ax) * t;
                const z = az + (bz - az) * t;
                const sag = Math.sin(t * Math.PI) * 1.9;
                const y = 6.1 - sag;
                points.push(new THREE.Vector3(x, y, z));
                if (i < 26) {
                    dummy.position.set(x, y - 0.12, z);
                    dummy.updateMatrix();
                    bulbs.setMatrixAt(idx, dummy.matrix);
                    posArr[idx * 3] = x;
                    posArr[idx * 3 + 1] = y - 0.12;
                    posArr[idx * 3 + 2] = z;
                    idx++;
                }
            }
            const lineGeo = new THREE.BufferGeometry().setFromPoints(points);
            const line = new THREE.Line(lineGeo, new THREE.LineBasicMaterial({ color: 0x2a2a2a, transparent: true, opacity: 0.75 }));
            scene.add(line);
        });
        bulbs.instanceMatrix.needsUpdate = true;
        bulbs.castShadow = false;
        scene.add(bulbs);

        const glowGeo = new THREE.BufferGeometry();
        glowGeo.setAttribute('position', new THREE.BufferAttribute(posArr, 3));
        const cloud = new THREE.Points(glowGeo, new THREE.PointsMaterial({
            color: 0xffb968, size: 0.5, map: getSoftSprite(), transparent: true,
            opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false, sizeAttenuation: true
        }));
        scene.add(cloud);
    }

    /* --------------------------------------------------------------- snowfall */

    function buildSnowfall() {
        const count = 2400;
        const positions = new Float32Array(count * 3);
        const velocities = new Float32Array(count * 3);
        for (let i = 0; i < count; i++) {
            positions[i * 3] = (Math.random() - 0.5) * 96;
            positions[i * 3 + 1] = Math.random() * 30;
            positions[i * 3 + 2] = (Math.random() - 0.5) * 96;
            velocities[i * 3] = 0.4 + Math.random() * 0.9;
            velocities[i * 3 + 1] = 0.6 + Math.random() * 1.3;
            velocities[i * 3 + 2] = 0.2 + Math.random() * 0.6;
        }
        const geo = new THREE.BufferGeometry();
        geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
        const mat = new THREE.PointsMaterial({
            color: 0xffffff,
            size: 0.13,
            map: getSoftSprite(),
            transparent: true,
            opacity: 0.9,
            depthWrite: false,
            sizeAttenuation: true
        });
        snowPoints = new THREE.Points(geo, mat);
        snowPoints.frustumCulled = false;
        snowPoints.visible = preset().snow;
        snowVel = velocities;
        scene.add(snowPoints);
    }

    function updateSnowfall(dt) {
        if (!snowPoints || !snowPoints.visible) return;
        const arr = snowPoints.geometry.attributes.position.array;
        const cx = camera.position.x, cz = camera.position.z;
        const wind = Math.sin(clock.elapsedTime * 0.18) * 1.1;
        for (let i = 0; i < arr.length; i += 3) {
            arr[i] += (snowVel[i] * 0.5 + wind) * dt;
            arr[i + 1] -= snowVel[i + 1] * dt;
            arr[i + 2] += snowVel[i + 2] * 0.4 * dt;
            if (arr[i + 1] < 0) arr[i + 1] = 30;
            if (arr[i] < cx - 48) arr[i] += 96;
            if (arr[i] > cx + 48) arr[i] -= 96;
            if (arr[i + 2] < cz - 48) arr[i + 2] += 96;
            if (arr[i + 2] > cz + 48) arr[i + 2] -= 96;
        }
        snowPoints.geometry.attributes.position.needsUpdate = true;
    }

    /* ------------------------------------------------------------------ world */

    function buildWorld() {
        buildLighting();
        buildGround();
        buildFence();
        buildCabin(-17, -13, 0.18);
        buildCabin(17, -13, -0.18);
        buildCabin(-17, 13, Math.PI + 0.18);
        buildCabin(17, 13, Math.PI - 0.18);
        buildContainer(-25, -20, 0.25, MAT.containerRed);
        buildContainer(25, 20, Math.PI + 0.25, MAT.containerGreen);
        buildIceBoulder(-30, 4);
        buildIceBoulder(30, -4);
        buildIceBoulder(0, -26);
        buildIceBoulder(-2, 26);
        buildBarrel(-9, -7);
        buildBarrel(9, 7);
        buildBarrel(-9, 7.5);
        buildBarrel(9, -7.5);
        buildCrateStack(-32, -11, 0.4);
        buildCrateStack(32, 11, Math.PI - 0.4);
        buildCrateStack(12, -33, 1.2);

        // Outer outposts: a fishing lake, a snow maze, a lookout tower and four more cabins.
        buildCabin(-58, 48, 0.4);
        buildCabin(55, -20, Math.PI - 0.3);
        buildCabin(-45, -72, 0.15);
        buildCabin(70, 30, Math.PI + 0.2);
        buildContainer(-72, 18, 0.4, MAT.containerGreen);
        buildContainer(64, -72, Math.PI + 0.2, MAT.containerRed);
        buildContainer(-18, 72, -0.3, MAT.containerGreen);
        buildFrozenLake(58, -52, 16);
        buildSnowMaze(-58, -50);
        buildWatchtower(52, 52);
        buildSnowSteps(-21, -6);
        buildSnowSteps(21, 6);
        buildSnowSteps(47, 48);
        buildJumpPad(0, 60);
        buildJumpPad(60, 0);
        buildJumpPad(-60, 0);
        buildJumpPad(0, -60);
        buildJumpPad(58, -33);
        buildJumpPad(-58, -30);
        buildSnowMound(34, 22, 3.4, 1.7);
        buildSnowMound(-34, 22, 3.8, 1.9);
        buildSnowMound(22, -34, 3.2, 1.5);
        buildSnowMound(-26, -34, 4.0, 2.0);
        buildSnowMound(44, -8, 3.0, 1.4);
        buildSnowMound(-44, 10, 3.5, 1.8);
        buildSnowMound(10, 46, 3.2, 1.5);
        buildSnowMound(-8, -46, 3.6, 1.8);
        buildSnowMound(38, 38, 4.4, 2.2);
        buildSnowMound(-40, 40, 4.2, 2.1);

        // Sandbox props: crates and barrels you can grab, carry and throw.
        [[0, 16], [3, 16], [-3, 16], [10, 4], [-12, 8], [24, -10], [30, -6], [40, 10], [-30, 20], [-42, 8], [20, 40], [-20, 45], [62, -30], [48, 40], [-50, 35]].forEach(function (p, i) {
            buildDynamicProp(p[0], p[1], i % 3 === 0 ? 'barrel' : 'crate');
        });

        buildLamp(-36, -36, true);
        buildLamp(36, -36, true);
        buildLamp(36, 36, true);
        buildLamp(-36, 36, true);
        buildLamp(0, -36, false);
        buildLamp(0, 36, false);
        buildLamp(-72, -72, true);
        buildLamp(72, -72, true);
        buildLamp(72, 72, true);
        buildLamp(-72, 72, true);
        buildTree();
        buildStringLights();
        buildBackdrop();
        buildSnowfall();
    }

    /* --------------------------------------------------------------- viewmodels */

    const fpDaggers = new THREE.Group();
    const fpPistol = new THREE.Group();
    const fpRifle = new THREE.Group();
    const fpSniper = new THREE.Group();
    let rifleFlash = null;
    let pistolFlash = null;
    let rifleFlashLight = null;
    let sniperFlash = null;
    let sniperFlashLight = null;
    let sniperBolt = null;
    let daggerRight = null;
    let daggerLeft = null;
    let pistolSlide = null;
    let treeStar = null;

    function buildViewmodels() {
        const gunMetal = stdMat({
            map: assets.tex.metal, normal: assets.tex.metalNor, rough: assets.tex.metalRough,
            repeat: [1.5, 1.5], color: 0x454c56, metalness: 0.86, roughness: 0.4, env: 1.45, normalScale: 0.7
        });
        const polymer = stdMat({
            map: assets.tex.metal, normal: assets.tex.metalNor, rough: assets.tex.metalRough,
            repeat: [2, 2], color: 0x23272e, metalness: 0.12, roughness: 0.7, env: 0.85, normalScale: 1.1
        });
        const woodGrip = stdMat({
            map: assets.tex.wood, normal: assets.tex.woodNor, rough: assets.tex.woodRough,
            repeat: [2, 2], color: 0x6b3f2a, roughness: 0.62, env: 0.7, normalScale: 0.8
        });
        const candyRed = stdMat({ color: 0xc11f1f, roughness: 0.42, metalness: 0.08, env: 0.8 });
        const candyWhite = stdMat({ color: 0xf5f1e6, roughness: 0.36, metalness: 0.04, env: 0.8 });
        const bladeSteel = stdMat({ color: 0xc3ccd5, metalness: 0.92, roughness: 0.32, env: 0.8 });
        const gloveMat = stdMat({ color: 0x241b16, roughness: 0.82, metalness: 0.05, env: 0.25 });
        const sleeveMat = stdMat({ color: 0x2a1a1a, roughness: 0.92, metalness: 0, env: 0.2 });
        const furCuffMat = stdMat({ color: 0xeee7d8, roughness: 1.0, env: 0.2 });

        function addGlovedHand(parent, x, y, z, rx, ry, rz, armless) {
            const hand = new THREE.Group();
            const fist = new THREE.Mesh(rbox(0.052, 0.06, 0.088, 0.018, 2), gloveMat);
            hand.add(fist);
            const thumb = new THREE.Mesh(new THREE.CapsuleGeometry(0.013, 0.028, 3, 6), gloveMat);
            thumb.position.set(-0.03, 0.01, 0.016);
            thumb.rotation.z = 0.9;
            hand.add(thumb);
            const cuff = new THREE.Mesh(new THREE.TorusGeometry(0.024, 0.008, 5, 12), furCuffMat);
            cuff.rotation.x = Math.PI / 2;
            cuff.position.z = 0.055;
            hand.add(cuff);
            if (!armless) {
                const arm = new THREE.Mesh(new THREE.CapsuleGeometry(0.027, 0.14, 4, 8), sleeveMat);
                arm.position.set(0, -0.04, 0.1);
                arm.rotation.x = 1.02;
                hand.add(arm);
            }
            hand.traverse(function (o) { if (o.isMesh) { o.castShadow = false; o.receiveShadow = false; } });
            hand.position.set(x, y, z);
            hand.rotation.set(rx || 0, ry || 0, rz || 0);
            parent.add(hand);
        }

        /* --- Candy cane daggers ------------------------------------------------- */
        let candyTexture = null;
        function getCandyTexture() {
            if (candyTexture) return candyTexture;
            candyTexture = makeCanvasTexture(64, 256, function (ctx, w, h) {
                ctx.fillStyle = '#f7f2e7';
                ctx.fillRect(0, 0, w, h);
                ctx.strokeStyle = '#c11f1f';
                ctx.lineWidth = 20;
                for (let y = -h; y < h * 2; y += 54) {
                    ctx.beginPath();
                    ctx.moveTo(-12, y);
                    ctx.lineTo(w + 12, y + 36);
                    ctx.stroke();
                }
            });
            candyTexture.wrapS = THREE.RepeatWrapping;
            candyTexture.wrapT = THREE.RepeatWrapping;
            return candyTexture;
        }

        function makeDagger(side) {
            const g = new THREE.Group();
            const caneMat = stdMat({ map: getCandyTexture(), roughness: 0.3, metalness: 0.06, env: 0.9 });
            const curve = new THREE.CatmullRomCurve3([
                new THREE.Vector3(0, -0.2, 0),
                new THREE.Vector3(0, 0.02, 0),
                new THREE.Vector3(0, 0.24, 0),
                new THREE.Vector3(0.01, 0.4, 0),
                new THREE.Vector3(0.07, 0.49, 0),
                new THREE.Vector3(0.16, 0.5, 0),
                new THREE.Vector3(0.22, 0.43, 0)
            ]);
            const cane = new THREE.Mesh(new THREE.TubeGeometry(curve, 40, 0.019, 8, false), caneMat);
            cane.castShadow = false;
            g.add(cane);
            const tip = new THREE.Mesh(new THREE.ConeGeometry(0.019, 0.1, 8), bladeSteel);
            tip.position.y = -0.25;
            tip.rotation.x = Math.PI;
            g.add(tip);
            const band = new THREE.Mesh(new THREE.TorusGeometry(0.022, 0.006, 5, 12), MAT.gold);
            band.rotation.x = Math.PI / 2;
            band.position.y = -0.17;
            g.add(band);
            addGlovedHand(g, 0, -0.02, 0.02, 0.1, 0, 0, true);
            g.scale.setScalar(0.55);
            g.position.set(side * 0.3, -0.42, -0.9);
            g.rotation.set(0.16, side * -0.4, side * -0.2);
            g.userData.baseZ = -0.9;
            g.userData.baseX = 0.16;
            g.userData.baseRZ = side * -0.2;
            return g;
        }
        daggerRight = makeDagger(1);
        daggerLeft = makeDagger(-1);
        fpDaggers.add(daggerRight, daggerLeft);
        fpDaggers.position.set(0, -0.02, -0.04);
        viewmodelRoot.add(fpDaggers);

        /* --- Christmas tree pistol --------------------------------------------- */
        const body = new THREE.Mesh(rbox(0.055, 0.09, 0.24, 0.015, 2), gunMetal);
        body.position.set(0.235, -0.215, -0.40);
        fpPistol.add(body);
        const slide = new THREE.Mesh(rbox(0.05, 0.042, 0.245, 0.012, 2), bladeSteel);
        slide.position.set(0.235, -0.168, -0.405);
        fpPistol.add(slide);
        pistolSlide = slide;
        const grip = new THREE.Mesh(rbox(0.05, 0.15, 0.075, 0.02, 2), woodGrip);
        grip.position.set(0.235, -0.30, -0.33);
        grip.rotation.x = 0.24;
        fpPistol.add(grip);
        const tree = new THREE.Mesh(new THREE.ConeGeometry(0.045, 0.15, 7), candyRed);
        tree.rotation.x = -Math.PI / 2;
        tree.position.set(0.235, -0.13, -0.55);
        fpPistol.add(tree);
        const star = new THREE.Mesh(new THREE.OctahedronGeometry(0.022, 0), MAT.gold);
        star.position.set(0.235, -0.13, -0.638);
        fpPistol.add(star);
        const pistolMuzzle = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.05, 8), gunMetal);
        pistolMuzzle.rotation.x = Math.PI / 2;
        pistolMuzzle.position.set(0.235, -0.195, -0.545);
        fpPistol.add(pistolMuzzle);
        addGlovedHand(fpPistol, 0.235, -0.3, -0.33, 0.16, 0.06, 0);
        pistolFlash = makeGlowSprite(0xffcf8a, 0.34, 0.0);
        pistolFlash.position.set(0.235, -0.195, -0.60);
        fpPistol.add(pistolFlash);
        fpPistol.scale.setScalar(0.76);
        fpPistol.position.set(0.07, -0.08, -0.38);
        fpPistol.visible = false;
        viewmodelRoot.add(fpPistol);

        /* --- Snowball rifle ---------------------------------------------------- */
        const receiver = new THREE.Mesh(rbox(0.085, 0.11, 0.40, 0.016, 2), gunMetal);
        receiver.position.set(0.24, -0.21, -0.46);
        fpRifle.add(receiver);
        const upper = new THREE.Mesh(rbox(0.078, 0.038, 0.46, 0.01, 2), polymer);
        upper.position.set(0.24, -0.145, -0.47);
        fpRifle.add(upper);
        const rail = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.012, 0.24), gunMetal);
        rail.position.set(0.24, -0.12, -0.50);
        fpRifle.add(rail);
        for (let i = 0; i < 9; i++) {
            const notch = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.018, 0.012), polymer);
            notch.position.set(0.24, -0.112, -0.60 + i * 0.026);
            fpRifle.add(notch);
        }
        const handguard = new THREE.Mesh(rbox(0.072, 0.072, 0.26, 0.012, 2), polymer);
        handguard.position.set(0.24, -0.20, -0.75);
        fpRifle.add(handguard);
        for (let i = 0; i < 4; i++) {
            const slot = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.014, 0.022), gunMetal);
            slot.position.set(0.24, -0.166, -0.68 - i * 0.045);
            fpRifle.add(slot);
        }
        const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.44, 10), bladeSteel);
        barrel.rotation.x = Math.PI / 2;
        barrel.position.set(0.24, -0.19, -0.95);
        fpRifle.add(barrel);
        const brake = new THREE.Mesh(new THREE.CylinderGeometry(0.027, 0.027, 0.09, 10), gunMetal);
        brake.rotation.x = Math.PI / 2;
        brake.position.set(0.24, -0.19, -1.14);
        fpRifle.add(brake);
        const mag = new THREE.Mesh(rbox(0.055, 0.18, 0.10, 0.012, 2), polymer);
        mag.position.set(0.24, -0.31, -0.47);
        mag.rotation.x = 0.12;
        fpRifle.add(mag);
        const rifleGrip = new THREE.Mesh(rbox(0.048, 0.14, 0.07, 0.016, 2), woodGrip);
        rifleGrip.position.set(0.24, -0.31, -0.31);
        rifleGrip.rotation.x = 0.32;
        fpRifle.add(rifleGrip);
        const stock = new THREE.Mesh(rbox(0.07, 0.09, 0.24, 0.014, 2), polymer);
        stock.position.set(0.24, -0.19, -0.18);
        fpRifle.add(stock);
        const cheek = new THREE.Mesh(rbox(0.06, 0.03, 0.16, 0.01, 2), gunMetal);
        cheek.position.set(0.24, -0.125, -0.19);
        fpRifle.add(cheek);
        const sightBase = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.05, 0.09), polymer);
        sightBase.position.set(0.24, -0.085, -0.49);
        fpRifle.add(sightBase);
        const lens = new THREE.Mesh(new THREE.CircleGeometry(0.024, 20), MAT.glass);
        lens.position.set(0.24, -0.075, -0.45);
        fpRifle.add(lens);
        const dot = new THREE.Mesh(new THREE.CircleGeometry(0.004, 8), new THREE.MeshBasicMaterial({ color: 0xff3b30, fog: false }));
        dot.position.set(0.24, -0.075, -0.449);
        fpRifle.add(dot);
        const triggerGuard = new THREE.Mesh(new THREE.TorusGeometry(0.03, 0.006, 5, 12, Math.PI), gunMetal);
        triggerGuard.position.set(0.24, -0.245, -0.35);
        triggerGuard.rotation.set(Math.PI / 2, 0, 0);
        fpRifle.add(triggerGuard);
        addGlovedHand(fpRifle, 0.235, -0.245, -0.72, 0.12, -0.2, 0);
        addGlovedHand(fpRifle, 0.245, -0.3, -0.3, 0.18, 0.1, 0);

        rifleFlash = makeGlowSprite(0xffd08a, 0.55, 0.0);
        rifleFlash.position.set(0.24, -0.19, -1.22);
        fpRifle.add(rifleFlash);
        rifleFlashLight = new THREE.PointLight(0xffb168, 0, 6, 1.7);
        rifleFlashLight.position.set(0.24, -0.19, -1.22);
        fpRifle.add(rifleFlashLight);

        fpRifle.scale.setScalar(0.62);
        fpRifle.position.set(0.13, -0.14, -0.55);
        fpRifle.visible = false;
        viewmodelRoot.add(fpRifle);

        /* --- Candy Cane Longshot (sniper) -------------------------------------- */
        const candyBarrelMat = stdMat({ map: getCandyTexture(), roughness: 0.3, metalness: 0.08, env: 0.9 });
        const longReceiver = new THREE.Mesh(rbox(0.075, 0.1, 0.62, 0.014, 2), gunMetal);
        longReceiver.position.set(0.22, -0.2, -0.5);
        fpSniper.add(longReceiver);
        const longBarrel = new THREE.Mesh(new THREE.CylinderGeometry(0.021, 0.024, 0.98, 12), candyBarrelMat);
        longBarrel.rotation.x = Math.PI / 2;
        longBarrel.position.set(0.22, -0.19, -1.26);
        fpSniper.add(longBarrel);
        const longBrake = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.036, 0.11, 10), gunMetal);
        longBrake.rotation.x = Math.PI / 2;
        longBrake.position.set(0.22, -0.19, -1.78);
        fpSniper.add(longBrake);
        const longStock = new THREE.Mesh(rbox(0.065, 0.1, 0.3, 0.014, 2), woodGrip);
        longStock.position.set(0.22, -0.21, -0.13);
        fpSniper.add(longStock);
        const longCheek = new THREE.Mesh(rbox(0.06, 0.035, 0.2, 0.01, 2), MAT.gold);
        longCheek.position.set(0.22, -0.155, -0.14);
        fpSniper.add(longCheek);
        const scopeTube = new THREE.Mesh(new THREE.CylinderGeometry(0.043, 0.043, 0.44, 12), polymer);
        scopeTube.rotation.x = Math.PI / 2;
        scopeTube.position.set(0.22, -0.105, -0.56);
        fpSniper.add(scopeTube);
        [-1, 1].forEach(function (s) {
            const bell = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.043, 0.09, 12), gunMetal);
            bell.rotation.x = Math.PI / 2;
            bell.position.set(0.22, -0.105, -0.56 + s * 0.23);
            fpSniper.add(bell);
        });
        const scopeLens = new THREE.Mesh(new THREE.CircleGeometry(0.045, 20), MAT.glass);
        scopeLens.position.set(0.22, -0.105, -0.335);
        fpSniper.add(scopeLens);
        const scopeGlint = new THREE.Mesh(new THREE.CircleGeometry(0.009, 8), new THREE.MeshBasicMaterial({ color: 0x9fe6ff, fog: false }));
        scopeGlint.position.set(0.22, -0.105, -0.334);
        fpSniper.add(scopeGlint);
        const longMag = new THREE.Mesh(rbox(0.05, 0.16, 0.13, 0.012, 2), polymer);
        longMag.position.set(0.22, -0.3, -0.45);
        longMag.rotation.x = 0.1;
        fpSniper.add(longMag);
        const bolt = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.12, 8), MAT.gold);
        bolt.rotation.z = Math.PI / 2;
        bolt.position.set(0.285, -0.17, -0.42);
        fpSniper.add(bolt);
        sniperBolt = bolt;
        const longGrip = new THREE.Mesh(rbox(0.045, 0.13, 0.07, 0.014, 2), woodGrip);
        longGrip.position.set(0.22, -0.31, -0.3);
        longGrip.rotation.x = 0.3;
        fpSniper.add(longGrip);
        const longGuard = new THREE.Mesh(new THREE.TorusGeometry(0.03, 0.005, 5, 12, Math.PI), gunMetal);
        longGuard.position.set(0.22, -0.245, -0.34);
        longGuard.rotation.set(Math.PI / 2, 0, 0);
        fpSniper.add(longGuard);
        const bipod = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.24, 6), gunMetal);
        bipod.position.set(0.22, -0.3, -1.35);
        bipod.rotation.x = 0.5;
        fpSniper.add(bipod);
        [-1, 1].forEach(function (s) {
            const leaf = new THREE.Mesh(new THREE.ConeGeometry(0.035, 0.13, 5), MAT.pine);
            leaf.position.set(0.22 + s * 0.05, -0.12, -0.1);
            leaf.rotation.z = s * 0.7;
            fpSniper.add(leaf);
        });
        addGlovedHand(fpSniper, 0.215, -0.25, -0.78, 0.12, -0.18, 0);
        addGlovedHand(fpSniper, 0.225, -0.3, -0.29, 0.18, 0.1, 0);
        sniperFlash = makeGlowSprite(0xffe6b8, 0.7, 0.0);
        sniperFlash.position.set(0.22, -0.19, -1.86);
        fpSniper.add(sniperFlash);
        sniperFlashLight = new THREE.PointLight(0xffc98a, 0, 8, 1.6);
        sniperFlashLight.position.set(0.22, -0.19, -1.86);
        fpSniper.add(sniperFlashLight);
        fpSniper.scale.setScalar(0.6);
        fpSniper.position.set(0.12, -0.14, -0.55);
        fpSniper.visible = false;
        viewmodelRoot.add(fpSniper);

        [fpDaggers, fpPistol, fpRifle, fpSniper].forEach(function (group) {
            group.traverse(function (o) { if (o.isMesh) { o.castShadow = false; o.receiveShadow = false; } });
        });
    }

    /* ------------------------------------------------------------------- rival */

    function buildRival() {
        rivalGroup = new THREE.Group();
        rivalGroup.position.set(rival.x, 0, rival.z);
        scene.add(rivalGroup);

        if (assets.soldier) {
            const gltf = assets.soldier;
            const model = gltf.scene;
            const box = new THREE.Box3().setFromObject(model);
            const h = box.max.y - box.min.y || 1.8;
            const scale = 1.92 / h;
            model.scale.setScalar(scale);
            model.position.y = -box.min.y * scale;
            model.traverse(function (o) {
                if (o.isMesh) {
                    o.castShadow = true;
                    o.receiveShadow = true;
                    o.frustumCulled = false;
                    if (o.material) {
                        o.material.envMapIntensity = 0.85;
                        if (o.material.metalness !== undefined) o.material.metalness = Math.max(0.1, o.material.metalness);
                        if (o.material.roughness !== undefined) o.material.roughness = Math.min(0.95, o.material.roughness + 0.05);
                    }
                }
            });
            rivalGroup.add(model);
            rivalModel = model;
            addFestiveRival(model, scale);

            rivalMixer = new THREE.AnimationMixer(model);
            gltf.animations.forEach(function (clip) {
                rivalActions[clip.name] = rivalMixer.clipAction(clip);
            });
            if (rivalActions.Idle) {
                rivalActions.Idle.play();
            }
            if (rivalActions.Run) {
                rivalActions.Run.enabled = true;
                rivalActions.Run.setEffectiveWeight(0);
                rivalActions.Run.play();
            }
            if (rivalActions.Walk) {
                rivalActions.Walk.enabled = true;
                rivalActions.Walk.setEffectiveWeight(0);
                rivalActions.Walk.play();
            }

            // Cold rim marker so the rival reads against snow at distance.
            const marker = new THREE.Mesh(
                new THREE.OctahedronGeometry(0.09, 0),
                new THREE.MeshBasicMaterial({ color: 0xff4b3a, fog: false })
            );
            marker.position.y = 2.12;
            marker.name = 'rivalMarker';
            rivalGroup.add(marker);
        } else {
            // Fallback silhouette if the character file is missing.
            const coatMat = stdMat({ color: 0x3a3f47, roughness: 0.9 });
            const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.34, 0.85, 4, 10), coatMat);
            torso.position.y = 1.15;
            torso.castShadow = true;
            rivalGroup.add(torso);
            const head = new THREE.Mesh(new THREE.SphereGeometry(0.20, 12, 10), stdMat({ color: 0x1c2128, roughness: 0.7 }));
            head.position.y = 1.86;
            head.castShadow = true;
            rivalGroup.add(head);
            const visor = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.06, 0.04), new THREE.MeshBasicMaterial({ color: 0xff4b3a, fog: false }));
            visor.position.set(0, 1.88, -0.19);
            rivalGroup.add(visor);
        }
    }

    function addFestiveRival(model, scale) {
        let headBone = null;
        let neckBone = null;
        model.traverse(function (o) {
            if (!o.isBone) return;
            const n = o.name.toLowerCase();
            if (!headBone && n.indexOf('head') !== -1) headBone = o;
            if (!neckBone && n.indexOf('neck') !== -1) neckBone = o;
        });

        const boneScale = new THREE.Vector3();
        const anchor = headBone || neckBone;
        if (anchor) anchor.getWorldScale(boneScale);
        const inv = 1 / Math.max(0.0001, boneScale.x || scale);
        const red = stdMat({ color: 0xb32626, roughness: 0.86, env: 0.3 });
        const fur = stdMat({ color: 0xf3f0e8, roughness: 0.96, env: 0.2 });
        const green = stdMat({ color: 0x1f5a3c, roughness: 0.9, env: 0.25 });
        const wool = stdMat({ color: 0x191d21, roughness: 0.96, env: 0.12 });
        const goggleGlass = new THREE.MeshStandardMaterial({ color: 0x0a1117, metalness: 0.65, roughness: 0.08, envMapIntensity: 1.4 });

        if (headBone) {
            // The Mixamo head is a bare white shell. Cover it with a wool balaclava
            // and snow goggles, so the rival reads as a winter operator.
            const mask = new THREE.Mesh(new THREE.SphereGeometry(0.19, 16, 12), wool);
            mask.scale.setScalar(inv);
            mask.position.set(0, 0.165 * inv, 0);
            mask.castShadow = true;
            headBone.add(mask);

            const goggles = new THREE.Mesh(rbox(0.245, 0.078, 0.06, 0.022, 2), goggleGlass);
            goggles.scale.setScalar(inv);
            goggles.position.set(0, 0.185 * inv, -0.135 * inv);
            goggles.castShadow = true;
            headBone.add(goggles);
            const strap = new THREE.Mesh(new THREE.TorusGeometry(0.168, 0.014, 5, 20), wool);
            strap.rotation.x = Math.PI / 2;
            strap.rotation.z = 0.08;
            strap.scale.setScalar(inv);
            strap.position.set(0, 0.185 * inv, 0);
            headBone.add(strap);

            const hat = new THREE.Group();
            const cone = new THREE.Mesh(new THREE.ConeGeometry(0.205, 0.5, 12, 1, true), red);
            cone.position.set(0.045, 0.27, 0);
            cone.rotation.z = 0.32;
            hat.add(cone);
            const brim = new THREE.Mesh(new THREE.TorusGeometry(0.198, 0.045, 6, 20), fur);
            brim.rotation.x = Math.PI / 2;
            brim.position.y = 0.075;
            hat.add(brim);
            const pom = new THREE.Mesh(new THREE.SphereGeometry(0.062, 8, 6), fur);
            pom.position.set(0.26, 0.49, 0);
            hat.add(pom);
            hat.traverse(function (o) { if (o.isMesh) o.castShadow = true; });
            hat.scale.setScalar(inv);
            hat.position.set(0, 0.19 * inv, -0.015 * inv);
            hat.rotation.x = -0.1;
            headBone.add(hat);
        }
        if (neckBone) {
            const scarf = new THREE.Group();
            const ring = new THREE.Mesh(new THREE.TorusGeometry(0.225, 0.055, 8, 22), red);
            ring.rotation.x = Math.PI / 2;
            scarf.add(ring);
            const stripe = new THREE.Mesh(new THREE.TorusGeometry(0.228, 0.016, 6, 22), fur);
            stripe.rotation.x = Math.PI / 2;
            stripe.position.y = 0.02;
            scarf.add(stripe);
            const tail = new THREE.Mesh(rbox(0.12, 0.4, 0.04, 0.012, 1), green);
            tail.position.set(0.13, -0.23, -0.16);
            tail.rotation.z = 0.18;
            scarf.add(tail);
            scarf.traverse(function (o) { if (o.isMesh) o.castShadow = true; });
            scarf.scale.setScalar(inv);
            scarf.position.y = 0.045 * inv;
            neckBone.add(scarf);
        }
    }

    let rivalAnimClock = 0;
    function updateRivalAnimation(dt) {
        if (!rivalMixer) return;
        rivalAnimClock += dt;
        const speed = rival.moveSpeed || 0;
        const idle = rivalActions.Idle;
        const walk = rivalActions.Walk;
        const run = rivalActions.Run;
        const targetRun = clamp((speed - 0.4) / 6, 0, 1);
        const targetWalk = clamp(speed / 3, 0, 1) * (1 - targetRun);
        if (idle) idle.setEffectiveWeight(clamp(1 - targetWalk - targetRun, 0, 1));
        if (walk) walk.setEffectiveWeight(targetWalk);
        if (run) run.setEffectiveWeight(targetRun);
        if (walk) walk.timeScale = clamp(speed / 1.6, 0.4, 1.6);
        if (run) run.timeScale = clamp(speed / 6, 0.6, 1.6);
        rivalMixer.update(dt);
    }

    /* ------------------------------------------------------------------ audio */

    let audioCtx = null;
    let masterGain = null;
    let noiseBuffer = null;
    let audioStarted = false;

    function initAudio() {
        if (audioCtx) {
            if (audioCtx.state === 'suspended') audioCtx.resume();
            return;
        }
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return;
        try {
            audioCtx = new AC();
        } catch (e) {
            return;
        }
        masterGain = audioCtx.createGain();
        masterGain.gain.value = settings.muted ? 0 : 0.55;
        masterGain.connect(audioCtx.destination);

        const len = Math.floor(audioCtx.sampleRate * 1.4);
        noiseBuffer = audioCtx.createBuffer(1, len, audioCtx.sampleRate);
        const data = noiseBuffer.getChannelData(0);
        for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;

        // Arctic wind bed.
        const wind = audioCtx.createBufferSource();
        wind.buffer = noiseBuffer;
        wind.loop = true;
        const windFilter = audioCtx.createBiquadFilter();
        windFilter.type = 'bandpass';
        windFilter.frequency.value = 520;
        windFilter.Q.value = 0.55;
        const windGain = audioCtx.createGain();
        windGain.gain.value = 0.018;
        wind.connect(windFilter);
        windFilter.connect(windGain);
        windGain.connect(masterGain);
        wind.start();

        const lfo = audioCtx.createOscillator();
        lfo.frequency.value = 0.06;
        const lfoGain = audioCtx.createGain();
        lfoGain.gain.value = 0.009;
        lfo.connect(lfoGain);
        lfoGain.connect(windGain.gain);
        lfo.start();

        audioStarted = true;
    }

    function setAudioMuted(muted) {
        settings.muted = muted;
        if (masterGain) masterGain.gain.setTargetAtTime(muted ? 0 : 0.55, audioCtx.currentTime, 0.05);
    }

    function noiseHit(delay, dur, type, f0, f1, gain, q) {
        if (!audioCtx) return;
        const t = audioCtx.currentTime + (delay || 0);
        const src = audioCtx.createBufferSource();
        src.buffer = noiseBuffer;
        const filter = audioCtx.createBiquadFilter();
        filter.type = type;
        filter.frequency.setValueAtTime(Math.max(30, f0), t);
        filter.frequency.exponentialRampToValueAtTime(Math.max(30, f1), t + dur);
        filter.Q.value = q === undefined ? 0.7 : q;
        const amp = audioCtx.createGain();
        amp.gain.setValueAtTime(0.0001, t);
        amp.gain.exponentialRampToValueAtTime(Math.max(0.0002, gain), t + 0.006);
        amp.gain.exponentialRampToValueAtTime(0.0001, t + dur);
        src.connect(filter);
        filter.connect(amp);
        amp.connect(masterGain);
        src.start(t);
        src.stop(t + dur + 0.03);
    }

    function toneHit(delay, freq, endFreq, dur, gain, type) {
        if (!audioCtx) return;
        const t = audioCtx.currentTime + (delay || 0);
        const osc = audioCtx.createOscillator();
        osc.type = type || 'sine';
        osc.frequency.setValueAtTime(freq, t);
        osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), t + dur);
        const amp = audioCtx.createGain();
        amp.gain.setValueAtTime(0.0001, t);
        amp.gain.exponentialRampToValueAtTime(Math.max(0.0002, gain), t + 0.012);
        amp.gain.exponentialRampToValueAtTime(0.0001, t + dur);
        osc.connect(amp);
        amp.connect(masterGain);
        osc.start(t);
        osc.stop(t + dur + 0.03);
    }

    let lastStepAt = 0;
    function sfx(kind, dist) {
        if (!audioCtx || settings.muted) return;
        const d = dist || 0;
        const att = 1 / (1 + d * 0.045);
        if (kind === 'step') {
            const now = performance.now();
            if (now - lastStepAt < 260) return;
            lastStepAt = now;
            noiseHit(0, 0.075, 'highpass', 900, 2400, 0.05 * Math.max(0.25, att), 0.5);
        } else if (kind === 'rifle') {
            noiseHit(0, 0.085, 'bandpass', 2800, 900, 0.30 * att, 0.6);
            toneHit(0, 130, 55, 0.09, 0.20 * att, 'triangle');
        } else if (kind === 'pistol') {
            noiseHit(0, 0.15, 'lowpass', 4600, 420, 0.36 * att, 0.7);
            toneHit(0, 170, 60, 0.12, 0.26 * att, 'triangle');
        } else if (kind === 'dagger') {
            noiseHit(0, 0.11, 'highpass', 1800, 5200, 0.16 * att, 0.9);
            toneHit(0.02, 700, 1500, 0.10, 0.05 * att, 'sine');
        } else if (kind === 'rudolph') {
            toneHit(0, 62, 28, 0.65, 0.55 * Math.max(0.35, att), 'sine');
            noiseHit(0, 0.55, 'lowpass', 900, 90, 0.35 * Math.max(0.35, att), 0.5);
        } else if (kind === 'hit') {
            noiseHit(0, 0.05, 'highpass', 1200, 3200, 0.11, 0.6);
            toneHit(0, 230, 120, 0.08, 0.16, 'triangle');
        } else if (kind === 'ko') {
            toneHit(0, 420, 180, 0.24, 0.18, 'sine');
            toneHit(0.06, 210, 90, 0.36, 0.16, 'sine');
        } else if (kind === 'pickup') {
            toneHit(0, 880, 880, 0.12, 0.13, 'sine');
            toneHit(0.09, 1320, 1320, 0.22, 0.10, 'sine');
        } else if (kind === 'spell') {
            noiseHit(0, 0.42, 'bandpass', 420, 3200, 0.24, 0.8);
            toneHit(0, 280, 900, 0.28, 0.08, 'sine');
        } else if (kind === 'grenade_throw') {
            noiseHit(0, 0.24, 'bandpass', 1100, 260, 0.16 * Math.max(0.4, att), 1.1);
            toneHit(0.03, 420, 200, 0.18, 0.06 * Math.max(0.4, att), 'sine');
        } else if (kind === 'grenade_bounce') {
            noiseHit(0, 0.055, 'highpass', 1500, 3200, 0.08 * att, 0.7);
        } else if (kind === 'grenade_boom') {
            const blast = Math.max(0.3, att);
            noiseHit(0, 0.62, 'lowpass', 1700, 55, 0.48 * blast, 0.6);
            toneHit(0, 76, 24, 0.58, 0.5 * blast, 'sine');
            noiseHit(0.02, 0.4, 'highpass', 2200, 5200, 0.15 * blast, 0.8);
            toneHit(0.05, 1500, 3100, 0.24, 0.04 * blast, 'sine');
        } else if (kind === 'sniper') {
            noiseHit(0, 0.3, 'lowpass', 5600, 260, 0.5 * Math.max(0.25, att), 0.5);
            toneHit(0, 92, 30, 0.34, 0.42 * Math.max(0.25, att), 'sine');
            toneHit(0.06, 1800, 700, 0.12, 0.05 * Math.max(0.25, att), 'sine');
        } else if (kind === 'reload') {
            noiseHit(0, 0.045, 'highpass', 1300, 2800, 0.09, 0.7);
            toneHit(0.07, 520, 430, 0.05, 0.05, 'square');
        } else if (kind === 'slide') {
            noiseHit(0, 0.28, 'bandpass', 620, 1700, 0.15, 1.1);
        }
    }

    /* -------------------------------------------------------------------- FX */

    function spawnBurst(x, y, z, hex, count, opts) {
        const o = opts || {};
        const n = count || 10;
        const positions = new Float32Array(n * 3);
        const velocities = new Float32Array(n * 3);
        const speed = o.speed === undefined ? 5 : o.speed;
        for (let i = 0; i < n; i++) {
            positions[i * 3] = x;
            positions[i * 3 + 1] = y;
            positions[i * 3 + 2] = z;
            velocities[i * 3] = (Math.random() - 0.5) * speed;
            velocities[i * 3 + 1] = (Math.random() * 0.8 + 0.2) * speed * 0.8;
            velocities[i * 3 + 2] = (Math.random() - 0.5) * speed;
        }
        const geo = new THREE.BufferGeometry();
        geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
        const mat = new THREE.PointsMaterial({
            color: hex,
            size: o.size === undefined ? 0.13 : o.size,
            map: getSoftSprite(),
            transparent: true,
            opacity: o.opacity === undefined ? 0.9 : o.opacity,
            depthWrite: false,
            sizeAttenuation: true,
            blending: o.additive ? THREE.AdditiveBlending : THREE.NormalBlending
        });
        const points = new THREE.Points(geo, mat);
        points.frustumCulled = false;
        scene.add(points);
        burstParticles.push({
            points: points,
            vel: velocities,
            ttl: o.life === undefined ? 0.8 : o.life,
            life: o.life === undefined ? 0.8 : o.life,
            gravity: o.gravity === undefined ? 9 : o.gravity,
            drag: o.drag === undefined ? 0.94 : o.drag,
            baseOpacity: mat.opacity
        });
    }

    function updateBursts(dt) {
        for (let i = burstParticles.length - 1; i >= 0; i--) {
            const p = burstParticles[i];
            p.ttl -= dt;
            const arr = p.points.geometry.attributes.position.array;
            for (let v = 0; v < arr.length; v += 3) {
                arr[v] += p.vel[v] * dt;
                arr[v + 1] += p.vel[v + 1] * dt;
                arr[v + 2] += p.vel[v + 2] * dt;
                p.vel[v] *= p.drag;
                p.vel[v + 2] *= p.drag;
                p.vel[v + 1] = p.vel[v + 1] * p.drag - p.gravity * dt;
            }
            p.points.geometry.attributes.position.needsUpdate = true;
            p.points.material.opacity = Math.max(0, p.ttl / p.life) * p.baseOpacity;
            if (p.ttl <= 0) {
                scene.remove(p.points);
                p.points.geometry.dispose();
                p.points.material.dispose();
                burstParticles.splice(i, 1);
            }
        }
    }

    let flashTime = 0;
    function fireMuzzleFlash(which) {
        flashTime = 0.12;
        if (which === 'sniper' && sniperFlash) {
            sniperFlash.material.opacity = 1.0;
            sniperFlash.scale.set(0.9 + Math.random() * 0.6, 0.9 + Math.random() * 0.6, 1);
            if (sniperFlashLight) sniperFlashLight.intensity = 4.2;
            if (sniperBolt) sniperBolt.position.z = -0.52;
        } else if (which === 'rifle' && rifleFlash) {
            rifleFlash.material.opacity = 0.95;
            rifleFlash.scale.set(0.7 + Math.random() * 0.5, 0.7 + Math.random() * 0.5, 1);
            if (rifleFlashLight) rifleFlashLight.intensity = 2.4;
        } else if (pistolFlash) {
            pistolFlash.material.opacity = 0.9;
            pistolFlash.scale.set(0.7 + Math.random() * 0.4, 0.7 + Math.random() * 0.4, 1);
        }
    }

    function updateMuzzleFx(dt) {
        if (flashTime > 0) {
            flashTime -= dt;
            if (flashTime <= 0) {
                if (rifleFlash) rifleFlash.material.opacity = 0;
                if (pistolFlash) pistolFlash.material.opacity = 0;
                if (rifleFlashLight) rifleFlashLight.intensity = 0;
                if (sniperFlash) sniperFlash.material.opacity = 0;
                if (sniperFlashLight) sniperFlashLight.intensity = 0;
                if (sniperBolt) sniperBolt.position.z = -0.42;
            }
        }
    }

    /* ------------------------------------------------------------- interactive props */

    let rudolphMats = null;
    function getRudolphMats() {
        if (rudolphMats) return rudolphMats;
        rudolphMats = {
            fur: stdMat({ color: 0x5a3b25, roughness: 0.92, env: 0.25 }),
            dark: stdMat({ color: 0x2f2015, roughness: 0.9, env: 0.2 }),
            nose: new THREE.MeshStandardMaterial({ color: 0xff2b1f, emissive: 0xff2b1f, emissiveIntensity: 3.5, roughness: 0.35 })
        };
        return rudolphMats;
    }

    function spawnChargingRudolph(x, z, vx, vz, fromLocal) {
        const mats = getRudolphMats();
        const g = new THREE.Group();
        const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.17, 0.5, 4, 8), mats.fur);
        body.rotation.x = Math.PI / 2;
        body.position.y = 0.55;
        body.castShadow = true;
        g.add(body);
        const head = new THREE.Mesh(new THREE.SphereGeometry(0.18, 10, 8), mats.fur);
        head.position.set(0, 0.62, 0.42);
        head.castShadow = true;
        g.add(head);
        const nose = new THREE.Mesh(new THREE.SphereGeometry(0.065, 8, 6), mats.nose);
        nose.position.set(0, 0.62, 0.6);
        g.add(nose);
        const glow = makeGlowSprite(0xff3a24, 0.3, 0.7);
        glow.position.set(0, 0.62, 0.62);
        g.add(glow);
        [-1, 1].forEach(function (s) {
            const antler = new THREE.Mesh(new THREE.ConeGeometry(0.035, 0.28, 5), mats.dark);
            antler.position.set(s * 0.1, 0.82, 0.36);
            antler.rotation.z = s * -0.32;
            g.add(antler);
        });
        [-1, 1].forEach(function (sx) {
            [-1, 1].forEach(function (sz) {
                const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.035, 0.5, 6), mats.dark);
                leg.position.set(sx * 0.13, 0.25, sz * 0.25);
                leg.castShadow = true;
                g.add(leg);
            });
        });
        g.position.set(x, 0, z);
        g.rotation.y = Math.atan2(vx, vz);
        scene.add(g);
        activeRudolphs.push({ mesh: g, x: x, z: z, vx: vx, vz: vz, fromLocal: fromLocal, ttl: 2.6 });
    }

    function spawnPickup() {
        if (activePickups.length >= 3) return;
        const kinds = ['rudolph_bomb', 'eggnog_speed', 'gingerbread_heal'];
        const kind = kinds[Math.floor(Math.random() * kinds.length)];
        let x = 0, z = 0;
        for (let tries = 0; tries < 8; tries++) {
            const angle = Math.random() * Math.PI * 2;
            const dist = 8 + Math.random() * 68;
            x = Math.cos(angle) * dist;
            z = Math.sin(angle) * dist;
            let clear = true;
            for (let c = 0; c < colliders.length; c++) {
                if (Math.hypot(x - colliders[c].x, z - colliders[c].z) < colliders[c].r + 2) { clear = false; break; }
            }
            if (clear) break;
        }

        const colorHex = kind === 'rudolph_bomb' ? 0xc62828 : (kind === 'eggnog_speed' ? 0xd9a12b : 0x2f8a4e);
        const g = new THREE.Group();
        const boxMat = stdMat({ color: colorHex, roughness: 0.42, metalness: 0.22, env: 0.9 });
                    const box = new THREE.Mesh(rbox(0.46, 0.46, 0.46, 0.035, 2), boxMat);
            box.castShadow = true;
            g.add(box);
            const ribbon = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.15, 0.5), MAT.gold);
            g.add(ribbon);
            const ring = new THREE.Mesh(new THREE.TorusGeometry(0.5, 0.016, 6, 30), new THREE.MeshBasicMaterial({ color: 0xffd27a, transparent: true, opacity: 0.45, fog: false }));
            ring.rotation.x = Math.PI / 2;
            g.add(ring);
            const glow = makeGlowSprite(colorHex, 0.6, 0.26);
            g.add(glow);
            g.position.set(x, 0.8, z);
        scene.add(g);

        activePickups.push({ kind: kind, x: x, z: z, mesh: g, ring: ring, spin: 0 });
    }

    /* --------------------------------------------------------------- damage flow */

    function inflictLocalDamage(amt) {
        if (matchOver) return;
        player.hp = Math.max(0, player.hp - amt);
        sfx('hit', 0);
        flashScreen('rgba(200, 30, 24, 0.30)');
        refreshHud();
        playerDeathFx = 0.25;
        cameraShake = Math.max(cameraShake, 0.32);
        if (!soloBot) sendPeerMsg({ type: 'hit', hp: player.hp });

        if (player.hp <= 0) {
            rival.score++;
            refreshHud();
            showCallout('YOU WERE KO\'D! RESPAWNING…', 1800);
            sfx('ko', 0);
            if (!soloBot) sendPeerMsg({ type: 'ko' });
            if (!evaluateMatchEnd()) {
                player.hp = 100;
                player.x = isRoomHost ? -28 : 28;
                player.z = (Math.random() - 0.5) * 26;
                player.y = 1.8;
                player.vy = 0;
                player.grenades = GRENADE.max;
                player.grenadeCd = 0;
                updateGrenadeHud();
                refreshHud();
                if (!soloBot) sendPeerMsg({ type: 'hit', hp: player.hp });
            }
        }
    }

    function inflictRivalDamage(amt) {
        if (matchOver) return;
        rival.hp = Math.max(0, rival.hp - amt);
        sfx('hit', 0);
        refreshHud();

        if (rival.hp <= 0) {
            player.score++;
            sfx('ko', 0);
            showCallout('RIVAL DOWN! +1', 1800);
            spawnBurst(rival.x, 1.4, rival.z, 0xffffff, 26, { speed: 7, size: 0.16, life: 1.0 });
            spawnBurst(rival.x, 1.4, rival.z, 0x8fb6d6, 18, { speed: 5, size: 0.12, life: 0.8 });
            refreshHud();
            if (!evaluateMatchEnd()) {
                rival.hp = 100;
                rival.x = 28;
                rival.z = (Math.random() - 0.5) * 26;
                rival.targetX = rival.x;
                rival.targetZ = rival.z;
                refreshHud();
            }
        }
    }

    /* -------------------------------------------------------------------- UI */

    let touchUiEnabled = false;
    function detectTouchDevice() {
        if (window.matchMedia && window.matchMedia('(pointer: coarse)').matches) return true;
        return ('ontouchstart' in window) && window.innerWidth <= 900;
    }

    function evaluateInputMode() {
        touchUiEnabled = settings.override === 'auto' ? detectTouchDevice() : (settings.override === 'touch');
        if ($('inputModeBadge')) $('inputModeBadge').innerText = touchUiEnabled ? 'MOBILE TOUCH' : 'DESKTOP FPS';
        if ($('inputOverrideLabel')) $('inputOverrideLabel').innerText = settings.override.toUpperCase();
        if (matchActive && !matchOver) {
            $('mobileHud').classList.toggle('hidden', !touchUiEnabled);
            if (!touchUiEnabled && !document.pointerLockElement) $('lockOverlay').classList.remove('hidden');
        } else {
            $('mobileHud').classList.add('hidden');
        }
    }

    function cycleInputOverride() {
        settings.override = settings.override === 'auto' ? 'touch' : (settings.override === 'touch' ? 'desktop' : 'auto');
        applyAllSettings();
        evaluateInputMode();
    }

    function openSettingsModal() {
        initAudio();
        settingsOpen = true;
        if (document.pointerLockElement) {
            try { document.exitPointerLock(); } catch (e) { /* ignore */ }
        }
        const leave = $('returnLobbyBtn');
        if (leave) leave.classList.toggle('hidden', !matchActive);
        $('settingsModal').classList.remove('hidden');
        updateSettingsUI();
    }

    function closeSettingsModal() {
        settingsOpen = false;
        $('settingsModal').classList.add('hidden');
        if (matchActive && !matchOver && !touchUiEnabled) requestAimLock();
    }

    function returnToLobby() {
        matchActive = false;
        matchOver = false;
        triggerHeld = false;
        settingsOpen = false;
        menuPaused = false;
        player.vy = 0;
        if (activeConn) {
            try { activeConn.send({ type: 'leave' }); } catch (e) { /* ignore */ }
            try { activeConn.close(); } catch (e) { /* ignore */ }
            activeConn = null;
        }
        if (peerInstance) {
            try { peerInstance.destroy(); } catch (e) { /* ignore */ }
            peerInstance = null;
        }
        if (document.pointerLockElement) {
            try { document.exitPointerLock(); } catch (e) { /* ignore */ }
        }
        $('settingsModal').classList.add('hidden');
        $('endScreen').classList.add('hidden');
        $('hud').classList.add('hidden');
        $('mobileHud').classList.add('hidden');
        $('crosshair').classList.add('hidden');
        $('lockOverlay').classList.add('hidden');
        $('lobbyScreen').classList.remove('hidden');
        viewmodelRoot.visible = false;
        if (rivalGroup) rivalGroup.visible = true;
        backToMainLobby();
        camera.fov = 52;
        camera.updateProjectionMatrix();
    }

    function chooseMode(mode) {
        activeGameMode = mode;
        ['1v1', 'mages', 'chaos'].forEach(function (m) {
            const card = $('modeCard_' + m);
            if (!card) return;
            const selected = (m === mode);
            card.classList.toggle('is-on', selected);
        });
    }

    function openJoinPanel() {
        $('lobbyMainActions').classList.add('hidden');
        $('lobbyJoinPanel').classList.remove('hidden');
        $('joinCodeInput').focus();
    }

    function backToMainLobby() {
        $('lobbyHostPanel').classList.add('hidden');
        $('lobbyJoinPanel').classList.add('hidden');
        $('lobbyMainActions').classList.remove('hidden');
    }

    function generateRoomCode() {
        const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
        let code = '';
        for (let i = 0; i < 5; i++) code += chars[Math.floor(Math.random() * chars.length)];
        return code;
    }

    function copyCode() {
        const done = function () {
            $('copyMsg').innerText = 'COPIED ' + activeRoomCode;
            setTimeout(function () { if ($('copyMsg')) $('copyMsg').innerText = ''; }, 2400);
        };
        if (navigator.clipboard && navigator.clipboard.writeText) {
            navigator.clipboard.writeText(activeRoomCode).then(done, done);
        } else {
            const el = document.createElement('textarea');
            el.value = activeRoomCode;
            document.body.appendChild(el);
            el.select();
            try { document.execCommand('copy'); } catch (e) { /* ignore */ }
            document.body.removeChild(el);
            done();
        }
    }

    function beginMatch(labelText) {
        matchActive = true;
        matchOver = false;
        settingsOpen = false;
        triggerHeld = false;

        player.hp = 100;
        player.score = 0;
        player.x = isRoomHost ? -28 : 28;
        player.z = 0;
        player.y = 1.8;
        player.vy = 0;
        player.yaw = isRoomHost ? -Math.PI / 2 : Math.PI / 2;
        player.pitch = 0;
        player.hasRudolphBomb = activeGameMode === 'chaos';
        player.speedTimer = 0;
        player.spellCd = 0;
        player.grenades = GRENADE.max;
        player.grenadeCd = 0;
        player.stepSide = 1;
        player.ammo = MAG_SIZES.slice();
        player.reloading = false;
        player.slideTimer = 0;
        player.slideCd = 0;
        player.wallJumpTimer = 0;
        player.wallCd = 0;
        player.heldProp = null;
        dynamicProps.forEach(function (p) {
            p.held = false; p.x = p.homeX; p.z = p.homeZ; p.y = p.size;
            p.vx = 0; p.vy = 0; p.vz = 0;
            p.mesh.position.set(p.x, p.y, p.z);
        });
        for (let gi = 0; gi < activeGrenades.length; gi++) scene.remove(activeGrenades[gi].mesh);
        activeGrenades.length = 0;
        updateGrenadeHud();
        player.aimBlend = 0;
        player.recoilOffset = 0;
        player.swingProgress = 0;
        player.bobClock = 0;
        setGrabHint('');
        document.body.classList.remove('scoped');
        const scopeReset = $('scopeOverlay');
        if (scopeReset) scopeReset.classList.remove('on');

        rival.hp = 100;
        rival.score = 0;
        rival.x = isRoomHost ? 28 : -28;
        rival.z = 0;
        rival.targetX = rival.x;
        rival.targetZ = rival.z;
        rival.moveSpeed = 0;
        rival.grenadeCd = 6.5 + Math.random() * 3;

        equipWeapon(0);
        refreshHud();

        const isMage = activeGameMode === 'mages';
        $('mageTag').classList.toggle('hidden', !isMage);
        $('mageSpellHudBtn').classList.toggle('hidden', !isMage);
        $('mobileSpellBtn').classList.toggle('hidden', !isMage);
        $('rudolphBombBtn').classList.toggle('hidden', !player.hasRudolphBomb);
        $('hudModeName').innerText = activeGameMode.toUpperCase() + ' // FIRST TO ' + SCORE_TO_WIN;
        $('hudRoomLabel').innerText = labelText || 'NORTH POLE';
        $('statusEffectLabel').innerText = '';

        $('lobbyScreen').classList.add('hidden');
        $('endScreen').classList.add('hidden');
        $('hud').classList.remove('hidden');
        $('crosshair').classList.remove('hidden');
        viewmodelRoot.visible = true;
        viewmodelRoot.position.set(0, 0, 0);
        if (rivalGroup) {
            rivalGroup.visible = true;
            rivalGroup.position.set(rival.x, 0, rival.z);
            rivalGroup.rotation.y = rival.yaw;
        }
        if (rivalModel) rivalModel.visible = true;
        if (rivalActions.Idle) rivalActions.Idle.setEffectiveWeight(1);
        if (rivalActions.Run) rivalActions.Run.setEffectiveWeight(0);
        if (rivalActions.Walk) rivalActions.Walk.setEffectiveWeight(0);

        camera.fov = 75;
        camera.updateProjectionMatrix();
        camera.position.set(player.x, player.y, player.z);
        camera.rotation.set(player.pitch, player.yaw, 0);

        evaluateInputMode();
        if (!touchUiEnabled) requestAimLock();
        showCallout('FIGHT!', 1200);
        clock.getDelta();
    }

    function playAgain() {
        beginMatch(soloBot ? 'SOLO BOT' : 'ROOM ' + activeRoomCode);
    }

    /* ---------------------------------------------------------------- network */

    let peerInstance = null;
    let activeConn = null;
    let lastNetSend = 0;

    function wirePeerChannel(conn) {
        conn.on('data', function (msg) {
            if (!msg || !msg.type) return;
            if (msg.type === 'hello') {
                chooseMode(msg.mode || '1v1');
            } else if (msg.type === 'pos') {
                rival.targetX = -msg.x;
                rival.targetZ = -msg.z;
                rival.yaw = msg.yaw + Math.PI;
            } else if (msg.type === 'fire') {
                runWeaponAttack(msg.weaponIdx, -msg.x, msg.y, -msg.z, msg.yaw + Math.PI, msg.pitch, false);
            } else if (msg.type === 'hit') {
                rival.hp = msg.hp;
                refreshHud();
            } else if (msg.type === 'ko') {
                player.score++;
                refreshHud();
                evaluateMatchEnd();
            } else if (msg.type === 'rudolph_bomb') {
                sfx('rudolph', Math.hypot(-msg.x - player.x, -msg.z - player.z));
                for (let i = 0; i < 14; i++) {
                    const ang = (i / 14) * Math.PI * 2;
                    spawnChargingRudolph(-msg.x, -msg.z, Math.cos(ang) * 24, Math.sin(ang) * 24, false);
                }
            } else if (msg.type === 'spell') {
                for (let i = -2; i <= 2; i++) {
                    fireProjectile(-msg.x, msg.y, -msg.z, msg.yaw + Math.PI + i * 0.14, msg.pitch, 'frost', 24, 42, false);
                }
            } else if (msg.type === 'grenade') {
                const gyaw = msg.yaw + Math.PI;
                const gpitch = msg.pitch + 0.11;
                const gdx = -Math.sin(gyaw) * Math.cos(gpitch);
                const gdy = Math.sin(gpitch);
                const gdz = -Math.cos(gyaw) * Math.cos(gpitch);
                spawnGrenade(
                    -msg.x + gdx * 0.55, msg.y - 0.1, -msg.z + gdz * 0.55,
                    gdx * GRENADE.throwSpeed, gdy * GRENADE.throwSpeed + 2.2, gdz * GRENADE.throwSpeed,
                    false
                );
                sfx('grenade_throw', Math.hypot(-msg.x - player.x, -msg.z - player.z));
            } else if (msg.type === 'leave') {
                rivalLeft();
            }
        });
        conn.on('close', function () {
            if (matchActive && !matchOver) rivalLeft();
        });
        conn.on('error', function () {
            if (matchActive && !matchOver) rivalLeft();
        });
    }

    function rivalLeft() {
        if (!matchActive) return;
        matchOver = true;
        triggerHeld = false;
        if (document.pointerLockElement) {
            try { document.exitPointerLock(); } catch (e) { /* ignore */ }
        }
        $('endTitle').innerText = 'RIVAL LEFT';
        $('endScoreP1').innerText = player.score;
        $('endScoreP2').innerText = rival.score;
        $('endScreen').classList.remove('hidden');
        showCallout('RIVAL DISCONNECTED', 2200);
    }

    function sendPeerMsg(payload) {
        if (activeConn && activeConn.open) {
            try { activeConn.send(payload); } catch (e) { /* ignore */ }
        }
    }

    async function hostPeerMatch() {
        initAudio();
        isRoomHost = true;
        soloBot = false;
        activeRoomCode = generateRoomCode();
        $('roomCodeText').innerText = activeRoomCode;
        $('lobbyMainActions').classList.add('hidden');
        $('lobbyHostPanel').classList.remove('hidden');
        $('copyMsg').innerText = '';
        $('hostWaitMsg').innerText = 'Waiting for friend to join…';

        if (typeof Peer === 'undefined') {
            $('hostWaitMsg').innerText = 'PeerJS unavailable — use Solo vs. Bot.';
            return;
        }
        try {
            peerInstance = new Peer('npsr-' + activeRoomCode);
        } catch (err) {
            $('hostWaitMsg').innerText = 'Could not open a room. Use Solo vs. Bot.';
            return;
        }
        peerInstance.on('connection', function (conn) {
            activeConn = conn;
            wirePeerChannel(conn);
            conn.on('open', function () {
                conn.send({ type: 'hello', mode: activeGameMode });
                $('hostWaitMsg').innerText = 'Friend connected — fight!';
                beginMatch('ROOM ' + activeRoomCode);
            });
        });
        peerInstance.on('error', function (err) {
            const map = {
                'unavailable-id': 'That code is busy. Go back and host again.',
                'network': 'Network error. Check your connection.',
                'server-error': 'Peer server is busy. Try again.'
            };
            $('hostWaitMsg').innerText = map[err && err.type] || 'Room error: ' + (err && err.type ? err.type : 'unknown');
        });
    }

    async function connectToPeerHost() {
        initAudio();
        const rawCode = $('joinCodeInput').value.trim().toUpperCase();
        if (rawCode.length !== 5) {
            $('joinStatusMsg').innerText = 'Enter a 5-character code.';
            return;
        }
        isRoomHost = false;
        soloBot = false;
        activeRoomCode = rawCode;
        $('joinStatusMsg').innerText = 'Connecting peer-to-peer…';

        if (typeof Peer === 'undefined') {
            $('joinStatusMsg').innerText = 'PeerJS unavailable in this browser.';
            return;
        }
        try {
            peerInstance = new Peer();
        } catch (err) {
            $('joinStatusMsg').innerText = 'Could not open a peer. Try again.';
            return;
        }
        peerInstance.on('open', function () {
            const conn = peerInstance.connect('npsr-' + rawCode);
            activeConn = conn;
            wirePeerChannel(conn);
            conn.on('open', function () {
                $('joinStatusMsg').innerText = 'Connected.';
                beginMatch('ROOM ' + rawCode);
            });
        });
        peerInstance.on('error', function (err) {
            const map = {
                'peer-unavailable': 'No room with that code. Check the code and try again.',
                'network': 'Network error. Check your connection.',
                'server-error': 'Peer server is busy. Try again.'
            };
            $('joinStatusMsg').innerText = map[err && err.type] || 'Connect error: ' + (err && err.type ? err.type : 'unknown');
        });
    }

    async function startSoloBotMatch() {
        initAudio();
        soloBot = true;
        isRoomHost = true;
        beginMatch('SOLO BOT');
    }

    /* --------------------------------------------------------------- controls */

    function requestAimLock() {
        if (!touchUiEnabled && matchActive && !matchOver && renderer.domElement.requestPointerLock) {
            try { renderer.domElement.requestPointerLock(); } catch (e) { /* ignore */ }
        }
    }

    function setAiming(aim) {
        player.isAiming = aim;
        if (aim) player.isSprinting = false;
    }

    function eyeLevel() {
        if (player.slideTimer > 0) return 1.0;
        return player.isCrouching ? 1.15 : 1.8;
    }

    function platformTopAt(x, z) {
        let top = 0;
        for (let i = 0; i < colliders.length; i++) {
            const c = colliders[i];
            if (c.top && Math.hypot(x - c.x, z - c.z) < c.r * 0.94) top = Math.max(top, c.top);
        }
        return top;
    }

    function startSlide() {
        if (player.slideTimer > 0 || player.slideCd > 0 || !player.grounded || !matchActive || matchOver) return;
        player.slideTimer = 0.95;
        player.slideCd = 1.25;
        player.slideSpray = 0;
        player.isCrouching = false;
        player.isSprinting = false;
        $('hudStance').innerText = 'SLIDE';
        sfx('slide', 0);
        showCallout('SLIDE', 500);
    }

    function startReload() {
        const spec = ARSENAL[player.weaponIdx];
        if (!spec.mag || player.reloading || !matchActive || matchOver) return;
        if (player.ammo[player.weaponIdx] >= spec.mag) return;
        player.reloading = true;
        player.reloadStart = Date.now();
        player.reloadEnd = player.reloadStart + spec.reloadMs;
        sfx('reload', 0);
        showCallout('RELOADING ' + spec.name.toUpperCase(), Math.min(1400, spec.reloadMs));
        updateAmmoHud();
    }

    function updateAmmoHud() {
        const magEl = $('ammoMag');
        if (!magEl) return;
        const spec = ARSENAL[player.weaponIdx];
        const mag = player.ammo[player.weaponIdx];
        const cap = $('ammoCap');
        const state = $('ammoState');
        const bar = $('reloadBar');
        if (!spec.mag) {
            magEl.innerText = '∞';
            cap.innerText = 'MELEE';
            state.innerText = 'NO RELOAD';
            bar.style.width = '0%';
            return;
        }
        magEl.innerText = mag;
        cap.innerText = '/ ' + spec.mag;
        if (player.reloading) {
            const p = clamp(1 - (player.reloadEnd - Date.now()) / spec.reloadMs, 0, 1);
            state.innerText = 'RELOADING';
            bar.style.width = Math.round(p * 100) + '%';
        } else {
            state.innerText = mag <= 0 ? 'PRESS R' : 'R RELOAD';
            bar.style.width = '0%';
        }
    }

    function toggleCrouch() {
        const pushing = player.isSprinting || (joyInput.active && joyInput.z < -0.3);
        if (pushing && player.grounded && player.slideTimer <= 0) {
            startSlide();
            return;
        }
        player.isCrouching = !player.isCrouching;
        $('hudStance').innerText = player.isCrouching ? 'CROUCH' : 'STAND';
    }

    function triggerJump() {
        if (!matchActive || matchOver) return;
        if (player.slideTimer > 0) {
            player.slideTimer = 0;
            player.vy = 8.8;
            player.grounded = false;
            $('hudStance').innerText = 'JUMP';
            return;
        }
        if (player.grounded) {
            player.isCrouching = false;
            $('hudStance').innerText = 'JUMP';
            player.vy = activeGameMode === 'chaos' ? 14.5 : 9.5;
            player.grounded = false;
            return;
        }
        const feet = player.y - eyeLevel();
        if (player.wallCd <= 0) {
            let mantle = null, mantleD = 1e9;
            for (let i = 0; i < colliders.length; i++) {
                const c = colliders[i];
                if (!c.top || c.top < feet + 0.3 || c.top > feet + 1.9) continue;
                const d = Math.hypot(player.x - c.x, player.z - c.z);
                if (d < c.r + 1.15 && d < mantleD) { mantle = c; mantleD = d; }
            }
            if (mantle) {
                player.y = mantle.top + eyeLevel() + 0.02;
                player.vy = 0;
                player.grounded = true;
                player.wallCd = 0.3;
                $('hudStance').innerText = 'MANTLE';
                showCallout('MANTLE', 500);
                return;
            }
            let wall = null;
            for (let i = 0; i < colliders.length; i++) {
                const c = colliders[i];
                const d = Math.hypot(player.x - c.x, player.z - c.z) - c.r;
                if (d < 0.55 && d > -0.4) { wall = c; break; }
            }
            if (wall) {
                const dx = player.x - wall.x, dz = player.z - wall.z;
                const d = Math.max(0.001, Math.hypot(dx, dz));
                player.wallJumpX = (dx / d) * 10.5;
                player.wallJumpZ = (dz / d) * 10.5;
                player.wallJumpTimer = 0.28;
                player.vy = 9.4;
                player.wallCd = 0.4;
                player.grounded = false;
                $('hudStance').innerText = 'WALL JUMP';
                showCallout('WALL JUMP', 500);
                return;
            }
        }
        showCallout('JUMP TO A LEDGE: MANTLE · JUMP ON A WALL: BOUNCE', 900);
    }

    function equipWeapon(idx) {
        if (idx < 0 || idx >= ARSENAL.length) return;
        player.weaponIdx = idx;
        player.reloading = false;
        fpDaggers.visible = (idx === 0);
        fpPistol.visible = (idx === 1);
        fpRifle.visible = (idx === 2);
        fpSniper.visible = (idx === 3);
        for (let i = 0; i < ARSENAL.length; i++) {
            const btn = $('slotBtn' + i);
            if (!btn) continue;
            btn.classList.toggle('border-b-red-400', i === idx);
            btn.classList.toggle('border-b-transparent', i !== idx);
            btn.classList.toggle('opacity-65', i !== idx);
        }
        if (idx !== 3) {
            document.body.classList.remove('scoped');
            const scopeOff = $('scopeOverlay');
            if (scopeOff) scopeOff.classList.remove('on');
        }
        updateAmmoHud();
    }

    /* ----------------------------------------------------------------- combat */

    function attemptFire() {
        if (!matchActive || matchOver || settingsOpen) return;
        if (player.heldProp) { throwHeldProp(); return; }
        const now = Date.now();
        const spec = ARSENAL[player.weaponIdx];
        if (player.reloading) return;
        if (spec.mag && player.ammo[player.weaponIdx] <= 0) { startReload(); return; }
        if (spec.id === 1 && !pistolUnlocked) return;
        if (now - player.lastShotMs < spec.cooldownMs) return;

        player.lastShotMs = now;
        if (spec.id === 1) pistolUnlocked = false;
        if (spec.mag) {
            player.ammo[player.weaponIdx] = Math.max(0, player.ammo[player.weaponIdx] - 1);
            updateAmmoHud();
        }

        player.recoilOffset = Math.min(1, player.recoilOffset + 0.42);
        player.pitch = Math.min(1.35, player.pitch + spec.recoil);

        runWeaponAttack(spec.id, player.x, player.y, player.z, player.yaw, player.pitch, true);
        if (spec.mag && player.ammo[player.weaponIdx] <= 0) startReload();
        if (!soloBot) {
            sendPeerMsg({ type: 'fire', weaponIdx: spec.id, x: player.x, y: player.y, z: player.z, yaw: player.yaw, pitch: player.pitch });
        }
    }

    function runWeaponAttack(wepIdx, x, y, z, yaw, pitch, fromLocal) {
        const spec = ARSENAL[wepIdx];
        const dist = Math.hypot(x - player.x, z - player.z);

        if (wepIdx === 0) {
            if (fromLocal) {
                player.swingProgress = 1;
                sfx('dagger', 0);
            } else {
                sfx('dagger', dist);
            }
            const target = fromLocal ? rival : player;
            const tdx = target.x - x;
            const tdz = target.z - z;
            const distToTarget = Math.hypot(tdx, tdz);
            const facing = distToTarget < 0.001 ? 1 : (-Math.sin(yaw) * tdx - Math.cos(yaw) * tdz) / distToTarget;
            if (distToTarget <= spec.range && facing > 0.35) {
                if (fromLocal && soloBot) {
                    showHitmarker();
                    showDamageNumber(rival.x, 1.7, rival.z, spec.damage, 'big');
                    cameraShake = Math.max(cameraShake, 0.26);
                    inflictRivalDamage(spec.damage);
                } else if (!fromLocal) {
                    cameraShake = Math.max(cameraShake, 0.2);
                    inflictLocalDamage(spec.damage);
                }
            }
        } else if (wepIdx === 1) {
            sfx('pistol', fromLocal ? 0 : dist);
            if (fromLocal) fireMuzzleFlash('pistol');
            fireProjectile(x, y, z, yaw, pitch, 'tree', spec.damage, spec.speed, fromLocal);
        } else if (wepIdx === 2) {
            sfx('rifle', fromLocal ? 0 : dist);
            if (fromLocal) fireMuzzleFlash('rifle');
            const spread = player.isAiming ? 0.012 : 0.04;
            fireProjectile(
                x, y, z,
                yaw + (Math.random() - 0.5) * spread,
                pitch + (Math.random() - 0.5) * spread,
                'snowball', spec.damage, spec.speed, fromLocal
            );
        } else if (wepIdx === 3) {
            sfx('sniper', fromLocal ? 0 : dist);
            if (fromLocal) fireMuzzleFlash('sniper');
            const spread = fromLocal ? (player.isAiming ? 0.0015 : 0.02) : 0.0015;
            sniperShot(
                x, y, z,
                yaw + (Math.random() - 0.5) * spread,
                pitch + (Math.random() - 0.5) * spread,
                spec.damage, fromLocal
            );
        }
    }

    function sniperShot(x, y, z, yaw, pitch, dmg, fromLocal) {
        const dx = -Math.sin(yaw) * Math.cos(pitch);
        const dy = Math.sin(pitch);
        const dz = -Math.cos(yaw) * Math.cos(pitch);
        const target = fromLocal ? rival : player;
        const step = 0.8;
        let hit = false;
        let ex = x, ey = y, ez = z;
        for (let i = 1; i <= 130; i++) {
            const px = x + dx * i * step;
            const py = y + dy * i * step;
            const pz = z + dz * i * step;
            if (py < 0.05) break;
            ex = px; ey = py; ez = pz;
            if (Math.hypot(px - target.x, pz - target.z) < 1.15 && Math.abs(py - 1.45) < 1.4) {
                hit = true;
                break;
            }
            let blocked = false;
            for (let c = 0; c < colliders.length; c++) {
                const col = colliders[c];
                if (Math.hypot(px - col.x, pz - col.z) < col.r * 0.85 && py < (col.top || 4.8)) { blocked = true; break; }
            }
            if (!blocked) {
                for (let pi = 0; pi < dynamicProps.length; pi++) {
                    const pr = dynamicProps[pi];
                    if (pr.held) continue;
                    if (Math.hypot(px - pr.x, pz - pr.z) < pr.size + 0.3 && py < pr.y + pr.size + 0.2) { blocked = true; break; }
                }
            }
            if (blocked) break;
        }

        const tracer = new THREE.Line(
            new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(x, y, z), new THREE.Vector3(ex, ey, ez)]),
            new THREE.LineBasicMaterial({ color: 0xd8f4ff, transparent: true, opacity: 0.85, fog: false })
        );
        scene.add(tracer);
        setTimeout(function () { scene.remove(tracer); tracer.geometry.dispose(); tracer.material.dispose(); }, 110);

        if (!hit) return;
        spawnBurst(ex, ey, ez, 0xd8f4ff, 14, { speed: 5, size: 0.14, life: 0.6, additive: true });
        if (fromLocal && soloBot) {
            showHitmarker();
            showDamageNumber(target.x, 1.7, target.z, dmg, 'big');
            cameraShake = Math.max(cameraShake, 0.3);
            inflictRivalDamage(dmg);
            showCallout('LONGSHOT  -' + dmg, 900);
        } else if (!fromLocal) {
            cameraShake = Math.max(cameraShake, 0.42);
            inflictLocalDamage(dmg);
            showCallout('SNIPED  -' + dmg, 900);
        }
    }

    function fireProjectile(x, y, z, yaw, pitch, kind, dmg, speed, fromLocal) {
        const dx = -Math.sin(yaw) * Math.cos(pitch);
        const dy = Math.sin(pitch);
        const dz = -Math.cos(yaw) * Math.cos(pitch);

        let mesh;
        if (kind === 'tree') {
            const cone = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.44, 7), stdMat({ color: 0x2f8a4e, roughness: 0.5, emissive: 0x0e3c22, emissiveIntensity: 1.4 }));
            cone.rotation.x = -Math.PI / 2;
            const star = new THREE.Mesh(new THREE.OctahedronGeometry(0.06, 0), MAT.gold);
            star.position.z = -0.25;
            cone.add(star);
            const glow = makeGlowSprite(0xffd28a, 0.28, 0.45);
            cone.add(glow);
            mesh = cone;
        } else if (kind === 'frost') {
            const shard = new THREE.Mesh(new THREE.OctahedronGeometry(0.24, 0), new THREE.MeshStandardMaterial({ color: 0x9fdcff, emissive: 0x2c8fc4, emissiveIntensity: 2.2, roughness: 0.2, metalness: 0.1 }));
            shard.add(makeGlowSprite(0x76c8ff, 0.45, 0.5));
            mesh = shard;
        } else if (kind === 'sniper') {
            const dir = new THREE.Vector3(dx, dy, dz);
            const bolt = new THREE.Mesh(
                new THREE.CylinderGeometry(0.02, 0.02, 1.25, 6),
                new THREE.MeshBasicMaterial({ color: 0xd8f4ff, fog: false })
            );
            bolt.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
            bolt.add(makeGlowSprite(0x9fdcff, 0.42, 0.7));
            mesh = bolt;
        } else {
            const ball = new THREE.Mesh(new THREE.SphereGeometry(0.13, 10, 8), new THREE.MeshStandardMaterial({ color: 0xf2f7ff, roughness: 0.65, metalness: 0.02, emissive: 0x9fc2dd, emissiveIntensity: 0.55 }));
            ball.add(makeGlowSprite(0xdceeff, 0.18, 0.4));
            mesh = ball;
        }

        mesh.position.set(x + dx * 1.1, y - 0.1 + dy * 1.1, z + dz * 1.1);
        scene.add(mesh);

        activeShots.push({
            mesh: mesh, kind: kind, dmg: dmg, fromLocal: fromLocal,
            vx: dx * speed, vy: dy * speed, vz: dz * speed,
            ttl: 1.6
        });
    }

    function detonateRudolphBomb() {
        if (!matchActive || matchOver || !player.hasRudolphBomb) return;
        player.hasRudolphBomb = false;
        $('rudolphBombBtn').classList.add('hidden');
        sfx('rudolph', 0);
        flashScreen('rgba(251, 191, 36, 0.30)');
        spawnBurst(player.x, player.y, player.z, 0xffcf6a, 30, { speed: 9, size: 0.18, life: 0.9, additive: true });
        showCallout('RUDOLPH STAMPEDE!', 1800);

        for (let i = 0; i < 14; i++) {
            const ang = (i / 14) * Math.PI * 2;
            spawnChargingRudolph(player.x, player.z, Math.cos(ang) * 24, Math.sin(ang) * 24, true);
        }
        if (!soloBot) sendPeerMsg({ type: 'rudolph_bomb', x: player.x, z: player.z });
    }

    function castMageSpell() {
        if (!matchActive || matchOver || activeGameMode !== 'mages' || player.spellCd > 0) return;
        player.spellCd = 5.0;
        sfx('spell', 0);
        flashScreen('rgba(56, 189, 248, 0.22)');
        showCallout('FROST NOVA!', 1100);
        for (let i = -2; i <= 2; i++) {
            fireProjectile(player.x, player.y, player.z, player.yaw + i * 0.14, player.pitch, 'frost', 24, 42, true);
        }
        if (!soloBot) {
            sendPeerMsg({ type: 'spell', x: player.x, y: player.y, z: player.z, yaw: player.yaw, pitch: player.pitch });
        }
    }

    /* ------------------------------------------------------------- simulation */

    const lastRivalPos = new THREE.Vector3(rival.x, 0, rival.z);
    let pickupSpawnClock = 0;
    let botDecisionClock = 0;

    function clampToArena(pos) {
        const bound = ARENA_RADIUS - 1.6;
        const feet = pos === player ? player.y - eyeLevel() : 0;
        pos.x = Math.max(-bound, Math.min(bound, pos.x));
        pos.z = Math.max(-bound, Math.min(bound, pos.z));
        for (let i = 0; i < colliders.length; i++) {
            const c = colliders[i];
            if (c.top && feet >= c.top - 0.08) continue;
            const dx = pos.x - c.x;
            const dz = pos.z - c.z;
            const d = Math.hypot(dx, dz);
            if (d < c.r && d > 0.0001) {
                pos.x += (dx / d) * (c.r - d);
                pos.z += (dz / d) * (c.r - d);
            }
        }
    }

    let lastGrabHint = '';
    function setGrabHint(text) {
        if (text === lastGrabHint) return;
        lastGrabHint = text;
        const el = $('grabHint');
        if (!el) return;
        if (!text) el.classList.add('hidden');
        else { el.classList.remove('hidden'); el.innerText = text; }
    }

    function toggleGrab() {
        if (!matchActive || matchOver) return;
        if (player.heldProp) {
            const p = player.heldProp;
            p.held = false;
            p.vy = 0.4;
            player.heldProp = null;
            showCallout('DROP', 500);
            return;
        }
        let best = null, bestD = 3.6;
        for (let i = 0; i < dynamicProps.length; i++) {
            const p = dynamicProps[i];
            const dx = p.x - player.x, dz = p.z - player.z;
            const d = Math.hypot(dx, dz);
            if (d > bestD || d < 0.001 || p.held) continue;
            const facing = (-Math.sin(player.yaw) * dx - Math.cos(player.yaw) * dz) / d;
            if (facing > 0.25) { best = p; bestD = d; }
        }
        if (best) {
            best.held = true;
            best.vx = best.vy = best.vz = 0;
            player.heldProp = best;
            sfx('pickup', 0);
            showCallout('HOLDING ' + best.kind.toUpperCase() + ' — LEFT CLICK THROW · E DROP', 1300);
        }
    }

    function throwHeldProp() {
        const p = player.heldProp;
        if (!p) return;
        p.held = false;
        player.heldProp = null;
        const dx = -Math.sin(player.yaw) * Math.cos(player.pitch);
        const dy = Math.sin(player.pitch);
        const dz = -Math.cos(player.yaw) * Math.cos(player.pitch);
        p.vx = dx * 19;
        p.vy = dy * 19 + 3.4;
        p.vz = dz * 19;
        p.spin = 9;
        triggerHeld = false;
        sfx('grenade_throw', 0);
        showCallout('THROW', 400);
    }

    function updateJumpPads(dt) {
        for (let i = 0; i < jumpPads.length; i++) {
            const pad = jumpPads[i];
            if (pad.cd > 0) pad.cd = Math.max(0, pad.cd - dt);
            if (!matchActive || matchOver || !player.grounded || pad.cd > 0) continue;
            if (Math.hypot(player.x - pad.x, player.z - pad.z) > pad.r) continue;
            pad.cd = 1.1;
            player.vy = 18.5;
            player.grounded = false;
            player.slideTimer = 0;
            $('hudStance').innerText = 'LAUNCH';
            sfx('pickup', 0);
            cameraShake = Math.max(cameraShake, 0.18);
            showCallout('LAUNCH PAD', 600);
            spawnBurst(player.x, 0.4, player.z, 0x9dffd0, 18, { speed: 6, size: 0.16, life: 0.7, additive: true });
        }
    }

    function updateDynamicProps(dt) {
        let hint = '';
        let nearest = null, nearestD = 3.6;
        for (let i = 0; i < dynamicProps.length; i++) {
            const p = dynamicProps[i];
            if (p.held) {
                const dx = -Math.sin(player.yaw) * Math.cos(player.pitch);
                const dy = Math.sin(player.pitch);
                const dz = -Math.cos(player.yaw) * Math.cos(player.pitch);
                const tx = player.x + dx * 1.9;
                const ty = Math.max(p.size, player.y - 0.15 + dy * 1.9);
                const tz = player.z + dz * 1.9;
                p.x += (tx - p.x) * Math.min(1, dt * 16);
                p.y += (ty - p.y) * Math.min(1, dt * 16);
                p.z += (tz - p.z) * Math.min(1, dt * 16);
                p.vx = p.vy = p.vz = 0;
                p.mesh.position.set(p.x, p.y, p.z);
                p.mesh.rotation.y = player.yaw;
                continue;
            }

            p.vy -= 24 * dt;
            p.x += p.vx * dt;
            p.y += p.vy * dt;
            p.z += p.vz * dt;
            if (p.y < p.size) {
                p.y = p.size;
                p.vy = 0;
                p.vx *= 0.84;
                p.vz *= 0.84;
                if (Math.abs(p.vx) + Math.abs(p.vz) < 0.05) { p.vx = 0; p.vz = 0; }
            }
            const bound = ARENA_RADIUS - 2;
            if (Math.abs(p.x) > bound) { p.x = clamp(p.x, -bound, bound); p.vx *= -0.3; }
            if (Math.abs(p.z) > bound) { p.z = clamp(p.z, -bound, bound); p.vz *= -0.3; }
            for (let c = 0; c < colliders.length; c++) {
                const col = colliders[c];
                if (col.top && p.y - p.size > col.top - 0.2) continue;
                const dx = p.x - col.x, dz = p.z - col.z;
                const d = Math.hypot(dx, dz);
                if (d < col.r + p.size * 0.6 && d > 0.001) {
                    p.x += (dx / d) * (col.r + p.size * 0.6 - d);
                    p.z += (dz / d) * (col.r + p.size * 0.6 - d);
                    p.vx *= -0.2;
                    p.vz *= -0.2;
                }
            }
            p.vx *= Math.pow(0.2, dt);
            p.vz *= Math.pow(0.2, dt);
            p.mesh.position.set(p.x, p.y, p.z);
            p.mesh.rotation.y += p.spin * dt;
            p.spin *= 0.97;

            const ddx = p.x - player.x, ddz = p.z - player.z;
            const d = Math.hypot(ddx, ddz);
            if (d < nearestD && d > 0.001) {
                const facing = (-Math.sin(player.yaw) * ddx - Math.cos(player.yaw) * ddz) / d;
                if (facing > 0.15) { nearest = p; nearestD = d; }
            }
        }
        if (player.heldProp) hint = '[LEFT CLICK] THROW · [E] DROP';
        else if (nearest) hint = '[E] GRAB ' + nearest.kind.toUpperCase();
        setGrabHint(hint);
    }

    function simulate(dt) {
        const dampAlpha = function (speed) { return 1 - Math.exp(-speed * dt); };

        if (player.slideCd > 0) player.slideCd = Math.max(0, player.slideCd - dt);
        if (player.wallCd > 0) player.wallCd = Math.max(0, player.wallCd - dt);
        if (player.slideTimer > 0) {
            player.slideTimer = Math.max(0, player.slideTimer - dt);
            if (player.slideTimer === 0 && $('hudStance')) $('hudStance').innerText = 'STAND';
        }

        let fwd = 0, right = 0;
        if (!settingsOpen) {
            if (heldKeys['w'] || heldKeys['arrowup']) fwd += 1;
            if (heldKeys['s'] || heldKeys['arrowdown']) fwd -= 1;
            if (heldKeys['d'] || heldKeys['arrowright']) right += 1;
            if (heldKeys['a'] || heldKeys['arrowleft']) right -= 1;
            if (joyInput.active) { fwd = -joyInput.z; right = joyInput.x; }
        }

                const sliding = player.slideTimer > 0;
        if (sliding) { fwd = Math.max(0.35, fwd); right *= 0.15; }
        const moving = Math.hypot(fwd, right) > 0.05;
        player.isSprinting = Boolean(heldKeys['shift'] && fwd > 0.2 && !player.isAiming && !player.isCrouching && !sliding);

        let speed = 10.5;

        if (sliding) speed = 7.5 + 11.5 * (player.slideTimer / 0.95);
        else if (player.isSprinting) speed = 14.8;
        else if (player.isCrouching) speed = 5.8;
        if (player.isAiming) speed *= 0.7;
        if (activeGameMode === 'chaos') speed *= 1.2;
        if (player.speedTimer > 0) speed *= 1.45;

        if (moving) {
            const fx = -Math.sin(player.yaw), fz = -Math.cos(player.yaw);
            const rx = Math.cos(player.yaw), rz = -Math.sin(player.yaw);
            player.x += (fx * fwd + rx * right) * speed * dt;
            player.z += (fz * fwd + rz * right) * speed * dt;

            player.bobClock += dt * (player.isSprinting ? 13.5 : 9.2);
            player.stepClock += dt * (player.isSprinting ? 3.1 : 2.1);
            if (player.grounded && player.stepClock >= 1 && !sliding) {
                player.stepClock = 0;
                sfx('step', 0);
                if (platformTopAt(player.x, player.z) < 0.1) stampFootprint(player.x, player.z, player.yaw, player.stepSide);
                player.stepSide *= -1;
            }
        } else {
            player.bobClock += dt * 1.6;
        }

        if (sliding) {
            player.slideSpray += dt;
            if (player.slideSpray > 0.075) {
                player.slideSpray = 0;
                spawnBurst(player.x - Math.sin(player.yaw) * 0.7, 0.12, player.z - Math.cos(player.yaw) * 0.7, 0xf4fbff, 5, { speed: 2.6, size: 0.12, life: 0.45, gravity: 4 });
                if (Math.random() > 0.5) stampFootprint(player.x, player.z, player.yaw, player.stepSide);
            }
        }

        if (player.wallJumpTimer > 0) {
            player.wallJumpTimer = Math.max(0, player.wallJumpTimer - dt);
            player.x += player.wallJumpX * dt;
            player.z += player.wallJumpZ * dt;
        }
        clampToArena(player);

        const grav = activeGameMode === 'chaos' ? 16 : 25;
        player.vy -= grav * dt;
        player.y += player.vy * dt;
        const floor = platformTopAt(player.x, player.z);
        const eyeY = floor + eyeLevel();
        if (player.y <= eyeY) {
            player.y = eyeY;
            player.vy = 0;
            if (!player.grounded) {
                player.grounded = true;
                if (player.slideTimer <= 0) $('hudStance').innerText = player.isCrouching ? 'CROUCH' : 'STAND';
            }
        } else if (player.grounded && floor <= 0.01) {
            player.grounded = false;
            $('hudStance').innerText = 'AIR';
        }

        const targetAim = player.isAiming ? 1 : 0;
        player.aimBlend += (targetAim - player.aimBlend) * dampAlpha(14);
        const scoped = player.weaponIdx === 3 && player.aimBlend > 0.68;
        if (fpSniper) fpSniper.visible = player.weaponIdx === 3 && !scoped;
        document.body.classList.toggle('scoped', scoped);
        const scopeEl = $('scopeOverlay');
        if (scopeEl) scopeEl.classList.toggle('on', scoped);

        const aimFov = ARSENAL[player.weaponIdx].aimFov;
        const desiredFov = 75 + (aimFov - 75) * player.aimBlend + (sliding ? 5 : 0);
        camera.fov += (desiredFov - camera.fov) * dampAlpha(12);
        camera.updateProjectionMatrix();

        const spread = Math.round((moving ? 10 : 4) * (1 - player.aimBlend * 0.7) + player.recoilOffset * 11);
        $('xhTop').style.transform = 'translateY(' + (-spread) + 'px)';
        $('xhBottom').style.transform = 'translateY(' + spread + 'px)';
        $('xhLeft').style.transform = 'translateX(' + (-spread) + 'px)';
        $('xhRight').style.transform = 'translateX(' + spread + 'px)';

        const bobY = moving && player.grounded ? Math.sin(player.bobClock) * 0.04 : Math.sin(player.bobClock) * 0.007;
        player.bobY = bobY;
        camera.position.set(player.x, player.y + bobY, player.z);
        camera.rotation.y = player.yaw;
        camera.rotation.x = player.pitch;
        camera.rotation.z = sliding ? 0.055 : 0;

        player.recoilOffset = Math.max(0, player.recoilOffset - dt * 4);

        if (player.reloading) {
            const now = Date.now();
            const spec = ARSENAL[player.weaponIdx];
            if (now >= player.reloadEnd) {
                player.reloading = false;
                player.ammo[player.weaponIdx] = spec.mag;
                viewmodelRoot.rotation.x = 0;
                updateAmmoHud();
                showCallout('MAG READY', 500);
            } else {
                const p = clamp((now - player.reloadStart) / spec.reloadMs, 0, 1);
                viewmodelRoot.rotation.x = -0.42 * Math.sin(p * Math.PI);
                updateAmmoHud();
            }
        } else {
            viewmodelRoot.rotation.x = 0;
        }

        const swayX = Math.cos(player.bobClock * 0.5) * (moving ? 0.012 : 0.002) * (1 - player.aimBlend * 0.8);
        const swayY = Math.abs(Math.sin(player.bobClock * 0.5)) * (moving ? 0.01 : 0.002) * (1 - player.aimBlend * 0.8);
        const adsX = player.weaponIdx === 1 ? -0.22 : (player.weaponIdx === 2 ? -0.23 : (player.weaponIdx === 3 ? -0.22 : 0));
        const adsY = player.weaponIdx === 1 ? 0.13 : (player.weaponIdx === 2 ? 0.13 : (player.weaponIdx === 3 ? 0.15 : 0));

        viewmodelRoot.position.set(
            swayX + adsX * player.aimBlend,
            -swayY + adsY * player.aimBlend,
            player.recoilOffset * 0.05 + 0.12 * player.aimBlend
        );

        if (player.swingProgress > 0) {
            player.swingProgress = Math.max(0, player.swingProgress - dt * 4.8);
            const s = Math.sin(player.swingProgress * Math.PI);
            if (daggerRight) {
                daggerRight.position.z = (daggerRight.userData.baseZ || -0.82) - s * 0.26;
                daggerRight.rotation.x = (daggerRight.userData.baseX || 0.55) - s * 0.55;
                daggerRight.rotation.z = (daggerRight.userData.baseRZ || 0) - s * 0.34;
            }
            if (daggerLeft) {
                daggerLeft.position.z = (daggerLeft.userData.baseZ || -0.82) - s * 0.22;
                daggerLeft.rotation.z = (daggerLeft.userData.baseRZ || 0) + s * 0.34;
            }
        }

        if (triggerHeld) attemptFire();

        if (player.speedTimer > 0) {
            player.speedTimer = Math.max(0, player.speedTimer - dt);
            $('statusEffectLabel').innerText = player.speedTimer > 0 ? 'EGGNOG SPEED ' + player.speedTimer.toFixed(1) + 'S' : '';
        }
        if (player.spellCd > 0) {
            player.spellCd = Math.max(0, player.spellCd - dt);
            const label = player.spellCd > 0 ? player.spellCd.toFixed(1) + 'S' : 'READY';
            $('mageSpellCdText').innerText = label;
            $('mobileSpellLabel').innerText = player.spellCd > 0 ? Math.ceil(player.spellCd) + 'S' : 'RDY';
        }

        if (player.grenadeCd > 0) player.grenadeCd = Math.max(0, player.grenadeCd - dt);
        if (rival.grenadeCd > 0) rival.grenadeCd = Math.max(0, rival.grenadeCd - dt);
        updateGrenades(dt);
        updateJumpPads(dt);
        updateDynamicProps(dt);

        pickupSpawnClock += dt;
        const spawnEvery = activeGameMode === 'chaos' ? 4.2 : 8.0;
        if (pickupSpawnClock >= spawnEvery) {
            pickupSpawnClock = 0;
            spawnPickup();
        }

        for (let i = activePickups.length - 1; i >= 0; i--) {
            const p = activePickups[i];
            p.spin += dt * 1.8;
            p.mesh.rotation.y = p.spin;
            if (p.ring) p.ring.rotation.z += dt * 1.4;
            p.mesh.position.y = 0.8 + Math.sin(p.spin * 2) * 0.12;

            if (Math.hypot(player.x - p.x, player.z - p.z) < 2.2) {
                sfx('pickup', 0);
                if (p.kind === 'rudolph_bomb') {
                    player.hasRudolphBomb = true;
                    $('rudolphBombBtn').classList.remove('hidden');
                    showCallout('RUDOLPH BOMB READY — PRESS [F]', 2000);
                } else if (p.kind === 'eggnog_speed') {
                    player.speedTimer = 7.0;
                    showCallout('EGGNOG SPEED BOOST!', 1500);
                } else if (p.kind === 'gingerbread_heal') {
                    player.hp = Math.min(100, player.hp + 45);
                    player.grenades = Math.min(GRENADE.max + 1, player.grenades + 1);
                    updateGrenadeHud();
                    refreshHud();
                    showCallout('GINGERBREAD +45 HP · +1 GRENADE', 1600);
                }
                spawnBurst(p.x, 1.0, p.z, 0xffd28a, 12, { speed: 4, size: 0.12, life: 0.6, additive: true });
                scene.remove(p.mesh);
                activePickups.splice(i, 1);
            }
        }

        for (let i = activeRudolphs.length - 1; i >= 0; i--) {
            const r = activeRudolphs[i];
            r.x += r.vx * dt;
            r.z += r.vz * dt;
            r.ttl -= dt;
            r.mesh.position.set(r.x, Math.abs(Math.sin(r.ttl * 22)) * 0.35, r.z);

            const target = r.fromLocal ? rival : player;
            if (Math.hypot(r.x - target.x, r.z - target.z) < 2.2) {
                spawnBurst(r.x, 1.0, r.z, 0xffcf6a, 16, { speed: 6, size: 0.14, life: 0.7, additive: true });
                if (r.fromLocal && soloBot) {
                    showHitmarker();
                    inflictRivalDamage(38);
                } else if (!r.fromLocal) {
                    inflictLocalDamage(38);
                }
                scene.remove(r.mesh);
                activeRudolphs.splice(i, 1);
                continue;
            }

            if (r.ttl <= 0 || Math.abs(r.x) > ARENA_RADIUS || Math.abs(r.z) > ARENA_RADIUS) {
                scene.remove(r.mesh);
                activeRudolphs.splice(i, 1);
            }
        }

        for (let i = activeShots.length - 1; i >= 0; i--) {
            const s = activeShots[i];
            s.mesh.position.x += s.vx * dt;
            s.mesh.position.y += s.vy * dt;
            s.mesh.position.z += s.vz * dt;
            s.ttl -= dt;

            const px = s.mesh.position.x, py = s.mesh.position.y, pz = s.mesh.position.z;
            let hitCover = Math.abs(px) > ARENA_RADIUS || Math.abs(pz) > ARENA_RADIUS || py < 0.08;
            if (!hitCover) {
                for (let c = 0; c < colliders.length; c++) {
                    const col = colliders[c];
                    if (Math.hypot(px - col.x, pz - col.z) < col.r * 0.85 && py < (col.top || 4.6)) { hitCover = true; break; }
                }
            }
            if (!hitCover) {
                for (let pi = 0; pi < dynamicProps.length; pi++) {
                    const pr = dynamicProps[pi];
                    if (pr.held) continue;
                    if (Math.hypot(px - pr.x, pz - pr.z) < pr.size + 0.3 && py < pr.y + pr.size + 0.2) { hitCover = true; break; }
                }
            }

            if (hitCover || s.ttl <= 0) {
                if (hitCover) {
                    const hex = s.kind === 'frost' ? 0x9fe4ff : 0xeaf4ff;
                    spawnBurst(px, Math.max(0.15, py), pz, hex, 7, { speed: 3.2, size: 0.11, life: 0.45 });
                    if (py < 0.6) spawnBurst(px, 0.1, pz, 0xffffff, 9, { speed: 2.4, size: 0.14, life: 0.6 });
                }
                scene.remove(s.mesh);
                activeShots.splice(i, 1);
                continue;
            }

            const target = s.fromLocal ? rival : player;
            if (Math.hypot(px - target.x, pz - target.z) < 1.25 && Math.abs(py - 1.45) < 1.5) {
                spawnBurst(px, py, pz, s.kind === 'tree' ? 0x3f9a5f : (s.kind === 'frost' ? 0x9fe4ff : 0xffffff), 10, { speed: 4, size: 0.12, life: 0.5 });
                if (s.fromLocal && soloBot) {
                    showHitmarker();
                    showDamageNumber(px, py + 0.3, pz, s.dmg, s.kind === 'snowball' ? 'ice' : '');
                    cameraShake = Math.max(cameraShake, 0.12);
                    inflictRivalDamage(s.dmg);
                } else if (!s.fromLocal) {
                    cameraShake = Math.max(cameraShake, 0.22);
                    inflictLocalDamage(s.dmg);
                }
                scene.remove(s.mesh);
                activeShots.splice(i, 1);
            }
        }

        if (soloBot) {
            stepBotAi(dt);
        } else {
            const snapAlpha = dampAlpha(18);
            rival.x += (rival.targetX - rival.x) * snapAlpha;
            rival.z += (rival.targetZ - rival.z) * snapAlpha;
            const now = Date.now();
            if (now - lastNetSend > 33) {
                lastNetSend = now;
                sendPeerMsg({ type: 'pos', x: player.x, z: player.z, yaw: player.yaw });
            }
        }

        const rdx = rival.x - lastRivalPos.x;
        const rdz = rival.z - lastRivalPos.z;
        rival.moveSpeed = Math.hypot(rdx, rdz) / Math.max(dt, 0.0001);
        lastRivalPos.set(rival.x, 0, rival.z);

        if (rivalGroup) {
            rivalGroup.position.set(rival.x, 0, rival.z);
            rivalGroup.rotation.y = rival.yaw;
            const marker = rivalGroup.getObjectByName('rivalMarker');
            if (marker) marker.position.y = 2.12 + Math.sin(clock.elapsedTime * 2.4) * 0.05;
        }

    }

    function stepBotAi(dt) {
        botDecisionClock += dt;
        const dx = player.x - rival.x;
        const dz = player.z - rival.z;
        const dist = Math.hypot(dx, dz);
        rival.yaw = Math.atan2(-dx, -dz);

        const strafe = rival.yaw + Math.sin(Date.now() * 0.0024) * 0.9;
        if (dist > 8 || botDecisionClock > 2.2) {
            rival.x -= Math.sin(strafe) * 8.0 * dt;
            rival.z -= Math.cos(strafe) * 8.0 * dt;
            clampToArena(rival);
        }

        const now = Date.now();
        if (dist > 7 && dist < 25 && rival.grenadeCd <= 0) {
            rival.grenadeCd = 16 + Math.random() * 6;
            const nx = dx / Math.max(0.001, dist);
            const nz = dz / Math.max(0.001, dist);
            spawnGrenade(
                rival.x + nx * 0.5, 1.5, rival.z + nz * 0.5,
                nx * 15.5, 4.6, nz * 15.5, false
            );
            sfx('grenade_throw', dist);
            showCallout('INCOMING SNOWFLAKE!', 1200);
        }
        const botWep = dist < 4.5 ? 0 : (dist > 26 && Math.random() > 0.55 ? 3 : (Math.random() > 0.4 ? 2 : 1));
        const cd = ARSENAL[botWep].cooldownMs + 280;
        if (now - rival.lastShotMs > cd) {
            rival.lastShotMs = now;
            runWeaponAttack(botWep, rival.x, 1.8, rival.z, rival.yaw, 0, false);
        }
    }

    /* -------------------------------------------------------------------- HUD */

    function refreshHud() {
        const bar = $('hudHpBarP1');
        if (!bar) return;
        bar.style.width = player.hp + '%';
        bar.className = player.hp <= 30
            ? 'h-full bg-red-500 transition-all duration-150'
            : 'h-full bg-emerald-400 transition-all duration-150';
        $('hudHpText').innerText = Math.round(player.hp);
        $('hudScoreP1').innerText = player.score;
        $('hudHpBarP2').style.width = rival.hp + '%';
        $('hudScoreP2').innerText = rival.score;
        updateAmmoHud();
    }

    let bannerTimerId = null;
    function showCallout(msg, ms) {
        const el = $('calloutBanner');
        if (!el) return;
        el.innerText = msg;
        el.style.opacity = '1';
        if (bannerTimerId !== null) clearTimeout(bannerTimerId);
        bannerTimerId = setTimeout(function () { el.style.opacity = '0'; }, ms);
    }

    function flashScreen(rgba) {
        const el = $('screenFlash');
        if (!el) return;
        el.style.backgroundColor = rgba;
        el.style.opacity = '1';
        setTimeout(function () { el.style.opacity = '0'; }, 150);
    }

    function showHitmarker() {
        const hm = $('hitmarker');
        if (!hm) return;
        hm.style.opacity = '1';
        hm.style.transform = 'translate(-50%, -50%) rotate(45deg) scale(1.1)';
        setTimeout(function () {
            hm.style.opacity = '0';
            hm.style.transform = 'translate(-50%, -50%) rotate(45deg) scale(0.8)';
        }, 105);
    }

    function evaluateMatchEnd() {
        if (player.score >= SCORE_TO_WIN || rival.score >= SCORE_TO_WIN) {
            matchOver = true;
            setGrabHint('');
            document.body.classList.remove('scoped');
            const scopeEnd = $('scopeOverlay');
            if (scopeEnd) scopeEnd.classList.remove('on');
            triggerHeld = false;
            if (document.pointerLockElement) {
                try { document.exitPointerLock(); } catch (e) { /* ignore */ }
            }
            const won = player.score >= SCORE_TO_WIN;
            $('endTitle').innerText = won ? 'VICTORY' : 'DEFEAT';
            $('endScoreP1').innerText = player.score;
            $('endScoreP2').innerText = rival.score;
            $('endScreen').classList.remove('hidden');
            sfx(won ? 'pickup' : 'ko', 0);
            return true;
        }
        return false;
    }

    /* ------------------------------------------------------------------- loop */

    const joyInput = { active: false, x: 0, z: 0 };
    let menuAngle = 0.7;

    function menuCamera(dt) {
        menuAngle += dt * 0.05;
        camera.position.set(22.5 + Math.sin(menuAngle) * 1.4, 5.5 + Math.sin(menuAngle * 0.6) * 0.15, 23.5 + Math.cos(menuAngle * 0.8) * 1.4);
        camera.lookAt(0, 4.2, 0);
        if (Math.abs(camera.fov - 52) > 0.01) {
            camera.fov = 52;
            camera.updateProjectionMatrix();
        }
    }

    function applyPlayerCamera() {
        camera.position.set(player.x, player.y + (player.bobY || 0), player.z);
        camera.rotation.y = player.yaw;
        camera.rotation.x = player.pitch;
        camera.rotation.z = 0;
        if (cameraShake > 0.002) {
            const s = cameraShake * cameraShake;
            camera.position.x += (Math.random() - 0.5) * s * 0.36;
            camera.position.y += (Math.random() - 0.5) * s * 0.36;
            camera.rotation.z = (Math.random() - 0.5) * s * 0.055;
        }
    }

    function frame() {
        requestAnimationFrame(frame);
        const dt = Math.min(clock.getDelta(), 0.05);

        cameraShake = Math.max(0, cameraShake - dt * 1.7);
        updateSnowfall(dt);
        updateBursts(dt);
        updateSnowflakeFx(dt);
        updateFootprints(dt);
        updateMuzzleFx(dt);
        if (treeStar) treeStar.rotation.y += dt * 0.22;

        if (matchActive && !matchOver && !(settingsOpen && soloBot)) {
            simulate(dt);
        } else {
            rival.moveSpeed = 0;
        }
        updateRivalAnimation(dt);

        if (matchActive) applyPlayerCamera();
        else menuCamera(dt);

        renderer.render(scene, camera);
    }

    /* -------------------------------------------------------------------- boot */

    function bindUI() {
        const on = function (id, ev, fn) {
            const el = $(id);
            if (el) el.addEventListener(ev, fn);
        };

        on('btnHost', 'click', hostPeerMatch);
        on('btnJoin', 'click', openJoinPanel);
        on('btnSolo', 'click', startSoloBotMatch);
        on('btnCopyCode', 'click', copyCode);
        on('btnHostBack', 'click', function () {
            if (peerInstance) { try { peerInstance.destroy(); } catch (e) { /* ignore */ } peerInstance = null; }
            backToMainLobby();
        });
        on('btnJoinBack', 'click', backToMainLobby);
        on('btnConnect', 'click', connectToPeerHost);
        on('joinCodeInput', 'keydown', function (e) {
            if (e.key === 'Enter') connectToPeerHost();
        });
        on('btnOverride', 'click', cycleInputOverride);
        on('btnGraphics', 'click', openSettingsModal);
        on('hudSettingsBtn', 'click', openSettingsModal);
        on('btnCloseSettings', 'click', closeSettingsModal);
        on('btnResume', 'click', closeSettingsModal);
        on('returnLobbyBtn', 'click', returnToLobby);
        on('btnLobby', 'click', returnToLobby);
        on('btnPlayAgain', 'click', playAgain);
        on('modeCard_1v1', 'click', function () { chooseMode('1v1'); });
        on('modeCard_mages', 'click', function () { chooseMode('mages'); });
        on('modeCard_chaos', 'click', function () { chooseMode('chaos'); });
        on('slotBtn0', 'click', function () { equipWeapon(0); });
        on('slotBtn1', 'click', function () { equipWeapon(1); });
        on('slotBtn2', 'click', function () { equipWeapon(2); });
        on('slotBtn3', 'click', function () { equipWeapon(3); });
        on('rudolphBombBtn', 'click', detonateRudolphBomb);
        on('mageSpellHudBtn', 'click', castMageSpell);
        on('grenadeBtn', 'click', throwGrenade);
        on('mobileGrenadeBtn', 'click', throwGrenade);
        on('mobileSpellBtn', 'click', castMageSpell);
        on('lockOverlay', 'click', requestAimLock);

        on('qualLow', 'click', function () { settings.quality = 'low'; settings.shadows = false; applyAllSettings(); });
        on('qualMed', 'click', function () { settings.quality = 'med'; settings.shadows = true; applyAllSettings(); });
        on('qualHigh', 'click', function () { settings.quality = 'high'; settings.shadows = true; applyAllSettings(); });
        on('shadowToggleBtn', 'click', function () { settings.shadows = !settings.shadows; applyAllSettings(); });
        on('muteToggleBtn', 'click', function () {
            initAudio();
            setAudioMuted(!settings.muted);
            updateSettingsUI();
            saveSettings();
        });
        on('resScaleInput', 'input', function (e) {
            settings.scale = parseFloat(e.target.value) || 1;
            $('resScaleLabel').innerText = Math.round(settings.scale * 100) + '%';
            applyResolution();
            saveSettings();
        });
        on('sensInput', 'input', function (e) {
            settings.sens = parseFloat(e.target.value) || 1;
            $('sensLabel').innerText = settings.sens.toFixed(1) + 'x';
            saveSettings();
        });

        document.addEventListener('pointerlockchange', function () {
            const locked = document.pointerLockElement === renderer.domElement;
            if (!touchUiEnabled && matchActive && !matchOver) {
                $('lockOverlay').classList.toggle('hidden', locked);
            }
        });

        renderer.domElement.addEventListener('click', function () {
            if (matchActive && !matchOver && !touchUiEnabled && document.pointerLockElement !== renderer.domElement) {
                requestAimLock();
            }
        });

        window.addEventListener('contextmenu', function (e) { e.preventDefault(); });

        window.addEventListener('keydown', function (e) {
            const tag = e.target && e.target.tagName ? e.target.tagName.toLowerCase() : '';
            const typing = tag === 'input' || tag === 'textarea';
            if (e.key === 'Escape') {
                const modal = $('settingsModal');
                if (!modal.classList.contains('hidden')) closeSettingsModal();
                else if (matchActive && !matchOver) openSettingsModal();
                return;
            }
            if (typing) return;
            const k = e.key.toLowerCase();
            heldKeys[k] = true;
            if (e.repeat) return;
            if (k === '1') equipWeapon(0);
            if (k === '2') equipWeapon(1);
            if (k === '3') equipWeapon(2);
            if (k === '4') equipWeapon(3);
            if (k === 'r') startReload();
            if (k === 'e') toggleGrab();
            if (k === ' ') { e.preventDefault(); triggerJump(); }
            if (k === 'c') toggleCrouch();
            if (k === 'f') detonateRudolphBomb();
            if (k === 'q') castMageSpell();
            if (k === 'g') throwGrenade();
        });

        window.addEventListener('keyup', function (e) {
            heldKeys[e.key.toLowerCase()] = false;
        });

        window.addEventListener('blur', function () {
            for (const k in heldKeys) heldKeys[k] = false;
            triggerHeld = false;
        });

        window.addEventListener('wheel', function (e) {
            if (!matchActive || matchOver) return;
            const dir = e.deltaY > 0 ? 1 : -1;
            equipWeapon((player.weaponIdx + dir + ARSENAL.length) % ARSENAL.length);
        }, { passive: true });

        window.addEventListener('mousedown', function (e) {
            if (document.pointerLockElement === renderer.domElement) {
                if (e.button === 0) {
                    triggerHeld = true;
                    attemptFire();
                } else if (e.button === 2) {
                    setAiming(true);
                }
            }
        });

        document.addEventListener('mousemove', function (e) {
            if (document.pointerLockElement === renderer.domElement) {
                const sens = (player.isAiming ? 0.0013 : 0.0022) * settings.sens;
                player.yaw -= e.movementX * sens;
                player.pitch = Math.max(-1.35, Math.min(1.35, player.pitch - e.movementY * sens));
            }
        });

        window.addEventListener('mouseup', function (e) {
            if (e.button === 0) {
                triggerHeld = false;
                pistolUnlocked = true;
            } else if (e.button === 2) {
                setAiming(false);
            }
        });

        // Touch joystick.
        const joyPad = $('joyPad');
        const joyThumb = $('joyThumb');
        function updateJoy(t) {
            const rect = joyPad.getBoundingClientRect();
            const cx = rect.left + rect.width / 2;
            const cy = rect.top + rect.height / 2;
            let dx = t.clientX - cx;
            let dy = t.clientY - cy;
            const r = Math.hypot(dx, dy);
            const max = rect.width / 2 - 18;
            if (r > max) { dx = (dx / r) * max; dy = (dy / r) * max; }
            joyThumb.style.transform = 'translate(calc(-50% + ' + dx + 'px), calc(-50% + ' + dy + 'px))';
            joyInput.x = dx / max;
            joyInput.z = dy / max;
        }
        joyPad.addEventListener('touchstart', function (e) { e.preventDefault(); joyInput.active = true; updateJoy(e.touches[0]); }, { passive: false });
        joyPad.addEventListener('touchmove', function (e) { e.preventDefault(); updateJoy(e.touches[0]); }, { passive: false });
        joyPad.addEventListener('touchend', function (e) {
            e.preventDefault();
            joyInput.active = false; joyInput.x = 0; joyInput.z = 0;
            joyThumb.style.transform = 'translate(-50%, -50%)';
        }, { passive: false });

        const lookPad = $('touchLookPad');
        let prevTouchX = 0, prevTouchY = 0;
        lookPad.addEventListener('touchstart', function (e) {
            const t = e.changedTouches[0];
            prevTouchX = t.clientX; prevTouchY = t.clientY;
        }, { passive: true });
        lookPad.addEventListener('touchmove', function (e) {
            const t = e.changedTouches[0];
            const dx = t.clientX - prevTouchX;
            const dy = t.clientY - prevTouchY;
            prevTouchX = t.clientX; prevTouchY = t.clientY;
            const sens = player.isAiming ? 0.0035 : 0.0065;
            player.yaw -= dx * sens;
            player.pitch = Math.max(-1.25, Math.min(1.25, player.pitch - dy * sens));
        }, { passive: true });

        on('touchFireBtn', 'touchstart', function (e) { e.preventDefault(); triggerHeld = true; attemptFire(); });
        on('touchFireBtn', 'touchend', function (e) { e.preventDefault(); triggerHeld = false; pistolUnlocked = true; });
        on('mobileAimBtn', 'touchstart', function (e) { e.preventDefault(); setAiming(true); });
        on('mobileAimBtn', 'touchend', function (e) { e.preventDefault(); setAiming(false); });
        on('mobileCrouchBtn', 'click', toggleCrouch);
        on('mobileJumpBtn', 'click', triggerJump);

        document.addEventListener('pointerdown', initAudio, { once: true });

        const tips = [
            'Hold Shift to sprint, then press C to slide under fire.',
            'Press R to reload. A bright magazine keeps you in the fight.',
            'Jump at a ledge to mantle. Jump on a wall to bounce off it.',
            'Press E to grab a crate or barrel. Left click to throw it.',
            'The Candy Cane Longshot kills in two hits. Aim down sights to scope.',
            'Jump pads are green rings. They launch you onto roofs and towers.',
            'Press G to throw a snowflake grenade. Two charges per life.'
        ];
        let tipIndex = 0;
        setInterval(function () {
            const el = $('loadTip');
            if (!el) return;
            tipIndex = (tipIndex + 1) % tips.length;
            el.textContent = tips[tipIndex];
        }, 3200);

        window.addEventListener('resize', function () {
            camera.aspect = window.innerWidth / window.innerHeight;
            camera.updateProjectionMatrix();
            applyResolution();
            if (settings.override === 'auto') evaluateInputMode();
        });
    }

    async function boot() {
        try {
            await loadAssetBundle();
            buildMaterials();
            buildWorld();
            buildViewmodels();
            buildRival();
            bindUI();
            applyAllSettings();
            evaluateInputMode();
            setLoadProgress(0.96, 'WARMING SHADERS');
            camera.position.set(30, 10, 30);
            camera.lookAt(0, 4.4, 0);
            camera.fov = 52;
            camera.updateProjectionMatrix();
            renderer.compile(scene, camera);
            setLoadProgress(1, 'READY');
            setTimeout(function () { $('loadingScreen').classList.add('loaded'); }, 420);
            clock.start();
            frame();
            window.__NPS.ready = true;
            if (assets.failures.length) console.warn('NPS: missing assets', assets.failures);
        } catch (err) {
            console.error(err);
            showFatal('The outpost failed to build. Reload the page. ' + (err && err.message ? err.message : ''));
        }
    }

    window.__NPS = {
        ready: false,
        scene: scene,
        camera: camera,
        renderer: renderer,
        player: player,
        rival: rival,
        colliders: colliders,
        assets: assets,
        settings: settings,
        startSolo: startSoloBotMatch,
        begin: beginMatch,
        fire: attemptFire,
        throwGrenade: throwGrenade,
        grenadeDamageAt: grenadeDamageAt,
        startSlide: startSlide,
        startReload: startReload,
        sniperShot: sniperShot,
        toggleGrab: toggleGrab,
        throwHeldProp: throwHeldProp,
        dynamicProps: dynamicProps,
        jumpPads: jumpPads,
        eyeLevel: eyeLevel,
        radius: ARENA_RADIUS,
        sniper: fpSniper,
        viewmodelRoot: viewmodelRoot,
        stepGrenades: function (n) {
            for (let i = 0; i < n; i++) updateGrenades(0.05);
        },
        stepFx: function (n, dt) {
            const step = dt || 0.03;
            for (let i = 0; i < n; i++) { updateSnowflakeFx(step); updateBursts(step); updateFootprints(step); }
        },
        grenades: activeGrenades,
        footprints: footprints,
        state: function () {
            return {
                ready: window.__NPS.ready,
                matchActive: matchActive,
                matchOver: matchOver,
                soloBot: soloBot,
                mode: activeGameMode,
                quality: settings.quality,
                failures: assets.failures,
                colliders: colliders.length,
                shots: activeShots.length,
                grenades: player.grenades,
                grenadesAir: activeGrenades.length,
                radius: ARENA_RADIUS,
                ammo: player.ammo.slice(),
                reloading: player.reloading,
                slide: player.slideTimer,
                held: player.heldProp ? player.heldProp.kind : null,
                weapon: player.weaponIdx,
                sniperVisible: fpSniper.visible,
                viewmodel: viewmodelRoot.visible,
                aim: player.aimBlend
            };
        }
    };

    boot();
})();
