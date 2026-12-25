import * as THREE from 'three';

function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

// High-detail dark wet slate flagstones color-matched to courtyard-backdrop.webp
export function createStoneTextures() {
  const size = 1024;
  const diffC = makeCanvas(size, size);
  const dCtx = diffC.getContext('2d');
  const roughC = makeCanvas(size, size);
  const rCtx = roughC.getContext('2d');
  const bumpC = makeCanvas(size, size);
  const bCtx = bumpC.getContext('2d');

  // Deep wet mortar base
  dCtx.fillStyle = '#090d13';
  dCtx.fillRect(0, 0, size, size);
  rCtx.fillStyle = '#d8d8d8';
  rCtx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#181818';
  bCtx.fillRect(0, 0, size, size);

  const rows = 6;
  const rowH = size / rows;
  let seed = 1337;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  for (let r = 0; r < rows; r++) {
    const cols = r % 2 === 0 ? 4 : 5;
    const colW = size / cols;
    const offsetX = r % 2 === 0 ? 0 : colW * 0.45;

    for (let c = -1; c <= cols; c++) {
      const x = c * colW + offsetX;
      const y = r * rowH;
      const gap = 5 + rand() * 3;
      const rx = x + gap * 0.5;
      const ry = y + gap * 0.5;
      const rw = colW - gap;
      const rh = rowH - gap;

      // Slate-blue / cold wet basalt tones matching the rainy temple courtyard
      const base = 24 + Math.floor(rand() * 20);
      const warmTint = rand() < 0.22 ? 6 : 0;
      const rCol = base + warmTint;
      const gCol = base + 5 + Math.floor(warmTint * 0.5);
      const bCol = base + 14;

      const grad = dCtx.createLinearGradient(rx, ry, rx + rw, ry + rh);
      grad.addColorStop(0, `rgb(${rCol + 7}, ${gCol + 8}, ${bCol + 10})`);
      grad.addColorStop(0.55, `rgb(${rCol}, ${gCol}, ${bCol})`);
      grad.addColorStop(1, `rgb(${Math.max(10, rCol - 8)}, ${Math.max(12, gCol - 8)}, ${Math.max(16, bCol - 8)})`);
      dCtx.fillStyle = grad;
      dCtx.fillRect(rx, ry, rw, rh);

      // Stone surface height for bump map
      const bh = 150 + Math.floor(rand() * 55);
      bCtx.fillStyle = `rgb(${bh},${bh},${bh})`;
      bCtx.fillRect(rx + 2, ry + 2, rw - 4, rh - 4);

      // Wetness variation (darker roughness = glossy rain mirror!)
      const isWetSlab = rand() < 0.58;
      const roughVal = isWetSlab ? (22 + Math.floor(rand() * 34)) : (76 + Math.floor(rand() * 48));
      rCtx.fillStyle = `rgb(${roughVal},${roughVal},${roughVal})`;
      rCtx.fillRect(rx + 2, ry + 2, rw - 4, rh - 4);

      // Micro pitting & weathered scratches
      for (let k = 0; k < 52; k++) {
        const px = rx + 4 + rand() * Math.max(4, rw - 8);
        const py = ry + 4 + rand() * Math.max(4, rh - 8);
        const sz = 2 + rand() * 5;
        const delta = (rand() - 0.5) * 24;
        dCtx.fillStyle = `rgba(${Math.max(0, rCol + delta)},${Math.max(0, gCol + delta)},${Math.max(0, bCol + delta + 4)},0.34)`;
        dCtx.fillRect(px, py, sz, sz * 0.7);
        const bv = Math.max(40, Math.min(240, bh + delta * 1.4));
        bCtx.fillStyle = `rgba(${bv},${bv},${bv},0.4)`;
        bCtx.fillRect(px, py, sz, sz);
      }

      // Subtle stone cracks
      if (rand() < 0.45) {
        dCtx.strokeStyle = 'rgba(7, 10, 15, 0.72)';
        dCtx.lineWidth = 1.6;
        dCtx.beginPath();
        const cx0 = rx + rand() * rw;
        const cy0 = ry + rand() * rh;
        dCtx.moveTo(cx0, cy0);
        dCtx.lineTo(cx0 + (rand() - 0.5) * 58, cy0 + (rand() - 0.5) * 44);
        dCtx.stroke();
      }
    }
  }

  // Broad rainwater mirror puddles + subtle ripple rings
  for (let i = 0; i < 12; i++) {
    const gx = rand() * size;
    const gy = rand() * size;
    const rad = 55 + rand() * 110;
    const rGrad = rCtx.createRadialGradient(gx, gy, 6, gx, gy, rad);
    rGrad.addColorStop(0, 'rgba(10,10,10,0.96)');
    rGrad.addColorStop(0.6, 'rgba(28,28,28,0.65)');
    rGrad.addColorStop(1, 'rgba(90,90,90,0)');
    rCtx.fillStyle = rGrad;
    rCtx.beginPath();
    rCtx.arc(gx, gy, rad, 0, Math.PI * 2);
    rCtx.fill();

    // Faint cold moon sheen on puddle center
    const dGrad = dCtx.createRadialGradient(gx, gy, 4, gx, gy, rad * 0.85);
    dGrad.addColorStop(0, 'rgba(96, 130, 168, 0.14)');
    dGrad.addColorStop(1, 'rgba(96, 130, 168, 0)');
    dCtx.fillStyle = dGrad;
    dCtx.beginPath();
    dCtx.arc(gx, gy, rad * 0.85, 0, Math.PI * 2);
    dCtx.fill();
  }

  const map = new THREE.CanvasTexture(diffC);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(7, 7);
  map.anisotropy = 8;
  map.colorSpace = THREE.SRGBColorSpace;

  const roughnessMap = new THREE.CanvasTexture(roughC);
  roughnessMap.wrapS = roughnessMap.wrapT = THREE.RepeatWrapping;
  roughnessMap.repeat.set(7, 7);
  roughnessMap.anisotropy = 8;

  const bumpMap = new THREE.CanvasTexture(bumpC);
  bumpMap.wrapS = bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.repeat.set(7, 7);
  bumpMap.anisotropy = 8;

  return { map, roughnessMap, bumpMap };
}

// Radial alpha feather map so the 3D stone floor dissolves invisibly into the panoramic courtyard steps
export function createFloorAlphaMap() {
  const c = makeCanvas(512, 512);
  const ctx = c.getContext('2d');
  const grad = ctx.createRadialGradient(256, 256, 105, 256, 256, 252);
  grad.addColorStop(0, '#ffffff');
  grad.addColorStop(0.62, '#ffffff');
  grad.addColorStop(0.84, '#888888');
  grad.addColorStop(1, '#000000');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 512);
  const tex = new THREE.CanvasTexture(c);
  return tex;
}

// Grounded soft contact shadow under the photorealistic Hero's boots
export function createShadowDiscTexture() {
  const c = makeCanvas(256, 256);
  const ctx = c.getContext('2d');
  const grad = ctx.createRadialGradient(128, 128, 12, 128, 128, 122);
  grad.addColorStop(0, 'rgba(3, 5, 8, 0.88)');
  grad.addColorStop(0.45, 'rgba(4, 7, 11, 0.62)');
  grad.addColorStop(0.78, 'rgba(4, 7, 11, 0.22)');
  grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// Soft low-lying rain mist wisp
export function createMistTexture() {
  const c = makeCanvas(256, 256);
  const ctx = c.getContext('2d');
  const grad = ctx.createRadialGradient(128, 128, 8, 128, 128, 124);
  grad.addColorStop(0, 'rgba(150, 178, 204, 0.42)');
  grad.addColorStop(0.5, 'rgba(118, 148, 178, 0.16)');
  grad.addColorStop(1, 'rgba(90, 120, 150, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// Soft radial glow sprite for sparks, embers, parry starburst
export function createGlowSpriteTexture() {
  const c = makeCanvas(128, 128);
  const ctx = c.getContext('2d');
  const grad = ctx.createRadialGradient(64, 64, 2, 64, 64, 64);
  grad.addColorStop(0, 'rgba(255,255,255,1)');
  grad.addColorStop(0.28, 'rgba(255,230,165,0.85)');
  grad.addColorStop(0.65, 'rgba(255,130,45,0.28)');
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
