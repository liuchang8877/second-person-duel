// True 360° 3D Skinned Ming Dynasty Jinyiwei General (Hunyuan3D-2 + 53-Bone CC0 Skeletal Rig + AnimationMixer)
// - Smooth 60fps skeletal animations: Sword_Idle, Walk_Loop, Jog_Fwd_Loop, Sprint_Loop, Sword_Attack, Roll, Hit_Chest, Death01
// - Independent True-3D Forged Ming Weapons (绣春刀 / 龙泉青霜剑 / 赤霄长苗刀 / 雁翎流云刀) welded directly to DEF-hand.R bone!
// - Real bone-driven 3D world-space crescent slash ribbon trailing the actual swinging 3D steel blade!
// - Tapered 3D flowing crimson Ming war-cape mounted to DEF-spine.003 (upper back bone) with Physics3 wave!
// - Exact foot-bone (DEF-foot.L / DEF-foot.R) ground contact detection triggering real wet-stone puddle ripples & footstep audio!

import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MultiPendulumChain } from './physics3.js';
import { MingWeapon3D } from './MingWeapon3D.js';

function createTaperedCapeTextures() {
  const w = 256;
  const h = 512;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d');

  const g = ctx.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0.0, '#2c0a0b');
  g.addColorStop(0.32, '#521114');
  g.addColorStop(0.76, '#3e0c0f');
  g.addColorStop(1.0, '#220608');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);

  for (let x = 0; x < w; x += 8) {
    ctx.fillStyle = x % 16 === 0 ? 'rgba(0,0,0,0.18)' : 'rgba(255,180,140,0.035)';
    ctx.fillRect(x, 0, 4, h);
  }
  ctx.fillStyle = 'rgba(176, 134, 66, 0.48)';
  ctx.fillRect(0, h - 34, w, 6);
  ctx.fillRect(0, h - 22, w, 2);

  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;

  const ac = document.createElement('canvas');
  ac.width = w;
  ac.height = h;
  const actx = ac.getContext('2d');
  actx.fillStyle = '#000';
  actx.fillRect(0, 0, w, h);
  actx.fillStyle = '#fff';
  actx.beginPath();
  actx.moveTo(w * 0.24, 14);
  actx.quadraticCurveTo(w * 0.50, 0, w * 0.76, 14);
  actx.bezierCurveTo(w * 0.88, h * 0.22, w * 0.96, h * 0.62, w * 0.94, h * 0.92);
  actx.quadraticCurveTo(w * 0.72, h * 0.99, w * 0.50, h * 0.95);
  actx.quadraticCurveTo(w * 0.28, h * 0.99, w * 0.06, h * 0.92);
  actx.bezierCurveTo(w * 0.04, h * 0.62, w * 0.12, h * 0.22, w * 0.24, 14);
  actx.closePath();
  actx.fill();

  const alphaMap = new THREE.CanvasTexture(ac);
  alphaMap.colorSpace = THREE.NoColorSpace;
  return { map, alphaMap };
}

export class MingHero3D {
  constructor(renderer) {
    this.renderer = renderer;
    this.root = new THREE.Group();
    this.pivot = new THREE.Group();
    this.root.add(this.pivot);

    this.ready = false;
    this.weaponType = 'xiuchundao';
    this.weaponUpgrade = null;
    this.buildMs = 0;
    this.stats = { mode: 'true-3d-skinned-glb', bones: 53, animations: 11 };

    this.mixer = null;
    this.actions = {};
    this.currentActionName = null;
    this.skinnedMaterials = [];
    this.bones = {};

    this.hurtFlash = 0;
    this.attackPunch = 0;
    this.parryBrace = 0;
    this.smoothYaw = 0;
    this.hasInitPos = false;
    this.prevPos = new THREE.Vector3();

    // Footstep contact state driven by real 3D DEF-foot.L / DEF-foot.R bone Y height!
    this.footLHigh = false;
    this.footRHigh = false;
    this.lastFootstepT = -1;
    this._tmpFootL = new THREE.Vector3();
    this._tmpFootR = new THREE.Vector3();
    this._tmpHandBase = new THREE.Vector3();
    this._tmpHandTip = new THREE.Vector3();
    this._tmpQuat = new THREE.Quaternion();
    this._tmpEuler = new THREE.Euler();

    // Real 3D World-Space Swept Crescent Slash Ribbon (Catmull-Rom smoothed 28-segment curved arc!)
    this.trailSamples = [];
    this.maxTrailSamples = 10;
    this.trailRenderSegs = 28;
    this.slashTrailActive = 0;

    this.capeChain = new MultiPendulumChain([
      { length: 0.85, reaction: 0.9, damping: 3.8, stiffness: 18, scale: 1.0 },
      { length: 0.80, reaction: 1.1, damping: 3.2, stiffness: 14, scale: 1.12 },
    ]);

    this.animator = {
      stop: () => {},
      feet: { reset: () => {} },
      inert: { active: false },
    };

    // 1. Independent True-3D Forged Ming Weapon Rig (will be mounted directly onto DEF-hand.R bone!)
    this.weapon3D = new MingWeapon3D();
    // Hide MingWeapon3D's old local ribbon (we drive a true world/root-space trail directly from the bone-mounted sword!)
    if (this.weapon3D.ribbonMesh) this.weapon3D.ribbonMesh.visible = false;

    // 2. Real 3D bone-tracked swept crescent slash trail in hero-root space
    this._buildBoneSlashRibbon();

    // 3. Subtle weapon aura & restrained specular kicker light
    this._buildWeaponAura();

    // 4. Load the 360° rigged & animated Ming Dynasty General GLB!
    this.readyPromise = this._loadModel();
  }

  _findBone(rawName) {
    if (this.bones[rawName]) return this.bones[rawName];
    const clean = rawName.replace(/[^a-zA-Z0-9]/g, '').toLowerCase();
    for (const [k, b] of Object.entries(this.bones)) {
      if (k.replace(/[^a-zA-Z0-9]/g, '').toLowerCase() === clean) return b;
    }
    return null;
  }

  _buildBoneSlashRibbon() {
    const segs = this.trailRenderSegs;
    const positions = new Float32Array((segs + 1) * 2 * 3);
    const uvs = new Float32Array((segs + 1) * 2 * 2);
    const indices = [];
    for (let i = 0; i <= segs; i++) {
      const u = i / segs;
      uvs[i * 4] = u;
      uvs[i * 4 + 1] = 0;
      uvs[i * 4 + 2] = u;
      uvs[i * 4 + 3] = 1;
      if (i < segs) {
        const a = i * 2;
        indices.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
    geo.setIndex(indices);

    const rc = document.createElement('canvas');
    rc.width = 256;
    rc.height = 64;
    const rctx = rc.getContext('2d');
    const gx = rctx.createLinearGradient(0, 0, 256, 0);
    gx.addColorStop(0.0, 'rgba(255,255,255,0.0)');
    gx.addColorStop(0.08, 'rgba(255,252,235,0.92)');
    gx.addColorStop(0.35, 'rgba(255,222,158,0.58)');
    gx.addColorStop(0.75, 'rgba(255,176,92,0.16)');
    gx.addColorStop(1.0, 'rgba(255,140,60,0.0)');
    rctx.fillStyle = gx;
    rctx.fillRect(0, 0, 256, 64);

    rctx.globalCompositeOperation = 'destination-in';
    const gy = rctx.createLinearGradient(0, 0, 0, 64);
    gy.addColorStop(0.0, 'rgba(255,255,255,0.0)');
    gy.addColorStop(0.35, 'rgba(255,255,255,0.55)');
    gy.addColorStop(0.84, 'rgba(255,255,255,1.0)');
    gy.addColorStop(1.0, 'rgba(255,255,255,0.0)');
    rctx.fillStyle = gy;
    rctx.fillRect(0, 0, 256, 64);

    const tex = new THREE.CanvasTexture(rc);
    tex.colorSpace = THREE.SRGBColorSpace;

    this.trailMat = new THREE.MeshBasicMaterial({
      map: tex,
      color: 0xffe2a6,
      transparent: true,
      opacity: 0.0,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.trailMesh = new THREE.Mesh(geo, this.trailMat);
    this.trailMesh.frustumCulled = false;
    this.trailMesh.visible = false;
    this.root.add(this.trailMesh);
  }

  _build3DCapeMesh() {
    this.capeSegX = 10;
    this.capeSegY = 14;
    const capeGeo = new THREE.PlaneGeometry(0.68, 1.16, this.capeSegX, this.capeSegY);
    const pos = capeGeo.attributes.position;
    this.capeBase = new Float32Array(pos.count * 3);

    for (let iy = 0; iy <= this.capeSegY; iy++) {
      const v = iy / this.capeSegY; // 0 = upper back shoulder mount, 1 = bottom hem
      const flare = 0.58 + v * 0.68;
      for (let ix = 0; ix <= this.capeSegX; ix++) {
        const idx = iy * (this.capeSegX + 1) + ix;
        const u = ix / this.capeSegX;
        const x = pos.getX(idx) * flare;
        const y = -v * 1.16;
        const wrap = Math.cos((u - 0.5) * Math.PI) * -0.05;
        const z = -0.15 + wrap - v * 0.16;
        const o = idx * 3;
        this.capeBase[o] = x;
        this.capeBase[o + 1] = y;
        this.capeBase[o + 2] = z;
        pos.setXYZ(idx, x, y, z);
      }
    }
    capeGeo.computeVertexNormals();

    const { map, alphaMap } = createTaperedCapeTextures();
    this.capeMat = new THREE.MeshStandardMaterial({
      map,
      alphaMap,
      transparent: true,
      alphaTest: 0.25,
      roughness: 0.88,
      metalness: 0.04,
      side: THREE.DoubleSide,
    });
    this.capeMesh = new THREE.Mesh(capeGeo, this.capeMat);
    this.capeMesh.castShadow = true;
    this.capeMesh.receiveShadow = false;
    return this.capeMesh;
  }

  _buildWeaponAura() {
    this.auraGroup = new THREE.Group();
    this.pivot.add(this.auraGroup);

    this.auraGroundRing = new THREE.Mesh(
      new THREE.RingGeometry(0.46, 0.56, 36),
      new THREE.MeshBasicMaterial({
        color: 0x7ef3ff,
        transparent: true,
        opacity: 0.0,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    this.auraGroundRing.rotation.x = -Math.PI / 2;
    this.auraGroundRing.position.y = 0.022;
    this.auraGroup.add(this.auraGroundRing);

    const moteCount = 16;
    const mPos = new Float32Array(moteCount * 3);
    for (let i = 0; i < moteCount; i++) {
      const a = (i / moteCount) * Math.PI * 2;
      mPos[i * 3] = Math.cos(a) * 0.56;
      mPos[i * 3 + 1] = 0.36 + (i % 5) * 0.26;
      mPos[i * 3 + 2] = Math.sin(a) * 0.42;
    }
    const mc = document.createElement('canvas');
    mc.width = 64;
    mc.height = 64;
    const mctx = mc.getContext('2d');
    const mg = mctx.createRadialGradient(32, 32, 2, 32, 32, 30);
    mg.addColorStop(0, 'rgba(255,255,255,1)');
    mg.addColorStop(0.35, 'rgba(255,245,210,0.72)');
    mg.addColorStop(1, 'rgba(255,200,120,0)');
    mctx.fillStyle = mg;
    mctx.fillRect(0, 0, 64, 64);

    const mGeo = new THREE.BufferGeometry();
    mGeo.setAttribute('position', new THREE.BufferAttribute(mPos, 3));
    this.auraMotesMat = new THREE.PointsMaterial({
      map: new THREE.CanvasTexture(mc),
      color: 0xffd278,
      size: 0.11,
      transparent: true,
      opacity: 0.0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.auraMotes = new THREE.Points(mGeo, this.auraMotesMat);
    this.auraGroup.add(this.auraMotes);

    // Subtle local steel glint light mounted directly on weaponMount (illuminates blade, NEVER tints face/armor!)
    this.bladeKeyLight = new THREE.PointLight(0xffeed6, 0.0, 1.8, 2.0);
    this.bladeKeyLight.position.set(0.0, 0.45, 0.12);
  }

  _buildMingArmoredGauntlet(isRight = true) {
    // True 3D Articulated Ming Dynasty Dark-Iron & Gilded Gauntlet Fist (大明玄铁护手握拳)
    // Built COLINEAR with the real sculpted forearm sleeve (ZERO detached sideways cylinder!):
    //   +X = exact sculpted forearm continuation toward knuckles
    //   +Y = guard/thumb axis (ySign flips cleanly for Left hand with positive determinant)
    //   +Z = dorsal back-of-hand side (-Z = inner palm)
    const g = new THREE.Group();
    const ySign = isRight ? 1 : -1;

    // Weathered forged dark-iron texture matching the Ming General's 山文甲 armor & Boss foreground gauntlets!
    const tc = document.createElement('canvas');
    tc.width = 128;
    tc.height = 128;
    const tctx = tc.getContext('2d');
    tctx.fillStyle = '#3b332d';
    tctx.fillRect(0, 0, 128, 128);
    for (let i = 0; i < 720; i++) {
      const x = (i * 41) % 128;
      const y = (i * 73) % 128;
      tctx.fillStyle = i % 3 === 0 ? 'rgba(210,195,175,0.12)' : 'rgba(14,11,9,0.24)';
      tctx.fillRect(x, y, 2 + (i % 3), 2 + ((i * 5) % 4));
    }
    const ironTex = new THREE.CanvasTexture(tc);
    ironTex.colorSpace = THREE.SRGBColorSpace;
    ironTex.wrapS = THREE.RepeatWrapping;
    ironTex.wrapT = THREE.RepeatWrapping;

    const ironMat = new THREE.MeshStandardMaterial({
      map: ironTex,
      bumpMap: ironTex,
      bumpScale: 0.010,
      color: 0xffffff,
      roughness: 0.56,
      metalness: 0.48,
    });
    const goldMat = new THREE.MeshStandardMaterial({
      map: ironTex,
      bumpMap: ironTex,
      bumpScale: 0.006,
      color: 0xb08d50,
      roughness: 0.38,
      metalness: 0.78,
    });
    const leatherMat = new THREE.MeshStandardMaterial({
      color: 0x221916,
      roughness: 0.88,
      metalness: 0.06,
    });

    const addSeg = (p0, p1, r0, r1, mat) => {
      const v0 = new THREE.Vector3(...p0);
      const v1 = new THREE.Vector3(...p1);
      const dir = v1.clone().sub(v0);
      const len = dir.length();
      const seg = new THREE.Mesh(new THREE.CylinderGeometry(r1, r0, len, 10), mat);
      seg.position.copy(v0).addScaledVector(dir, 0.5);
      seg.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
      seg.castShadow = true;
      g.add(seg);
      return seg;
    };

    // 1. Sleek colinear armored wrist-hinge vambrace sleeve (completely bridges sculpted forearm armor -> gauntlet with ZERO bare-skin seam!)
    const wristJoin = new THREE.Mesh(new THREE.CylinderGeometry(0.044, 0.054, 0.096, 14), ironMat);
    wristJoin.rotation.z = -Math.PI / 2;
    wristJoin.position.set(-0.064, 0.0, 0.005);
    wristJoin.scale.set(1.0, 1.0, 0.90);
    wristJoin.castShadow = true;
    g.add(wristJoin);

    // Articulated curved wrist-guard lames (2 antique-bronze-trimmed iron cuff rings hiding the wrist joint cleanly at all flex angles!)
    const cuffRim = new THREE.Mesh(new THREE.TorusGeometry(0.045, 0.0042, 8, 18), goldMat);
    cuffRim.rotation.y = Math.PI / 2;
    cuffRim.position.set(-0.032, 0.0, 0.006);
    cuffRim.scale.set(0.90, 1.0, 1.0);
    const cuffRimRear = new THREE.Mesh(new THREE.TorusGeometry(0.052, 0.0040, 8, 18), goldMat);
    cuffRimRear.rotation.y = Math.PI / 2;
    cuffRimRear.position.set(-0.096, 0.0, 0.004);
    cuffRimRear.scale.set(0.90, 1.0, 1.0);
    g.add(cuffRim, cuffRimRear);

    // 2. Sculpted overlapping Ming dorsal hand armor plates (手背叠层护手甲) covering back of hand (+Z)
    const dorsalMain = new THREE.Mesh(new THREE.SphereGeometry(0.046, 14, 10), ironMat);
    dorsalMain.scale.set(0.95, 1.06, 0.44);
    dorsalMain.position.set(-0.012, 0.0, 0.024);
    dorsalMain.castShadow = true;
    g.add(dorsalMain);

    // Subtle secondary articulated knuckle plate & gilded central spine ridge
    const dorsalPlate2 = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.018, 0.088, 10), ironMat);
    dorsalPlate2.scale.set(1.0, 1.0, 0.48);
    dorsalPlate2.position.set(0.008, 0.0, 0.031);
    const ridge = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.010, 0.009), goldMat);
    ridge.position.set(-0.014, 0.0, 0.041);
    g.add(dorsalPlate2, ridge);

    // 3. Matte dark leather palm cushion tightly backing the cord-wrapped sword grip (zero gap!)
    const palmCore = new THREE.Mesh(new THREE.SphereGeometry(0.036, 12, 10), leatherMat);
    palmCore.scale.set(0.84, 1.20, 0.72);
    palmCore.position.set(-0.020, 0.0, -0.003);
    g.add(palmCore);

    // 4. Four Individual Articulated Dark-Iron Armored Fingers physically wrapping 230° OVER & AROUND the crimson sword hilt!
    const fingerYs = [0.033, 0.011, -0.011, -0.033];
    const fingerScales = [1.0, 1.05, 1.0, 0.90];
    fingerYs.forEach((fyRaw, idx) => {
      const fy = fyRaw * ySign;
      const fs = fingerScales[idx];
      const rK = 0.0114 * fs;
      const rM = 0.0104 * fs;
      const rT = 0.0090 * fs;

      const p0 = [0.010, fy, 0.030];          // knuckle join on dorsal armor plate
      const p1 = [0.031 * fs, fy, 0.012];     // proximal armored phalanx curving forward
      const p2 = [0.027 * fs, fy, -0.016];    // middle armored phalanx clamping squarely across front of hilt!
      const p3 = [0.002, fy, -0.028];         // distal tip tucked firmly into inner palm!

      const kn = new THREE.Mesh(new THREE.SphereGeometry(rK * 1.05, 8, 8), idx === 0 ? goldMat : ironMat);
      kn.position.set(...p0);
      g.add(kn);

      addSeg(p0, p1, rK, rM, ironMat);
      const j1 = new THREE.Mesh(new THREE.SphereGeometry(rM * 1.04, 8, 8), ironMat);
      j1.position.set(...p1);
      g.add(j1);

      addSeg(p1, p2, rM, rM * 0.96, ironMat);
      const j2 = new THREE.Mesh(new THREE.SphereGeometry(rM * 0.98, 8, 8), ironMat);
      j2.position.set(...p2);
      g.add(j2);

      addSeg(p2, p3, rM * 0.94, rT, leatherMat);
      const tip = new THREE.Mesh(new THREE.SphereGeometry(rT, 8, 8), leatherMat);
      tip.position.set(...p3);
      g.add(tip);
    });

    // 5. Opposable Armored Thumb wrapping across upper hilt RIGHT BEHIND the brass guard and locking over the fingers!
    const t0 = [-0.026, 0.030 * ySign, -0.004];
    const t1 = [-0.004, 0.044 * ySign, -0.027];
    const t2 = [0.023, 0.026 * ySign, -0.027];
    addSeg(t0, t1, 0.0135, 0.0118, ironMat);
    const tj1 = new THREE.Mesh(new THREE.SphereGeometry(0.0120, 8, 8), goldMat);
    tj1.position.set(...t1);
    g.add(tj1);
    addSeg(t1, t2, 0.0116, 0.0098, ironMat);
    const tTip = new THREE.Mesh(new THREE.SphereGeometry(0.0098, 8, 8), ironMat);
    tTip.position.set(...t2);
    g.add(tTip);

    return g;
  }

  async _loadModel() {
    const t0 = performance.now();
    const loader = new GLTFLoader();
    const gltf = await loader.loadAsync('./models/ming_jinyiwei_rigged.glb');
    this.model = gltf.scene;

    // Enhance dark-iron Ming armor shading & cast real 3D shadows onto wet courtyard stones
    this.model.traverse((obj) => {
      if (obj.isMesh || obj.isSkinnedMesh) {
        obj.castShadow = true;
        obj.receiveShadow = true;
        obj.frustumCulled = false;
        const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
        for (const m of mats) {
          if (!m) continue;
          m.roughness = 0.52;
          m.metalness = 0.32;
          m.envMapIntensity = 1.15;
          if (m.map) {
            m.map.anisotropy = Math.min(8, this.renderer?.capabilities?.getMaxAnisotropy?.() || 4);
            // Subtle bump detail directly from armor scale albedo so moonlit lantern highlights catch every plate!
            m.bumpMap = m.map;
            m.bumpScale = 0.012;
          }
          m.emissive = new THREE.Color(0x000000);
          m.emissiveIntensity = 0.0;
          m.needsUpdate = true;
          this.skinnedMaterials.push(m);
        }
      }
      if (obj.isBone) {
        this.bones[obj.name] = obj;
      }
    });

    this.pivot.add(this.model);

    // Resolve sanitized GLTFLoader bone names (Three.js strips '.' -> DEF-handR, DEF-spine003, DEF-footL, etc.)
    this.bHandR = this._findBone('DEF-hand.R');
    this.bHandL = this._findBone('DEF-hand.L');
    this.bSpine3 = this._findBone('DEF-spine.003');
    this.bUpperArmR = this._findBone('DEF-upper_arm.R');
    this.bForeArmR = this._findBone('DEF-forearm.R');
    this.bUpperArmL = this._findBone('DEF-upper_arm.L');
    this.bForeArmL = this._findBone('DEF-forearm.L');
    this.bFootL = this._findBone('DEF-foot.L');
    this.bFootR = this._findBone('DEF-foot.R');

    // Mount our independent True-3D Forged Ming Weapon + Articulated Ming Armored Gauntlet Fist
    // COLINEAR with the exact measured sculpted right forearm sleeve:
    //   fore_dir_R = (0, +0.780, +0.626), fist_center_R = (-0.0037, +0.0440, +0.1817)
    // Right-handed basis (det=+1):
    //   +X_w (knuckles / cutting edge) = exact sculpted forearm continuation (0, +0.780, +0.626)
    //   +Y_w (thumb / guard axis)      = (0, -0.626, +0.780)
    //   +Z_w (dorsal back-of-hand)     = (+1, 0, 0)
    this.weaponMount = new THREE.Group();
    this.weaponMount.position.set(-0.0037, 0.044, 0.1817);
    const fxR = new THREE.Vector3(0, 0.780, 0.626).normalize();
    const fyR = new THREE.Vector3(0, -0.626, 0.780).normalize();
    const fzR = new THREE.Vector3(1, 0, 0);
    const mountBasis = new THREE.Matrix4().makeBasis(fxR, fyR, fzR);
    this.weaponMount.quaternion.setFromRotationMatrix(mountBasis);

    // Subtle 14° forward martial saber tilt right inside the clenched armored fist (brass guard flush against index knuckle & thumb!)
    this.weapon3D.root.position.set(0.004, 0.056, 0.0);
    this.weapon3D.root.rotation.set(0.0, 0.0, -0.24);
    this.weaponMount.add(this.weapon3D.root);
    this.weaponMount.add(this._buildMingArmoredGauntlet(true));
    this.weaponMount.add(this.bladeKeyLight);
    if (this.bHandR) {
      this.bHandR.add(this.weaponMount);
    } else {
      this.pivot.add(this.weaponMount);
    }

    // Matching Left Articulated Ming Dark-Iron Armored Gauntlet Fist COLINEAR with exact left forearm sleeve!
    //   fore_dir_L = (0, +0.766, +0.643), fist_center_L = (+0.0119, +0.0391, +0.1894)
    if (this.bHandL) {
      this.leftGauntletMount = new THREE.Group();
      this.leftGauntletMount.position.set(0.0119, 0.0391, 0.1894);
      const fxL = new THREE.Vector3(0, 0.766, 0.643).normalize();
      const fzL = new THREE.Vector3(-1, 0, 0);
      const fyL = new THREE.Vector3().crossVectors(fzL, fxL).normalize();
      const leftBasis = new THREE.Matrix4().makeBasis(fxL, fyL, fzL);
      this.leftGauntletMount.quaternion.setFromRotationMatrix(leftBasis);
      this.leftGauntletMount.add(this._buildMingArmoredGauntlet(false));
      this.bHandL.add(this.leftGauntletMount);
    }

    // Mount tapered 3D flowing crimson war-cape directly onto DEF-spine.003 with natural downward gravity drape!
    this.capeAnchor = new THREE.Group();
    this.capeAnchor.position.set(0.0, 0.10, -0.02);
    this.capeAnchor.rotation.set(-0.24, 0.0, 0.0);
    this.capeAnchor.add(this._build3DCapeMesh());
    if (this.bSpine3) {
      this.bSpine3.add(this.capeAnchor);
    } else {
      this.capeAnchor.position.set(0.0, 1.44, 0.0);
      this.pivot.add(this.capeAnchor);
    }

    // Build Three.js AnimationMixer + register all 11 embedded CC0 60fps skeletal animations!
    this.mixer = new THREE.AnimationMixer(this.model);
    for (const clip of gltf.animations) {
      // Strip horizontal root XZ translation on root/hips so game physics controls exact world position cleanly!
      for (const track of clip.tracks) {
        if (track.name.endsWith('.position') && (track.name.startsWith('root.') || track.name.startsWith('DEF-hips.'))) {
          const vals = track.values;
          const x0 = vals[0];
          const z0 = vals[2];
          for (let i = 0; i < vals.length; i += 3) {
            vals[i] = x0;
            vals[i + 2] = z0;
          }
        }
      }
      const act = this.mixer.clipAction(clip);
      if (['Sword_Attack', 'Roll', 'Hit_Chest', 'Hit_Head', 'Death01', 'Jump_Start'].includes(clip.name)) {
        act.setLoop(THREE.LoopOnce, 1);
        act.clampWhenFinished = clip.name === 'Death01';
      }
      this.actions[clip.name] = act;
    }

    this._fadeTo('Sword_Idle', 0.0);
    this.mixer.update(0.016);
    this.buildMs = Math.round(performance.now() - t0);
    this.ready = true;
    return this;
  }

  _fadeTo(name, fadeSec = 0.14, timeScale = 1.0, forceRestart = false) {
    const next = this.actions[name] || this.actions.Sword_Idle || this.actions.Idle_Loop;
    if (!next) return;
    if (this.currentActionName === name && !forceRestart) {
      next.timeScale = timeScale;
      return;
    }
    const prev = this.currentActionName ? this.actions[this.currentActionName] : null;
    next.reset();
    next.enabled = true;
    next.timeScale = timeScale;
    next.setEffectiveWeight(1.0);
    next.play();
    if (prev && prev !== next && fadeSec > 0) {
      prev.crossFadeTo(next, fadeSec, false);
    } else if (prev && prev !== next) {
      prev.stop();
    }
    this.currentActionName = name;
  }

  setWeaponUpgrade(upgrade) {
    this.weaponUpgrade = upgrade || null;
    if (!upgrade) {
      this.weaponType = 'xiuchundao';
      this.weapon3D.setWeaponType('xiuchundao', null);
      this.trailMat.color.setHex(0xffe2a6);
      this.auraGroundRing.material.opacity = 0;
      this.auraMotesMat.opacity = 0;
      this.bladeKeyLight.intensity = 0;
      return;
    }
    this.weaponType =
      upgrade.id === 'frost'
        ? 'jian'
        : upgrade.id === 'flame'
        ? 'miaodao'
        : upgrade.id === 'wind'
        ? 'yanling_dao'
        : 'xiuchundao';

    this.weapon3D.setWeaponType(this.weaponType, upgrade);
    const col = upgrade.bladeColor || 0xffcf70;
    this.trailMat.color.setHex(col);
    this.auraGroundRing.material.color.setHex(col);
    this.auraGroundRing.material.opacity = 0.20;
    this.auraMotesMat.color.setHex(col);
    this.auraMotesMat.opacity = 0.58;
    this.bladeKeyLight.color.setHex(col);
    this.bladeKeyLight.intensity = 0.85;
  }

  triggerHurtFlash() {
    this.hurtFlash = 1.0;
    if (this.ready && this.actions.Hit_Chest) {
      this._fadeTo('Hit_Chest', 0.06, 1.35, true);
    }
  }

  _update3DCape(dt, t, localVelX, localVelZ, isRolling) {
    if (!this.capeMesh) return;
    const wind = Math.sin(t * 2.3) * 0.18 + Math.sin(t * 4.6) * 0.07;
    const cOut = this.capeChain.step(
      dt,
      wind - localVelX * 0.14,
      -localVelX * 0.85 + (isRolling ? -2.4 : 0)
    );
    const pos = this.capeMesh.geometry.attributes.position;
    const arr = pos.array;
    const cols = this.capeSegX + 1;
    const rows = this.capeSegY + 1;
    const billow = Math.min(0.28, Math.abs(localVelZ) * 0.045 + Math.abs(localVelX) * 0.035 + (isRolling ? 0.18 : 0.03));
    const sway1 = cOut[0] * 0.14;
    const sway2 = cOut[1] * 0.22;

    for (let iy = 0; iy < rows; iy++) {
      const v = iy / this.capeSegY;
      const v2 = v * v;
      for (let ix = 0; ix < cols; ix++) {
        const idx = iy * cols + ix;
        const u = ix / this.capeSegX;
        const o = idx * 3;
        const ripple = Math.sin(t * 5.0 - v * 5.2 + u * 4.0) * 0.038 * v2;
        arr[o] = this.capeBase[o] + (sway1 * v + sway2 * v2) + ripple * 0.35;
        // Natural heavy velvet gravity droop (hangs gracefully downward behind running boots instead of sticking straight out!)
        arr[o + 1] = this.capeBase[o + 1] - 0.16 * v2 + Math.abs(billow) * 0.08 * v2;
        arr[o + 2] = this.capeBase[o + 2] - billow * v2 + ripple - Math.abs(sway2) * 0.05 * v2;
      }
    }
    pos.needsUpdate = true;
    this.capeMesh.geometry.computeVertexNormals();
  }

  _updateBoneSlashTrail(dt, isSlashing) {
    const activeModel = this.weapon3D.models[this.weapon3D.currentType];
    const tipY = activeModel?.userData?.tipY || 1.08;

    if (isSlashing) {
      this.slashTrailActive = 0.18;
      this.root.updateMatrixWorld(true);
      this.weapon3D.weaponPivot.updateWorldMatrix(true, false);

      this._tmpHandBase.set(0, tipY * 0.56, 0).applyMatrix4(this.weapon3D.weaponPivot.matrixWorld);
      this._tmpHandTip.set(0, tipY * 1.04, 0).applyMatrix4(this.weapon3D.weaponPivot.matrixWorld);
      // Convert into hero.root local coordinates so trail follows cleanly
      this.root.worldToLocal(this._tmpHandBase);
      this.root.worldToLocal(this._tmpHandTip);

      this.trailSamples.unshift({
        base: this._tmpHandBase.clone(),
        tip: this._tmpHandTip.clone(),
      });
      if (this.trailSamples.length > this.maxTrailSamples) {
        this.trailSamples.pop();
      }
    } else if (this.slashTrailActive > 0) {
      this.slashTrailActive = Math.max(0, this.slashTrailActive - dt);
      if (this.trailSamples.length > 0) this.trailSamples.pop();
    } else {
      this.trailSamples.length = 0;
    }

    if (this.trailSamples.length >= 3) {
      this.trailMesh.visible = true;
      const curveBase = new THREE.CatmullRomCurve3(this.trailSamples.map((s) => s.base));
      const curveTip = new THREE.CatmullRomCurve3(this.trailSamples.map((s) => s.tip));
      const ptsBase = curveBase.getPoints(this.trailRenderSegs);
      const ptsTip = curveTip.getPoints(this.trailRenderSegs);
      const posAttr = this.trailMesh.geometry.attributes.position;
      const arr = posAttr.array;
      for (let i = 0; i <= this.trailRenderSegs; i++) {
        const b = ptsBase[i];
        const tp = ptsTip[i];
        const o = i * 6;
        arr[o] = b.x;
        arr[o + 1] = b.y;
        arr[o + 2] = b.z;
        arr[o + 3] = tp.x;
        arr[o + 4] = tp.y;
        arr[o + 5] = tp.z;
      }
      posAttr.needsUpdate = true;
      this.trailMat.opacity = Math.min(0.76, (this.slashTrailActive / 0.18) * 0.76);
    } else {
      this.trailMesh.visible = false;
      this.trailMat.opacity = 0.0;
    }
  }

  update(dt, t, state) {
    if (!this.ready || !this.mixer) return;
    const dts = Math.min(Math.max(dt, 0.001), 0.05);

    const teleported = !this.hasInitPos || state.pos.distanceTo(this.prevPos) > 0.65;
    if (teleported) {
      this.capeChain.reset();
      this.trailSamples.length = 0;
    }
    const vx = teleported ? 0 : (state.pos.x - this.prevPos.x) / dts;
    const vz = teleported ? 0 : (state.pos.z - this.prevPos.z) / dts;
    this.prevPos.copy(state.pos);
    this.hasInitPos = true;

    this.root.position.copy(state.pos);

    // 1. TRUE 360° NATURAL BODY TURNING!
    //    When walking/running/rolling, face smoothly toward actual 3D travel heading (shows full 3D side/back profile!).
    //    When attacking/parrying/idle, square up crisply toward the Boss!
    const dxB = (state.bossPos?.x ?? 0) - state.pos.x;
    const dzB = (state.bossPos?.z ?? 2) - state.pos.z;
    const bossYaw = Math.atan2(dxB, dzB);
    const speed = Math.max(state.speed || 0, Math.hypot(vx, vz));

    let targetYaw = bossYaw;
    if (typeof state.lockFacingYaw === 'number') {
      targetYaw = state.lockFacingYaw;
    } else if (state.action === 'dash' || (state.action === 'idle' && speed > 0.35)) {
      // Turn body smoothly along true travel vector (so walking/strafing looks 100% anatomically natural in 3D!)
      targetYaw = typeof state.facingYaw === 'number' ? state.facingYaw : Math.atan2(vx, vz);
    }

    if (teleported) {
      this.smoothYaw = targetYaw;
    } else {
      let diff = targetYaw - this.smoothYaw;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      this.smoothYaw += diff * Math.min(1, dts * 10.5);
    }
    this.pivot.rotation.y = this.smoothYaw;

    // 2. Drive 60fps Skeletal AnimationMixer state machine!
    if (state.action === 'dead') {
      this._fadeTo('Death01', 0.12, 1.0);
    } else if (state.action === 'attack') {
      if (state.justStartedAction) {
        this.attackPunch = 1.0;
        this._fadeTo('Sword_Attack', 0.06, 1.55, true);
      } else if (this.currentActionName !== 'Sword_Attack') {
        this._fadeTo('Sword_Attack', 0.06, 1.55, false);
      }
    } else if (state.action === 'dash') {
      if (state.justStartedAction) {
        this._fadeTo('Roll', 0.07, 1.85, true);
      } else if (this.currentActionName !== 'Roll') {
        this._fadeTo('Roll', 0.07, 1.85, false);
      }
    } else if (state.action === 'parry') {
      if (state.justStartedAction) this.parryBrace = 1.0;
      this._fadeTo('Sword_Idle', 0.08, 0.65);
    } else if (this.hurtFlash > 0.35 && this.actions.Hit_Chest) {
      // Keep hit react playing briefly
    } else if (speed > 2.6) {
      // Athletic combat jog matched proportionally to ground speed -> ZERO foot sliding!
      this._fadeTo('Jog_Fwd_Loop', 0.14, THREE.MathUtils.clamp(speed / 3.4, 0.85, 1.45));
    } else if (speed > 0.28) {
      // Natural walking stride matched proportionally to ground speed -> ZERO foot sliding!
      this._fadeTo('Walk_Loop', 0.14, THREE.MathUtils.clamp(speed / 1.75, 0.75, 1.55));
    } else {
      this._fadeTo('Sword_Idle', 0.18, 0.95);
    }

    this.attackPunch = Math.max(0, this.attackPunch - dts * 3.4);
    this.parryBrace = Math.max(0, this.parryBrace - dts * 4.0);
    this.hurtFlash = Math.max(0, this.hurtFlash - dts * 3.8);

    // Advance 60fps skeletal interpolation!
    this.mixer.update(dts);

    // 3. Anatomically solved Ming diagonal chest-guard Parry stance (elbows bent naturally, blade raised across upper chest!)
    if (state.action === 'parry' || this.parryBrace > 0.05) {
      const w = state.action === 'parry' ? 1.0 : this.parryBrace;
      if (this.bUpperArmR) {
        this._tmpEuler.set(1.38 * w, -0.35 * w, -0.78 * w);
        this._tmpQuat.setFromEuler(this._tmpEuler);
        this.bUpperArmR.quaternion.multiply(this._tmpQuat);
      }
      if (this.bForeArmR) {
        this._tmpEuler.set(0.75 * w, 0.35 * w, 0.72 * w);
        this._tmpQuat.setFromEuler(this._tmpEuler);
        this.bForeArmR.quaternion.multiply(this._tmpQuat);
      }
      if (this.bUpperArmL) {
        this._tmpEuler.set(0.55 * w, 0.25 * w, 0.42 * w);
        this._tmpQuat.setFromEuler(this._tmpEuler);
        this.bUpperArmL.quaternion.multiply(this._tmpQuat);
      }
    }

    // 4. Real 3D Foot-Bone Contact Detection -> Wet-Stone Puddle Ripples & Footstep Audio at EXACT boot location!
    if (state.action === 'idle' && speed > 0.35 && typeof state.onFootstep === 'function') {
      this.root.updateMatrixWorld(true);
      if (this.bFootL) {
        this.bFootL.getWorldPosition(this._tmpFootL);
        if (this._tmpFootL.y > 0.175) this.footLHigh = true;
        else if (this.footLHigh && this._tmpFootL.y < 0.135 && t - this.lastFootstepT > 0.16) {
          this.footLHigh = false;
          this.lastFootstepT = t;
          state.onFootstep(new THREE.Vector3(this._tmpFootL.x, 0.02, this._tmpFootL.z), true);
        }
      }
      if (this.bFootR) {
        this.bFootR.getWorldPosition(this._tmpFootR);
        if (this._tmpFootR.y > 0.175) this.footRHigh = true;
        else if (this.footRHigh && this._tmpFootR.y < 0.135 && t - this.lastFootstepT > 0.16) {
          this.footRHigh = false;
          this.lastFootstepT = t;
          state.onFootstep(new THREE.Vector3(this._tmpFootR.x, 0.02, this._tmpFootR.z), false);
        }
      }
    }

    // 5. Animate weapon tassel + update bone-driven 3D swept crescent slash trail!
    const sinY = Math.sin(this.smoothYaw);
    const cosY = Math.cos(this.smoothYaw);
    const localVelX = vx * cosY - vz * sinY;
    const localVelZ = vx * sinY + vz * cosY;

    this.weapon3D.updateBoneAttached(dts, t, localVelX, state.action === 'attack');
    this._updateBoneSlashTrail(dts, state.action === 'attack');

    // 6. Update 3D crimson war-cape attached to DEF-spine.003
    this._update3DCape(dts, t, localVelX, localVelZ, state.action === 'dash');

    // 7. Subtle hit/parry emissive feedback & elemental aura
    for (const m of this.skinnedMaterials) {
      if (this.hurtFlash > 0.02) {
        m.emissive.setHex(0x8a140e);
        m.emissiveIntensity = this.hurtFlash * 0.42;
      } else if (this.parryBrace > 0.05) {
        m.emissive.setHex(0xffe094);
        m.emissiveIntensity = this.parryBrace * 0.07;
      } else {
        m.emissiveIntensity = 0.0;
      }
    }

    if (this.weaponUpgrade) {
      this.auraGroundRing.rotation.z = t * 1.0;
      this.auraGroundRing.material.opacity = 0.18 + Math.sin(t * 3.6) * 0.05;
      this.auraMotes.rotation.y = t * 1.1;
      this.auraMotes.position.y = Math.sin(t * 2.1) * 0.04;
      this.bladeKeyLight.intensity = 0.55 + this.attackPunch * 0.65;
    } else if (this.parryBrace > 0.05) {
      this.bladeKeyLight.intensity = this.parryBrace * 1.1;
    } else {
      this.bladeKeyLight.intensity = 0;
    }
  }
}
