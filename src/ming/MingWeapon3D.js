// Independent True-3D Forged Ming Dynasty Weapons (PBR Steel + Brass + 3D Physics Tassel + Smooth 3D Crescent Slash Arc)
// 4 Authentic Ming Weapons:
//   - xiuchundao  : 锦衣 · 绣春刀 (forged slender curved Ming saber, gilded lotus disc guard)
//   - jian        : 明宫 · 龙泉青霜剑 (straight double-edged diamond-ridge sword, ruyi bronze guard, frost shimmer)
//   - miaodao     : 戚家军 · 赤霄长苗刀 (1.42m two-handed sweeping Ming long saber, blackened S-guard, ember edge)
//   - yanling_dao : 御林 · 雁翎流云刀 (flared goose-quill tip Ming saber, brass ferrule, jade-wind glint)

import * as THREE from 'three';
import { MultiPendulumChain } from './physics3.js';

function createForgedSteelTextures() {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 512;
  const ctx = c.getContext('2d');

  const g = ctx.createLinearGradient(0, 0, 128, 0);
  g.addColorStop(0.0, '#5f6873');
  g.addColorStop(0.32, '#99a5b3');
  g.addColorStop(0.52, '#dfe7f0');
  g.addColorStop(0.76, '#8793a1');
  g.addColorStop(1.0, '#4d545e');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 512);

  for (let i = 0; i < 420; i++) {
    const x = Math.random() * 128;
    const y = Math.random() * 512;
    const len = 18 + Math.random() * 55;
    ctx.strokeStyle = i % 2 === 0 ? 'rgba(255,255,255,0.09)' : 'rgba(18,24,32,0.14)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + (Math.random() - 0.5) * 3.5, y + len);
    ctx.stroke();
  }

  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;

  const rc = document.createElement('canvas');
  rc.width = 64;
  rc.height = 256;
  const rctx = rc.getContext('2d');
  const rg = rctx.createLinearGradient(0, 0, 64, 0);
  rg.addColorStop(0, '#464646');
  rg.addColorStop(0.45, '#646464');
  rg.addColorStop(0.85, '#303030');
  rg.addColorStop(1, '#202020');
  rctx.fillStyle = rg;
  rctx.fillRect(0, 0, 64, 256);
  const roughMap = new THREE.CanvasTexture(rc);
  roughMap.colorSpace = THREE.NoColorSpace;

  return { map, roughMap };
}

function buildBladeGeometry({
  length = 1.08,
  baseWidth = 0.058,
  tipWidth = 0.036,
  curveX = -0.085,
  spineThick = 0.013,
  doubleEdge = false,
  flareTip = false,
  segs = 24,
}) {
  const positions = [];
  const uvs = [];
  const indices = [];
  const ringVerts = 5;

  for (let i = 0; i <= segs; i++) {
    const t = i / segs;
    const y = t * length;
    const cx = curveX * t * t;

    let w = THREE.MathUtils.lerp(baseWidth, tipWidth, Math.pow(t, 0.85));
    if (flareTip && t > 0.64 && t < 0.90) {
      w *= 1.0 + Math.sin(((t - 0.64) / 0.26) * Math.PI) * 0.28;
    }
    const pointT = t > 0.86 ? (t - 0.86) / 0.14 : 0;
    const tipScale = 1.0 - pointT * pointT;
    const curW = Math.max(0.0035, w * tipScale);
    const curZ = Math.max(0.0022, spineThick * (1.0 - t * 0.52) * tipScale);

    const pts = doubleEdge
      ? [
          [cx - curW * 0.5, y, 0],
          [cx, y, curZ * 0.88],
          [cx + curW * 0.5, y, 0],
          [cx, y, -curZ * 0.88],
          [cx - curW * 0.5, y, 0],
        ]
      : [
          [cx - curW * 0.45, y, 0],
          [cx - curW * 0.06, y, curZ * 0.72],
          [cx + curW * 0.55, y, 0],
          [cx - curW * 0.06, y, -curZ * 0.72],
          [cx - curW * 0.45, y, 0],
        ];

    for (let k = 0; k < ringVerts; k++) {
      positions.push(pts[k][0], pts[k][1], pts[k][2]);
      uvs.push(k / (ringVerts - 1), t);
    }
  }

  for (let i = 0; i < segs; i++) {
    const r0 = i * ringVerts;
    const r1 = (i + 1) * ringVerts;
    for (let k = 0; k < ringVerts - 1; k++) {
      const a = r0 + k;
      const b = r0 + k + 1;
      const c = r1 + k;
      const d = r1 + k + 1;
      indices.push(a, c, b, b, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

const UP_Y = new THREE.Vector3(0, 1, 0);

export class MingWeapon3D {
  constructor() {
    this.root = new THREE.Group();
    this.weaponPivot = new THREE.Group();
    this.root.add(this.weaponPivot);

    const { map, roughMap } = createForgedSteelTextures();
    this.steelMap = map;
    this.steelRough = roughMap;

    this.bladeMat = new THREE.MeshStandardMaterial({
      map: this.steelMap,
      roughnessMap: this.steelRough,
      color: 0xeaf0f8,
      metalness: 0.76,
      roughness: 0.32,
      emissive: new THREE.Color(0x161c24),
      emissiveIntensity: 0.16,
    });
    this.brassMat = new THREE.MeshStandardMaterial({
      color: 0xa68346,
      metalness: 0.82,
      roughness: 0.36,
    });
    this.darkIronMat = new THREE.MeshStandardMaterial({
      color: 0x383c42,
      metalness: 0.78,
      roughness: 0.44,
    });
    this.gripMat = new THREE.MeshStandardMaterial({
      color: 0x4f1818,
      metalness: 0.08,
      roughness: 0.82,
    });
    this.edgeAuraMat = new THREE.MeshBasicMaterial({
      color: 0xffd27a,
      transparent: true,
      opacity: 0.0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });

    this.models = {};
    this.currentType = 'xiuchundao';
    this.upgrade = null;

    this._buildAllFourWeapons();
    this._buildTassel();
    this._buildCrescentSlashArc();

    this.slashTimer = 0;
    this.slashDur = 0.38;
    this.slashCombo = 0;

    this._tmpDir = new THREE.Vector3();
    this._tmpQuat = new THREE.Quaternion();
    this._tmpEuler = new THREE.Euler();
    this._tmpBase = new THREE.Vector3();
    this._tmpTip = new THREE.Vector3();

    this.tasselChain = new MultiPendulumChain([
      { length: 0.45, reaction: 0.9, damping: 4.2, stiffness: 28, scale: 1.0 },
      { length: 0.40, reaction: 1.1, damping: 3.6, stiffness: 22, scale: 1.1 },
    ]);
  }

  _buildAllFourWeapons() {
    // 1. 锦衣 · 绣春刀 (1.06m forged slender curved Ming saber)
    {
      const g = new THREE.Group();
      const blade = new THREE.Mesh(
        buildBladeGeometry({ length: 1.06, baseWidth: 0.060, tipWidth: 0.038, curveX: -0.082, spineThick: 0.014 }),
        this.bladeMat
      );
      blade.castShadow = true;
      g.add(blade);

      const aura = new THREE.Mesh(
        buildBladeGeometry({ length: 1.07, baseWidth: 0.067, tipWidth: 0.043, curveX: -0.084, spineThick: 0.016 }),
        this.edgeAuraMat
      );
      g.add(aura);

      const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.026, 0.052, 10), this.brassMat);
      collar.position.y = 0.024;
      const guard = new THREE.Mesh(new THREE.CylinderGeometry(0.054, 0.050, 0.014, 18), this.brassMat);
      guard.scale.set(1.16, 1, 0.78);
      const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.018, 0.19, 10), this.gripMat);
      grip.position.y = -0.10;
      const pommel = new THREE.Mesh(new THREE.SphereGeometry(0.022, 10, 8), this.brassMat);
      pommel.position.y = -0.20;
      g.add(collar, guard, grip, pommel);
      g.userData.tipY = 1.06;
      this.models.xiuchundao = g;
      this.weaponPivot.add(g);
    }

    // 2. 明宫 · 龙泉青霜剑 (1.12m straight double-edged diamond Ming Jian)
    {
      const g = new THREE.Group();
      const blade = new THREE.Mesh(
        buildBladeGeometry({ length: 1.12, baseWidth: 0.056, tipWidth: 0.028, curveX: 0.0, spineThick: 0.015, doubleEdge: true }),
        this.bladeMat
      );
      blade.castShadow = true;
      g.add(blade);

      const aura = new THREE.Mesh(
        buildBladeGeometry({ length: 1.13, baseWidth: 0.064, tipWidth: 0.034, curveX: 0.0, spineThick: 0.017, doubleEdge: true }),
        this.edgeAuraMat
      );
      g.add(aura);

      const guardCore = new THREE.Mesh(new THREE.BoxGeometry(0.155, 0.026, 0.030), this.brassMat);
      const wingL = new THREE.Mesh(new THREE.ConeGeometry(0.020, 0.052, 6), this.brassMat);
      wingL.position.set(-0.084, 0.016, 0);
      wingL.rotation.z = 0.75;
      const wingR = wingL.clone();
      wingR.position.x = 0.084;
      wingR.rotation.z = -0.75;
      const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.017, 0.19, 10), this.gripMat);
      grip.position.y = -0.10;
      const pommel = new THREE.Mesh(new THREE.OctahedronGeometry(0.024, 0), this.brassMat);
      pommel.position.y = -0.205;
      g.add(guardCore, wingL, wingR, grip, pommel);
      g.visible = false;
      g.userData.tipY = 1.12;
      this.models.jian = g;
      this.weaponPivot.add(g);
    }

    // 3. 戚家军 · 赤霄长苗刀 (1.36m sweeping anti-cavalry Ming long saber)
    {
      const g = new THREE.Group();
      const blade = new THREE.Mesh(
        buildBladeGeometry({ length: 1.36, baseWidth: 0.056, tipWidth: 0.032, curveX: -0.135, spineThick: 0.015, segs: 26 }),
        this.bladeMat
      );
      blade.castShadow = true;
      g.add(blade);

      const aura = new THREE.Mesh(
        buildBladeGeometry({ length: 1.37, baseWidth: 0.064, tipWidth: 0.038, curveX: -0.137, spineThick: 0.017, segs: 26 }),
        this.edgeAuraMat
      );
      g.add(aura);

      const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.023, 0.025, 0.056, 10), this.darkIronMat);
      collar.position.y = 0.028;
      const guard = new THREE.Mesh(new THREE.CylinderGeometry(0.058, 0.058, 0.014, 18), this.darkIronMat);
      guard.scale.set(1.28, 1, 0.84);
      const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.018, 0.28, 10), this.gripMat);
      grip.position.y = -0.145;
      const pommel = new THREE.Mesh(new THREE.CylinderGeometry(0.021, 0.017, 0.032, 10), this.brassMat);
      pommel.position.y = -0.295;
      g.add(collar, guard, grip, pommel);
      g.visible = false;
      g.userData.tipY = 1.36;
      this.models.miaodao = g;
      this.weaponPivot.add(g);
    }

    // 4. 御林 · 雁翎流云刀 (1.10m Ming goose-quill flared-tip saber)
    {
      const g = new THREE.Group();
      const blade = new THREE.Mesh(
        buildBladeGeometry({ length: 1.10, baseWidth: 0.058, tipWidth: 0.044, curveX: -0.072, spineThick: 0.014, flareTip: true }),
        this.bladeMat
      );
      blade.castShadow = true;
      g.add(blade);

      const aura = new THREE.Mesh(
        buildBladeGeometry({ length: 1.11, baseWidth: 0.066, tipWidth: 0.050, curveX: -0.074, spineThick: 0.016, flareTip: true }),
        this.edgeAuraMat
      );
      g.add(aura);

      const guard = new THREE.Mesh(new THREE.TorusGeometry(0.044, 0.009, 8, 16), this.brassMat);
      guard.rotation.x = Math.PI / 2;
      const plate = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.042, 0.01, 14), this.brassMat);
      const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.018, 0.19, 10), this.gripMat);
      grip.position.y = -0.10;
      const pommel = new THREE.Mesh(new THREE.SphereGeometry(0.022, 10, 8), this.brassMat);
      pommel.position.y = -0.20;
      g.add(guard, plate, grip, pommel);
      g.visible = false;
      g.userData.tipY = 1.10;
      this.models.yanling_dao = g;
      this.weaponPivot.add(g);
    }
  }

  _buildTassel() {
    this.tasselGroup = new THREE.Group();
    this.tasselGroup.position.set(0, -0.205, 0);
    const tasselMat = new THREE.MeshStandardMaterial({
      color: 0x8f1818,
      roughness: 0.80,
      metalness: 0.05,
      side: THREE.DoubleSide,
    });
    this.tasselSeg1 = new THREE.Mesh(new THREE.ConeGeometry(0.014, 0.12, 7), tasselMat);
    this.tasselSeg1.position.y = -0.06;
    this.tasselSeg1.rotation.x = Math.PI;
    this.tasselPivot2 = new THREE.Group();
    this.tasselPivot2.position.y = -0.11;
    this.tasselSeg2 = new THREE.Mesh(new THREE.ConeGeometry(0.020, 0.14, 7), tasselMat);
    this.tasselSeg2.position.y = -0.07;
    this.tasselSeg2.rotation.x = Math.PI;
    this.tasselPivot2.add(this.tasselSeg2);
    this.tasselGroup.add(this.tasselSeg1, this.tasselPivot2);
    this.weaponPivot.add(this.tasselGroup);
  }

  _buildCrescentSlashArc() {
    // True 3D calligraphic curved crescent slash ribbon (24 smooth curved subdivisions along the blade tip outer 36%!)
    this.arcSegs = 24;
    const positions = new Float32Array((this.arcSegs + 1) * 2 * 3);
    const uvs = new Float32Array((this.arcSegs + 1) * 2 * 2);
    const indices = [];

    for (let i = 0; i <= this.arcSegs; i++) {
      const u = i / this.arcSegs; // 0 = bright leading blade edge, 1 = trailing tapered tail
      uvs[i * 4] = u;
      uvs[i * 4 + 1] = 0;
      uvs[i * 4 + 2] = u;
      uvs[i * 4 + 3] = 1;
      if (i < this.arcSegs) {
        const a = i * 2;
        const b = a + 1;
        const c = a + 2;
        const d = a + 3;
        indices.push(a, b, c, b, d, c);
      }
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
    geo.setIndex(indices);

    // Razor-sharp calligraphic crescent alpha mask (softly feathered on ALL 4 sides — ZERO sharp polygon corners!)
    const rc = document.createElement('canvas');
    rc.width = 256;
    rc.height = 64;
    const rctx = rc.getContext('2d');
    const gx = rctx.createLinearGradient(0, 0, 256, 0);
    gx.addColorStop(0.0, 'rgba(255,255,255,0.0)');
    gx.addColorStop(0.08, 'rgba(255,252,235,0.92)');
    gx.addColorStop(0.32, 'rgba(255,222,158,0.58)');
    gx.addColorStop(0.72, 'rgba(255,176,92,0.18)');
    gx.addColorStop(1.0, 'rgba(255,140,60,0.0)');
    rctx.fillStyle = gx;
    rctx.fillRect(0, 0, 256, 64);

    rctx.globalCompositeOperation = 'destination-in';
    const gy = rctx.createLinearGradient(0, 0, 0, 64);
    gy.addColorStop(0.0, 'rgba(255,255,255,0.0)');
    gy.addColorStop(0.35, 'rgba(255,255,255,0.55)');
    gy.addColorStop(0.82, 'rgba(255,255,255,1.0)');
    gy.addColorStop(1.0, 'rgba(255,255,255,0.0)');
    rctx.fillStyle = gy;
    rctx.fillRect(0, 0, 256, 64);

    const ribbonTex = new THREE.CanvasTexture(rc);
    ribbonTex.colorSpace = THREE.SRGBColorSpace;

    this.ribbonMat = new THREE.MeshBasicMaterial({
      map: ribbonTex,
      color: 0xffe4aa,
      transparent: true,
      opacity: 0.0,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.ribbonMesh = new THREE.Mesh(geo, this.ribbonMat);
    this.ribbonMesh.frustumCulled = false;
    this.ribbonMesh.visible = false;
    this.root.add(this.ribbonMesh);
  }

  _evalSlashAngles(arc, combo) {
    if (combo === 0) {
      // Sweeping diagonal Ming cleave forward in +Z toward Boss camera!
      return {
        rx: THREE.MathUtils.lerp(0.52, 1.34, arc),
        ry: THREE.MathUtils.lerp(0.86, -0.88, arc),
        rz: THREE.MathUtils.lerp(-0.42, 1.28, arc),
        extraZ: Math.sin(arc * Math.PI) * 0.16,
      };
    }
    // Reverse rising diagonal slash
    return {
      rx: THREE.MathUtils.lerp(1.28, 0.56, arc),
      ry: THREE.MathUtils.lerp(-0.82, 0.88, arc),
      rz: THREE.MathUtils.lerp(1.36, -0.52, arc),
      extraZ: Math.sin(arc * Math.PI) * 0.16,
    };
  }

  setWeaponType(type, upgrade = null) {
    this.currentType = this.models[type] ? type : 'xiuchundao';
    this.upgrade = upgrade;
    for (const [k, m] of Object.entries(this.models)) {
      m.visible = k === this.currentType;
    }

    if (upgrade && upgrade.bladeColor) {
      const col = new THREE.Color(upgrade.bladeColor);
      this.edgeAuraMat.color.copy(col);
      this.edgeAuraMat.opacity = 0.12; // Crisp metallic edge shimmer, NEVER washes out face/armor!
      this.bladeMat.emissive.copy(col);
      this.bladeMat.emissiveIntensity = 0.08;
      this.ribbonMat.color.copy(col);
    } else {
      this.edgeAuraMat.opacity = 0.0;
      this.bladeMat.emissive.setHex(0x000000);
      this.bladeMat.emissiveIntensity = 0.0;
      this.ribbonMat.color.setHex(0xffe2a6);
    }
  }

  triggerSlash(comboStep = 0) {
    this.slashTimer = this.slashDur;
    this.slashCombo = comboStep % 2;
  }

  /**
   * Lightweight update when weapon is welded directly onto a real 3D skeleton DEF-hand.R bone:
   * keeps blade rigidly in hand grip while driving the Physics3 crimson silk tassel & subtle elemental shimmer!
   */
  updateBoneAttached(dt, t, velX = 0, isAttacking = false) {
    this.weaponPivot.position.set(0, 0, 0);
    this.weaponPivot.rotation.set(0, 0, 0);
    if (this.ribbonMesh) this.ribbonMesh.visible = false;

    const wind = Math.sin(t * 2.6) * 0.16;
    const tOut = this.tasselChain.step(dt, wind - velX * 0.14, -velX * 0.75 + (isAttacking ? 3.2 : 0));
    this.tasselGroup.rotation.z = tOut[0] * 0.50;
    this.tasselGroup.rotation.x = Math.abs(tOut[0]) * 0.22 + 0.16;
    this.tasselPivot2.rotation.z = tOut[1] * 0.60;

    if (this.upgrade) {
      this.edgeAuraMat.opacity = 0.10 + Math.sin(t * 5.2) * 0.03 + (isAttacking ? 0.12 : 0);
    }
  }

  update(dt, t, poseName, poseSocket, parryAimPos, isMirrored, velX) {
    const activeModel = this.models[this.currentType];
    const tipY = activeModel?.userData?.tipY || 1.08;
    const signX = isMirrored ? -1 : 1;

    this.weaponPivot.position.set(poseSocket.x * signX, poseSocket.y, poseSocket.z);

    if (poseName !== 'attack') {
      this.slashTimer = 0;
    }

    if (poseName === 'attack' && this.slashTimer > 0) {
      this.slashTimer = Math.max(0, this.slashTimer - dt);
      const p = 1.0 - this.slashTimer / this.slashDur;
      const easeArc = (u) =>
        u < 0.18
          ? (u / 0.18) * 0.14
          : 0.14 + 0.86 * (1.0 - Math.pow(1.0 - (u - 0.18) / 0.82, 2.8));

      const curArc = easeArc(p);
      const cur = this._evalSlashAngles(curArc, this.slashCombo);
      this.weaponPivot.position.z += cur.extraZ;
      this.weaponPivot.rotation.set(cur.rx, cur.ry, cur.rz);

      // Analytically sample 24 smooth curved crescent points behind the current blade angle!
      const trailSpan = Math.min(curArc, 0.52);
      if (trailSpan > 0.04) {
        this.ribbonMesh.visible = true;
        const posAttr = this.ribbonMesh.geometry.attributes.position;
        const arr = posAttr.array;

        for (let i = 0; i <= this.arcSegs; i++) {
          const frac = i / this.arcSegs; // 0 = blade edge, 1 = tail end
          const sampleArc = Math.max(0, curArc - frac * trailSpan);
          const sa = this._evalSlashAngles(sampleArc, this.slashCombo);
          this._tmpEuler.set(sa.rx, sa.ry, sa.rz);
          this._tmpQuat.setFromEuler(this._tmpEuler);

          // Razor-thin crescent width along outer 36% of blade, tapering gracefully at tail!
          const innerR = tipY * THREE.MathUtils.lerp(0.62, 0.90, frac);
          const outerR = tipY * (1.03 - frac * 0.05);

          this._tmpBase.set(0, innerR, 0).applyQuaternion(this._tmpQuat);
          this._tmpTip.set(0, outerR, 0).applyQuaternion(this._tmpQuat);

          const ox = poseSocket.x * signX;
          const oy = poseSocket.y;
          const oz = poseSocket.z + sa.extraZ;

          const o = i * 6;
          arr[o] = ox + this._tmpBase.x;
          arr[o + 1] = oy + this._tmpBase.y;
          arr[o + 2] = oz + this._tmpBase.z;
          arr[o + 3] = ox + this._tmpTip.x;
          arr[o + 4] = oy + this._tmpTip.y;
          arr[o + 5] = oz + this._tmpTip.z;
        }
        posAttr.needsUpdate = true;
        const fade = Math.sin(Math.min(1, p / 0.92) * Math.PI);
        this.ribbonMat.opacity = 0.72 * fade;
      } else {
        this.ribbonMesh.visible = false;
      }
    } else if (poseName === 'attack') {
      // Settled end-of-slash hold
      const end = this._evalSlashAngles(1.0, this.slashCombo);
      this.weaponPivot.rotation.set(end.rx, end.ry, end.rz);
      this.ribbonMesh.visible = false;
    } else if (poseName === 'parry' && parryAimPos) {
      // Pixel-exact 3D Quaternion alignment straight from right-hand hilt through bracing left palm & out toward Boss!
      this._tmpDir.set(
        parryAimPos.x - poseSocket.x,
        parryAimPos.y - poseSocket.y,
        parryAimPos.z - poseSocket.z
      ).normalize();
      this._tmpQuat.setFromUnitVectors(UP_Y, this._tmpDir);
      // Roll blade slightly so broad steel flat gleams toward camera moonlight
      const roll = new THREE.Quaternion().setFromAxisAngle(UP_Y, 0.55);
      this._tmpQuat.multiply(roll);
      this.weaponPivot.quaternion.copy(this._tmpQuat);
      this.ribbonMesh.visible = false;
    } else if (poseName === 'dash') {
      // Aerodynamic low-drawn evasive saber aimed cleanly down-outward-forward (NEVER pointing straight up!)
      this._tmpDir.set(-0.62 * signX, -0.74, 0.48).normalize();
      this._tmpQuat.setFromUnitVectors(UP_Y, this._tmpDir);
      const roll = new THREE.Quaternion().setFromAxisAngle(UP_Y, 0.65 * signX);
      this._tmpQuat.multiply(roll);
      this.weaponPivot.quaternion.copy(this._tmpQuat);
      this.ribbonMesh.visible = false;
    } else {
      // Idle combat readiness: held firmly down-left-forward toward Boss camera, broad steel bevel gleaming in moonlight!
      const subtleBreath = Math.sin(t * 2.1) * 0.012;
      this._tmpDir.set(-0.68, -0.46 + subtleBreath, 0.58).normalize();
      this._tmpQuat.setFromUnitVectors(UP_Y, this._tmpDir);
      const roll = new THREE.Quaternion().setFromAxisAngle(UP_Y, 0.72);
      this._tmpQuat.multiply(roll);
      this.weaponPivot.quaternion.copy(this._tmpQuat);
      this.ribbonMesh.visible = false;
    }

    // Physics3 3D crimson silk tassel swinging from pommel
    const wind = Math.sin(t * 2.6) * 0.16;
    const tOut = this.tasselChain.step(dt, wind - velX * 0.14, -velX * 0.75 + (this.slashTimer > 0.2 ? 3.2 : 0));
    this.tasselGroup.rotation.z = tOut[0] * 0.50;
    this.tasselGroup.rotation.x = Math.abs(tOut[0]) * 0.22 + 0.16;
    this.tasselPivot2.rotation.z = tOut[1] * 0.60;

    if (this.upgrade) {
      this.edgeAuraMat.opacity = 0.10 + Math.sin(t * 5.2) * 0.03 + (this.slashTimer > 0 ? 0.12 : 0);
    }
  }
}
