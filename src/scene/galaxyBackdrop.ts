import * as THREE from 'three';
import { BouquetPalette } from './types';

function hash1(n: number): number {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453123;
  return s - Math.floor(s);
}

const NEBULA_DOME_VERT = /* glsl */ `
  varying vec3 vWorldDir;
  void main() {
    vWorldDir = normalize(position);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const NEBULA_DOME_FRAG = /* glsl */ `
  uniform float uTime;
  uniform vec3 uVoidColor;
  uniform vec3 uNebulaPrimary;
  uniform vec3 uNebulaSecondary;
  uniform vec3 uCoreGlow;

  varying vec3 vWorldDir;

  float hash(vec3 p) {
    p = fract(p * 0.3183099 + 0.1);
    p *= 17.0;
    return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
  }

  float noise(vec3 x) {
    vec3 i = floor(x);
    vec3 f = fract(x);
    f = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(mix(hash(i + vec3(0,0,0)), hash(i + vec3(1,0,0)), f.x),
          mix(hash(i + vec3(0,1,0)), hash(i + vec3(1,1,0)), f.x), f.y),
      mix(mix(hash(i + vec3(0,0,1)), hash(i + vec3(1,0,1)), f.x),
          mix(hash(i + vec3(0,1,1)), hash(i + vec3(1,1,1)), f.x), f.y), f.z);
  }

  float fbm(vec3 p) {
    float v = 0.0;
    float a = 0.5;
    for (int i = 0; i < 5; i++) {
      v += a * noise(p);
      p = p * 2.05 + vec3(0.13, -0.17, 0.21);
      a *= 0.5;
    }
    return v;
  }

  void main() {
    vec3 dir = normalize(vWorldDir);

    // Sweeping diagonal Milky Way galactic plane
    float c = 0.86;
    float s = 0.51;
    vec3 tilted = vec3(dir.x, dir.y * c - dir.z * s, dir.y * s + dir.z * c);

    float band = exp(-abs(tilted.y) * 4.2);
    float broadBand = exp(-abs(tilted.y) * 1.9);
    float n1 = fbm(tilted * 3.1 + vec3(uTime * 0.004, -uTime * 0.003, 0.0));
    float n2 = fbm(tilted * 6.8 - vec3(0.0, uTime * 0.005, uTime * 0.003));
    float ridge = fbm(tilted * 12.5 + vec3(1.4, -0.9, 2.2));

    float cloudA = smoothstep(0.3, 0.8, n1 * (0.38 + 0.85 * band));
    float cloudB = smoothstep(0.34, 0.84, n2 * (0.28 + 0.9 * band));
    // Realistic Milky Way dark dust rift slicing down the galactic equator
    float riftNoise = smoothstep(0.34, 0.68, n2 * 0.65 + ridge * 0.35);
    float dustRift = riftNoise * exp(-abs(tilted.y + 0.03 * (n1 - 0.5)) * 12.0) * 0.62;

    // Warm golden galactic bulge pocket off upper-left behind the bouquet
    float coreDist = length(dir - normalize(vec3(-0.32, 0.18, -0.93)));
    float coreHalo = exp(-coreDist * coreDist * 5.2);

    vec3 col = uVoidColor;
    col += uNebulaSecondary * broadBand * (0.14 + 0.12 * n1);
    col += uNebulaPrimary * cloudA * 0.24;
    col += uCoreGlow * cloudB * 0.12;
    col += mix(uCoreGlow, vec3(1.0, 0.88, 0.72), 0.55) * coreHalo * (0.2 + 0.18 * n1);
    col *= (1.0 - dustRift);

    // Crisp deep-space pinpoint Milky Way star dust
    float micro1 = pow(max(0.0, noise(dir * 165.0)), 22.0) * (0.28 + 0.72 * broadBand);
    float micro2 = pow(max(0.0, noise(dir * 260.0 + 7.1)), 28.0) * (0.35 + 0.65 * band);
    col += mix(uCoreGlow, vec3(1.0), 0.75) * (micro1 * 1.15 + micro2 * 0.95);

    gl_FragColor = vec4(col, 1.0);
  }
`;

const STAR_VERT = /* glsl */ `
  attribute float aSize;
  attribute float aSeed;
  attribute vec3 aColor;
  attribute float aAlpha;

  uniform float uTime;
  uniform float uPixelRatio;

  varying vec3 vColor;
  varying float vAlpha;

  void main() {
    vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
    float twinkle = 0.68 + 0.32 * sin(uTime * (1.6 + aSeed * 2.8) + aSeed * 62.8);
    float distScale = 240.0 / max(2.0, -mvPos.z);
    float maxPointPx = 10.5 * max(1.0, uPixelRatio);
    gl_PointSize = clamp(aSize * distScale * uPixelRatio * (0.88 + 0.22 * twinkle), 0.8, maxPointPx);
    gl_Position = projectionMatrix * mvPos;

    vColor = aColor * (0.88 + 0.28 * twinkle);
    vAlpha = aAlpha * twinkle;
  }
`;

const STAR_FRAG = /* glsl */ `
  varying vec3 vColor;
  varying float vAlpha;

  void main() {
    vec2 uv = gl_PointCoord - vec2(0.5);
    float r = length(uv);
    if (r > 0.5) discard;
    float glow = smoothstep(0.5, 0.05, r);
    float core = smoothstep(0.18, 0.0, r) * 0.7;
    gl_FragColor = vec4(vColor + vec3(core), glow * vAlpha);
  }
`;

const PLANET_VERT = /* glsl */ `
  varying vec2 vUv;
  varying vec3 vWorldNormal;
  varying vec3 vWorldPos;
  void main() {
    vUv = uv;
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vWorldPos = wp.xyz;
    vWorldNormal = normalize(mat3(modelMatrix) * normal);
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

const PLANET_FRAG = /* glsl */ `
  uniform sampler2D uMap;
  uniform vec3 uSunWorldPos;
  uniform vec3 uAtmoColor;
  uniform float uAtmoStrength;
  uniform float uAmbient;

  varying vec2 vUv;
  varying vec3 vWorldNormal;
  varying vec3 vWorldPos;

  void main() {
    vec3 N = normalize(vWorldNormal);
    vec3 L = normalize(uSunWorldPos - vWorldPos);
    vec3 V = normalize(cameraPosition - vWorldPos);

    float ndl = dot(N, L);
    float diff = smoothstep(-0.14, 0.92, ndl);
    vec3 tex = texture2D(uMap, vUv).rgb;

    // Subtle Rayleigh rim glow on the sunlit limb
    float fresnel = pow(max(0.0, 1.0 - max(0.0, dot(N, V))), 3.4);
    float litLimb = 0.22 + 0.78 * smoothstep(-0.2, 0.65, ndl);
    vec3 atmo = uAtmoColor * fresnel * uAtmoStrength * litLimb;

    vec3 col = tex * (uAmbient + (1.0 - uAmbient) * diff * 1.12) + atmo;
    gl_FragColor = vec4(col, 1.0);
  }
`;

const SUN_VERT = /* glsl */ `
  varying vec2 vUv;
  varying vec3 vNormal;
  varying vec3 vViewPos;
  void main() {
    vUv = uv;
    vNormal = normalize(normalMatrix * normal);
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    vViewPos = -mv.xyz;
    gl_Position = projectionMatrix * mv;
  }
`;

const SUN_FRAG = /* glsl */ `
  uniform sampler2D uMap;
  uniform float uTime;

  varying vec2 vUv;
  varying vec3 vNormal;
  varying vec3 vViewPos;

  void main() {
    vec2 uv1 = vec2(vUv.x + uTime * 0.014, vUv.y);
    vec2 uv2 = vec2(vUv.x - uTime * 0.009, vUv.y + sin(uTime * 0.1) * 0.015);
    vec3 tex = mix(texture2D(uMap, uv1).rgb, texture2D(uMap, uv2).rgb, 0.45);
    float ndv = max(0.0, dot(normalize(vNormal), normalize(vViewPos)));
    float limb = pow(ndv, 0.55);
    vec3 core = mix(vec3(1.0, 0.48, 0.12), vec3(1.0, 0.96, 0.8), limb);
    vec3 col = mix(core, tex * 1.25, 0.62) + vec3(0.35, 0.18, 0.05) * (1.0 - ndv);
    gl_FragColor = vec4(col, 1.0);
  }
`;

function createGlowSpriteTexture(inner: string, mid: string, outer: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createRadialGradient(128, 128, 4, 128, 128, 128);
    grad.addColorStop(0.0, inner);
    grad.addColorStop(0.24, mid);
    grad.addColorStop(0.62, outer);
    grad.addColorStop(1.0, 'rgba(0,0,0,0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 256, 256);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeCanvasTexture(width: number, height: number, draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => void): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    draw(ctx, width, height);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.needsUpdate = true;
  return tex;
}

function buildPlanetTexture(kind: string): THREE.CanvasTexture {
  return makeCanvasTexture(256, 128, (ctx, w, h) => {
    if (kind === 'sun') {
      const grad = ctx.createLinearGradient(0, 0, 0, h);
      grad.addColorStop(0, '#ffae3b');
      grad.addColorStop(0.5, '#ffe79e');
      grad.addColorStop(1, '#ff9929');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);
      for (let i = 0; i < 420; i++) {
        const x = hash1(i * 11.7) * w;
        const y = hash1(i * 23.1) * h;
        const r = 3 + hash1(i * 5.9) * 14;
        ctx.fillStyle = i % 3 === 0 ? 'rgba(255,250,210,0.42)' : 'rgba(255,112,24,0.28)';
        ctx.beginPath();
        ctx.ellipse(x, y, r * 1.4, r * 0.7, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      return;
    }

    if (kind === 'mercury') {
      ctx.fillStyle = '#8e8a84';
      ctx.fillRect(0, 0, w, h);
      for (let i = 0; i < 180; i++) {
        const x = hash1(i * 17.3) * w;
        const y = hash1(i * 31.7) * h;
        const r = 2 + hash1(i * 7.1) * 9;
        ctx.fillStyle = i % 2 === 0 ? 'rgba(65,61,58,0.45)' : 'rgba(182,176,168,0.3)';
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.fill();
      }
      return;
    }

    if (kind === 'venus') {
      const grad = ctx.createLinearGradient(0, 0, 0, h);
      grad.addColorStop(0, '#c89e64');
      grad.addColorStop(0.28, '#edd29a');
      grad.addColorStop(0.5, '#dfb87c');
      grad.addColorStop(0.75, '#f0d8a8');
      grad.addColorStop(1, '#bd9058');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);
      for (let y = 0; y < h; y += 5) {
        ctx.fillStyle = y % 10 === 0 ? 'rgba(255,244,214,0.2)' : 'rgba(165,112,56,0.16)';
        ctx.beginPath();
        ctx.moveTo(0, y);
        for (let x = 0; x <= w; x += 24) {
          ctx.lineTo(x, y + Math.sin(x * 0.05 + y * 0.1) * 4);
        }
        ctx.lineTo(w, y + 6);
        ctx.lineTo(0, y + 6);
        ctx.closePath();
        ctx.fill();
      }
      return;
    }

    if (kind === 'earth') {
      const ocean = ctx.createLinearGradient(0, 0, 0, h);
      ocean.addColorStop(0, '#d8ecff');
      ocean.addColorStop(0.11, '#2661a8');
      ocean.addColorStop(0.5, '#0f3c7d');
      ocean.addColorStop(0.89, '#1f5a9c');
      ocean.addColorStop(1, '#dbefff');
      ctx.fillStyle = ocean;
      ctx.fillRect(0, 0, w, h);
      // Continents
      const landBlobs = [
        [52, 46, 26, 16, '#2f7f48'],
        [68, 76, 15, 20, '#3a8c4e'],
        [134, 42, 34, 15, '#468a4d'],
        [146, 66, 18, 22, '#7d8a4b'],
        [182, 52, 24, 16, '#4f8f54'],
        [214, 86, 16, 10, '#a68b57'],
        [118, 56, 14, 10, '#a48f5a'],
      ] as const;
      for (const [cx, cy, rx, ry, col] of landBlobs) {
        ctx.fillStyle = col;
        ctx.beginPath();
        ctx.ellipse(cx, cy, rx, ry, 0.25, 0, Math.PI * 2);
        ctx.fill();
      }
      // Swirling soft white clouds
      ctx.fillStyle = 'rgba(255,255,255,0.44)';
      for (let i = 0; i < 65; i++) {
        const x = hash1(i * 19.3) * w;
        const y = 14 + hash1(i * 37.9) * (h - 28);
        const rx = 8 + hash1(i * 9.7) * 20;
        const ry = 2 + hash1(i * 5.3) * 4;
        ctx.beginPath();
        ctx.ellipse(x, y, rx, ry, 0.1, 0, Math.PI * 2);
        ctx.fill();
      }
      return;
    }

    if (kind === 'mars') {
      const grad = ctx.createLinearGradient(0, 0, 0, h);
      grad.addColorStop(0, '#f0e4db');
      grad.addColorStop(0.1, '#c45a36');
      grad.addColorStop(0.5, '#a84426');
      grad.addColorStop(0.9, '#8c351f');
      grad.addColorStop(1, '#ede1d8');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);
      for (let i = 0; i < 110; i++) {
        const x = hash1(i * 21.1) * w;
        const y = 10 + hash1(i * 13.7) * (h - 20);
        const rx = 5 + hash1(i * 8.3) * 18;
        const ry = 2 + hash1(i * 4.9) * 6;
        ctx.fillStyle = i % 3 === 0 ? 'rgba(68,26,18,0.34)' : 'rgba(222,122,74,0.22)';
        ctx.beginPath();
        ctx.ellipse(x, y, rx, ry, 0.2, 0, Math.PI * 2);
        ctx.fill();
      }
      return;
    }

    if (kind === 'jupiter') {
      const bands = [
        '#8c735c', '#d8c5a8', '#b56e45', '#efe2ca', '#9e5d3b',
        '#dcc6a6', '#c68a5e', '#f2e6d0', '#ab6540', '#d6c1a2', '#8f7259',
      ];
      const bh = h / bands.length;
      bands.forEach((col, i) => {
        ctx.fillStyle = col;
        ctx.fillRect(0, i * bh, w, bh + 1);
        ctx.fillStyle = 'rgba(255,248,236,0.16)';
        ctx.fillRect(0, i * bh + bh * 0.3, w, bh * 0.25);
      });
      // Iconic Great Red Spot
      ctx.fillStyle = '#b94d2f';
      ctx.beginPath();
      ctx.ellipse(w * 0.38, h * 0.64, 17, 8, 0.05, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#df7d56';
      ctx.beginPath();
      ctx.ellipse(w * 0.38, h * 0.64, 11, 4.5, 0.05, 0, Math.PI * 2);
      ctx.fill();
      return;
    }

    if (kind === 'saturn') {
      const bands = [
        '#b89d70', '#dfd0a8', '#cbb184', '#ece0bf', '#bfa375',
        '#e3d3ad', '#c8af82', '#d9c69e', '#a98f66',
      ];
      const bh = h / bands.length;
      bands.forEach((col, i) => {
        ctx.fillStyle = col;
        ctx.fillRect(0, i * bh, w, bh + 1);
      });
      return;
    }

    if (kind === 'uranus') {
      const grad = ctx.createLinearGradient(0, 0, 0, h);
      grad.addColorStop(0, '#9be4ea');
      grad.addColorStop(0.5, '#72ccd6');
      grad.addColorStop(1, '#8ddce4');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);
      return;
    }

    // neptune
    const grad = ctx.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, '#2a4bc2');
    grad.addColorStop(0.35, '#1e39a8');
    grad.addColorStop(0.5, '#3b64db');
    grad.addColorStop(0.75, '#19308f');
    grad.addColorStop(1, '#2645b5');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 18; i++) {
      ctx.fillStyle = 'rgba(180,215,255,0.2)';
      const y = 12 + hash1(i * 15.3) * (h - 24);
      ctx.fillRect(0, y, w, 1.5);
    }
  });
}

function buildRingTexture(isSaturn: boolean): THREE.CanvasTexture {
  return makeCanvasTexture(256, 32, (ctx, w, h) => {
    ctx.clearRect(0, 0, w, h);
    for (let x = 0; x < w; x++) {
      const t = x / (w - 1);
      let alpha = 0;
      let col = isSaturn ? '232,212,170' : '168,232,242';
      if (isSaturn) {
        if (t > 0.08 && t < 0.24) {
          alpha = 0.22 + 0.1 * Math.sin(t * 90);
          col = '168,148,118';
        } else if (t >= 0.24 && t < 0.56) {
          alpha = 0.72 + 0.18 * Math.sin(t * 140);
          col = '238,218,176';
        } else if (t >= 0.56 && t < 0.62) {
          // Cassini Division gap
          alpha = 0.06;
        } else if (t >= 0.62 && t < 0.89) {
          alpha = 0.56 + 0.14 * Math.sin(t * 110);
          col = '214,194,158';
        } else if (t >= 0.89 && t < 0.96) {
          alpha = 0.24;
        }
      } else {
        if (t > 0.42 && t < 0.52) alpha = 0.28;
        else if (t > 0.7 && t < 0.77) alpha = 0.36;
      }
      ctx.fillStyle = `rgba(${col},${alpha.toFixed(3)})`;
      ctx.fillRect(x, 0, 1, h);
    }
  });
}

function createRingGeo(innerR: number, outerR: number): THREE.RingGeometry {
  const geo = new THREE.RingGeometry(innerR, outerR, 72, 1);
  const pos = geo.getAttribute('position') as THREE.BufferAttribute;
  const uv = geo.getAttribute('uv') as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const r = Math.hypot(x, y);
    uv.setXY(i, (r - innerR) / Math.max(0.0001, outerR - innerR), 0.5);
  }
  uv.needsUpdate = true;
  return geo;
}

export interface GalaxyBackdropSystem {
  group: THREE.Group;
  updatePalette: (palette: BouquetPalette) => void;
  updateState: (elapsed: number, delta: number) => void;
  dispose: () => void;
}

function getGalaxyColors(palette: BouquetPalette) {
  switch (palette.id) {
    case 'sapphire':
      return {
        voidCol: '#02040c',
        nebulaA: '#1b3a8a',
        nebulaB: '#532a99',
        core: '#a8d9ff',
        armOuter: '#5e8bff',
      };
    case 'champagne':
      return {
        voidCol: '#060306',
        nebulaA: '#4f2c3a',
        nebulaB: '#5c422c',
        core: '#ffecd1',
        armOuter: '#d9a9b5',
      };
    case 'autumn':
      return {
        voidCol: '#050204',
        nebulaA: '#5c1d24',
        nebulaB: '#38224f',
        core: '#ffdca8',
        armOuter: '#d9704a',
      };
    case 'crimson':
    default:
      return {
        voidCol: '#04020a',
        nebulaA: '#5a1448',
        nebulaB: '#1d2d73',
        core: '#ffe4c4',
        armOuter: '#8c68ff',
      };
  }
}

interface OrbitingPlanet {
  name: string;
  pivot: THREE.Group;
  mesh: THREE.Mesh;
  orbitRadius: number;
  orbitSpeed: number;
  spinSpeed: number;
  initialAngle: number;
  moonPivot?: THREE.Group;
}

interface ShootingStar {
  line: THREE.Line;
  posAttr: THREE.BufferAttribute;
  mat: THREE.LineBasicMaterial;
  start: THREE.Vector3;
  dir: THREE.Vector3;
  speed: number;
  life: number;
  cooldown: number;
  duration: number;
}

/**
 * Full 360° universe backdrop featuring a detailed Milky Way dome with dust rifts,
 * a dense logarithmic spiral galaxy, multi-temperature starfield, occasional
 * shooting stars, and our complete 3D Solar System orbiting gracefully behind the bouquet.
 */
export function buildGalaxyBackdrop(
  palette: BouquetPalette,
  pixelRatio: number,
): GalaxyBackdropSystem {
  const group = new THREE.Group();
  const colors = getGalaxyColors(palette);
  const disposables: Array<{ dispose: () => void }> = [];

  // 1. 360° Milky Way Nebula & Dust-Rift Sky Dome
  const domeGeo = new THREE.SphereGeometry(52, 48, 32);
  const domeMat = new THREE.ShaderMaterial({
    vertexShader: NEBULA_DOME_VERT,
    fragmentShader: NEBULA_DOME_FRAG,
    uniforms: {
      uTime: { value: 0 },
      uVoidColor: { value: new THREE.Color(colors.voidCol) },
      uNebulaPrimary: { value: new THREE.Color(colors.nebulaA) },
      uNebulaSecondary: { value: new THREE.Color(colors.nebulaB) },
      uCoreGlow: { value: new THREE.Color(colors.core) },
    },
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
  });
  const domeMesh = new THREE.Mesh(domeGeo, domeMat);
  domeMesh.renderOrder = -12;
  group.add(domeMesh);
  disposables.push(domeGeo, domeMat);

  // 2. Deep 360° Multi-Temperature Parallax Starfield
  const starCount = 2400;
  const starPos = new Float32Array(starCount * 3);
  const starCol = new Float32Array(starCount * 3);
  const starSize = new Float32Array(starCount);
  const starSeed = new Float32Array(starCount);
  const starAlpha = new Float32Array(starCount);

  const starPalettes = [
    new THREE.Color('#ffffff'),
    new THREE.Color('#cfe2ff'),
    new THREE.Color('#ffe8cf'),
    new THREE.Color('#ffd9ef'),
    new THREE.Color('#b8d4ff'),
  ];

  for (let i = 0; i < starCount; i++) {
    const u = hash1(i * 17.3);
    const v = hash1(i * 29.1);
    const theta = u * Math.PI * 2;
    const phi = Math.acos(2 * v - 1);
    const r = 20 + hash1(i * 43.7) * 28;

    starPos[i * 3] = r * Math.sin(phi) * Math.cos(theta);
    starPos[i * 3 + 1] = r * Math.cos(phi);
    starPos[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);

    const col = starPalettes[i % starPalettes.length];
    starCol[i * 3] = col.r;
    starCol[i * 3 + 1] = col.g;
    starCol[i * 3 + 2] = col.b;

    const isHeroStar = hash1(i * 59.3) > 0.94;
    starSize[i] = isHeroStar ? 0.4 + hash1(i * 13.7) * 0.4 : 0.13 + hash1(i * 7.1) * 0.2;
    starSeed[i] = hash1(i * 71.9);
    starAlpha[i] = isHeroStar ? 0.94 : 0.38 + hash1(i * 11.9) * 0.48;
  }

  const starGeo = new THREE.BufferGeometry();
  starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
  starGeo.setAttribute('aColor', new THREE.BufferAttribute(starCol, 3));
  starGeo.setAttribute('aSize', new THREE.BufferAttribute(starSize, 1));
  starGeo.setAttribute('aSeed', new THREE.BufferAttribute(starSeed, 1));
  starGeo.setAttribute('aAlpha', new THREE.BufferAttribute(starAlpha, 1));

  const starMat = new THREE.ShaderMaterial({
    vertexShader: STAR_VERT,
    fragmentShader: STAR_FRAG,
    uniforms: {
      uTime: { value: 0 },
      uPixelRatio: { value: pixelRatio },
    },
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    fog: false,
  });
  const starPoints = new THREE.Points(starGeo, starMat);
  starPoints.renderOrder = -11;
  group.add(starPoints);
  disposables.push(starGeo, starMat);

  // 3. Detailed 3D Spiral Galaxy sweeping behind upper-left of the bouquet
  const galaxyGroup = new THREE.Group();
  galaxyGroup.position.set(-7.8, 4.8, -28.0);
  galaxyGroup.rotation.set(1.06, 0.26, -0.4);
  group.add(galaxyGroup);

  const gCoreTex = createGlowSpriteTexture(
    'rgba(255,248,228,0.92)',
    'rgba(255,198,140,0.42)',
    'rgba(140,92,188,0.1)',
  );
  const gCoreMat = new THREE.SpriteMaterial({
    map: gCoreTex,
    transparent: true,
    opacity: 0.72,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    fog: false,
  });
  const gCoreSprite = new THREE.Sprite(gCoreMat);
  gCoreSprite.scale.set(9.5, 9.5, 1);
  gCoreSprite.renderOrder = -10;
  galaxyGroup.add(gCoreSprite);
  disposables.push(gCoreTex, gCoreMat);

  const gCount = 4200;
  const gPos = new Float32Array(gCount * 3);
  const gCol = new Float32Array(gCount * 3);
  const gSize = new Float32Array(gCount);
  const gSeed = new Float32Array(gCount);
  const gAlpha = new Float32Array(gCount);
  const gRadMeta: number[] = [];
  const gKnotMeta: boolean[] = [];

  const cCore = new THREE.Color(colors.core);
  const cMid = new THREE.Color(colors.nebulaA).lerp(new THREE.Color('#ff96da'), 0.42);
  const cOuter = new THREE.Color(colors.armOuter);
  const cH2 = new THREE.Color('#ff6fb0');
  const tmp = new THREE.Color();

  const arms = 4;
  const maxRad = 14.5;
  for (let i = 0; i < gCount; i++) {
    const rNorm = Math.pow(hash1(i * 19.3 + 2.1), 1.5);
    const radius = rNorm * maxRad;
    gRadMeta.push(rNorm);

    const armIdx = i % arms;
    const armAngle = (armIdx / arms) * Math.PI * 2;
    const spin = Math.log(1.0 + radius * 0.75) * 2.65;
    const scatter = (hash1(i * 37.1) - 0.5) * (0.36 + rNorm * 1.15);
    const angle = armAngle + spin + scatter;

    const radialJitter = (hash1(i * 51.7) - 0.5) * (0.28 + rNorm * 1.0);
    const x = Math.cos(angle) * (radius + radialJitter);
    const z = Math.sin(angle) * (radius + radialJitter);
    const y = (hash1(i * 23.9) - 0.5) * (1.35 * (1.0 - rNorm * 0.75) + 0.1);

    gPos[i * 3] = x;
    gPos[i * 3 + 1] = y;
    gPos[i * 3 + 2] = z;

    const isH2Knot = rNorm > 0.25 && rNorm < 0.78 && hash1(i * 83.7) > 0.91;
    gKnotMeta.push(isH2Knot);
    if (isH2Knot) {
      tmp.copy(cH2);
    } else {
      tmp.copy(cCore).lerp(cMid, Math.min(1, rNorm * 1.45)).lerp(cOuter, Math.max(0, (rNorm - 0.42) / 0.58));
    }
    gCol[i * 3] = tmp.r;
    gCol[i * 3 + 1] = tmp.g;
    gCol[i * 3 + 2] = tmp.b;

    gSize[i] = isH2Knot
      ? 0.55 + hash1(i * 11.1) * 0.42
      : (1.0 - rNorm * 0.52) * (0.24 + hash1(i * 11.1) * 0.36);
    gSeed[i] = hash1(i * 67.3);
    gAlpha[i] = isH2Knot
      ? 0.58
      : (0.28 + 0.7 * (1.0 - rNorm * 0.62)) * (hash1(i * 5.3) * 0.45 + 0.55);
  }

  const gGeo = new THREE.BufferGeometry();
  gGeo.setAttribute('position', new THREE.BufferAttribute(gPos, 3));
  const gColAttr = new THREE.BufferAttribute(gCol, 3);
  gGeo.setAttribute('aColor', gColAttr);
  gGeo.setAttribute('aSize', new THREE.BufferAttribute(gSize, 1));
  gGeo.setAttribute('aSeed', new THREE.BufferAttribute(gSeed, 1));
  gGeo.setAttribute('aAlpha', new THREE.BufferAttribute(gAlpha, 1));

  const gMat = new THREE.ShaderMaterial({
    vertexShader: STAR_VERT,
    fragmentShader: STAR_FRAG,
    uniforms: {
      uTime: { value: 0 },
      uPixelRatio: { value: pixelRatio },
    },
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    fog: false,
  });
  const gPoints = new THREE.Points(gGeo, gMat);
  gPoints.renderOrder = -10;
  galaxyGroup.add(gPoints);
  disposables.push(gGeo, gMat);

  // Secondary distant edge-on spiral galaxy behind right-back for 360° depth
  const galaxy2 = new THREE.Points(gGeo, gMat);
  galaxy2.position.set(16.0, 6.4, 24.0);
  galaxy2.rotation.set(0.45, -0.75, 0.92);
  galaxy2.scale.setScalar(0.54);
  galaxy2.renderOrder = -10;
  group.add(galaxy2);

  // 4. Our Living 3D Solar System orbiting gracefully in the cosmic backdrop
  const solarGroup = new THREE.Group();
  solarGroup.position.set(5.8, 2.5, -24.5);
  solarGroup.rotation.set(0.32, -0.18, -0.16);
  group.add(solarGroup);

  const sunWorldPos = new THREE.Vector3();
  const sunTex = buildPlanetTexture('sun');
  const sunGeo = new THREE.SphereGeometry(1.18, 36, 28);
  const sunMat = new THREE.ShaderMaterial({
    vertexShader: SUN_VERT,
    fragmentShader: SUN_FRAG,
    uniforms: {
      uMap: { value: sunTex },
      uTime: { value: 0 },
    },
    fog: false,
  });
  const sunMesh = new THREE.Mesh(sunGeo, sunMat);
  sunMesh.renderOrder = -6;
  solarGroup.add(sunMesh);
  disposables.push(sunTex, sunGeo, sunMat);

  const coronaTex = createGlowSpriteTexture(
    'rgba(255,244,205,0.92)',
    'rgba(255,168,62,0.42)',
    'rgba(255,86,18,0.08)',
  );
  const coronaMat = new THREE.SpriteMaterial({
    map: coronaTex,
    transparent: true,
    opacity: 0.78,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    fog: false,
  });
  const coronaSprite = new THREE.Sprite(coronaMat);
  coronaSprite.scale.set(6.2, 6.2, 1);
  coronaSprite.renderOrder = -7;
  solarGroup.add(coronaSprite);
  disposables.push(coronaTex, coronaMat);

  const sphereGeo = new THREE.SphereGeometry(1, 32, 24);
  disposables.push(sphereGeo);

  const planetSpecs = [
    { name: 'mercury', r: 0.14, orbit: 2.05, speed: 0.34, spin: 0.4, angle: 0.9, atmo: '#b8b0a4', atmoS: 0.15, tilt: 0.03 },
    { name: 'venus', r: 0.24, orbit: 2.85, speed: 0.24, spin: -0.25, angle: 2.6, atmo: '#f5d498', atmoS: 0.42, tilt: 0.05 },
    { name: 'earth', r: 0.28, orbit: 3.9, speed: 0.18, spin: 0.85, angle: 3.85, atmo: '#5eb8ff', atmoS: 0.65, tilt: 0.41 },
    { name: 'mars', r: 0.2, orbit: 4.95, speed: 0.14, spin: 0.78, angle: 5.2, atmo: '#e07a52', atmoS: 0.28, tilt: 0.44 },
    { name: 'jupiter', r: 0.62, orbit: 6.55, speed: 0.085, spin: 1.15, angle: 2.15, atmo: '#e8c499', atmoS: 0.3, tilt: 0.06 },
    { name: 'saturn', r: 0.52, orbit: 8.45, speed: 0.062, spin: 1.05, angle: 3.35, atmo: '#ebd5a4', atmoS: 0.26, tilt: 0.47 },
    { name: 'uranus', r: 0.34, orbit: 10.1, speed: 0.044, spin: -0.7, angle: 4.65, atmo: '#8de2ec', atmoS: 0.44, tilt: 1.48 },
    { name: 'neptune', r: 0.32, orbit: 11.45, speed: 0.034, spin: 0.72, angle: 1.35, atmo: '#4d7bff', atmoS: 0.52, tilt: 0.49 },
  ];

  const planetMaterials: THREE.ShaderMaterial[] = [];
  const planets: OrbitingPlanet[] = [];

  for (const spec of planetSpecs) {
    // Delicate thin orbital ring path
    const segs = 96;
    const pts = new Float32Array((segs + 1) * 3);
    for (let i = 0; i <= segs; i++) {
      const a = (i / segs) * Math.PI * 2;
      pts[i * 3] = Math.cos(a) * spec.orbit;
      pts[i * 3 + 1] = 0;
      pts[i * 3 + 2] = Math.sin(a) * spec.orbit;
    }
    const orbitGeo = new THREE.BufferGeometry();
    orbitGeo.setAttribute('position', new THREE.BufferAttribute(pts, 3));
    const orbitMat = new THREE.LineBasicMaterial({
      color: '#b8c8e8',
      transparent: true,
      opacity: 0.14,
      depthWrite: false,
      fog: false,
    });
    const orbitLine = new THREE.Line(orbitGeo, orbitMat);
    orbitLine.renderOrder = -8;
    solarGroup.add(orbitLine);
    disposables.push(orbitGeo, orbitMat);

    const pivot = new THREE.Group();
    solarGroup.add(pivot);

    const tex = buildPlanetTexture(spec.name);
    const mat = new THREE.ShaderMaterial({
      vertexShader: PLANET_VERT,
      fragmentShader: PLANET_FRAG,
      uniforms: {
        uMap: { value: tex },
        uSunWorldPos: { value: sunWorldPos },
        uAtmoColor: { value: new THREE.Color(spec.atmo) },
        uAtmoStrength: { value: spec.atmoS },
        uAmbient: { value: 0.11 },
      },
      fog: false,
    });
    planetMaterials.push(mat);
    disposables.push(tex, mat);

    const mesh = new THREE.Mesh(sphereGeo, mat);
    mesh.scale.setScalar(spec.r);
    mesh.rotation.z = spec.tilt;
    mesh.renderOrder = -6;
    pivot.add(mesh);

    let moonPivot: THREE.Group | undefined;
    if (spec.name === 'earth') {
      moonPivot = new THREE.Group();
      pivot.add(moonPivot);
      const moonTex = buildPlanetTexture('mercury');
      const moonMat = new THREE.ShaderMaterial({
        vertexShader: PLANET_VERT,
        fragmentShader: PLANET_FRAG,
        uniforms: {
          uMap: { value: moonTex },
          uSunWorldPos: { value: sunWorldPos },
          uAtmoColor: { value: new THREE.Color('#d0d8e0') },
          uAtmoStrength: { value: 0.08 },
          uAmbient: { value: 0.14 },
        },
        fog: false,
      });
      planetMaterials.push(moonMat);
      const moonMesh = new THREE.Mesh(sphereGeo, moonMat);
      moonMesh.scale.setScalar(0.078);
      moonMesh.position.set(0.56, 0.08, 0);
      moonMesh.renderOrder = -6;
      moonPivot.add(moonMesh);
      disposables.push(moonTex, moonMat);
    }

    if (spec.name === 'saturn' || spec.name === 'uranus') {
      const isSaturn = spec.name === 'saturn';
      const ringGeo = createRingGeo(isSaturn ? 1.32 : 1.38, isSaturn ? 2.48 : 1.92);
      const ringTex = buildRingTexture(isSaturn);
      const ringMat = new THREE.MeshBasicMaterial({
        map: ringTex,
        transparent: true,
        opacity: isSaturn ? 0.92 : 0.48,
        side: THREE.DoubleSide,
        depthWrite: false,
        fog: false,
      });
      const ringMesh = new THREE.Mesh(ringGeo, ringMat);
      ringMesh.rotation.x = Math.PI * 0.5;
      ringMesh.renderOrder = -5;
      mesh.add(ringMesh);
      disposables.push(ringGeo, ringTex, ringMat);
    }

    planets.push({
      name: spec.name,
      pivot,
      mesh,
      orbitRadius: spec.orbit,
      orbitSpeed: spec.speed,
      spinSpeed: spec.spin,
      initialAngle: spec.angle,
      moonPivot,
    });
  }

  // 5. Subtle Occasional Shooting Stars across the deep sky
  const meteors: ShootingStar[] = [];
  for (let i = 0; i < 3; i++) {
    const arr = new Float32Array(6);
    const geo = new THREE.BufferGeometry();
    const posAttr = new THREE.BufferAttribute(arr, 3);
    geo.setAttribute('position', posAttr);
    const mat = new THREE.LineBasicMaterial({
      color: new THREE.Color('#fff7e8'),
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      fog: false,
    });
    const line = new THREE.Line(geo, mat);
    line.frustumCulled = false;
    line.renderOrder = -7;
    group.add(line);

    meteors.push({
      line,
      posAttr,
      mat,
      start: new THREE.Vector3(),
      dir: new THREE.Vector3(),
      speed: 22,
      life: 0,
      cooldown: 1.5 + i * 3.8,
      duration: 1.15,
    });
  }

  const updatePalette = (nextPalette: BouquetPalette) => {
    const nc = getGalaxyColors(nextPalette);
    domeMat.uniforms.uVoidColor.value.set(nc.voidCol);
    domeMat.uniforms.uNebulaPrimary.value.set(nc.nebulaA);
    domeMat.uniforms.uNebulaSecondary.value.set(nc.nebulaB);
    domeMat.uniforms.uCoreGlow.value.set(nc.core);

    const nCore = new THREE.Color(nc.core);
    const nMid = new THREE.Color(nc.nebulaA).lerp(new THREE.Color(nextPalette.roses.hero.outer), 0.42);
    const nOuter = new THREE.Color(nc.armOuter);
    for (let i = 0; i < gCount; i++) {
      if (gKnotMeta[i]) {
        tmp.copy(cH2);
      } else {
        const rNorm = gRadMeta[i];
        tmp.copy(nCore).lerp(nMid, Math.min(1, rNorm * 1.45)).lerp(nOuter, Math.max(0, (rNorm - 0.42) / 0.58));
      }
      gColAttr.setXYZ(i, tmp.r, tmp.g, tmp.b);
    }
    gColAttr.needsUpdate = true;
  };

  const _head = new THREE.Vector3();
  const _tail = new THREE.Vector3();

  const updateState = (elapsed: number, delta: number) => {
    domeMat.uniforms.uTime.value = elapsed;
    starMat.uniforms.uTime.value = elapsed;
    gMat.uniforms.uTime.value = elapsed;
    sunMat.uniforms.uTime.value = elapsed;

    // Update exact world-space Sun position so every planet shows accurate crescents
    sunMesh.getWorldPosition(sunWorldPos);
    for (let i = 0; i < planetMaterials.length; i++) {
      planetMaterials[i].uniforms.uSunWorldPos.value.copy(sunWorldPos);
    }

    // Majestic slow galactic & planetary motion
    starPoints.rotation.y = elapsed * 0.006;
    galaxyGroup.rotation.y = 0.26 + elapsed * 0.024;
    galaxy2.rotation.y = -0.75 - elapsed * 0.02;
    sunMesh.rotation.y = elapsed * 0.14;

    for (let i = 0; i < planets.length; i++) {
      const p = planets[i];
      const angle = p.initialAngle + elapsed * p.orbitSpeed * 0.42;
      p.pivot.position.set(Math.cos(angle) * p.orbitRadius, 0, Math.sin(angle) * p.orbitRadius);
      p.mesh.rotation.y = elapsed * p.spinSpeed * 0.55;
      if (p.moonPivot) {
        p.moonPivot.rotation.y = elapsed * 0.9;
      }
    }

    const dt = Math.min(0.08, delta);
    for (let i = 0; i < meteors.length; i++) {
      const m = meteors[i];
      if (m.cooldown > 0) {
        m.cooldown -= dt;
        m.mat.opacity = 0;
        if (m.cooldown <= 0) {
          m.life = 0;
          const side = Math.random() > 0.5 ? 1 : -1;
          m.start.set(
            side * (14 + Math.random() * 14),
            9 + Math.random() * 12,
            -30 + (Math.random() - 0.5) * 14,
          );
          m.dir
            .set(-side * (0.75 + Math.random() * 0.35), -0.45 - Math.random() * 0.25, (Math.random() - 0.5) * 0.2)
            .normalize();
          m.speed = 20 + Math.random() * 12;
          m.duration = 0.9 + Math.random() * 0.5;
        }
        continue;
      }

      m.life += dt;
      const p = m.life / m.duration;
      if (p >= 1.0) {
        m.mat.opacity = 0;
        m.cooldown = 4.5 + Math.random() * 7.0;
        continue;
      }
      const tailLen = 3.2 + Math.sin(p * Math.PI) * 2.2;
      _head.copy(m.start).addScaledVector(m.dir, m.life * m.speed);
      _tail.copy(_head).addScaledVector(m.dir, -tailLen);

      m.posAttr.setXYZ(0, _tail.x, _tail.y, _tail.z);
      m.posAttr.setXYZ(1, _head.x, _head.y, _head.z);
      m.posAttr.needsUpdate = true;
      m.mat.opacity = Math.sin(p * Math.PI) * 0.85;
    }
  };

  const dispose = () => {
    for (const d of disposables) {
      d.dispose();
    }
    for (const m of meteors) {
      m.line.geometry.dispose();
      m.mat.dispose();
    }
  };

  return { group, updatePalette, updateState, dispose };
}
