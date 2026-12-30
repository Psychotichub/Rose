import * as THREE from 'three';

export interface BotanicalPbrTextures {
  petalNormalMap: THREE.CanvasTexture;
  petalRoughnessMap: THREE.CanvasTexture;
  petalEmissiveMap: THREE.CanvasTexture;
  leafNormalMap: THREE.CanvasTexture;
  leafRoughnessMap: THREE.CanvasTexture;
  dispose: () => void;
}

function hash2(x: number, y: number): number {
  const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453123;
  return s - Math.floor(s);
}

function valueNoise(x: number, y: number): number {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const fx = x - ix;
  const fy = y - iy;
  const ux = fx * fx * (3 - 2 * fx);
  const uy = fy * fy * (3 - 2 * fy);
  const a = hash2(ix, iy);
  const b = hash2(ix + 1, iy);
  const c = hash2(ix, iy + 1);
  const d = hash2(ix + 1, iy + 1);
  return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy;
}

/** Convert a scalar height field [0..1] array into an RGB tangent-space normal CanvasTexture */
function heightToNormalCanvas(
  height: Float32Array,
  size: number,
  strength: number,
): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;

  const img = ctx.createImageData(size, size);
  const data = img.data;
  const sample = (x: number, y: number) => {
    const cx = Math.max(0, Math.min(size - 1, x));
    const cy = Math.max(0, Math.min(size - 1, y));
    return height[cy * size + cx];
  };

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const dx = (sample(x + 1, y) - sample(x - 1, y)) * strength;
      const dy = (sample(x, y + 1) - sample(x, y - 1)) * strength;
      let nx = -dx;
      let ny = -dy;
      let nz = 1.0;
      const len = Math.hypot(nx, ny, nz) || 1;
      nx /= len;
      ny /= len;
      nz /= len;

      const idx = (y * size + x) * 4;
      data[idx] = Math.round((nx * 0.5 + 0.5) * 255);
      data[idx + 1] = Math.round((ny * 0.5 + 0.5) * 255);
      data[idx + 2] = Math.round((nz * 0.5 + 0.5) * 255);
      data[idx + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  return canvas;
}

function createPetalHeightAndMaps(size: number, anisotropy: number) {
  const height = new Float32Array(size * size);

  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = size;
  roughCanvas.height = size;
  const rCtx = roughCanvas.getContext('2d');
  const rImg = rCtx ? rCtx.createImageData(size, size) : null;

  const emissiveCanvas = document.createElement('canvas');
  emissiveCanvas.width = size;
  emissiveCanvas.height = size;
  const eCtx = emissiveCanvas.getContext('2d');
  const eImg = eCtx ? eCtx.createImageData(size, size) : null;

  for (let y = 0; y < size; y++) {
    // v = 0 at petal base (bottom), 1 at upper lip (top)
    const v = 1.0 - y / (size - 1);
    for (let x = 0; x < size; x++) {
      const u = x / (size - 1); // [0..1]
      const cu = u * 2.0 - 1.0; // [-1..1]

      // Fine radiating botanical petal veins fanning gracefully from base toward rim
      const fanAngle = Math.atan2(cu * 0.85, v + 0.22);
      const primaryVeins = Math.pow(0.5 + 0.5 * Math.cos(fanAngle * 28.0 + Math.sin(v * 6.0) * 0.45), 3.0);
      const fineVeins = Math.pow(0.5 + 0.5 * Math.cos(fanAngle * 74.0 + Math.sin(v * 14.0) * 0.35), 2.5);
      const veinMask = (primaryVeins * 0.58 + fineVeins * 0.24) * (1.0 - Math.pow(v, 3.0) * 0.45);

      // Soft velvety cellular micro-grain
      const grain =
        valueNoise(x * 0.28, y * 0.28) * 0.55 +
        valueNoise(x * 0.72, y * 0.72) * 0.45;

      // Subtle central crease along base transitioning to pillowed lobes near upper lip
      const centerFold = Math.exp(-cu * cu * 24.0) * (1.0 - v * 0.7) * 0.22;
      const h = 0.5 + veinMask * 0.28 + (grain - 0.5) * 0.14 - centerFold;
      height[y * size + x] = h;

      const idx = (y * size + x) * 4;

      // Roughness: deep velvet base (~0.88) -> silkier satin dew-kissed upper rim (~0.52)
      if (rImg) {
        const edgeGloss = Math.pow(Math.abs(cu), 2.4) * 0.1 + Math.pow(v, 2.2) * 0.2;
        const veinGloss = veinMask * 0.08;
        const rough = Math.max(0.42, Math.min(0.95, 0.88 - edgeGloss - veinGloss + (grain - 0.5) * 0.08));
        const g = Math.round(rough * 255);
        rImg.data[idx] = g;
        rImg.data[idx + 1] = g;
        rImg.data[idx + 2] = g;
        rImg.data[idx + 3] = 255;
      }

      // Emissive map: glowing pearlescent lip edge + faint vein luminescence
      if (eImg) {
        const lipGlow = Math.pow(Math.max(0, (v - 0.42) / 0.58), 2.35);
        const sideGlow = Math.pow(Math.max(0, (Math.abs(cu) - 0.58) / 0.42), 2.2) * (0.3 + 0.7 * v);
        const glow = Math.min(1.0, 0.08 + lipGlow * 0.78 + sideGlow * 0.46 + veinMask * 0.12 * v);
        const cVal = Math.round(glow * 255);
        eImg.data[idx] = cVal;
        eImg.data[idx + 1] = cVal;
        eImg.data[idx + 2] = cVal;
        eImg.data[idx + 3] = 255;
      }
    }
  }

  if (rCtx && rImg) rCtx.putImageData(rImg, 0, 0);
  if (eCtx && eImg) eCtx.putImageData(eImg, 0, 0);

  const normalCanvas = heightToNormalCanvas(height, size, 3.2);

  const petalNormalMap = new THREE.CanvasTexture(normalCanvas);
  petalNormalMap.colorSpace = THREE.NoColorSpace;
  petalNormalMap.anisotropy = anisotropy;
  petalNormalMap.wrapS = THREE.ClampToEdgeWrapping;
  petalNormalMap.wrapT = THREE.ClampToEdgeWrapping;

  const petalRoughnessMap = new THREE.CanvasTexture(roughCanvas);
  petalRoughnessMap.colorSpace = THREE.NoColorSpace;
  petalRoughnessMap.anisotropy = anisotropy;
  petalRoughnessMap.wrapS = THREE.ClampToEdgeWrapping;
  petalRoughnessMap.wrapT = THREE.ClampToEdgeWrapping;

  const petalEmissiveMap = new THREE.CanvasTexture(emissiveCanvas);
  petalEmissiveMap.colorSpace = THREE.SRGBColorSpace;
  petalEmissiveMap.anisotropy = anisotropy;
  petalEmissiveMap.wrapS = THREE.ClampToEdgeWrapping;
  petalEmissiveMap.wrapT = THREE.ClampToEdgeWrapping;

  return { petalNormalMap, petalRoughnessMap, petalEmissiveMap };
}

function createLeafMaps(size: number, anisotropy: number) {
  const height = new Float32Array(size * size);
  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = size;
  roughCanvas.height = size;
  const rCtx = roughCanvas.getContext('2d');
  const rImg = rCtx ? rCtx.createImageData(size, size) : null;

  for (let y = 0; y < size; y++) {
    const v = 1.0 - y / (size - 1);
    for (let x = 0; x < size; x++) {
      const cu = (x / (size - 1)) * 2.0 - 1.0;
      const absU = Math.abs(cu);
      // Prominent midrib + crisp diagonal chevron lateral veins
      const midrib = Math.exp(-absU * 22.0) * (1.0 - v * 0.25);
      const chevronWave = Math.sin((v - absU * 0.54) * 32.0);
      const chevron = Math.pow(Math.max(0, chevronWave), 4.0) * (1.0 - absU * 0.35);
      const micro = valueNoise(x * 0.35, y * 0.35) * 0.6 + valueNoise(x * 0.85, y * 0.85) * 0.4;

      height[y * size + x] = 0.45 + midrib * 0.42 + chevron * 0.24 + (micro - 0.5) * 0.08;

      if (rImg) {
        // Waxy glossy leaf cuticle (~0.36 on veins/midrib, ~0.58 on matte lamina)
        const rough = Math.max(0.28, Math.min(0.68, 0.56 - midrib * 0.14 - chevron * 0.08 + (micro - 0.5) * 0.08));
        const g = Math.round(rough * 255);
        const idx = (y * size + x) * 4;
        rImg.data[idx] = g;
        rImg.data[idx + 1] = g;
        rImg.data[idx + 2] = g;
        rImg.data[idx + 3] = 255;
      }
    }
  }

  if (rCtx && rImg) rCtx.putImageData(rImg, 0, 0);
  const normalCanvas = heightToNormalCanvas(height, size, 4.4);

  const leafNormalMap = new THREE.CanvasTexture(normalCanvas);
  leafNormalMap.colorSpace = THREE.NoColorSpace;
  leafNormalMap.anisotropy = anisotropy;
  leafNormalMap.wrapS = THREE.ClampToEdgeWrapping;
  leafNormalMap.wrapT = THREE.ClampToEdgeWrapping;

  const leafRoughnessMap = new THREE.CanvasTexture(roughCanvas);
  leafRoughnessMap.colorSpace = THREE.NoColorSpace;
  leafRoughnessMap.anisotropy = anisotropy;
  leafRoughnessMap.wrapS = THREE.ClampToEdgeWrapping;
  leafRoughnessMap.wrapT = THREE.ClampToEdgeWrapping;

  return { leafNormalMap, leafRoughnessMap };
}

let cachedPbrTextures: BotanicalPbrTextures | null = null;

/** Generate and cache shared procedural botanical PBR normal, roughness & emissive maps */
export function getBotanicalPbrTextures(maxAnisotropy = 4): BotanicalPbrTextures {
  if (cachedPbrTextures) return cachedPbrTextures;
  const aniso = Math.max(1, Math.min(8, maxAnisotropy));
  const petalMaps = createPetalHeightAndMaps(256, aniso);
  const leafMaps = createLeafMaps(256, aniso);

  cachedPbrTextures = {
    ...petalMaps,
    ...leafMaps,
    dispose: () => {
      petalMaps.petalNormalMap.dispose();
      petalMaps.petalRoughnessMap.dispose();
      petalMaps.petalEmissiveMap.dispose();
      leafMaps.leafNormalMap.dispose();
      leafMaps.leafRoughnessMap.dispose();
      cachedPbrTextures = null;
    },
  };
  return cachedPbrTextures;
}
