// True 3D Ming Dynasty Armored Warrior Controller (明朝山文甲武将 + 真 3D 绣春刀/龙泉剑/戚家苗刀/雁翎刀 + 布料物理 + 中国剑术骨骼动画)
import * as THREE from 'three';
import { buildBody, bodyBuild, skinMesh, BONE_INDEX, BONE_NAMES } from './humanoid.js';
import { Assembly, buildMeshes } from './humanoidAssembly.js';
import { RigSpec } from './humanoidRig.js';
import { createSkeleton } from './skeleton.js';
import { ClothSim, COL, makeSimBone } from './cloth.js';
import { Animator } from './animator.js';
import { buildWeapon, tasselMesh } from './sword.js';
import { skinRigid, xform, tube, paint, merge } from './outfitsKit.js';
import { dressMingGeneral } from './mingArmor.js';
import {
  createShanwenArmorPBR,
  createMingSilkPBR,
  createMingBronzePBR,
  createDamascusBladePBR,
} from './mingTextures.js';
import { mulberry32, G } from './coreStub.js';

const UPGRADE_TO_WEAPON = {
  default: 'xiuchundao',
  frost: 'jian',
  flame: 'miaodao',
  wind: 'yanling_dao',
};

function createMingMaterials(renderer) {
  const aniso = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  const shanwen = createShanwenArmorPBR(4.5);
  const silk = createMingSilkPBR(4);
  const bronze = createMingBronzePBR(3);
  const steel = createDamascusBladePBR();

  for (const t of [
    shanwen.map, shanwen.normalMap, shanwen.roughnessMap,
    silk.map, silk.normalMap,
    bronze.map, bronze.normalMap,
    steel.map, steel.normalMap,
  ]) {
    if (t) t.anisotropy = aniso;
  }

  const mats = {
    shanwen: new THREE.MeshStandardMaterial({
      map: shanwen.map,
      normalMap: shanwen.normalMap,
      normalScale: new THREE.Vector2(1.45, 1.45),
      roughnessMap: shanwen.roughnessMap,
      roughness: 0.42,
      metalness: 0.86,
      vertexColors: true,
      side: THREE.DoubleSide,
      envMapIntensity: 1.65,
    }),
    bronze: new THREE.MeshStandardMaterial({
      map: bronze.map,
      normalMap: bronze.normalMap,
      normalScale: new THREE.Vector2(1.1, 1.1),
      roughness: 0.28,
      metalness: 0.92,
      vertexColors: true,
      side: THREE.DoubleSide,
      envMapIntensity: 1.75,
    }),
    steel: new THREE.MeshStandardMaterial({
      map: steel.map,
      normalMap: steel.normalMap,
      normalScale: new THREE.Vector2(0.85, 0.85),
      roughness: 0.16,
      metalness: 0.97,
      emissive: new THREE.Color(0x55a8d4),
      emissiveIntensity: 0.28,
      vertexColors: true,
      side: THREE.DoubleSide,
      envMapIntensity: 2.0,
    }),
    cloth: new THREE.MeshStandardMaterial({
      map: silk.map,
      normalMap: silk.normalMap,
      normalScale: new THREE.Vector2(0.75, 0.75),
      roughness: 0.72,
      metalness: 0.08,
      vertexColors: true,
      side: THREE.DoubleSide,
      envMapIntensity: 1.1,
    }),
    leather: new THREE.MeshStandardMaterial({
      roughness: 0.62,
      metalness: 0.14,
      vertexColors: true,
      side: THREE.DoubleSide,
      envMapIntensity: 1.05,
    }),
    lacquer: new THREE.MeshStandardMaterial({
      roughness: 0.24,
      metalness: 0.22,
      vertexColors: true,
      side: THREE.DoubleSide,
      envMapIntensity: 1.4,
    }),
    skin: new THREE.MeshStandardMaterial({
      roughness: 0.65,
      metalness: 0.02,
      vertexColors: true,
      side: THREE.FrontSide,
      envMapIntensity: 0.9,
    }),
    hair: new THREE.MeshStandardMaterial({
      roughness: 0.55,
      metalness: 0.12,
      vertexColors: true,
      side: THREE.DoubleSide,
      envMapIntensity: 1.0,
    }),
    eyeGlow: new THREE.MeshBasicMaterial({
      color: 0xffefc4,
      vertexColors: false,
    }),
  };
  mats.list = Object.values(mats);
  return mats;
}

function buildMingCharacterData(weaponType = 'xiuchundao') {
  const t0 = performance.now();
  const rng = mulberry32(1368); // 洪武元年 1368!
  const b = bodyBuild('hero', mulberry32(1402));
  b.scale = 1.08; // Tall heroic Ming martial officer (~1.92m)
  const body = buildBody({
    kind: 'hero',
    build: b,
    handPoses: { L: 'swordfinger', R: 'grip' },
    faceSeed: 0.42,
    skin: 'neck',
  });
  const s = b.scale;
  const rig = new RigSpec();
  const asm = new Assembly();
  const ctx = {
    kind: 'ming_general',
    seed: 1368,
    rng,
    b,
    s,
    bind: body.bind,
    J: body.bind.J,
    prims: body.prims,
    weightsAt: body.weightsAt,
    rig,
    asm,
  };

  // Sculpted head, neck & hands
  const W = (x, y, z) => body.weightsAt(x, y, z);
  for (const part of [body.body, body.head, body.hands.L, body.hands.R]) {
    if (!part.positions.length) continue;
    skinMesh(part, W, { passes: 2 });
    part.extra.skinIndex = { size: 4, array: part.skin.index };
    part.extra.skinWeight = { size: 4, array: part.skin.weight };
    asm.add('skin', part, { cloth: [1, 0, 1, 1], uvScale: 8 });
  }

  // Authentic Ming Weapon (绣春刀 / 龙泉青霜剑 / 戚家赤霄苗刀 / 御林雁翎刀)
  const wBone = rig.rigid('weapon', 'weapon.R');
  const wp = buildWeapon(weaponType, { s });
  for (const { mat, mesh } of wp.parts) {
    skinRigid(mesh, wBone);
    asm.add(mat, mesh, { uvScale: 16 });
  }
  if (wp.tassel) {
    const c = rig.chain({
      name: 'tassel',
      parent: 'weapon',
      nodes: wp.tassel.nodes,
      pin: [1],
      side: [1, 0, 0],
      radius: 0.012,
      mask: COL.LEGS | COL.PELVIS,
      drag: 1.6,
      stiff: 0.12,
      flutter: 1.0,
      gravity: 1,
    });
    asm.add('cloth', tasselMesh(wp.tassel, c.bone0), { uvScale: 30 });
  }

  // Lacquered Ming scabbard & suspension cords on left hip
  const mount = wp.sheath?.mount ?? 'sheath';
  const mountM = new THREE.Matrix4().makeTranslation(body.bind.J[mount].x, body.bind.J[mount].y, body.bind.J[mount].z);
  const frame = wp.sheath?.frame ?? new THREE.Matrix4();
  for (const [mat, mesh] of wp.sheath?.parts ?? []) {
    xform(mesh, frame);
    xform(mesh, mountM);
    skinRigid(mesh, BONE_INDEX[mount]);
    asm.add(mat, mesh, { uvScale: 10 });
  }
  if (wp.hangers) {
    const cords = [];
    for (const f of [0.22, 0.38]) {
      const a = new THREE.Vector3(0, 0.03, 0.09 + f).applyMatrix4(frame);
      const b2 = a.clone().add(new THREE.Vector3(-0.035 * s, 0.075 * s, 0.01));
      cords.push(tube([a.toArray(), [a.x - 0.01, (a.y + b2.y) / 2, a.z + 0.004], b2.toArray()], 0.0028, { sides: 5, samples: 8 }));
    }
    const cm = merge(cords);
    paint(cm, { color: [0.36, 0.04, 0.03], color2: [0.2, 0.02, 0.02], cloth: [0, 0, 1, 0.8] });
    xform(cm, mountM);
    skinRigid(cm, BONE_INDEX[mount]);
    asm.add('leather', cm, { uvScale: 30 });
  }

  // Dress with full 3D Ming Dynasty Mountain-Scale Armor, Feiyu Robe, Heart Mirror & Phoenix-Wing Helmet!
  dressMingGeneral(ctx);

  const packed = asm.pack();
  const inv = new Float32Array(16 * BONE_NAMES.length);
  body.bind.inverses.forEach((m, i) => inv.set(m.elements, i * 16));
  return {
    scale: s,
    build: b,
    packed,
    rig: rig.toJSON(),
    bindInverses: inv,
    weapon: { bone: wBone, base: wp.base, tip: wp.tip, mount, twoHandGap: wp.twoHandGap ?? 0.11 },
    stats: asm.stats(),
    ms: Math.round(performance.now() - t0),
  };
}

export class MingHero3D {
  constructor(renderer) {
    this.renderer = renderer;
    this.root = new THREE.Group();
    this.root.name = 'MingHero3D';
    this.ready = false;
    this.materials = createMingMaterials(renderer);
    this.weaponType = 'xiuchundao';
    this.hurtFlash = 0;
    this._currentAction = 'idle';
    this._attackToggle = 0;
    this._charGroup = null;
    this._lastPos = new THREE.Vector3(999, 0, 999);
    this.animator = null;
    this.cloth = null;
    this.rig = null;
    this.stats = null;
    this.buildMs = 0;

    this._build('xiuchundao');
  }

  _build(weaponType) {
    // Cleanly dispose previous mesh group when swapping real 3D Ming weapons
    if (this._charGroup) {
      this.root.remove(this._charGroup);
      this._charGroup.traverse((n) => {
        if (n.geometry) n.geometry.dispose();
      });
      this._charGroup = null;
    }

    this.weaponType = weaponType;
    const data = buildMingCharacterData(weaponType);
    this.stats = data.stats;
    this.buildMs = data.ms;

    const s = data.scale;
    const rig = createSkeleton(s);
    const B = rig.bones;

    const extras = data.rig.extras.map((e) => {
      if (e.kind === 'rigid') {
        const bone = new THREE.Bone();
        bone.name = e.name;
        B[e.parent].add(bone);
        return bone;
      }
      return makeSimBone(e.name);
    });
    const allBones = [...rig.list, ...extras];
    const inverses = [];
    for (let i = 0; i < rig.list.length; i++) inverses.push(new THREE.Matrix4().fromArray(data.bindInverses, i * 16));
    for (const e of data.rig.extras) inverses.push(new THREE.Matrix4().fromArray(e.inverse));
    const skeleton = new THREE.Skeleton(allBones, inverses);
    const bindMatrices = inverses.map((m) => m.clone().invert());

    const group = new THREE.Group();
    group.add(rig.root);
    const meshes = buildMeshes(data.packed, this.materials, skeleton, { scale: s, castShadow: true, receiveShadow: true });
    for (const m of meshes) {
      m.frustumCulled = false;
      group.add(m);
    }

    // Keep weapon drawn in right hand & scale 1.15x so Ming Dao/Jian silhouette gleams crisply
    const wBone = extras[data.weapon.bone - rig.list.length];
    B['weapon.R'].add(wBone);
    wBone.position.set(0, 0, 0);
    wBone.quaternion.identity();
    wBone.scale.setScalar(1.14);

    const b = data.build;
    const capsDef = [
      ['upperLeg.L', 'upperLeg.R', 0.13 * b.waist, COL.PELVIS, 0.015, 0.015],
      ['upperLeg.L', 'lowerLeg.L', 0.09 * b.leg + 0.025, COL.LEGS, 0, 0],
      ['upperLeg.R', 'lowerLeg.R', 0.09 * b.leg + 0.025, COL.LEGS, 0, 0],
      ['lowerLeg.L', 'foot.L', 0.06 * b.leg + 0.018, COL.LEGS, 0, 0],
      ['lowerLeg.R', 'foot.R', 0.06 * b.leg + 0.018, COL.LEGS, 0, 0],
      ['spine', 'neck', 0.16 * b.girth + 0.03, COL.TORSO, 0, -0.04],
      ['hips', 'spine', 0.155 * b.waist + 0.03, COL.TORSO | COL.PELVIS, -0.05, 0],
      ['head', 'head', 0.11, COL.HEAD, 0.07, 0.07],
      ['upperArm.L', 'lowerArm.L', 0.065 * b.arm, COL.ARMS, 0, 0],
      ['upperArm.R', 'lowerArm.R', 0.065 * b.arm, COL.ARMS, 0, 0],
    ].map(([a, bb, r, mask, oa, ob]) => ({ a: B[a], b: B[bb], r: r * s, mask, oa: oa * s, ob: ob * s }));

    const capsuleFn = (out) => {
      let n = 0;
      for (const c of capsDef) {
        const ea = c.a.matrixWorld.elements;
        const eb = c.b.matrixWorld.elements;
        const o = n * 8;
        out[o] = ea[12]; out[o + 1] = ea[13] + c.oa; out[o + 2] = ea[14];
        out[o + 3] = eb[12]; out[o + 4] = eb[13] + c.ob; out[o + 5] = eb[14];
        out[o + 6] = c.r; out[o + 7] = c.mask;
        n++;
      }
      return n;
    };

    this._charGroup = group;
    this.root.add(group);
    this.root.updateMatrixWorld(true);

    this.rig = { root: rig.root, bones: B, skeleton, twoHandGap: data.weapon.twoHandGap };
    this.animator = new Animator(this.rig, { heightAt: () => 0, style: 'hero' });
    this.animator.setArmed(true);
    this.animator.setLocomotion({ speed: 0, dirX: 0, dirZ: 1, combat: true, turn: 0 });
    this.animator.feet.reset();
    this.animator.update(0.016, this.root);

    this.cloth = new ClothSim(
      { chains: data.rig.chains, links: data.rig.links },
      allBones,
      bindMatrices,
      { capsules: capsuleFn, rootBone: rig.root, iterations: 5 }
    );
    this.cloth.reset();
    this.cloth.step(0.016, 0);
    this._lastPos.set(999, 0, 999);
    this.ready = true;
  }

  setWeaponUpgrade(upgrade) {
    const nextWeapon = upgrade ? (UPGRADE_TO_WEAPON[upgrade.id] || 'xiuchundao') : 'xiuchundao';
    if (nextWeapon !== this.weaponType) {
      this._build(nextWeapon);
    }
    if (!upgrade) {
      this.materials.steel.emissive.setHex(0x55a8d4);
      this.materials.steel.emissiveIntensity = 0.28;
    } else {
      this.materials.steel.emissive.setHex(upgrade.bladeColor);
      this.materials.steel.emissiveIntensity = 1.15;
    }
  }

  triggerHurtFlash() {
    this.hurtFlash = 0.28;
  }

  update(dt, t, state) {
    if (!this.ready || !this.animator) return;
    G.uTime.value = t;

    // Detect stage-start or teleport jumps BEFORE solving IK so FootPlanter NEVER pins feet to the old spot!
    const jumped = state.pos.distanceTo(this._lastPos) > 0.35;
    this._lastPos.copy(state.pos);

    this.root.position.copy(state.pos);
    this.root.rotation.y = state.facingYaw;
    this.root.updateMatrixWorld(true);

    if (jumped) {
      this.animator.feet.reset();
      this.animator.inert.active = false;
    }

    // Trigger authentic Chinese swordsmanship animations on state transition
    if (state.justStartedAction) {
      if (state.action === 'attack') {
        const clips = ['attack1', 'attack2', 'attack3'];
        const clip = clips[this._attackToggle % clips.length];
        this._attackToggle += 1;
        this.animator.play(clip, { fade: 0.06, speed: 1.55 });
      } else if (state.action === 'parry') {
        this.animator.play('parry', { fade: 0.05, speed: 1.2 });
      } else if (state.action === 'dash') {
        const dClip = state.localDirX > 0.35 ? 'dodgeL'
          : state.localDirX < -0.35 ? 'dodgeR'
          : state.localDirZ < -0.35 ? 'dodgeB'
          : 'dodgeF';
        this.animator.play(dClip, { fade: 0.05, speed: 1.45 });
      } else if (state.action === 'hurt') {
        this.animator.play('hitFront', { fade: 0.04, speed: 1.35 });
      } else if (state.action === 'dead') {
        this.animator.play('death', { fade: 0.08, speed: 1.0 });
      }
    } else if (state.action === 'idle' && this._currentAction !== 'idle') {
      if (this.animator.isActing && !['attack1', 'attack2', 'attack3'].includes(this.animator.current)) {
        this.animator.stop(0.14);
      }
    }
    this._currentAction = state.action;

    // Feed directional footwork into procedural Chinese martial Gait + Two-Bone IK
    this.animator.setLocomotion({
      speed: state.action === 'idle' ? state.speed : 0,
      dirX: state.localDirX,
      dirZ: state.localDirZ,
      combat: true,
      turn: 0,
    });
    if (state.bossPos) {
      this.animator.lookAt(state.bossPos.clone().setY(1.65));
    }

    this.animator.update(dt, this.root);
    this.root.updateMatrixWorld(true);
    if (jumped) {
      this.cloth.reset();
    }
    this.cloth.step(dt, t);

    // Subtle crimson flash on hurt
    if (this.hurtFlash > 0) {
      this.hurtFlash = Math.max(0, this.hurtFlash - dt);
      const k = (this.hurtFlash / 0.28) * 0.65;
      for (const m of this.materials.list) {
        if (m === this.materials.steel) continue;
        m.emissive?.setRGB(k, k * 0.14, k * 0.12);
      }
    } else {
      for (const m of this.materials.list) {
        if (m === this.materials.steel) continue;
        if (m.emissive && m.emissive.r > 0.001) m.emissive.setRGB(0, 0, 0);
      }
    }
  }
}
