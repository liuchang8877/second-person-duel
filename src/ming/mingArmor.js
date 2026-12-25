// Authentic 3D Ming Dynasty Armor & Equipment Builder (明朝山文甲罩飞鱼服 + 凤翅兜鍪朱红盔缨 + 护心镜 + 吞肩披膊)
import * as THREE from 'three';
import { BONE_INDEX, BONE_NAMES } from './humanoid.js';
import { ellipsoid, roundBox, unionSDF, meshSDF, computeNormals } from './humanoidSdf.js';
import { COL } from './cloth.js';
import {
  V, clamp, sstep, mix, vnoise3, inflate, garmentSDF, axisCut, shell, paint, hem,
  skinDense, skinRigid, skinExplicit, sdfAO, tube, lathe, merge, xform,
} from './outfitsKit.js';
import { robe, innerLayer, sash, skirt, trousers, shoes, armFrame } from './outfits.js';
import { headMatrix, hairCap } from './outfitsHead.js';

const RIG_SLOTS = Array.from({ length: BONE_NAMES.length }, (_, i) => i);
const PI = Math.PI;
const TAU = Math.PI * 2;
const scale3 = (c, k) => [c[0] * k, c[1] * k, c[2] * k];

function bodyWeights(ctx) {
  return (x, y, z, _v, out) => {
    const w = ctx.weightsAt(x, y, z);
    for (let i = 0; i < w.length; i++) out[i] = w[i];
  };
}

/**
 * 1. 明代山文甲胸背铠 (Ming Shanwenjia Scale Cuirass)
 */
function mingCuirass(ctx) {
  const { J, s, prims } = ctx;
  const t = 0.036 * s;
  const items = [];
  for (const p of prims.torso) {
    if (['chest', 'waist', 'belly', 'pec', 'lat', 'trap', 'upperback'].includes(p.tag)) {
      items.push(inflate(p, t, Math.max(p.k, 0.045 * s)));
    }
  }
  const chestPos = J.chest.clone();
  const pecL = ellipsoid(V(0.08 * s, chestPos.y + 0.07 * s, 0.092 * s), V(0.085 * s, 0.085 * s, 0.052 * s));
  pecL.k = 0.035 * s;
  const pecR = ellipsoid(V(-0.08 * s, chestPos.y + 0.07 * s, 0.092 * s), V(0.085 * s, 0.085 * s, 0.052 * s));
  pecR.k = 0.035 * s;
  items.push(pecL, pecR);

  const sdf = garmentSDF(items, 0.04 * s, null, 0.01 * s);
  const waistY = 1.045 * s;
  const ny = J.neck.y;
  const AL = armFrame(ctx, 'L');
  const AR = armFrame(ctx, 'R');

  const clip = (x, y, z) => {
    const cw = waistY - y;
    const cn = Math.min(y - (ny - 0.025 * s), 0.105 * s - Math.hypot(x, z + 0.015 * s));
    const cl = axisCut(x, y, z, AL.sh.clone().addScaledVector(AL.ux, 0.018 * s), AL.ux, 0.15 * s);
    const cr = axisCut(x, y, z, AR.sh.clone().addScaledVector(AR.ux, 0.018 * s), AR.ux, 0.15 * s);
    return Math.max(cw, cn, cl, cr);
  };

  const box = [V(-0.34 * s, waistY - 0.05 * s, -0.24 * s), V(0.34 * s, ny + 0.06 * s, 0.25 * s)];
  let m = shell({ sdf, box, voxel: 0.0145 * s, tris: 4600, clip });
  const ao = sdfAO(m, sdf, { dist: 0.04 * s });
  paint(m, {
    color: (x, y) => {
      const nearWaist = sstep(waistY + 0.04 * s, waistY + 0.008 * s, y);
      const nearCollar = sstep(ny - 0.07 * s, ny - 0.028 * s, y);
      const g = Math.max(nearWaist, nearCollar);
      return [mix(0.84, 1.02, g), mix(0.88, 0.80, g), mix(0.95, 0.44, g)];
    },
    color2: [0.18, 0.15, 0.13],
    cloth: (x, y, z, v) => [0, 0, 0.85, ao[v]],
  });
  m = hem(m, 0.008 * s, 0.015 * s);
  skinDense(m, bodyWeights(ctx), RIG_SLOTS, 2);
  ctx.asm.add('shanwen', m, { uvScale: 2.3 });

  // Gilded Ming collar ring (鎏金立领护项环)
  const collarPts = [];
  for (let i = 0; i <= 24; i++) {
    const a = (i / 24) * TAU;
    collarPts.push([Math.sin(a) * 0.112 * s, ny - 0.025 * s - Math.cos(a) * 0.022 * s, Math.cos(a) * 0.106 * s - 0.012 * s]);
  }
  const collarRing = tube(collarPts, 0.013 * s, { sides: 10, caps: false });
  paint(collarRing, { color: [0.88, 0.68, 0.30], color2: [0.52, 0.38, 0.16], cloth: [0, 0, 1, 1] });
  skinRigid(collarRing, BONE_INDEX.chest);
  ctx.asm.add('bronze', collarRing, { uvScale: 8 });
}

/**
 * 2. 明代鎏金团龙护心镜 + 四角玄铁系带 (Gilded Ming Heart Mirror & Cross Straps)
 */
function mingHeartMirror(ctx) {
  const { J, s } = ctx;
  const cy = J.chest.y + 0.07 * s;
  const cz = 0.150 * s;

  const R = 0.088 * s;
  const prof = [];
  for (let i = 0; i <= 14; i++) {
    const u = i / 14;
    prof.push([u * R, 0.022 * s * Math.cos(u * PI * 0.5)]);
  }
  prof.push([R * 1.03, -0.006 * s], [R * 0.94, -0.008 * s], [0, -0.005 * s]);
  const disc = lathe(prof, 36);
  xform(disc, new THREE.Matrix4().makeRotationX(PI / 2).setPosition(0, cy, cz));
  paint(disc, {
    color: (x, y) => {
      const r = Math.hypot(x, y - cy) / R;
      if (r > 0.78) return [0.95, 0.74, 0.32];
      if (r < 0.34) return [1.0, 0.82, 0.42];
      return [0.74, 0.54, 0.23];
    },
    color2: [0.42, 0.3, 0.14],
    cloth: [0, 0, 1, 1],
  });
  skinRigid(disc, BONE_INDEX.chest);
  ctx.asm.add('bronze', disc, { uvScale: 10 });

  const bezelPts = [];
  for (let i = 0; i <= 32; i++) {
    const a = (i / 32) * TAU;
    bezelPts.push([Math.cos(a) * R * 0.92, cy + Math.sin(a) * R * 0.92, cz + 0.008 * s]);
  }
  const bezel = tube(bezelPts, 0.009 * s, { sides: 8, caps: false });
  paint(bezel, { color: [0.96, 0.76, 0.34], color2: [0.5, 0.35, 0.14], cloth: [0, 0, 1, 1] });
  skinRigid(bezel, BONE_INDEX.chest);
  ctx.asm.add('bronze', bezel, { uvScale: 10 });

  // Four diagonal dark leather straps anchoring the breast mirror
  const straps = [];
  const corners = [
    [[0.052 * s, cy + 0.052 * s, cz + 0.003 * s], [0.145 * s, cy + 0.145 * s, 0.04 * s]],
    [[-0.052 * s, cy + 0.052 * s, cz + 0.003 * s], [-0.145 * s, cy + 0.145 * s, 0.04 * s]],
    [[0.052 * s, cy - 0.052 * s, cz + 0.002 * s], [0.155 * s, cy - 0.17 * s, 0.06 * s]],
    [[-0.052 * s, cy - 0.052 * s, cz + 0.002 * s], [-0.155 * s, cy - 0.17 * s, 0.06 * s]],
  ];
  for (const [p0, p1] of corners) {
    straps.push(tube([p0, p1], 0.010 * s, { sides: 6, flat: 0.4, up: [0, 0, 1], caps: true }));
  }
  const strapMesh = merge(straps);
  paint(strapMesh, { color: [0.16, 0.045, 0.035], color2: [0.09, 0.03, 0.02], cloth: [0, 0, 1, 1] });
  skinRigid(strapMesh, BONE_INDEX.chest);
  ctx.asm.add('leather', strapMesh, { uvScale: 12 });
}

/**
 * 3. 明代山文铁甲披膊 + 鎏金吞肩压边 (Sleek Anatomical Ming Lamellar Shoulder Armor — ZERO golden balloons!)
 */
function mingPauldrons(ctx) {
  const { s, prims } = ctx;
  for (const side of ['L', 'R']) {
    const A = armFrame(ctx, side);
    const boneIdx = BONE_INDEX[`upperArm.${side}`];

    // Contoured SDF mountain-scale shoulder cap hugging the deltoid & upper arm naturally
    const delts = prims.arms[side].filter((p) => ['deltoid', 'upperarm', 'biceps', 'triceps'].includes(p.tag));
    const items = delts.map((p) => inflate(p, 0.032 * s, 0.035 * s));
    const sdf = garmentSDF(items, 0.03 * s, null, 0.008 * s);
    const startCut = A.sh.clone().addScaledVector(A.ux, -0.02 * s);
    const endCut = A.sh.clone().addScaledVector(A.ux, 0.18 * s);

    const clip = (x, y, z) => {
      const p = V(x, y, z);
      const tEnd = p.clone().sub(endCut).dot(A.ux);
      const tStart = startCut.clone().sub(p).dot(A.ux);
      // Open cleanly under armpit so arm rotates smoothly without clipping chest
      const under = A.sh.y - 0.055 * s - y;
      return Math.max(tEnd, tStart, under * 0.45);
    };

    const p0 = A.sh.clone().addScaledVector(A.ux, 0.08 * s);
    const box = [p0.clone().addScalar(-0.22 * s), p0.clone().addScalar(0.22 * s)];
    let plate = shell({ sdf, box, voxel: 0.012 * s, tris: 1200, clip });
    paint(plate, {
      color: (x, y, z) => {
        const dEnd = V(x, y, z).sub(endCut).dot(A.ux);
        const rim = sstep(-0.035 * s, -0.005 * s, dEnd);
        return [mix(0.84, 1.0, rim), mix(0.88, 0.78, rim), mix(0.95, 0.38, rim)];
      },
      color2: [0.22, 0.04, 0.03],
      cloth: [0, 0, 1, 1],
    });
    plate = hem(plate, 0.007 * s, 0.012 * s);
    skinRigid(plate, boneIdx);
    ctx.asm.add('shanwen', plate, { uvScale: 2.8 });

    // Low-profile gilded bronze ridge & embossed Ming shoulder medallion (精致鎏金肩脊与兽面纹章)
    const ridgePts = [];
    for (let i = 0; i <= 10; i++) {
      const u = i / 10;
      const p = A.sh.clone()
        .addScaledVector(A.ux, mix(-0.005, 0.175, u) * s)
        .addScaledVector(A.fy, mix(0.082, 0.058, u) * s);
      ridgePts.push(p.toArray());
    }
    const ridge = tube(ridgePts, (t) => mix(0.016, 0.008, t) * s, { sides: 8, flat: 0.55, up: A.fz.toArray(), caps: true });
    paint(ridge, { color: [0.92, 0.72, 0.30], color2: [0.46, 0.34, 0.14], cloth: [0, 0, 1, 1] });
    skinRigid(ridge, boneIdx);
    ctx.asm.add('bronze', ridge, { uvScale: 10 });
  }
}

/**
 * 4. 明代鎏金革带 + 流畅山文甲裙 + 臂鞲护腕 + 虎头护膝
 */
function mingLimbArmorAndBelt(ctx) {
  const { J, s, prims } = ctx;

  // Wide Ming Imperial Gilded Belt (大明鎏金革带 + 雕花玉带扣)
  const beltY = 1.035 * s;
  const beltPts = [];
  for (let i = 0; i <= 32; i++) {
    const a = (i / 32) * TAU;
    beltPts.push([Math.sin(a) * 0.178 * s, beltY, Math.cos(a) * 0.145 * s]);
  }
  const beltCore = tube(beltPts, 0.036 * s, { sides: 10, flat: 0.42, up: [0, 1, 0], caps: false });
  paint(beltCore, { color: [0.16, 0.04, 0.03], color2: [0.09, 0.02, 0.02], cloth: [0, 0, 1, 1] });
  skinRigid(beltCore, BONE_INDEX.hips);
  ctx.asm.add('leather', beltCore, { uvScale: 8 });

  const beltBronzes = [];
  const buckle = meshSDF(
    roundBox(V(0, beltY, 0.162 * s), V(0.056 * s, 0.034 * s, 0.015 * s), 0.008 * s).d,
    V(-0.08 * s, beltY - 0.06 * s, 0.12 * s),
    V(0.08 * s, beltY + 0.06 * s, 0.20 * s),
    0.005 * s,
    240
  );
  beltBronzes.push(buckle);
  for (let i = 1; i < 8; i++) {
    const a = (i / 8) * TAU;
    const px = Math.sin(a) * 0.183 * s;
    const pz = Math.cos(a) * 0.149 * s;
    beltBronzes.push(tube([[px, beltY - 0.020 * s, pz], [px, beltY + 0.020 * s, pz]], 0.016 * s, { sides: 6, caps: true }));
  }
  const beltMetal = merge(beltBronzes);
  paint(beltMetal, { color: [0.94, 0.73, 0.30], color2: [0.5, 0.36, 0.14], cloth: [0, 0, 1, 1] });
  skinRigid(beltMetal, BONE_INDEX.hips);
  ctx.asm.add('bronze', beltMetal, { uvScale: 10 });

  // Contoured SDF Ming Mountain-Scale Waist/Hip 甲裙 (layered crisply OVER the Feiyu skirt with gilded hem!)
  const hipItems = [];
  for (const p of prims.torso) {
    if (['pelvis', 'waist', 'belly'].includes(p.tag)) hipItems.push(inflate(p, 0.056 * s, 0.05 * s));
  }
  for (const side of ['L', 'R']) {
    for (const p of prims.legs[side]) {
      if (p.tag === 'thigh') hipItems.push(inflate(p, 0.062 * s, 0.05 * s));
    }
  }
  const fauldSDF = garmentSDF(hipItems, 0.05 * s, null, 0.01 * s);
  const fTop = 1.02 * s;
  const fBot = 0.76 * s;
  let fauld = shell({
    sdf: fauldSDF,
    box: [V(-0.34 * s, fBot - 0.04 * s, -0.28 * s), V(0.34 * s, fTop + 0.04 * s, 0.28 * s)],
    voxel: 0.015 * s,
    tris: 2400,
    clip: (x, y) => {
      // Classic Ming front/back riding split revealing crimson-lined Feiyu robe beneath
      const centerSlit = (Math.abs(x) < 0.042 * s && y < 0.94 * s) ? (0.042 * s - Math.abs(x)) : -1;
      return Math.max(y - fTop, fBot - y, centerSlit);
    },
  });
  paint(fauld, {
    color: (x, y) => {
      const hemRim = sstep(fBot + 0.045 * s, fBot + 0.01 * s, y);
      return [mix(0.86, 1.04, hemRim), mix(0.90, 0.80, hemRim), mix(0.96, 0.42, hemRim)];
    },
    color2: [0.42, 0.045, 0.03],
    cloth: [0, 0, 0.92, 1],
  });
  fauld = hem(fauld, 0.008 * s, 0.015 * s);
  skinDense(fauld, bodyWeights(ctx), RIG_SLOTS, 2);
  ctx.asm.add('shanwen', fauld, { uvScale: 2.3 });

  // Forearm Vambraces (玄铁臂鞲护腕) & Gilded Knee Poleyns (虎头护膝)
  for (const side of ['L', 'R']) {
    const A = armFrame(ctx, side);
    const fBone = BONE_INDEX[`lowerArm.${side}`];
    const vStart = A.el.clone().lerp(A.wr, 0.25);
    const vEnd = A.el.clone().lerp(A.wr, 0.94);
    const vambrace = tube([vStart.toArray(), vEnd.toArray()], (u) => mix(0.056, 0.044, u) * s, { sides: 12, caps: true });
    paint(vambrace, { color: [0.78, 0.82, 0.90], color2: [0.2, 0.2, 0.22], cloth: [0, 0, 1, 1] });
    skinRigid(vambrace, fBone);
    ctx.asm.add('shanwen', vambrace, { uvScale: 3.5 });

    const cuff = tube([A.el.clone().lerp(A.wr, 0.86).toArray(), vEnd.toArray()], 0.048 * s, { sides: 12, caps: true });
    paint(cuff, { color: [0.92, 0.72, 0.30], color2: [0.5, 0.36, 0.14], cloth: [0, 0, 1, 1] });
    skinRigid(cuff, fBone);
    ctx.asm.add('bronze', cuff, { uvScale: 10 });

    const kneeJ = J[`lowerLeg.${side}`];
    const kBone = BONE_INDEX[`lowerLeg.${side}`];
    const kPos = kneeJ.clone().add(V(0, 0.015 * s, 0.066 * s));
    const poleyn = meshSDF(
      ellipsoid(kPos, V(0.058 * s, 0.062 * s, 0.032 * s)).d,
      kPos.clone().addScalar(-0.08 * s),
      kPos.clone().addScalar(0.08 * s),
      0.006 * s,
      240
    );
    paint(poleyn, { color: [0.92, 0.72, 0.30], color2: [0.48, 0.34, 0.14], cloth: [0, 0, 1, 1] });
    skinRigid(poleyn, kBone);
    ctx.asm.add('bronze', poleyn, { uvScale: 10 });
  }
}

/**
 * 5. 明代玄铁鎏金半面甲 + 阴影怒目 (Contoured Ming Dark-Iron Lower-Face Battle Visor + Hooded Shadow & Fierce Eyes)
 * Eliminates raw procedural clay face in close-up Second-Person POV, giving an authentic Black-Myth / Ming Guard badass look!
 */
function mingFaceVisor(ctx) {
  const hM = headMatrix(ctx);
  const headBone = BONE_INDEX.head;

  // A. Deep shadow hood wrapping head interior under the brow visor (keeps eyes recessed & dramatic!)
  const hood = meshSDF(
    ellipsoid(V(0, 0.068, 0.008), V(0.086, 0.092, 0.096)).d,
    V(-0.11, -0.04, -0.10),
    V(0.11, 0.17, 0.12),
    0.007,
    600
  );
  paint(hood, { color: [0.025, 0.028, 0.036], color2: [0.015, 0.015, 0.02], cloth: [0, 0, 0.2, 1] });
  xform(hood, hM);
  skinRigid(hood, headBone);
  ctx.asm.add('leather', hood, { uvScale: 10 });

  // B. Contoured Dark-Iron Ming Lower-Face Armor Guard (玄铁半面甲 — covers bridge of nose, cheeks & jaw cleanly)
  const vItems = [
    { ...ellipsoid(V(0, 0.026, 0.046), V(0.080, 0.056, 0.064)), k: 0 },
    { ...ellipsoid(V(0, -0.012, 0.038), V(0.066, 0.038, 0.054)), k: 0.018 },
    // Sharp center nose-bridge ridge
    { ...roundBox(V(0, 0.044, 0.096), V(0.011, 0.024, 0.014), 0.006), k: 0.010 },
  ];
  const vSDF = unionSDF(vItems, 0.014);
  const visor = meshSDF(
    vSDF,
    V(-0.10, -0.06, -0.02),
    V(0.10, 0.08, 0.13),
    0.0055,
    650
  );
  paint(visor, {
    color: (x, y) => {
      const topRim = sstep(0.044, 0.062, y);
      return [mix(0.45, 0.92, topRim), mix(0.48, 0.72, topRim), mix(0.56, 0.30, topRim)];
    },
    color2: [0.1, 0.1, 0.12],
    cloth: [0, 0, 0.9, 1],
  });
  xform(visor, hM);
  skinRigid(visor, headBone);
  ctx.asm.add('shanwen', visor, { uvScale: 5 });

  // C. Two fierce focused pale-gold/steel eyes peering beneath the Ming helmet brow visor!
  const eyes = [];
  for (const sg of [-1, 1]) {
    const eye = meshSDF(
      ellipsoid(V(sg * 0.030, 0.068, 0.098), V(0.016, 0.0055, 0.007)).d,
      V(sg * 0.030 - 0.024, 0.055, 0.084),
      V(sg * 0.030 + 0.024, 0.080, 0.112),
      0.003,
      90
    );
    eyes.push(eye);
  }
  const eyeMesh = merge(eyes);
  paint(eyeMesh, { color: [1.0, 0.92, 0.72], color2: [1.0, 0.92, 0.72], cloth: [0, 0, 1, 1] });
  xform(eyeMesh, hM);
  skinRigid(eyeMesh, headBone);
  ctx.asm.add('eyeGlow', eyeMesh, { uvScale: 4 });
}

/**
 * 6. 明代凤翅兜鍪 + 鎏金盔枪 + 顺滑朱红丝绒长盔缨 + 铁甲顿项
 */
function mingHelmet(ctx) {
  const s = ctx.s;
  const hM = headMatrix(ctx);
  const headBone = BONE_INDEX.head;

  // A. Rounded-conical dark forged Ming iron helmet bowl
  const bowlProf = [
    [0.002, 0.256],
    [0.025, 0.240],
    [0.062, 0.212],
    [0.095, 0.174],
    [0.112, 0.132],
    [0.120, 0.092],
    [0.126, 0.072],
    [0.116, 0.070],
    [0.106, 0.095],
  ];
  const bowl = lathe(bowlProf, 36);
  for (let i = 0; i < bowl.positions.length; i += 3) {
    bowl.positions[i + 2] *= 1.12;
    bowl.positions[i + 2] -= 0.012;
  }
  computeNormals(bowl);
  paint(bowl, { color: [0.76, 0.80, 0.88], color2: [0.16, 0.16, 0.18], cloth: [0, 0, 1, 1] });
  xform(bowl, hM);
  skinRigid(bowl, headBone);
  ctx.asm.add('shanwen', bowl, { uvScale: 4 });

  // B. Gilded Ming Brow Visor (眉庇), Phoenix Wings (凤翅), & Tall Crown Finial (盔枪缨管)
  const giltParts = [];
  const visorPts = [];
  for (let i = 0; i <= 16; i++) {
    const a = -PI * 0.44 + (i / 16) * PI * 0.88;
    visorPts.push([Math.sin(a) * 0.126, 0.088 + Math.cos(a) * 0.015, Math.cos(a) * 0.138 - 0.008]);
  }
  giltParts.push(tube(visorPts, 0.014, { sides: 8, flat: 0.45, up: [0, 1, 0], caps: true }));

  const rimPts = [];
  for (let i = 0; i <= 28; i++) {
    const a = (i / 28) * TAU;
    rimPts.push([Math.sin(a) * 0.123, 0.078, Math.cos(a) * 0.134 - 0.012]);
  }
  giltParts.push(tube(rimPts, 0.009, { sides: 6, caps: false }));

  // Sculpted Ming Phoenix Wings (明代凤翅双翼)
  for (const sg of [-1, 1]) {
    const wingUpper = [
      [sg * 0.055, 0.105, 0.122],
      [sg * 0.118, 0.122, 0.088],
      [sg * 0.162, 0.165, 0.032],
      [sg * 0.178, 0.224, -0.035],
    ];
    const wingLower = [
      [sg * 0.075, 0.092, 0.112],
      [sg * 0.130, 0.105, 0.068],
      [sg * 0.164, 0.144, 0.008],
      [sg * 0.158, 0.192, -0.048],
    ];
    giltParts.push(tube(wingUpper, (t) => mix(0.013, 0.005, t), { sides: 6, flat: 0.42, up: [0, 0, 1], samples: 14, caps: true }));
    giltParts.push(tube(wingLower, (t) => mix(0.011, 0.004, t), { sides: 6, flat: 0.42, up: [0, 0, 1], samples: 12, caps: true }));
  }

  const finial = lathe([
    [0.038, 0.240],
    [0.030, 0.255],
    [0.016, 0.270],
    [0.019, 0.282],
    [0.012, 0.305],
    [0.015, 0.320],
    [0.005, 0.348],
    [0.0, 0.355],
  ], 16);
  for (let i = 0; i < finial.positions.length; i += 3) finial.positions[i + 2] -= 0.012;
  giltParts.push(finial);

  const giltMesh = merge(giltParts);
  paint(giltMesh, { color: [0.96, 0.76, 0.32], color2: [0.5, 0.36, 0.14], cloth: [0, 0, 1, 1] });
  xform(giltMesh, hM);
  skinRigid(giltMesh, headBone);
  ctx.asm.add('bronze', giltMesh, { uvScale: 10 });

  // C. Riveted Ming Neck/Cheek Curtain (明代铁甲顿项)
  const dunParts = [];
  for (let tier = 0; tier < 3; tier++) {
    const y = 0.056 - tier * 0.036;
    const rad = 0.118 + tier * 0.014;
    const pts = [];
    for (let i = 0; i <= 18; i++) {
      const a = 0.75 + (i / 18) * (TAU - 1.50);
      pts.push([Math.sin(a) * rad, y, Math.cos(a) * rad * 1.05 - 0.016]);
    }
    dunParts.push(tube(pts, 0.017, { sides: 6, flat: 0.38, up: [0, 1, 0], caps: true }));
  }
  const dunMesh = merge(dunParts);
  paint(dunMesh, { color: [0.76, 0.80, 0.88], color2: [0.24, 0.035, 0.03], cloth: [0, 0, 1, 1] });
  xform(dunMesh, hM);
  skinRigid(dunMesh, headBone);
  ctx.asm.add('shanwen', dunMesh, { uvScale: 4 });

  // D. Compact Silky Flowing Crimson Ming Plume (饱满垂顺朱红盔缨 — single unified conical silk cascade, NOT separated sticks!)
  const rootBind = V(0, 0.318, -0.012).applyMatrix4(hM);
  const nNodes = 6;
  const plumeLen = 0.42 * s;
  const nodes = [];
  for (let i = 0; i < nNodes; i++) {
    const u = i / (nNodes - 1);
    const p = rootBind.clone().add(V(0, -plumeLen * u * 0.78 + 0.045 * s * Math.sin(u * PI), -plumeLen * u * 0.65 - 0.02 * s));
    nodes.push(p.toArray());
  }
  const chain = ctx.rig.chain({
    name: 'plume',
    parent: 'head',
    nodes,
    pin: [1, 0.35],
    side: [1, 0, 0],
    radius: 0.02 * s,
    mask: COL.HEAD | COL.TORSO,
    drag: 2.0,
    stiff: 0.32,
    flutter: 0.9,
    gravity: 1.0,
  });

  // Sculpt a cohesive full-bodied crimson silk plume core + soft trailing tip
  const plumeCore = tube(nodes, (t) => {
    const belly = Math.sin(Math.pow(t, 0.7) * PI * 0.92);
    return (0.012 + 0.028 * belly) * s * (1 - t * 0.45);
  }, { sides: 10, flat: 0.72, up: [1, 0, 0], samples: 20, caps: true });

  paint(plumeCore, {
    color: (x, y, z) => scale3([0.58, 0.042, 0.030], 0.82 + 0.32 * vnoise3(x * 90, y * 50, z * 90)),
    color2: [0.34, 0.022, 0.018],
    cloth: [0.7, 0.8, 1.0, 1.0],
  });
  const pts = nodes.map((p) => V(...p));
  skinExplicit(plumeCore, (x, y, z) => {
    let best = 1e9, bi = 0, bt = 0;
    for (let i = 0; i < nNodes - 1; i++) {
      const a = pts[i], b = pts[i + 1];
      const bx = b.x - a.x, by = b.y - a.y, bz = b.z - a.z;
      const t = clamp(((x - a.x) * bx + (y - a.y) * by + (z - a.z) * bz) / (bx * bx + by * by + bz * bz), 0, 1);
      const d = Math.hypot(x - a.x - bx * t, y - a.y - by * t, z - a.z - bz * t);
      if (d < best) { best = d; bi = i; bt = t; }
    }
    return [[chain.bone0 + bi, 1 - bt], [chain.bone0 + bi + 1, bt]];
  });
  ctx.asm.add('cloth', plumeCore, { uvScale: 18 });
}

/**
 * Complete Ming Dynasty Imperial Guard / General Wardrobe Recipe (大明锦衣卫山文甲罩飞鱼服)
 */
export function dressMingGeneral(ctx) {
  const INK_SILK = [0.045, 0.065, 0.095];
  const GOLD_TRIM = [0.68, 0.50, 0.20];
  const CRIMSON = [0.46, 0.045, 0.035];

  robe(ctx, {
    name: 'feiyuRobe',
    sleeve: 'narrow',
    sleeveR: 0.062,
    collar: 'cross',
    color: INK_SILK,
    trim: GOLD_TRIM,
    trimW: 0.032,
    cuffTrimW: 0.034,
    lining: CRIMSON,
    waistY: 1.03,
    cuff: -0.02,
    t: 0.018,
    blouse: 0.008,
  });
  innerLayer(ctx, { color: CRIMSON, trim: GOLD_TRIM });

  const tr = trousers(ctx, { color: [0.035, 0.042, 0.058], y1: 0.36, bag: 0.65 });
  shoes(ctx, { color: [0.035, 0.03, 0.028], sole: [0.08, 0.07, 0.06], top: 0.42, boot: true, t: 0.014, mat: 'leather' });

  skirt(ctx, {
    under: tr.sdf,
    name: 'feiyuSkirt',
    y0: 1.04,
    hemY: 0.28,
    n: 20,
    rows: [1.04, 0.91, 0.76, 0.60, 0.44, 0.28],
    pins: [1, 0.58, 0.08, 0.025, 0.015, 0.01],
    slits: [
      { angle: 0.001, top: 0.84 },
      { angle: PI / 2, top: 0.88 },
      { angle: PI, top: 0.84 },
      { angle: -PI / 2, top: 0.88 },
    ],
    color: INK_SILK,
    trim: GOLD_TRIM,
    trimW: 0.042,
    lining: CRIMSON,
    folds: { n: 16, amp: 0.014 },
    dirt: 0.35,
    flare: 0.14,
  });

  sash(ctx, {
    name: 'mingSash',
    y0: 0.99,
    y1: 1.08,
    color: CRIMSON,
    pattern: 'silk',
    knot: [0.08, 0],
    tails: [0.60, 0.50],
    tailW: 0.064,
    cord: GOLD_TRIM,
  });

  mingCuirass(ctx);
  mingHeartMirror(ctx);
  mingPauldrons(ctx);
  mingLimbArmorAndBelt(ctx);

  hairCap(ctx, { color: [0.02, 0.018, 0.016], hairline: 'high' });
  mingFaceVisor(ctx);
  mingHelmet(ctx);
}
