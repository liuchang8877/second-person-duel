// 60fps JS port of LangCore Live2D Studio's Physics3 MultiPendulumChain + OneEuroFilter
// + 4x4 Cubic Bernstein Bezier FFD with Ground-Pin Lock (v = 0 pinned strictly to courtyard stone).
// Inspired by Misakago/langcore-live2d-studio (bezierWarp.ts & physics.ts).

export class MultiPendulumChain {
  constructor(configs) {
    this.configs = configs.map((c) => ({
      length: c.length ?? 1.0,
      reaction: c.reaction ?? 0.65,
      damping: c.damping ?? 4.5,
      stiffness: c.stiffness ?? 26.0,
      scale: c.scale ?? 1.0,
    }));
    this.nodes = this.configs.map(() => ({ angle: 0, vel: 0, prevAngle: 0 }));
  }

  reset() {
    for (const n of this.nodes) {
      n.angle = 0;
      n.vel = 0;
      n.prevAngle = 0;
    }
  }

  step(dtRaw, targetAngle, rootImpulse, stiffnessMult = 1.0, dampingMult = 1.0) {
    const dt = Math.min(Math.max(dtRaw, 0.001), 0.05);
    let parentAccel = rootImpulse;
    let parentAngle = targetAngle;
    const out = new Float32Array(this.configs.length);

    for (let i = 0; i < this.configs.length; i++) {
      const cfg = this.configs[i];
      const st = this.nodes[i];
      st.prevAngle = st.angle;

      const k = (cfg.stiffness * stiffnessMult) / Math.max(0.35, cfg.length);
      const c = cfg.damping * dampingMult;
      const force = (parentAngle - st.angle) * k + parentAccel * cfg.reaction;

      st.vel += force * dt;
      st.vel *= Math.exp(-c * dt);
      st.angle += st.vel * dt;

      // Soft physical saturation clamp
      if (st.angle > 1.35) {
        st.angle = 1.35;
        st.vel *= -0.2;
      } else if (st.angle < -1.35) {
        st.angle = -1.35;
        st.vel *= -0.2;
      }

      const segVel = (st.angle - st.prevAngle) / Math.max(0.001, dt);
      parentAccel = parentAccel * 0.45 + segVel * 0.95;
      parentAngle = st.angle * 0.85 + targetAngle * 0.15;
      out[i] = Math.max(-1.25, Math.min(1.25, st.angle * cfg.scale));
    }
    return out;
  }
}

export class OneEuroFilter {
  constructor(minCutoff = 1.6, beta = 0.06, dCutoff = 1.0) {
    this.minCutoff = minCutoff;
    this.beta = beta;
    this.dCutoff = dCutoff;
    this.xPrev = null;
    this.dxPrev = 0;
  }

  _alpha(cutoff, dt) {
    const tau = 1.0 / (2.0 * Math.PI * cutoff);
    return 1.0 / (1.0 + tau / Math.max(0.001, dt));
  }

  filter(x, dt) {
    if (this.xPrev === null) {
      this.xPrev = x;
      return x;
    }
    const dx = (x - this.xPrev) / Math.max(0.001, dt);
    const ad = this._alpha(this.dCutoff, dt);
    const dxHat = ad * dx + (1.0 - ad) * this.dxPrev;
    const cutoff = this.minCutoff + this.beta * Math.abs(dxHat);
    const a = this._alpha(cutoff, dt);
    const xHat = a * x + (1.0 - a) * this.xPrev;
    this.xPrev = xHat;
    this.dxPrev = dxHat;
    return xHat;
  }

  reset(val = null) {
    this.xPrev = val;
    this.dxPrev = 0;
  }
}

/**
 * Precompute Bernstein cubic basis B_0..B_3(t) for a 1D sample grid [0..1].
 * Returns Float32Array of length count * 4.
 */
export function precomputeBernstein3(count) {
  const out = new Float32Array(count * 4);
  for (let i = 0; i < count; i++) {
    const t = count > 1 ? i / (count - 1) : 0;
    const s = 1 - t;
    const s2 = s * s;
    const t2 = t * t;
    const o = i * 4;
    out[o] = s2 * s;
    out[o + 1] = 3 * s2 * t;
    out[o + 2] = 3 * s * t2;
    out[o + 3] = t2 * t;
  }
  return out;
}

/**
 * Evaluate a 4x4 Cubic Bezier FFD control grid (grid[row*4 + col], row 0 = feet bottom, row 3 = helmet top)
 * directly onto a subdivided 3D relief vertex buffer.
 * Row 0 (v = 0) stays strictly pinned to ground when grid[0..3] == 0 -> ZERO foot-skating!
 */
export function applyBezierFFD3D(basePos, outPos, cols, rows, bu, bv, dxGrid, dyGrid, dzGrid) {
  let vi = 0;
  // BufferGeometry PlaneGeometry iterates row from top (iy = 0 -> v = 1) to bottom (iy = rows-1 -> v = 0)
  for (let iy = 0; iy < rows; iy++) {
    const vIdx = (rows - 1 - iy) * 4;
    const bv0 = bv[vIdx];
    const bv1 = bv[vIdx + 1];
    const bv2 = bv[vIdx + 2];
    const bv3 = bv[vIdx + 3];

    // Pre-blend row contributions for the 4 columns (huge 60fps speedup!)
    let rx0 = 0, rx1 = 0, rx2 = 0, rx3 = 0;
    let ry0 = 0, ry1 = 0, ry2 = 0, ry3 = 0;
    let rz0 = 0, rz1 = 0, rz2 = 0, rz3 = 0;

    rx0 = bv0 * dxGrid[0] + bv1 * dxGrid[4] + bv2 * dxGrid[8] + bv3 * dxGrid[12];
    rx1 = bv0 * dxGrid[1] + bv1 * dxGrid[5] + bv2 * dxGrid[9] + bv3 * dxGrid[13];
    rx2 = bv0 * dxGrid[2] + bv1 * dxGrid[6] + bv2 * dxGrid[10] + bv3 * dxGrid[14];
    rx3 = bv0 * dxGrid[3] + bv1 * dxGrid[7] + bv2 * dxGrid[11] + bv3 * dxGrid[15];

    ry0 = bv0 * dyGrid[0] + bv1 * dyGrid[4] + bv2 * dyGrid[8] + bv3 * dyGrid[12];
    ry1 = bv0 * dyGrid[1] + bv1 * dyGrid[5] + bv2 * dyGrid[9] + bv3 * dyGrid[13];
    ry2 = bv0 * dyGrid[2] + bv1 * dyGrid[6] + bv2 * dyGrid[10] + bv3 * dyGrid[14];
    ry3 = bv0 * dyGrid[3] + bv1 * dyGrid[7] + bv2 * dyGrid[11] + bv3 * dyGrid[15];

    rz0 = bv0 * dzGrid[0] + bv1 * dzGrid[4] + bv2 * dzGrid[8] + bv3 * dzGrid[12];
    rz1 = bv0 * dzGrid[1] + bv1 * dzGrid[5] + bv2 * dzGrid[9] + bv3 * dzGrid[13];
    rz2 = bv0 * dzGrid[2] + bv1 * dzGrid[6] + bv2 * dzGrid[10] + bv3 * dzGrid[14];
    rz3 = bv0 * dzGrid[3] + bv1 * dzGrid[7] + bv2 * dzGrid[11] + bv3 * dzGrid[15];

    for (let ix = 0; ix < cols; ix++) {
      const uIdx = ix * 4;
      const bu0 = bu[uIdx];
      const bu1 = bu[uIdx + 1];
      const bu2 = bu[uIdx + 2];
      const bu3 = bu[uIdx + 3];

      const o = vi * 3;
      outPos[o] = basePos[o] + bu0 * rx0 + bu1 * rx1 + bu2 * rx2 + bu3 * rx3;
      outPos[o + 1] = basePos[o + 1] + bu0 * ry0 + bu1 * ry1 + bu2 * ry2 + bu3 * ry3;
      outPos[o + 2] = basePos[o + 2] + bu0 * rz0 + bu1 * rz1 + bu2 * rz2 + bu3 * rz3;
      vi++;
    }
  }
}
