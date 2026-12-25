// Lightweight standalone core helpers for the MIT procedural Chinese character & cloth engine
import * as THREE from 'three';

export const LAYERS = { ACTORS: 0 };

export const G = {
  uTime: { value: 0 },
};

export function mulberry32(seed) {
  let a = seed >>> 0;
  return function rng() {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

let windStrength = 1.45;
export function setWindStrength(k) {
  windStrength = k;
}

// Smooth night-rain courtyard wind vector driving cloth simulation (skirt, crimson helmet plume, sash, sword tassel)
export function windVector(x, z, t = G.uTime.value, out = new THREE.Vector2()) {
  const gust = 0.72 + 0.35 * Math.sin(t * 1.15 + x * 0.25 - z * 0.2) + 0.18 * Math.cos(t * 2.4 + z * 0.4);
  const wx = 0.85 * gust * windStrength;
  const wz = -0.45 * gust * windStrength;
  return out.set(wx, wz);
}

export function windFlutter(x, z, t = G.uTime.value) {
  return (0.5 + 0.5 * Math.sin(t * 5.2 + x * 1.7 + z * 1.3)) * windStrength;
}
