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
    for (int i = 0; i < 4; i++) {
      v += a * noise(p);
      p = p * 2.06 + vec3(0.13, -0.17, 0.21);
      a *= 0.5;
    }
    return v;
  }

  void main() {
    vec3 dir = normalize(vWorldDir);

    // Tilt direction to create a graceful diagonal Milky Way galactic plane
    float c = 0.84;
    float s = 0.54;
    vec3 tilted = vec3(dir.x, dir.y * c - dir.z * s, dir.y * s + dir.z * c);

    float band = exp(-abs(tilted.y) * 3.4);
    float n1 = fbm(tilted * 2.8 + vec3(uTime * 0.008, -uTime * 0.005, 0.0));
    float n2 = fbm(tilted * 5.6 - vec3(0.0, uTime * 0.007, uTime * 0.006));

    float cloudA = smoothstep(0.32, 0.82, n1 * (0.45 + 0.78 * band));
    float cloudB = smoothstep(0.38, 0.86, n2 * (0.35 + 0.82 * band));
    float dustRift = smoothstep(0.38, 0.72, n2) * smoothstep(0.4, 0.9, band) * 0.35;

    // Bright galactic core nebula pocket off behind/upper-left of bouquet
    float coreDist = length(dir - normalize(vec3(-0.35, 0.22, -0.9)));
    float coreHalo = exp(-coreDist * coreDist * 3.8);

    vec3 col = uVoidColor;
    col += uNebulaPrimary * cloudA * 0.26;
    col += uNebulaSecondary * cloudB * 0.22;
    col += uCoreGlow * coreHalo * (0.14 + 0.14 * n1);
    col *= (1.0 - dustRift);

    // Subtle deep-space star shimmer woven into the Milky Way band
    float micro = pow(max(0.0, noise(dir * 135.0)), 18.0) * (0.35 + 0.65 * band);
    col += mix(uCoreGlow, vec3(1.0), 0.7) * micro * 0.85;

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
    float twinkle = 0.62 + 0.38 * sin(uTime * (1.8 + aSeed * 3.2) + aSeed * 62.8);
    float distScale = 250.0 / max(2.0, -mvPos.z);
    float maxPointPx = 12.0 * max(1.0, uPixelRatio);
    gl_PointSize = clamp(aSize * distScale * uPixelRatio * (0.85 + 0.3 * twinkle), 0.8, maxPointPx);
    gl_Position = projectionMatrix * mvPos;

    vColor = aColor * (0.85 + 0.35 * twinkle);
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
    float glow = smoothstep(0.5, 0.06, r);
    float core = smoothstep(0.2, 0.0, r) * 0.65;
    gl_FragColor = vec4(vColor + vec3(core), glow * vAlpha);
  }
`;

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
 * Full 360° universe backdrop featuring a procedural FBM Milky Way nebula dome,
 * a luminous 3D logarithmic spiral galaxy, deep multi-temperature starfield,
 * and occasional drifting shooting stars.
 */
export function buildGalaxyBackdrop(
  palette: BouquetPalette,
  pixelRatio: number,
): GalaxyBackdropSystem {
  const group = new THREE.Group();
  const colors = getGalaxyColors(palette);

  // 1. 360° Nebula & Milky Way Sky Dome
  const domeGeo = new THREE.SphereGeometry(42, 48, 32);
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
  domeMesh.renderOrder = -10;
  group.add(domeMesh);

  // 2. Deep 360° Multi-Temperature Parallax Starfield
  const starCount = 1900;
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
    const r = 17 + hash1(i * 43.7) * 22;

    starPos[i * 3] = r * Math.sin(phi) * Math.cos(theta);
    starPos[i * 3 + 1] = r * Math.cos(phi);
    starPos[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);

    const col = starPalettes[i % starPalettes.length];
    starCol[i * 3] = col.r;
    starCol[i * 3 + 1] = col.g;
    starCol[i * 3 + 2] = col.b;

    const isHeroStar = hash1(i * 59.3) > 0.94;
    starSize[i] = isHeroStar ? 0.42 + hash1(i * 13.7) * 0.45 : 0.14 + hash1(i * 7.1) * 0.22;
    starSeed[i] = hash1(i * 71.9);
    starAlpha[i] = isHeroStar ? 0.92 : 0.35 + hash1(i * 11.9) * 0.5;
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
  starPoints.renderOrder = -9;
  group.add(starPoints);

  // 3. Sculpted 3D Distant Spiral Galaxy sweeping majestically behind the bouquet
  const galaxyGroup = new THREE.Group();
  galaxyGroup.position.set(-7.2, 4.6, -24.0);
  galaxyGroup.rotation.set(1.12, 0.28, -0.44);
  group.add(galaxyGroup);

  const gCount = 2600;
  const gPos = new Float32Array(gCount * 3);
  const gCol = new Float32Array(gCount * 3);
  const gSize = new Float32Array(gCount);
  const gSeed = new Float32Array(gCount);
  const gAlpha = new Float32Array(gCount);
  const gRadMeta: number[] = [];

  const cCore = new THREE.Color(colors.core);
  const cMid = new THREE.Color(colors.nebulaA).lerp(new THREE.Color('#ff8cd4'), 0.45);
  const cOuter = new THREE.Color(colors.armOuter);
  const tmp = new THREE.Color();

  const arms = 4;
  const maxRad = 12.5;

  for (let i = 0; i < gCount; i++) {
    const rNorm = Math.pow(hash1(i * 19.3 + 2.1), 1.45);
    const radius = rNorm * maxRad;
    gRadMeta.push(rNorm);

    const armIdx = i % arms;
    const armAngle = (armIdx / arms) * Math.PI * 2;
    const spin = radius * 0.58;
    const scatter = (hash1(i * 37.1) - 0.5) * (0.45 + rNorm * 1.4);
    const angle = armAngle + spin + scatter;

    const radialJitter = (hash1(i * 51.7) - 0.5) * (0.35 + rNorm * 1.2);
    const x = Math.cos(angle) * (radius + radialJitter);
    const z = Math.sin(angle) * (radius + radialJitter);
    const y = (hash1(i * 23.9) - 0.5) * (1.25 * (1.0 - rNorm * 0.72) + 0.12);

    gPos[i * 3] = x;
    gPos[i * 3 + 1] = y;
    gPos[i * 3 + 2] = z;

    tmp.copy(cCore).lerp(cMid, Math.min(1, rNorm * 1.55)).lerp(cOuter, Math.max(0, (rNorm - 0.4) / 0.6));
    gCol[i * 3] = tmp.r;
    gCol[i * 3 + 1] = tmp.g;
    gCol[i * 3 + 2] = tmp.b;

    gSize[i] = (1.0 - rNorm * 0.55) * (0.28 + hash1(i * 11.1) * 0.42);
    gSeed[i] = hash1(i * 67.3);
    gAlpha[i] = (0.28 + 0.68 * (1.0 - rNorm * 0.65)) * (hash1(i * 5.3) * 0.5 + 0.5);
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
  gPoints.renderOrder = -8;
  galaxyGroup.add(gPoints);

  // Secondary smaller distant edge-on spiral galaxy visible when rotating toward the back!
  const galaxy2 = new THREE.Points(gGeo, gMat);
  galaxy2.position.set(14.5, 6.2, 22.0);
  galaxy2.rotation.set(0.5, -0.8, 0.9);
  galaxy2.scale.setScalar(0.58);
  galaxy2.renderOrder = -8;
  group.add(galaxy2);

  // 4. Subtle Occasional Shooting Stars across the deep sky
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
    const nMid = new THREE.Color(nc.nebulaA).lerp(new THREE.Color(nextPalette.roses.hero.outer), 0.45);
    const nOuter = new THREE.Color(nc.armOuter);
    for (let i = 0; i < gCount; i++) {
      const rNorm = gRadMeta[i];
      tmp.copy(nCore).lerp(nMid, Math.min(1, rNorm * 1.55)).lerp(nOuter, Math.max(0, (rNorm - 0.4) / 0.6));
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

    // Very slow majestic cosmic rotation
    starPoints.rotation.y = elapsed * 0.008;
    galaxyGroup.rotation.y = 0.28 + elapsed * 0.032;
    galaxy2.rotation.y = -0.8 - elapsed * 0.025;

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
            side * (12 + Math.random() * 14),
            8 + Math.random() * 12,
            -26 + (Math.random() - 0.5) * 14,
          );
          m.dir.set(-side * (0.75 + Math.random() * 0.35), -0.45 - Math.random() * 0.25, (Math.random() - 0.5) * 0.2).normalize();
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
    domeGeo.dispose();
    domeMat.dispose();
    starGeo.dispose();
    starMat.dispose();
    gGeo.dispose();
    gMat.dispose();
    for (const m of meteors) {
      m.line.geometry.dispose();
      m.mat.dispose();
    }
  };

  return { group, updatePalette, updateState, dispose };
}
