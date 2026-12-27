import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';

const NaNSanitizeShader = {
  uniforms: { tDiffuse: { value: null } },
  vertexShader: `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: `
    uniform sampler2D tDiffuse;
    varying vec2 vUv;
    float safeCh(float x) {
      return (x >= 0.0 && x < 65000.0) ? min(x, 12.0) : 0.0;
    }
    void main() {
      vec4 c = texture2D(tDiffuse, vUv);
      gl_FragColor = vec4(safeCh(c.r), safeCh(c.g), safeCh(c.b), (c.a >= 0.0 && c.a <= 1.0) ? c.a : 1.0);
    }
  `,
};
import { createPlayer as createAfterstrike2 } from './vendor/afterstrike-ii.mjs';
import { createPlayer as createAfterstrike3, soundBank as createAfterstrike3SoundBank } from './vendor/afterstrike-iii.mjs';
import { MingHero3D } from './ming/MingSkinnedHero3D.js';
import {
  createStoneTextures,
  createFloorAlphaMap,
  createShadowDiscTexture,
  createMistTexture,
  createGlowSpriteTexture,
} from './textures.js';

const AS2_HIT_TIMES = {
  'silk-reaver': 2.83,
  'choir-rail': 2.54,
  'paper-tempest': 3.16,
  'fault-engine': 2.5,
  'thorn-rush': 3.33,
  'star-manta': 2.75,
};

export class DuelWorld {
  constructor(canvas) {
    this.canvas = canvas;
    this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      preserveDrawingBuffer: true,
      powerPreference: 'high-performance',
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.12;

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x0b111a);
    this.scene.fog = new THREE.FogExp2(0x0f1722, 0.022);

    this.camera = new THREE.PerspectiveCamera(54, window.innerWidth / window.innerHeight, 0.08, 120);
    this.scene.add(this.camera);

    // Build custom moonlit-courtyard PMREM IBL environment so real 3D PBR metallic armor & steel katana gleam authentically!
    this._buildIBL();

    // HDR selective Bloom at half-resolution with NaN/Inf sanitizer (prevents grazing-angle PBR NaN from blacking out bloom!)
    this.composer = new EffectComposer(this.renderer);
    this.composer.addPass(new RenderPass(this.scene, this.camera));
    this.composer.addPass(new ShaderPass(NaNSanitizeShader));
    this.bloomPass = new UnrealBloomPass(
      new THREE.Vector2(Math.max(1, Math.floor(window.innerWidth * 0.5)), Math.max(1, Math.floor(window.innerHeight * 0.5))),
      0.34,
      0.42,
      0.86
    );
    this.composer.addPass(this.bloomPass);
    this.composer.addPass(new OutputPass());

    this.texLoader = new THREE.TextureLoader();
    this.glowTex = createGlowSpriteTexture();
    this.shadowTex = createShadowDiscTexture();
    this.mistTex = createMistTexture();

    this.sparks = [];
    this.slashArcs = [];
    this.projectiles = [];
    this.afterimages = [];
    this.ripples = [];
    this.mistWisps = [];
    this.brazierLights = [];
    this.parryFlare = null;
    this.as3Bank = null;
    this.as3SoundReady = new Set();

    this._buildLighting();
    this._buildCourtyardEnvironment();
    this._buildRainAndEmbers();
    this._buildHero3D();
    this._buildParryFlare();
    this._buildAfterstrikeVFX();
  }

  _buildIBL() {
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    pmrem.compileEquirectangularShader();
    const envScene = new THREE.Scene();
    envScene.background = new THREE.Color(0x162233);

    // Cool overhead moonlight dome panel
    const moonPanel = new THREE.Mesh(
      new THREE.PlaneGeometry(18, 18),
      new THREE.MeshBasicMaterial({ color: 0xbcd8ff, side: THREE.DoubleSide })
    );
    moonPanel.position.set(-4, 12, -8);
    moonPanel.lookAt(0, 0, 0);
    envScene.add(moonPanel);

    // Warm flanking amber lantern bounce panels (gives crimson/gold lamellar armor real warm rim glints!)
    for (const side of [-1, 1]) {
      const lanternPanel = new THREE.Mesh(
        new THREE.PlaneGeometry(10, 6),
        new THREE.MeshBasicMaterial({ color: 0xffa652, side: THREE.DoubleSide })
      );
      lanternPanel.position.set(side * 10, 3.5, 2);
      lanternPanel.lookAt(0, 1, 0);
      envScene.add(lanternPanel);
    }

    // Soft frontal fill so Hero's front chest armor & helmet detail read super clearly from Boss POV!
    const frontFill = new THREE.Mesh(
      new THREE.PlaneGeometry(14, 10),
      new THREE.MeshBasicMaterial({ color: 0x7ea4cc, side: THREE.DoubleSide })
    );
    frontFill.position.set(0, 5, 11);
    frontFill.lookAt(0, 1, 0);
    envScene.add(frontFill);

    this.scene.environment = pmrem.fromScene(envScene, 0.04).texture;
    pmrem.dispose();
  }

  _loadTex(url, srgb = true) {
    const tex = this.texLoader.load(url);
    if (srgb) tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = Math.min(8, this.renderer.capabilities.getMaxAnisotropy());
    return tex;
  }

  resize() {
    const w = window.innerWidth;
    const h = window.innerHeight;
    this.camera.aspect = w / h;
    this.camera.fov = w / h < 0.85 ? 64 : 54;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
    this.composer.setSize(w, h);
    this.bloomPass.setSize(Math.max(1, Math.floor(w * 0.5)), Math.max(1, Math.floor(h * 0.5)));
  }

  attachAudioContext(audioCtx) {
    if (!audioCtx || this.as3Bank) return;
    try {
      this.as3Bank = createAfterstrike3SoundBank(audioCtx);
      for (const id of ['crownfall', 'split-second', 'afterbell', 'slipstitch', 'razor-noon']) {
        Promise.resolve(this.as3Bank.prepare(id))
          .then(() => this.as3SoundReady.add(id))
          .catch(() => {});
      }
    } catch {
      this.as3Bank = null;
    }
  }

  _buildLighting() {
    // Cool moonlit sky + subtle warm stone bounce
    const hemi = new THREE.HemisphereLight(0x8bb6e8, 0x302620, 1.15);
    this.scene.add(hemi);

    // Main directional moonlight with real-time 3D shadow map cast by the 3D Samurai!
    const moon = new THREE.DirectionalLight(0xcce2ff, 2.55);
    moon.position.set(-5.5, 13.5, -10.5);
    moon.castShadow = true;
    moon.shadow.mapSize.set(1024, 1024);
    moon.shadow.camera.near = 1;
    moon.shadow.camera.far = 34;
    const d = 9.5;
    moon.shadow.camera.left = -d;
    moon.shadow.camera.right = d;
    moon.shadow.camera.top = d;
    moon.shadow.camera.bottom = -d;
    moon.shadow.bias = -0.0005;
    this.scene.add(moon);

    // Subtle warm-neutral camera key light so Ming Mountain-Scale armor & face match the Boss gauntlet realism!
    this.camHeroKey = new THREE.PointLight(0xffe8cf, 3.1, 12.5, 1.5);
    this.camHeroKey.position.set(0.55, 0.65, -0.25);
    this.camera.add(this.camHeroKey);

    // Elevated warm amber courtyard lantern pools
    const lanternCoords = [
      [-9.5, 5.2, -10.5, 0xff8d3a, 7.0],
      [9.5, 5.2, -10.5, 0xff8d3a, 7.0],
      [-10.5, 5.4, 3.5, 0xff8030, 5.0],
      [10.5, 5.4, 3.5, 0xff8030, 5.0],
    ];
    lanternCoords.forEach(([x, y, z, col, intensity], idx) => {
      const pt = new THREE.PointLight(col, intensity, 26, 1.5);
      pt.position.set(x, y, z);
      this.scene.add(pt);
      this.brazierLights.push({ light: pt, base: intensity, phase: idx * 1.7 });
    });

    // Subtle cool moonlit edge kicker behind Hero (toned down to avoid neon cyan wash on dark iron)
    this.heroRimLight = new THREE.PointLight(0x9ec8e8, 1.45, 6.8, 1.6);
    this.scene.add(this.heroRimLight);
  }

  _buildCourtyardEnvironment() {
    // 1. 360-degree seamless photorealistic rainy temple courtyard panorama cylinder
    const panoTex = this._loadTex('./art/courtyard-backdrop.webp', true);
    panoTex.wrapS = THREE.MirroredRepeatWrapping;
    panoTex.wrapT = THREE.ClampToEdgeWrapping;
    panoTex.repeat.set(3, 1);
    panoTex.offset.set(-1, 0);

    const panoCylinder = new THREE.Mesh(
      new THREE.CylinderGeometry(24, 24, 22.5, 72, 1, true),
      new THREE.MeshBasicMaterial({
        map: panoTex,
        side: THREE.BackSide,
        fog: false,
        color: 0xeaf0f6,
      })
    );
    panoCylinder.position.y = 2.05;
    this.scene.add(panoCylinder);

    const skyCap = new THREE.Mesh(
      new THREE.CircleGeometry(25, 32),
      new THREE.MeshBasicMaterial({ color: 0x0e1622, side: THREE.DoubleSide, fog: false })
    );
    skyCap.rotation.x = Math.PI / 2;
    skyCap.position.y = 13.2;
    this.scene.add(skyCap);

    // 2. High-res 3D wet cobblestone floor receiving real 3D Samurai shadows
    const { map, roughnessMap, bumpMap } = createStoneTextures();
    const alphaMap = createFloorAlphaMap();
    const floor = new THREE.Mesh(
      new THREE.CircleGeometry(21.5, 64),
      new THREE.MeshStandardMaterial({
        map,
        roughnessMap,
        bumpMap,
        bumpScale: 0.045,
        alphaMap,
        transparent: true,
        roughness: 0.56,
        metalness: 0.14,
        depthWrite: true,
      })
    );
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = 0;
    floor.receiveShadow = true;
    this.scene.add(floor);

    const outerRing = new THREE.Mesh(
      new THREE.RingGeometry(6.98, 7.16, 72),
      new THREE.MeshBasicMaterial({
        color: 0xc29858,
        transparent: true,
        opacity: 0.15,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    outerRing.rotation.x = -Math.PI / 2;
    outerRing.position.y = 0.015;
    this.scene.add(outerRing);

    for (let i = 0; i < 12; i++) {
      const ang = (i / 12) * Math.PI * 2;
      const dist = 4.2 + (i % 3) * 3.4;
      const wisp = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: this.mistTex,
          color: 0x9bb4cc,
          transparent: true,
          opacity: 0.22,
          depthWrite: false,
        })
      );
      wisp.position.set(Math.cos(ang) * dist, 0.72 + (i % 2) * 0.35, Math.sin(ang) * dist);
      wisp.scale.set(5.2, 1.9, 1);
      this.scene.add(wisp);
      this.mistWisps.push({ sprite: wisp, baseAng: ang, dist, speed: 0.045 + (i % 4) * 0.014, phase: i * 1.1 });
    }
  }

  _buildRainAndEmbers() {
    const rainCount = 520;
    const rainPos = new Float32Array(rainCount * 6);
    for (let i = 0; i < rainCount; i++) {
      const rx = (Math.random() - 0.5) * 22;
      const ry = Math.random() * 12;
      const rz = (Math.random() - 0.5) * 22;
      rainPos[i * 6] = rx;
      rainPos[i * 6 + 1] = ry;
      rainPos[i * 6 + 2] = rz;
      rainPos[i * 6 + 3] = rx - 0.055;
      rainPos[i * 6 + 4] = ry - 0.56;
      rainPos[i * 6 + 5] = rz;
    }
    const rainGeo = new THREE.BufferGeometry();
    rainGeo.setAttribute('position', new THREE.BufferAttribute(rainPos, 3));
    this.rainLines = new THREE.LineSegments(
      rainGeo,
      new THREE.LineBasicMaterial({ color: 0xb6d2f0, transparent: true, opacity: 0.26 })
    );
    this.scene.add(this.rainLines);

    const emberCount = 56;
    const emberPos = new Float32Array(emberCount * 3);
    for (let i = 0; i < emberCount; i++) {
      emberPos[i * 3] = (Math.random() - 0.5) * 16;
      emberPos[i * 3 + 1] = Math.random() * 5.8;
      emberPos[i * 3 + 2] = (Math.random() - 0.5) * 16;
    }
    const emberGeo = new THREE.BufferGeometry();
    emberGeo.setAttribute('position', new THREE.BufferAttribute(emberPos, 3));
    this.embers = new THREE.Points(
      emberGeo,
      new THREE.PointsMaterial({
        map: this.glowTex,
        size: 0.19,
        color: 0xff9a44,
        transparent: true,
        opacity: 0.85,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    this.scene.add(this.embers);
  }

  _buildHero3D() {
    // Grounded contact shadow disc beneath 3D Samurai feet
    this.heroShadow = new THREE.Mesh(
      new THREE.PlaneGeometry(1.55, 1.55),
      new THREE.MeshBasicMaterial({
        map: this.shadowTex,
        transparent: true,
        opacity: 0.82,
        depthWrite: false,
      })
    );
    this.heroShadow.rotation.x = -Math.PI / 2;
    this.heroShadow.position.y = 0.014;
    this.scene.add(this.heroShadow);

    // Disabled flat heroParryRing (Afterstrike sparks + blade keylight give pure photorealistic parry feedback without face overlap)
    this.heroParryRing = new THREE.Mesh(
      new THREE.RingGeometry(0.58, 0.63, 40),
      new THREE.MeshBasicMaterial({ color: 0xffe89a, transparent: true, opacity: 0, depthWrite: false })
    );
    this.heroParryRing.visible = false;
    this.scene.add(this.heroParryRing);

    // Photorealistic Ming Dynasty Jinyiwei General (3D Depth-Relief Sculpted PBR Mesh + LangCore Physics3 FFD)
    this.hero3D = new MingHero3D(this.renderer);
    this.scene.add(this.hero3D.root);
    this.heroReadyPromise = this.hero3D.readyPromise;
  }

  setHeroWeaponStyle(upgrade) {
    this.hero3D.setWeaponUpgrade(upgrade);
    // Keep hero rim light cool moonlit silver-blue so realistic dark-iron armor & skin NEVER get neon-tinted!
    this.heroRimLight.color.setHex(0x9ec8e8);
  }

  _buildParryFlare() {
    this.parryFlare = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: this.glowTex,
        color: 0xfff2b0,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthTest: false,
      })
    );
    this.parryFlare.scale.set(2.0, 2.0, 1);
    this.scene.add(this.parryFlare);
    this.parryFlareLife = 0;
  }

  _buildAfterstrikeVFX() {
    this.fxRoot = new THREE.Group();
    this.scene.add(this.fxRoot);

    this.as2 = createAfterstrike2(this.fxRoot, { voices: 4, seed: 2026 });
    this.as3 = createAfterstrike3(this.fxRoot, { maxActive: 5, poolLimit: 5 });
    this._warmedStages = new Set();
  }

  warmStageVFX(bossId) {
    if (this._warmedStages.has(bossId)) return;
    this._warmedStages.add(bossId);
    const as2Id = bossId === 'duanyue' ? 'silk-reaver'
      : bossId === 'xuanjia' ? 'fault-engine'
      : bossId === 'yecha' ? 'thorn-rush'
      : 'paper-tempest';
    const as3Id = bossId === 'duanyue' ? 'crownfall'
      : bossId === 'xuanjia' ? 'split-second'
      : bossId === 'yecha' ? 'razor-noon'
      : 'afterbell';
    setTimeout(() => {
      try { this.as2.warm(as2Id); } catch {}
      try { this.as3.warm(as3Id, 1); } catch {}
      try { this.as3.warm('slipstitch', 1); } catch {}
    }, 60);
  }

  playAfterstrikeBossTelegraph(bossId, atk, targetPos, yaw = 0, muted = false) {
    const pos = new THREE.Vector3(targetPos.x, 0.03, targetPos.z);
    const impactLead = Math.max(0.42, (atk.windup || 0.7) + (atk.strike || 0.18) * 0.42);
    try {
      if (atk.perilous) {
        const id = bossId === 'duanyue' ? 'crownfall'
          : bossId === 'xuanjia' ? 'split-second'
          : bossId === 'yecha' ? 'razor-noon'
          : 'afterbell';
        const peakT = id === 'crownfall' ? 3.5 : id === 'split-second' ? 2.85 : id === 'razor-noon' ? 3.2 : 4.08;
        const rate = 2.1;
        const seekT = Math.max(0, peakT - impactLead * rate);
        const canSound = !muted && Boolean(this.as3Bank && this.as3SoundReady.has(id));
        const h = this.as3.cast(id, pos, {
          yaw,
          scale: 0.36,
          rate,
          intensity: 1.25,
          sound: canSound,
          volume: 0.24,
        });
        if (seekT > 0.05) h.seek(seekT);
      } else {
        const id = bossId === 'duanyue' ? 'silk-reaver'
          : bossId === 'xuanjia' ? 'fault-engine'
          : bossId === 'yecha' ? 'thorn-rush'
          : 'paper-tempest';
        const tint = bossId === 'duanyue' ? 0xff9d52
          : bossId === 'xuanjia' ? 0xffcc6b
          : bossId === 'yecha' ? 0x5effc4
          : 0xc97eff;
        const hitT = AS2_HIT_TIMES[id] || 2.8;
        const duration = Math.max(0.9, impactLead * (5.0 / hitT));
        this.as2.cast(id, pos, {
          duration,
          scale: 0.32,
          intensity: 1.08,
          tint,
          yaw,
          volume: 0,
        });
      }
    } catch {}
  }

  playAfterstrikeImpact(kind, worldPos, yaw = 0, muted = false) {
    const pos = new THREE.Vector3(worldPos.x, 0.04, worldPos.z);
    try {
      if (kind === 'parry') {
        // Warm molten-gold steel-clash ribbons (authentic Wuxia aesthetic, zero sci-fi neon rings)
        this.as2.cast('silk-reaver', pos, {
          duration: 0.9,
          scale: 0.25,
          intensity: 1.35,
          tint: 0xffd268,
          yaw,
          volume: 0,
        });
      } else if (kind === 'deathblow') {
        const h = this.as3.cast('crownfall', pos, {
          yaw,
          scale: 0.42,
          rate: 2.5,
          intensity: 1.5,
          sound: !muted && this.as3SoundReady.has('crownfall'),
          volume: 0.28,
        });
        h.seek(3.35);
      } else if (kind === 'crit') {
        this.as2.cast('choir-rail', pos, {
          duration: 1.1,
          scale: 0.3,
          intensity: 1.3,
          tint: 0xffe488,
          yaw,
          volume: 0,
        });
      } else if (kind === 'blink') {
        this.as2.cast('paper-tempest', pos, {
          duration: 1.35,
          scale: 0.42,
          intensity: 1.35,
          tint: 0xc878ff,
          yaw,
          volume: 0,
        });
      }
    } catch {}
  }

  spawnSparks(pos, colorHex = 0xffcf6e, count = 24, speed = 9.2) {
    const mat = new THREE.MeshBasicMaterial({
      color: colorHex,
      transparent: true,
      opacity: 0.95,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const geo = new THREE.BoxGeometry(0.007, 0.007, 0.14);
    for (let i = 0; i < count; i++) {
      const m = new THREE.Mesh(geo, mat);
      const ang = Math.random() * Math.PI * 2;
      const rad = 0.14 + Math.random() * 0.22;
      m.position.set(pos.x + Math.cos(ang) * rad, pos.y + (Math.random() - 0.5) * 0.25, pos.z + Math.sin(ang) * rad);
      const vel = new THREE.Vector3(
        Math.cos(ang) * speed * (0.55 + Math.random() * 0.9),
        1.4 + Math.random() * speed * 0.85,
        Math.sin(ang) * speed * (0.55 + Math.random() * 0.9)
      );
      m.lookAt(m.position.clone().add(vel));
      this.scene.add(m);
      this.sparks.push({ mesh: m, vel, life: 0.22 + Math.random() * 0.24, maxLife: 0.46 });
    }
  }

  triggerParryFlare(pos, colorHex = 0xfff2a8) {
    this.parryFlare.position.copy(pos);
    this.parryFlare.material.color.setHex(colorHex);
    this.parryFlare.material.opacity = 0.9;
    this.parryFlare.scale.set(1.85, 1.85, 1);
    this.parryFlareLife = 0.22;
    this.spawnSparks(pos, colorHex, 28, 10.8);
  }

  spawnSlashArc(origin, _lookTarget, colorHex = 0xffcf78) {
    // Realistic directional steel sparks instead of flat geometric ring strips
    this.spawnSparks(origin.clone().add(new THREE.Vector3(0, 0.12, 0.15)), colorHex, 14, 7.6);
  }

  // Delicate photorealistic expanding rainwater puddle ripple + fine droplets under every walking footstep!
  spawnFootstepRipple(pos) {
    const mat = new THREE.MeshBasicMaterial({
      color: 0xc6ddf2,
      transparent: true,
      opacity: 0.28,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.10, 0.122, 32), mat);
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(pos.x, 0.018, pos.z);
    this.scene.add(ring);
    this.ripples.push({ mesh: ring, mat, life: 0.38, maxLife: 0.38 });

    // Subtle rain-puddle water droplets kicking up off the wet stone
    this.spawnSparks(new THREE.Vector3(pos.x, 0.06, pos.z), 0xc4ddf4, 4, 2.2);
  }

  // Subtle moonlit Qinggong mist trail during 3D dash
  spawnDashTrail(heroPos) {
    const mat = new THREE.SpriteMaterial({
      map: this.glowTex,
      color: 0x9ec8e8,
      transparent: true,
      opacity: 0.26,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const ghost = new THREE.Sprite(mat);
    ghost.position.set(heroPos.x, 0.95, heroPos.z);
    ghost.scale.set(1.4, 2.0, 1);
    this.scene.add(ghost);
    this.afterimages.push({ mesh: ghost, mat, life: 0.32, maxLife: 0.32 });
  }

  spawnProjectile(startPos, targetPos, colorHex = 0x6bffd2, speed = 11.5) {
    const group = new THREE.Group();
    const blade = new THREE.Mesh(
      new THREE.ConeGeometry(0.11, 0.62, 4),
      new THREE.MeshBasicMaterial({ color: colorHex })
    );
    blade.rotation.x = Math.PI / 2;
    const glow = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: this.glowTex,
        color: colorHex,
        transparent: true,
        opacity: 0.92,
        blending: THREE.AdditiveBlending,
      })
    );
    glow.scale.set(1.1, 1.1, 1);
    group.add(blade, glow);
    group.position.copy(startPos);
    const dir = targetPos.clone().sub(startPos).normalize();
    group.lookAt(targetPos);
    this.scene.add(group);
    const p = { mesh: group, vel: dir.multiplyScalar(speed), life: 2.2, hit: false };
    this.projectiles.push(p);
    return p;
  }

  clearProjectiles() {
    for (const p of this.projectiles) this.scene.remove(p.mesh);
    this.projectiles = [];
  }

  updateEnvironment(dt, t, heroPos, heroParrying = false) {
    for (const b of this.brazierLights) {
      b.light.intensity = b.base + Math.sin(t * 9.2 + b.phase) * 1.4 + Math.cos(t * 5.1 + b.phase) * 0.9;
    }

    for (const m of this.mistWisps) {
      const a = m.baseAng + t * m.speed;
      m.sprite.position.x = Math.cos(a) * m.dist;
      m.sprite.position.z = Math.sin(a) * m.dist;
      m.sprite.material.opacity = 0.16 + Math.sin(t * 0.9 + m.phase) * 0.06;
    }

    // Track grounded shadow disc + rear rim light + optional crisp parry ward ring
    this.heroShadow.position.set(heroPos.x, 0.014, heroPos.z);
    const toCam = this.camera.position.clone().sub(heroPos).setY(0).normalize();
    this.heroRimLight.position.set(heroPos.x - toCam.x * 1.35, 2.05, heroPos.z - toCam.z * 1.35);

    this.heroParryRing.position.set(heroPos.x + toCam.x * 0.78, 1.24, heroPos.z + toCam.z * 0.78);
    this.heroParryRing.lookAt(this.camera.position);
    this.heroParryRing.rotation.z += dt * 4;
    const targetWard = heroParrying ? 0.26 : 0;
    this.heroParryRing.material.opacity += (targetWard - this.heroParryRing.material.opacity) * Math.min(1, dt * 18);

    const rp = this.rainLines.geometry.attributes.position;
    for (let i = 0; i < rp.count; i += 2) {
      let y1 = rp.getY(i) - dt * 21;
      if (y1 < 0) y1 += 12;
      rp.setY(i, y1);
      rp.setY(i + 1, y1 - 0.56);
    }
    rp.needsUpdate = true;

    const ep = this.embers.geometry.attributes.position;
    for (let i = 0; i < ep.count; i++) {
      let y = ep.getY(i) + dt * 0.72;
      let x = ep.getX(i) + Math.sin(t * 1.15 + i) * dt * 0.24;
      if (y > 5.8) y = 0.2;
      ep.setY(i, y);
      ep.setX(i, x);
    }
    ep.needsUpdate = true;

    for (let i = this.sparks.length - 1; i >= 0; i--) {
      const s = this.sparks[i];
      s.life -= dt;
      if (s.life <= 0) {
        this.scene.remove(s.mesh);
        this.sparks.splice(i, 1);
        continue;
      }
      s.vel.y -= 22 * dt;
      s.mesh.position.addScaledVector(s.vel, dt);
      if (s.mesh.position.y < 0.04) {
        s.mesh.position.y = 0.04;
        s.vel.y *= -0.35;
      }
      s.mesh.scale.setScalar(Math.max(0.1, s.life / s.maxLife));
    }

    for (let i = this.slashArcs.length - 1; i >= 0; i--) {
      const a = this.slashArcs[i];
      a.life -= dt;
      if (a.life <= 0) {
        this.scene.remove(a.mesh);
        this.slashArcs.splice(i, 1);
        continue;
      }
      const p = 1 - a.life / a.maxLife;
      a.mesh.scale.setScalar(1 + p * 0.58);
      a.mesh.material.opacity = (1 - p) * 0.92;
    }

    for (let i = this.afterimages.length - 1; i >= 0; i--) {
      const a = this.afterimages[i];
      a.life -= dt;
      if (a.life <= 0) {
        this.scene.remove(a.mesh);
        a.mat.dispose();
        this.afterimages.splice(i, 1);
        continue;
      }
      a.mat.opacity = (a.life / a.maxLife) * 0.5;
    }

    for (let i = this.ripples.length - 1; i >= 0; i--) {
      const r = this.ripples[i];
      r.life -= dt;
      if (r.life <= 0) {
        this.scene.remove(r.mesh);
        r.mesh.geometry.dispose();
        r.mat.dispose();
        this.ripples.splice(i, 1);
        continue;
      }
      const p = 1 - r.life / r.maxLife;
      r.mesh.scale.setScalar(1 + p * 2.8);
      r.mat.opacity = (1 - p) * 0.28;
    }

    if (this.parryFlareLife > 0) {
      this.parryFlareLife -= dt;
      const p = Math.max(0, this.parryFlareLife / 0.24);
      this.parryFlare.material.opacity = p;
      this.parryFlare.scale.setScalar(1.4 + (1 - p) * 2.5);
    }

    try { this.as2.update(dt); } catch {}
    try { this.as3.update(dt); } catch {}
  }

  render() {
    this.composer.render();
  }
}
