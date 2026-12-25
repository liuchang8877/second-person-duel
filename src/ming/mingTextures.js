// High-Resolution Procedural PBR Textures for Authentic Ming Dynasty Armor (明代山文甲 / 飞鱼织锦 / 鎏金青铜 / 百炼花纹钢)
import * as THREE from 'three';

function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

// Convert a grayscale heightfield canvas into a crisp tangent-space NormalMap CanvasTexture
function heightToNormalTexture(heightCanvas, strength = 3.2, repeat = 4) {
  const w = heightCanvas.width;
  const h = heightCanvas.height;
  const hCtx = heightCanvas.getContext('2d');
  const src = hCtx.getImageData(0, 0, w, h).data;

  const nC = makeCanvas(w, h);
  const nCtx = nC.getContext('2d');
  const out = nCtx.createImageData(w, h);
  const dst = out.data;

  const sample = (x, y) => {
    const wx = ((x % w) + w) % w;
    const wy = ((y % h) + h) % h;
    return src[(wy * w + wx) * 4] / 255;
  };

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const tl = sample(x - 1, y - 1);
      const t = sample(x, y - 1);
      const tr = sample(x + 1, y - 1);
      const l = sample(x - 1, y);
      const r = sample(x + 1, y);
      const bl = sample(x - 1, y + 1);
      const b = sample(x, y + 1);
      const br = sample(x + 1, y + 1);

      const dx = (tr + 2 * r + br - (tl + 2 * l + bl)) * strength;
      const dy = (bl + 2 * b + br - (tl + 2 * t + tr)) * strength;
      const dz = 1.0;
      const invLen = 1 / Math.hypot(dx, dy, dz);

      const idx = (y * w + x) * 4;
      dst[idx] = Math.round((-dx * invLen * 0.5 + 0.5) * 255);
      dst[idx + 1] = Math.round((-dy * invLen * 0.5 + 0.5) * 255);
      dst[idx + 2] = Math.round((dz * invLen * 0.5 + 0.5) * 255);
      dst[idx + 3] = 255;
    }
  }
  nCtx.putImageData(out, 0, 0);

  const tex = new THREE.CanvasTexture(nC);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeat, repeat);
  tex.colorSpace = THREE.NoColorSpace;
  return tex;
}

/**
 * Authentic Ming Dynasty 山文甲 (Shanwenjia — Interlocking "山" Mountain-Scale Steel Armor) PBR Maps.
 * Draws interlocking Y / 山-shaped forged steel armor scales with recessed charcoal crevices,
 * hammered steel specular variation, and subtle antique gilded bronze rivets!
 */
export function createShanwenArmorPBR(repeat = 5) {
  const size = 512;
  const diffC = makeCanvas(size, size);
  const dCtx = diffC.getContext('2d');
  const hC = makeCanvas(size, size);
  const hCtx = hC.getContext('2d');
  const rC = makeCanvas(size, size);
  const rCtx = rC.getContext('2d');

  // Deep recessed leather backing between metal scales
  dCtx.fillStyle = '#181c24';
  dCtx.fillRect(0, 0, size, size);
  hCtx.fillStyle = '#1a1a1a';
  hCtx.fillRect(0, 0, size, size);
  rCtx.fillStyle = '#d8d8d8'; // Rough leather crevice
  rCtx.fillRect(0, 0, size, size);

  const cols = 8;
  const rows = 8;
  const cellW = size / cols;
  const cellH = size / rows;

  // Draw interlocking Ming Dynasty 山-pattern (inverted-Y tri-wing) armor scales!
  for (let row = -1; row <= rows + 1; row++) {
    const xShift = (row % 2) * (cellW * 0.5);
    for (let col = -1; col <= cols + 1; col++) {
      const cx = col * cellW + xShift;
      const cy = row * cellH;
      const shade = 104 + ((col * 19 + row * 37) % 24);
      const isGiltAccent = ((col + row * 3) % 5 === 0);

      // Helper to stroke one tri-prong "山/人" scale unit on diffuse, height, and roughness
      const drawScale = (ctx, style, lw) => {
        ctx.strokeStyle = style;
        ctx.lineWidth = lw;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        // Center stem pointing up
        ctx.beginPath();
        ctx.moveTo(cx, cy - cellH * 0.44);
        ctx.lineTo(cx, cy + cellH * 0.08);
        // Left & right downward sweeping wings forming interlocking 山 peaks!
        ctx.moveTo(cx, cy + cellH * 0.04);
        ctx.lineTo(cx - cellW * 0.46, cy + cellH * 0.46);
        ctx.moveTo(cx, cy + cellH * 0.04);
        ctx.lineTo(cx + cellW * 0.46, cy + cellH * 0.46);
        ctx.stroke();

        // Horizontal locking bar across shoulders of the 山 piece
        ctx.beginPath();
        ctx.moveTo(cx - cellW * 0.34, cy - cellH * 0.06);
        ctx.lineTo(cx + cellW * 0.34, cy - cellH * 0.06);
        ctx.stroke();
      };

      // Shadow outline around each forged scale
      drawScale(dCtx, '#0c0f16', cellW * 0.34);
      drawScale(hCtx, '#303030', cellW * 0.34);

      // Main forged dark-steel / gunmetal plate body
      const plateCol = isGiltAccent
        ? `rgb(${shade + 22}, ${shade + 14}, ${shade - 4})` // subtle antique bronze-tinted steel
        : `rgb(${shade}, ${shade + 8}, ${shade + 20})`;     // cool quenched Ming Xuan-steel
      drawScale(dCtx, plateCol, cellW * 0.25);
      drawScale(hCtx, '#c6c6c6', cellW * 0.25);
      drawScale(rCtx, '#424242', cellW * 0.25); // Glossy metallic polish

      // Crisp raised central bevel ridge along every 山 scale (catches moonlight!)
      drawScale(dCtx, `rgb(${shade + 42}, ${shade + 48}, ${shade + 58})`, cellW * 0.08);
      drawScale(hCtx, '#ffffff', cellW * 0.08);
      drawScale(rCtx, '#242424', cellW * 0.08);

      // Tiny antique gold brass rivet pinning the center nexus of each scale
      dCtx.fillStyle = '#d4a652';
      dCtx.beginPath();
      dCtx.arc(cx, cy + cellH * 0.02, cellW * 0.065, 0, Math.PI * 2);
      dCtx.fill();

      hCtx.fillStyle = '#ffffff';
      hCtx.beginPath();
      hCtx.arc(cx, cy + cellH * 0.02, cellW * 0.065, 0, Math.PI * 2);
      hCtx.fill();
    }
  }

  // Fine hammered forging noise
  for (let i = 0; i < 900; i++) {
    const px = Math.random() * size;
    const py = Math.random() * size;
    dCtx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.12)';
    dCtx.fillRect(px, py, 3, 2);
  }

  const map = new THREE.CanvasTexture(diffC);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(repeat, repeat);
  map.colorSpace = THREE.SRGBColorSpace;

  const roughnessMap = new THREE.CanvasTexture(rC);
  roughnessMap.wrapS = roughnessMap.wrapT = THREE.RepeatWrapping;
  roughnessMap.repeat.set(repeat, repeat);
  roughnessMap.colorSpace = THREE.NoColorSpace;

  const normalMap = heightToNormalTexture(hC, 3.6, repeat);
  return { map, normalMap, roughnessMap };
}

/**
 * Ming Dynasty Brocade Silk (明代玄黑暗金云纹织锦) PBR textures for Feiyu robe & split skirt.
 */
export function createMingSilkPBR(repeat = 4) {
  const size = 256;
  const dC = makeCanvas(size, size);
  const dCtx = dC.getContext('2d');
  const hC = makeCanvas(size, size);
  const hCtx = hC.getContext('2d');

  dCtx.fillStyle = '#e6e8ee';
  dCtx.fillRect(0, 0, size, size);
  hCtx.fillStyle = '#808080';
  hCtx.fillRect(0, 0, size, size);

  // Fine diagonal silk weave
  for (let y = 0; y < size; y += 3) {
    dCtx.fillStyle = y % 6 === 0 ? 'rgba(255,255,255,0.07)' : 'rgba(0,0,0,0.08)';
    dCtx.fillRect(0, y, size, 1.5);
    hCtx.fillStyle = y % 6 === 0 ? '#969696' : '#6c6c6c';
    hCtx.fillRect(0, y, size, 1.5);
  }

  // Traditional Ming auspicious cloud scroll (祥云纹) woven damask relief
  dCtx.strokeStyle = 'rgba(245, 224, 175, 0.24)';
  dCtx.lineWidth = 3;
  hCtx.strokeStyle = '#c8c8c8';
  hCtx.lineWidth = 3;
  for (let row = 0; row < 4; row++) {
    for (let col = 0; col < 4; col++) {
      const cx = col * 64 + (row % 2) * 32 + 16;
      const cy = row * 64 + 32;
      for (const ctx of [dCtx, hCtx]) {
        ctx.beginPath();
        ctx.arc(cx, cy, 13, Math.PI * 0.15, Math.PI * 1.45);
        ctx.arc(cx + 15, cy - 4, 10, Math.PI * 0.9, Math.PI * 2.1);
        ctx.stroke();
      }
    }
  }

  const map = new THREE.CanvasTexture(dC);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(repeat, repeat);
  map.colorSpace = THREE.SRGBColorSpace;

  const normalMap = heightToNormalTexture(hC, 1.6, repeat);
  return { map, normalMap };
}

/**
 * Ming Gilded Carved Bronze (明代鎏金雕花铜) for Heart Mirror, Phoenix-Wing Helmet Trim, Guards.
 */
export function createMingBronzePBR(repeat = 3) {
  const size = 256;
  const dC = makeCanvas(size, size);
  const dCtx = dC.getContext('2d');
  const hC = makeCanvas(size, size);
  const hCtx = hC.getContext('2d');

  dCtx.fillStyle = '#e5c682';
  dCtx.fillRect(0, 0, size, size);
  hCtx.fillStyle = '#909090';
  hCtx.fillRect(0, 0, size, size);

  for (let i = 0; i < 320; i++) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    dCtx.fillStyle = i % 2 === 0 ? 'rgba(255,245,205,0.16)' : 'rgba(60,40,12,0.16)';
    dCtx.fillRect(x, y, 5, 2);
    hCtx.fillStyle = i % 2 === 0 ? '#b8b8b8' : '#646464';
    hCtx.fillRect(x, y, 4, 2);
  }

  const map = new THREE.CanvasTexture(dC);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(repeat, repeat);
  map.colorSpace = THREE.SRGBColorSpace;
  const normalMap = heightToNormalTexture(hC, 1.8, repeat);
  return { map, normalMap };
}

/**
 * Forged Damascus Ming Blade Steel (明代龙泉/绣春百炼折叠花纹钢).
 */
export function createDamascusBladePBR() {
  const size = 256;
  const dC = makeCanvas(size, size);
  const dCtx = dC.getContext('2d');
  const hC = makeCanvas(size, size);
  const hCtx = hC.getContext('2d');

  dCtx.fillStyle = '#dce4ee';
  dCtx.fillRect(0, 0, size, size);
  hCtx.fillStyle = '#808080';
  hCtx.fillRect(0, 0, size, size);

  for (let i = 0; i < 180; i++) {
    const y = (i / 180) * size;
    const amp = 6 + (i % 7);
    dCtx.strokeStyle = i % 2 === 0 ? 'rgba(255,255,255,0.22)' : 'rgba(30,42,58,0.22)';
    dCtx.lineWidth = 1.6;
    dCtx.beginPath();
    dCtx.moveTo(0, y);
    dCtx.bezierCurveTo(85, y + amp, 170, y - amp, size, y);
    dCtx.stroke();

    hCtx.strokeStyle = i % 2 === 0 ? '#a4a4a4' : '#666666';
    hCtx.beginPath();
    hCtx.moveTo(0, y);
    hCtx.bezierCurveTo(85, y + amp, 170, y - amp, size, y);
    hCtx.stroke();
  }

  const map = new THREE.CanvasTexture(dC);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(1, 3);
  map.colorSpace = THREE.SRGBColorSpace;
  const normalMap = heightToNormalTexture(hC, 1.4, 2);
  return { map, normalMap };
}
