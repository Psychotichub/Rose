import * as THREE from 'three';
import { RIBBON_WAIST_Y } from './palettes';
import { BouquetPalette } from './types';

function hash1(n: number): number {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453123;
  return s - Math.floor(s);
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = THREE.MathUtils.clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

const SPARKLE_VERT = /* glsl */ `
  attribute float aSize;
  attribute float aSeed;
  attribute vec3 aColor;
  attribute float aAlpha;

  uniform float uTime;
  uniform float uPixelRatio;
  uniform float uReveal;
  uniform float uTwinkleStrength;
  uniform vec3 uWindVec;
  uniform float uWindFlex;

  varying vec3 vColor;
  varying float vAlpha;

  void main() {
    vec3 pos = position;
    if (uWindFlex > 0.001) {
      float tailFlex = smoothstep(-0.08, -1.25, pos.y);
      float ribbonWave = sin(uTime * 1.85 + pos.x * 2.1 + pos.y * 3.4) * (0.04 + 0.095 * uWindVec.z);
      float ribbonDepth = cos(uTime * 1.35 + pos.x * 1.7 + pos.y * 2.8) * (0.03 + 0.075 * uWindVec.z);
      pos.x += (ribbonWave + uWindVec.x * 0.34) * tailFlex * uWindFlex;
      pos.z += (ribbonDepth + uWindVec.y * 0.24) * tailFlex * uWindFlex;
    }

    vec4 mvPos = modelViewMatrix * vec4(pos, 1.0);
    float twinkle = (1.0 - uTwinkleStrength) + uTwinkleStrength * (0.65 + 0.35 * sin(uTime * 4.5 + aSeed * 43.0));
    float distScale = 230.0 / max(1.0, -mvPos.z);
    float maxPointPx = 18.0 * max(1.0, uPixelRatio);
    gl_PointSize = clamp(aSize * distScale * uPixelRatio * twinkle, 0.9, maxPointPx);
    gl_Position = projectionMatrix * mvPos;

    vColor = aColor * (0.9 + 0.25 * twinkle);
    vAlpha = aAlpha * uReveal * twinkle;
  }
`;

const SPARKLE_FRAG = /* glsl */ `
  uniform float uOpacity;
  varying vec3 vColor;
  varying float vAlpha;

  void main() {
    if (vAlpha <= 0.005) discard;
    vec2 uv = gl_PointCoord - vec2(0.5);
    float r = length(uv);
    if (r > 0.5) discard;
    float glow = smoothstep(0.5, 0.08, r);
    float core = smoothstep(0.24, 0.0, r) * 0.55;
    gl_FragColor = vec4(vColor + vec3(core), glow * vAlpha * uOpacity);
  }
`;

const TRAIL_VERT = /* glsl */ `
  attribute float aLife;
  attribute float aSize;
  uniform float uPixelRatio;
  varying float vLife;

  void main() {
    vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
    float distScale = 230.0 / max(1.0, -mvPos.z);
    float maxPointPx = 14.0 * max(1.0, uPixelRatio);
    gl_PointSize = clamp(aSize * aLife * distScale * uPixelRatio, 0.0, maxPointPx);
    gl_Position = projectionMatrix * mvPos;
    vLife = aLife;
  }
`;

const TRAIL_FRAG = /* glsl */ `
  uniform vec3 uColor;
  uniform float uOpacity;
  varying float vLife;

  void main() {
    if (vLife <= 0.01) discard;
    vec2 uv = gl_PointCoord - vec2(0.5);
    float r = length(uv);
    if (r > 0.5) discard;
    float mask = smoothstep(0.5, 0.05, r);
    gl_FragColor = vec4(uColor * (0.9 + 0.45 * vLife), mask * vLife * uOpacity);
  }
`;

export interface RibbonAndHeartSystem {
  group: THREE.Group;
  updatePalette: (palette: BouquetPalette) => void;
  updateState: (
    timeline: number,
    elapsed: number,
    windX?: number,
    windZ?: number,
    windStrength?: number,
  ) => void;
  dispose: () => void;
}

/** Build the shimmering golden stippled satin ribbon bow + glowing pink crystalline heart jewel */
export function buildRibbonAndHeart(
  palette: BouquetPalette,
  pixelRatio: number,
): RibbonAndHeartSystem {
  const group = new THREE.Group();
  group.position.set(0, RIBBON_WAIST_Y, -0.45);

  // --- Sculpted Procedural Brushed-Gold Satin Collar Band (PBR + subtle emissive) ---
  const collarProfile = [
    new THREE.Vector2(0.455, -0.17),
    new THREE.Vector2(0.482, -0.11),
    new THREE.Vector2(0.468, 0.0),
    new THREE.Vector2(0.482, 0.11),
    new THREE.Vector2(0.455, 0.17),
  ];
  const collarGeo = new THREE.LatheGeometry(collarProfile, 36);
  collarGeo.computeVertexNormals();
  const collarMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(palette.ribbon.gold),
    metalness: 0.92,
    roughness: 0.24,
    clearcoat: 0.68,
    clearcoatRoughness: 0.18,
    emissive: new THREE.Color(palette.ribbon.shadow),
    emissiveIntensity: 0.24,
    side: THREE.DoubleSide,
  });
  const collarMesh = new THREE.Mesh(collarGeo, collarMat);
  collarMesh.castShadow = true;
  collarMesh.receiveShadow = true;
  collarMesh.renderOrder = 2;
  group.add(collarMesh);

  // --- Ribbon Bow ---
  const ribPos: number[] = [];
  const ribCol: number[] = [];
  const ribSize: number[] = [];
  const ribSeed: number[] = [];
  const ribAlpha: number[] = [];
  const ribShadeMeta: number[] = []; // stores shading factor for palette swaps

  const rShadow = new THREE.Color(palette.ribbon.shadow);
  const rGold = new THREE.Color(palette.ribbon.gold);
  const rHi = new THREE.Color(palette.ribbon.highlight);
  const tmp = new THREE.Color();

  let c = 100;
  const pushRib = (x: number, y: number, z: number, shade: number, sz: number, alpha = 0.92) => {
    c += 1;
    ribPos.push(x, y, z);
    tmp.copy(rShadow).lerp(rGold, Math.min(1, shade * 1.15)).lerp(rHi, Math.pow(Math.max(0, shade - 0.55) / 0.45, 1.5) * 0.95);
    ribCol.push(tmp.r, tmp.g, tmp.b);
    ribSize.push(sz);
    ribSeed.push(hash1(c));
    ribAlpha.push(alpha);
    ribShadeMeta.push(shade);
  };

  // 1. Wrapped waist collar band — FULL 360° seamless wrap around all gathered green stems!
  for (let i = 0; i < 1650; i++) {
    c += 1;
    const theta = hash1(c) * Math.PI * 2;
    const v = hash1(c + 3.1) - 0.5;
    const radX = 0.48;
    const radZ = 0.48;
    const x = Math.sin(theta) * radX;
    const z = Math.cos(theta) * radZ;
    const y = v * 0.34 + Math.cos(theta * 2.0) * 0.02;
    const isEdge = Math.abs(v) > 0.4;
    const frontFacing = Math.max(Math.cos(theta), -Math.cos(theta) * 0.85);
    const shade = Math.min(1, Math.max(0.28, frontFacing * 0.65 + (isEdge ? 0.38 : 0.16)));
    pushRib(x, y, z, shade, isEdge ? 0.068 : 0.054, 0.94);
  }

  // 2. Sculpted puffy left & right bow loops (positioned flush on front of full collar)
  const frontZ = 0.48;
  for (const side of [-1, 1]) {
    for (let i = 0; i < 1900; i++) {
      c += 1;
      const t = hash1(c);
      const w = hash1(c + 7.7) * 2 - 1;
      const phi = t * Math.PI * 2;
      const loopReach = 1.12;
      const loopHeight = 0.46;
      const cx = side * (0.14 + Math.sin(t * Math.PI) * loopReach);
      const cy = Math.sin(phi) * loopHeight * Math.sin(t * Math.PI) * 0.92 + 0.08;
      const cz = frontZ + Math.cos(phi) * 0.22 * Math.sin(t * Math.PI) + 0.12 * Math.sin(t * Math.PI);

      const width = (0.18 + 0.28 * Math.sin(t * Math.PI)) * (1.0 - Math.abs(Math.cos(phi)) * 0.15);
      const x = cx;
      const y = cy + w * width * 0.75;
      const z = cz + Math.cos(phi) * 0.09 + (1.0 - w * w) * 0.05;

      const isEdge = Math.abs(w) > 0.82;
      const satinSheen = smoothstep(-0.2, 0.32, Math.abs(z - frontZ));
      const shade = Math.min(1, 0.28 + 0.54 * satinSheen + (isEdge ? 0.34 : 0.0) + 0.18 * Math.sin(t * Math.PI * 3.0));
      pushRib(x, y, z, shade, isEdge ? 0.068 : 0.052, isEdge ? 0.98 : 0.88);
    }
  }

  // 3. Subtle back-side sculpted knot & ribbon drape so the rear view looks finished and intentional
  for (const side of [-1, 1]) {
    for (let i = 0; i < 620; i++) {
      c += 1;
      const v = hash1(c);
      const w = hash1(c + 11.2) * 2 - 1;
      const bx = side * (0.08 + v * 0.56);
      const by = -0.05 - v * 0.72;
      const bz = -0.45 - Math.sin(v * Math.PI) * 0.12 - w * 0.025;
      const halfW = 0.14 + v * 0.1;
      const isEdge = Math.abs(w) > 0.82 || v > 0.92;
      const shade = Math.min(1, 0.34 + 0.42 * (1.0 - v * 0.4) + (isEdge ? 0.3 : 0.0));
      pushRib(bx + w * halfW * 0.65, by, bz, shade, isEdge ? 0.064 : 0.05, isEdge ? 0.94 : 0.82);
    }
  }

  // 4. Flowing forked ribbon streamer tails curving downward on front
  for (const side of [-1, 1]) {
    for (let i = 0; i < 1150; i++) {
      c += 1;
      const v = hash1(c);
      const w = hash1(c + 13.4) * 2 - 1;
      const notchDepth = (1.0 - Math.abs(w)) * 0.18;
      const effectiveV = v * (1.0 - notchDepth * smoothstep(0.75, 1.0, v));

      const curveX = side * (0.18 + Math.pow(effectiveV, 0.82) * 0.96 + Math.sin(effectiveV * 3.6) * 0.08);
      const curveY = -0.14 - Math.pow(effectiveV, 1.05) * 1.18;
      const curveZ = frontZ + 0.1 + Math.sin(effectiveV * Math.PI * 1.25) * 0.18 - effectiveV * 0.1;

      const halfWidth = 0.18 + effectiveV * 0.16;
      const tiltAngle = side * (0.35 + effectiveV * 0.25);
      const x = curveX + w * halfWidth * Math.cos(tiltAngle);
      const y = curveY + w * halfWidth * Math.sin(tiltAngle) * 0.35;
      const z = curveZ + Math.sin(w * 2.5 + effectiveV * 4.0) * 0.035;

      const isEdge = Math.abs(w) > 0.82 || v > 0.94;
      const shade = Math.min(1, 0.3 + 0.52 * (1.0 - effectiveV * 0.45) + (isEdge ? 0.34 : 0) + 0.12 * Math.sin(effectiveV * 12.0));
      pushRib(x, y, z, shade, isEdge ? 0.068 : 0.052, (isEdge ? 0.98 : 0.86) * (1.0 - smoothstep(0.95, 1.0, v) * 0.25));
    }
  }

  const ribGeo = new THREE.BufferGeometry();
  ribGeo.setAttribute('position', new THREE.Float32BufferAttribute(ribPos, 3));
  ribGeo.setAttribute('aColor', new THREE.Float32BufferAttribute(ribCol, 3));
  ribGeo.setAttribute('aSize', new THREE.Float32BufferAttribute(ribSize, 1));
  ribGeo.setAttribute('aSeed', new THREE.Float32BufferAttribute(ribSeed, 1));
  ribGeo.setAttribute('aAlpha', new THREE.Float32BufferAttribute(ribAlpha, 1));

  const ribMat = new THREE.ShaderMaterial({
    vertexShader: SPARKLE_VERT,
    fragmentShader: SPARKLE_FRAG,
    uniforms: {
      uTime: { value: 0 },
      uPixelRatio: { value: pixelRatio },
      uReveal: { value: 0 },
      uTwinkleStrength: { value: 0.42 },
      uOpacity: { value: 1 },
      uWindVec: { value: new THREE.Vector3(0, 0, 0) },
      uWindFlex: { value: 1.0 },
    },
    transparent: true,
    depthTest: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });

  const ribPoints = new THREE.Points(ribGeo, ribMat);
  ribPoints.renderOrder = 4;
  group.add(ribPoints);

  // --- Radiant Glowing Pink Heart Jewel at Center Knot ---
  const heartPos: number[] = [];
  const heartCol: number[] = [];
  const heartSize: number[] = [];
  const heartSeed: number[] = [];
  const heartAlpha: number[] = [];
  const heartShadeMeta: number[] = [];

  const hCore = new THREE.Color(palette.heart.core);
  const hGlow = new THREE.Color(palette.heart.glow);
  const hRim = new THREE.Color(palette.heart.rim);

  for (let i = 0; i < 1450; i++) {
    c += 1;
    const t = hash1(c) * Math.PI * 2;
    const fill = Math.pow(hash1(c + 5.7), 0.55); // denser near outline
    const isRim = fill > 0.88;

    // Classic parametric heart silhouette
    const hx = 16 * Math.pow(Math.sin(t), 3);
    const hy =
      13 * Math.cos(t) -
      5 * Math.cos(2 * t) -
      2 * Math.cos(3 * t) -
      Math.cos(4 * t);

    const scale = 0.0195 * fill;
    const x = hx * scale;
    const y = (hy + 1.8) * scale + 0.06;
    // Double-sided puffy 3D jeweled heart seated right on the front bow knot
    const dome = Math.sqrt(Math.max(0, 1.0 - fill * fill));
    const faceSign = i % 3 === 0 ? -1 : 1;
    const z = frontZ + 0.24 + dome * 0.14 * faceSign;

    const shade = isRim ? 1.0 : 0.35 + 0.55 * dome;
    heartPos.push(x, y, z);
    tmp.copy(hCore).lerp(hGlow, shade * 0.9).lerp(hRim, isRim ? 0.88 : dome * 0.35);
    heartCol.push(tmp.r, tmp.g, tmp.b);
    heartSize.push(isRim ? 0.088 : 0.07 + dome * 0.04);
    heartSeed.push(hash1(c + 19.3));
    heartAlpha.push(isRim ? 1.0 : 0.84);
    heartShadeMeta.push(isRim ? 1.0 : shade * 0.8);
  }

  const heartGeo = new THREE.BufferGeometry();
  heartGeo.setAttribute('position', new THREE.Float32BufferAttribute(heartPos, 3));
  heartGeo.setAttribute('aColor', new THREE.Float32BufferAttribute(heartCol, 3));
  heartGeo.setAttribute('aSize', new THREE.Float32BufferAttribute(heartSize, 1));
  heartGeo.setAttribute('aSeed', new THREE.Float32BufferAttribute(heartSeed, 1));
  heartGeo.setAttribute('aAlpha', new THREE.Float32BufferAttribute(heartAlpha, 1));

  const heartMat = new THREE.ShaderMaterial({
    vertexShader: SPARKLE_VERT,
    fragmentShader: SPARKLE_FRAG,
    uniforms: {
      uTime: { value: 0 },
      uPixelRatio: { value: pixelRatio },
      uReveal: { value: 0 },
      uTwinkleStrength: { value: 0.35 },
      uOpacity: { value: 1 },
      uWindVec: { value: new THREE.Vector3(0, 0, 0) },
      uWindFlex: { value: 0.0 },
    },
    transparent: true,
    depthTest: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });

  const heartPoints = new THREE.Points(heartGeo, heartMat);
  heartPoints.renderOrder = 5;
  group.add(heartPoints);

  // Sculpted beveled 3D crystalline heart jewel core seated flush on the front bow knot
  const heartShape = new THREE.Shape();
  heartShape.moveTo(0, -0.24);
  heartShape.bezierCurveTo(-0.34, -0.02, -0.36, 0.24, -0.16, 0.26);
  heartShape.bezierCurveTo(-0.04, 0.27, 0.0, 0.15, 0.0, 0.12);
  heartShape.bezierCurveTo(0.0, 0.15, 0.04, 0.27, 0.16, 0.26);
  heartShape.bezierCurveTo(0.36, 0.24, 0.34, -0.02, 0, -0.24);
  const heartCoreGeo = new THREE.ExtrudeGeometry(heartShape, {
    depth: 0.09,
    bevelEnabled: true,
    bevelThickness: 0.055,
    bevelSize: 0.04,
    bevelSegments: 4,
    curveSegments: 18,
  });
  heartCoreGeo.center();
  heartCoreGeo.computeVertexNormals();
  const heartCoreMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(palette.heart.core),
    metalness: 0.16,
    roughness: 0.12,
    clearcoat: 1.0,
    clearcoatRoughness: 0.06,
    emissive: new THREE.Color(palette.heart.glow),
    emissiveIntensity: 1.35,
  });
  const heartCoreMesh = new THREE.Mesh(heartCoreGeo, heartCoreMat);
  heartCoreMesh.position.set(0, 0.05, frontZ + 0.23);
  heartCoreMesh.scale.setScalar(0.92);
  heartCoreMesh.castShadow = true;
  heartCoreMesh.receiveShadow = true;
  heartCoreMesh.renderOrder = 3;
  group.add(heartCoreMesh);

  const updatePalette = (nextPalette: BouquetPalette) => {
    const ns = new THREE.Color(nextPalette.ribbon.shadow);
    const ng = new THREE.Color(nextPalette.ribbon.gold);
    const nh = new THREE.Color(nextPalette.ribbon.highlight);
    collarMat.color.copy(ng);
    collarMat.emissive.copy(ns);
    const rColAttr = ribGeo.getAttribute('aColor') as THREE.BufferAttribute;
    for (let i = 0; i < ribShadeMeta.length; i++) {
      const sh = ribShadeMeta[i];
      tmp.copy(ns).lerp(ng, Math.min(1, sh * 1.15)).lerp(nh, Math.pow(Math.max(0, sh - 0.55) / 0.45, 1.5) * 0.95);
      rColAttr.setXYZ(i, tmp.r, tmp.g, tmp.b);
    }
    rColAttr.needsUpdate = true;

    const nc = new THREE.Color(nextPalette.heart.core);
    const ngl = new THREE.Color(nextPalette.heart.glow);
    const nr = new THREE.Color(nextPalette.heart.rim);
    heartCoreMat.color.copy(nc);
    heartCoreMat.emissive.copy(ngl);
    const hColAttr = heartGeo.getAttribute('aColor') as THREE.BufferAttribute;
    for (let i = 0; i < heartShadeMeta.length; i++) {
      const sh = heartShadeMeta[i];
      const isRim = sh > 0.95;
      tmp.copy(nc).lerp(ngl, sh * 0.95).lerp(nr, isRim ? 0.88 : sh * 0.25);
      hColAttr.setXYZ(i, tmp.r, tmp.g, tmp.b);
    }
    hColAttr.needsUpdate = true;
  };

  const updateState = (
    timeline: number,
    elapsed: number,
    windX = 0,
    windZ = 0,
    windStrength = 0,
  ) => {
    const ribReveal = smoothstep(0.6, 0.8, timeline);
    const heartReveal = smoothstep(0.68, 0.86, timeline);
    group.visible = ribReveal > 0.005;

    const gentleScale = THREE.MathUtils.lerp(0.65, 1.0, ribReveal);
    group.scale.setScalar(gentleScale);

    // Subtle heartbeat glow on heart jewel (both crystal core & sparkle halo)
    const beat = Math.sin(elapsed * 2.8);
    const pulse = 1.0 + beat * 0.045;
    heartPoints.scale.setScalar(pulse * THREE.MathUtils.lerp(0.4, 1.0, heartReveal));
    heartCoreMesh.scale.setScalar(0.92 * pulse * THREE.MathUtils.lerp(0.35, 1.0, heartReveal));
    heartCoreMesh.visible = heartReveal > 0.02;
    heartCoreMat.emissiveIntensity = (1.1 + Math.max(0, beat) * 0.65) * heartReveal;

    ribMat.uniforms.uTime.value = elapsed;
    ribMat.uniforms.uReveal.value = ribReveal;
    ribMat.uniforms.uWindVec.value.set(windX, windZ, windStrength);
    heartMat.uniforms.uTime.value = elapsed;
    heartMat.uniforms.uReveal.value = heartReveal;
  };

  const dispose = () => {
    ribGeo.dispose();
    heartGeo.dispose();
    collarGeo.dispose();
    heartCoreGeo.dispose();
    ribMat.dispose();
    heartMat.dispose();
    collarMat.dispose();
    heartCoreMat.dispose();
  };

  return { group, updatePalette, updateState, dispose };
}

/** Build delicate filler blossoms (tiny blue star blossom + cream baby's breath clusters) near lower stems */
export function buildAccentFlowers(
  palette: BouquetPalette,
  pixelRatio: number,
): RibbonAndHeartSystem {
  const group = new THREE.Group();
  const pos: number[] = [];
  const col: number[] = [];
  const size: number[] = [];
  const seed: number[] = [];
  const alpha: number[] = [];
  const kindMeta: Array<'blue' | 'cream' | 'pink'> = [];

  const cBlue = new THREE.Color(palette.accentFlowers.blue);
  const cCream = new THREE.Color(palette.accentFlowers.cream);
  const cPink = new THREE.Color(palette.accentFlowers.pink);
  const tmp = new THREE.Color();

  const centerZ = -0.45;
  const accentKinds: Array<'blue' | 'cream' | 'pink'> = ['blue', 'cream', 'pink'];
  const clusters: Array<{ pos: [number, number, number]; angle: number; kind: 'blue' | 'cream' | 'pink'; r: number; petals: number }> = [];
  // Even 360° circular collar ring of 12 delicate accent blossoms oriented radially outward
  for (let i = 0; i < 12; i++) {
    const angle = (i / 12) * Math.PI * 2 + Math.PI / 12;
    const ringR = i % 2 === 0 ? 1.12 : 0.92;
    const y = i % 2 === 0 ? -1.06 : -1.28;
    const kind = accentKinds[i % accentKinds.length];
    clusters.push({
      pos: [Math.sin(angle) * ringR, y, centerZ + Math.cos(angle) * ringR],
      angle,
      kind,
      r: kind === 'blue' ? 0.2 : 0.16,
      petals: kind === 'cream' ? 6 : 5,
    });
  }

  let c = 500;
  for (const cl of clusters) {
    const baseColor = cl.kind === 'blue' ? cBlue : cl.kind === 'cream' ? cCream : cPink;
    const nx = Math.sin(cl.angle);
    const nz = Math.cos(cl.angle);
    const tx = Math.cos(cl.angle);
    const tz = -Math.sin(cl.angle);
    for (let i = 0; i < 160; i++) {
      c += 1;
      const pIdx = i % cl.petals;
      const baseA = (pIdx / cl.petals) * Math.PI * 2;
      const spread = (hash1(c) - 0.5) * (Math.PI / cl.petals) * 1.15;
      const dist = Math.pow(hash1(c + 4.2), 0.72) * cl.r;
      const localU = Math.cos(baseA + spread) * dist;
      const localV = Math.sin(baseA + spread) * dist;
      const bulge = (1.0 - dist / cl.r) * 0.08;
      const x = cl.pos[0] + tx * localU + nx * bulge;
      const y = cl.pos[1] + localV;
      const z = cl.pos[2] + tz * localU + nz * bulge;
      const bright = dist > cl.r * 0.72 ? 1.25 : 0.75 + 0.4 * (1 - dist / cl.r);
      pos.push(x, y, z);
      tmp.copy(baseColor).multiplyScalar(bright);
      col.push(tmp.r, tmp.g, tmp.b);
      size.push(0.055 + hash1(c + 9) * 0.045);
      seed.push(hash1(c + 12));
      alpha.push(0.88);
      kindMeta.push(cl.kind);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('aColor', new THREE.Float32BufferAttribute(col, 3));
  geo.setAttribute('aSize', new THREE.Float32BufferAttribute(size, 1));
  geo.setAttribute('aSeed', new THREE.Float32BufferAttribute(seed, 1));
  geo.setAttribute('aAlpha', new THREE.Float32BufferAttribute(alpha, 1));

  const mat = new THREE.ShaderMaterial({
    vertexShader: SPARKLE_VERT,
    fragmentShader: SPARKLE_FRAG,
    uniforms: {
      uTime: { value: 0 },
      uPixelRatio: { value: pixelRatio },
      uReveal: { value: 0 },
      uTwinkleStrength: { value: 0.35 },
      uOpacity: { value: 1 },
      uWindVec: { value: new THREE.Vector3(0, 0, 0) },
      uWindFlex: { value: 0.0 },
    },
    transparent: true,
    depthTest: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });

  const pts = new THREE.Points(geo, mat);
  pts.renderOrder = 4;
  group.add(pts);

  const updatePalette = (nextPalette: BouquetPalette) => {
    const nb = new THREE.Color(nextPalette.accentFlowers.blue);
    const nc = new THREE.Color(nextPalette.accentFlowers.cream);
    const np = new THREE.Color(nextPalette.accentFlowers.pink);
    const attr = geo.getAttribute('aColor') as THREE.BufferAttribute;
    for (let i = 0; i < kindMeta.length; i++) {
      const k = kindMeta[i];
      const base = k === 'blue' ? nb : k === 'cream' ? nc : np;
      attr.setXYZ(i, base.r, base.g, base.b);
    }
    attr.needsUpdate = true;
  };

  const updateState = (timeline: number, elapsed: number) => {
    const rev = smoothstep(0.54, 0.74, timeline);
    group.visible = rev > 0.005;
    mat.uniforms.uTime.value = elapsed;
    mat.uniforms.uReveal.value = rev;
  };

  const dispose = () => {
    geo.dispose();
    mat.dispose();
  };

  return { group, updatePalette, updateState, dispose };
}

export interface ButterflySystem {
  group: THREE.Group;
  updatePalette: (palette: BouquetPalette) => void;
  updateState: (timeline: number, elapsed: number, delta: number) => void;
  dispose: () => void;
}

/** Build a single articulated luminous cyan morpho butterfly with hinged left/right stippled wings */
function createSingleButterfly(
  palette: BouquetPalette,
  pixelRatio: number,
  scale: number,
): {
  root: THREE.Group;
  leftWing: THREE.Group;
  rightWing: THREE.Group;
  mats: THREE.ShaderMaterial[];
  geos: THREE.BufferGeometry[];
  colorAttrs: Array<{ attr: THREE.BufferAttribute; tMeta: number[] }>;
} {
  const root = new THREE.Group();
  const leftWing = new THREE.Group();
  const rightWing = new THREE.Group();
  root.add(leftWing, rightWing);
  root.scale.setScalar(scale);

  const cInner = new THREE.Color(palette.butterfly.inner);
  const cMid = new THREE.Color(palette.butterfly.mid);
  const cEdge = new THREE.Color(palette.butterfly.edge);
  const tmp = new THREE.Color();

  const buildWingPoints = (side: -1 | 1) => {
    const pos: number[] = [];
    const col: number[] = [];
    const size: number[] = [];
    const seed: number[] = [];
    const alpha: number[] = [];
    const tMeta: number[] = [];

    let c = side === -1 ? 700 : 1200;
    // Upper Forewing + Lower Hindwing
    for (let i = 0; i < 620; i++) {
      c += 1;
      const isFore = i < 400;
      const u = hash1(c);
      const v = hash1(c + 3.7);
      let x = 0;
      let y = 0;
      if (isFore) {
        const ang = -0.15 + v * 1.15;
        const maxR = 0.56 * (0.65 + 0.35 * Math.sin(v * Math.PI));
        const r = Math.pow(u, 0.72) * maxR;
        x = Math.cos(ang) * r * side;
        y = Math.sin(ang) * r + 0.04;
      } else {
        const ang = -1.25 + v * 1.05;
        const maxR = 0.38 * (0.7 + 0.3 * Math.sin(v * Math.PI));
        const r = Math.pow(u, 0.74) * maxR;
        x = Math.cos(ang) * r * side;
        y = Math.sin(ang) * r - 0.04;
      }
      const z = Math.sin(u * Math.PI) * 0.03;
      const isBorder = u > 0.86;
      // Subtle vein radiance
      const vein = Math.pow(Math.abs(Math.sin(v * Math.PI * 5.0)), 6.0) * 0.35;
      const t = Math.min(1, u * 0.9 + (isBorder ? 0.3 : 0) - vein * 0.45);
      tmp.copy(cInner).lerp(cMid, smoothstep(0.12, 0.72, t)).lerp(cEdge, isBorder ? 0.95 : smoothstep(0.75, 1.0, t) * 0.65);

      pos.push(x, y, z);
      col.push(tmp.r, tmp.g, tmp.b);
      size.push(isBorder ? 0.072 : 0.056 + hash1(c + 11) * 0.032);
      seed.push(hash1(c + 19));
      alpha.push(isBorder ? 1.0 : 0.78);
      tMeta.push(isBorder ? 1.0 : t);
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    const colAttr = new THREE.Float32BufferAttribute(col, 3);
    geo.setAttribute('aColor', colAttr);
    geo.setAttribute('aSize', new THREE.Float32BufferAttribute(size, 1));
    geo.setAttribute('aSeed', new THREE.Float32BufferAttribute(seed, 1));
    geo.setAttribute('aAlpha', new THREE.Float32BufferAttribute(alpha, 1));

    const mat = new THREE.ShaderMaterial({
      vertexShader: SPARKLE_VERT,
      fragmentShader: SPARKLE_FRAG,
      uniforms: {
        uTime: { value: 0 },
        uPixelRatio: { value: pixelRatio },
        uReveal: { value: 1 },
        uTwinkleStrength: { value: 0.3 },
        uOpacity: { value: 0.95 },
        uWindVec: { value: new THREE.Vector3(0, 0, 0) },
        uWindFlex: { value: 0.0 },
      },
      transparent: true,
      depthTest: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });

    const pts = new THREE.Points(geo, mat);
    pts.renderOrder = 6;
    return { pts, geo, mat, colAttr, tMeta };
  };

  const lw = buildWingPoints(-1);
  const rw = buildWingPoints(1);
  leftWing.add(lw.pts);
  rightWing.add(rw.pts);

  // Glowing body + curved antennae
  const bodyPos: number[] = [];
  const bodyCol: number[] = [];
  const bodySize: number[] = [];
  const bodySeed: number[] = [];
  const bodyAlpha: number[] = [];
  for (let i = 0; i < 42; i++) {
    const t = i / 41;
    bodyPos.push(0, (t - 0.5) * 0.42, 0.02);
    bodyCol.push(cEdge.r, cEdge.g, cEdge.b);
    bodySize.push(0.055 + Math.sin(t * Math.PI) * 0.028);
    bodySeed.push(hash1(i + 200));
    bodyAlpha.push(0.95);
  }
  for (const side of [-1, 1]) {
    for (let i = 0; i < 14; i++) {
      const t = i / 13;
      bodyPos.push(side * t * 0.14, 0.21 + t * 0.22, 0.03 + t * 0.04);
      bodyCol.push(cEdge.r, cEdge.g, cEdge.b);
      bodySize.push(0.034);
      bodySeed.push(hash1(i + 300));
      bodyAlpha.push(0.8);
    }
  }
  const bGeo = new THREE.BufferGeometry();
  bGeo.setAttribute('position', new THREE.Float32BufferAttribute(bodyPos, 3));
  bGeo.setAttribute('aColor', new THREE.Float32BufferAttribute(bodyCol, 3));
  bGeo.setAttribute('aSize', new THREE.Float32BufferAttribute(bodySize, 1));
  bGeo.setAttribute('aSeed', new THREE.Float32BufferAttribute(bodySeed, 1));
  bGeo.setAttribute('aAlpha', new THREE.Float32BufferAttribute(bodyAlpha, 1));

  const bMat = lw.mat.clone();
  const bPts = new THREE.Points(bGeo, bMat);
  bPts.renderOrder = 6;
  root.add(bPts);

  return {
    root,
    leftWing,
    rightWing,
    mats: [lw.mat, rw.mat, bMat],
    geos: [lw.geo, rw.geo, bGeo],
    colorAttrs: [
      { attr: lw.colAttr, tMeta: lw.tMeta },
      { attr: rw.colAttr, tMeta: rw.tMeta },
    ],
  };
}

/** Two luminous cyan butterflies orbiting with fluttering wings and sparkling bokeh dust trails */
export function buildButterflies(
  palette: BouquetPalette,
  pixelRatio: number,
): ButterflySystem {
  const group = new THREE.Group();

  const b1 = createSingleButterfly(palette, pixelRatio, 1.15);
  const b2 = createSingleButterfly(palette, pixelRatio, 0.88);
  group.add(b1.root, b2.root);

  // Sparkling flight dust trails
  const trailCount = 110;
  const trailPos = new Float32Array(trailCount * 3);
  const trailLife = new Float32Array(trailCount);
  const trailSize = new Float32Array(trailCount);
  for (let i = 0; i < trailCount; i++) {
    trailLife[i] = 0;
    trailSize[i] = 0.08 + hash1(i * 19.1) * 0.1;
  }
  const trailGeo = new THREE.BufferGeometry();
  const trailPosAttr = new THREE.BufferAttribute(trailPos, 3);
  const trailLifeAttr = new THREE.BufferAttribute(trailLife, 1);
  trailGeo.setAttribute('position', trailPosAttr);
  trailGeo.setAttribute('aLife', trailLifeAttr);
  trailGeo.setAttribute('aSize', new THREE.BufferAttribute(trailSize, 1));

  const trailMat = new THREE.ShaderMaterial({
    vertexShader: TRAIL_VERT,
    fragmentShader: TRAIL_FRAG,
    uniforms: {
      uColor: { value: new THREE.Color(palette.butterfly.trail) },
      uPixelRatio: { value: pixelRatio },
      uOpacity: { value: 0.9 },
    },
    transparent: true,
    depthTest: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });

  const trailPts = new THREE.Points(trailGeo, trailMat);
  trailPts.frustumCulled = false;
  trailPts.renderOrder = 5;
  group.add(trailPts);

  let trailCursor = 0;
  let spawnAccum = 0;
  const _prev1 = new THREE.Vector3();
  const _next1 = new THREE.Vector3();
  const _prev2 = new THREE.Vector3();
  const _next2 = new THREE.Vector3();

  const updatePalette = (nextPalette: BouquetPalette) => {
    const ni = new THREE.Color(nextPalette.butterfly.inner);
    const nm = new THREE.Color(nextPalette.butterfly.mid);
    const ne = new THREE.Color(nextPalette.butterfly.edge);
    const tmp = new THREE.Color();

    for (const b of [b1, b2]) {
      for (const { attr, tMeta } of b.colorAttrs) {
        for (let i = 0; i < tMeta.length; i++) {
          const t = tMeta[i];
          const isBorder = t >= 0.99;
          tmp.copy(ni).lerp(nm, smoothstep(0.12, 0.72, t)).lerp(ne, isBorder ? 0.95 : smoothstep(0.75, 1.0, t) * 0.65);
          attr.setXYZ(i, tmp.r, tmp.g, tmp.b);
        }
        attr.needsUpdate = true;
      }
    }
    trailMat.uniforms.uColor.value.set(nextPalette.butterfly.trail);
  };

  const updateState = (timeline: number, elapsed: number, delta: number) => {
    // Butterfly 1: hovers near upper-left of single rosebud right from t = 0, then sweeps across bouquet!
    const spread = smoothstep(0.32, 0.75, timeline);
    const orbitAngle = elapsed * 0.55;
    _prev1.copy(b1.root.position);
    const x1 = THREE.MathUtils.lerp(
      -0.88 + Math.sin(elapsed * 0.85) * 0.45,
      Math.cos(orbitAngle) * 2.75 + Math.sin(orbitAngle * 2.0) * 0.35,
      spread,
    );
    const y1 = THREE.MathUtils.lerp(
      1.68 + Math.cos(elapsed * 1.1) * 0.25,
      0.85 + Math.sin(orbitAngle * 1.4) * 1.48,
      spread,
    );
    const z1 = THREE.MathUtils.lerp(
      0.82 + Math.sin(elapsed * 0.65) * 0.22,
      -0.45 + Math.sin(orbitAngle) * 2.65,
      spread,
    );
    b1.root.position.set(x1, y1, z1);
    _next1.subVectors(b1.root.position, _prev1);
    if (_next1.lengthSq() > 1e-6) {
      b1.root.rotation.y = Math.atan2(_next1.x, _next1.z);
      b1.root.rotation.z = THREE.MathUtils.clamp(-_next1.x * 2.5, -0.45, 0.45);
      b1.root.rotation.x = 0.25 + Math.sin(elapsed * 2.0) * 0.14;
    }

    const flap1 = Math.sin(elapsed * 16.5) * 0.82 + 0.15;
    b1.leftWing.rotation.y = flap1;
    b1.rightWing.rotation.y = -flap1;

    // Butterfly 2: sweeps smoothly around the lower waist, ribbon bow, and rear flowers
    const b2Reveal = smoothstep(0.55, 0.78, timeline);
    b2.root.visible = b2Reveal > 0.01;
    _prev2.copy(b2.root.position);
    const a2 = elapsed * 0.48 + 2.4;
    b2.root.position.set(
      Math.cos(a2) * 2.25,
      -1.45 + Math.sin(a2 * 1.6) * 0.75,
      -0.45 + Math.sin(a2) * 2.05,
    );
    _next2.subVectors(b2.root.position, _prev2);
    if (_next2.lengthSq() > 1e-6) {
      b2.root.rotation.y = Math.atan2(_next2.x, _next2.z);
      b2.root.rotation.z = THREE.MathUtils.clamp(-_next2.x * 2.2, -0.4, 0.4);
      b2.root.rotation.x = 0.2;
    }
    const flap2 = Math.sin(elapsed * 18.0 + 1.1) * 0.85 + 0.15;
    b2.leftWing.rotation.y = flap2;
    b2.rightWing.rotation.y = -flap2;

    for (const m of b1.mats) {
      m.uniforms.uTime.value = elapsed;
    }
    for (const m of b2.mats) {
      m.uniforms.uTime.value = elapsed;
      m.uniforms.uReveal.value = b2Reveal;
    }

    // Decay & emit sparkling dust trail particles behind butterflies
    const dt = Math.min(0.08, delta);
    for (let i = 0; i < trailCount; i++) {
      trailLife[i] = Math.max(0, trailLife[i] - dt * 0.75);
      trailPos[i * 3 + 1] += dt * 0.06; // subtle upward float
    }
    spawnAccum += dt;
    if (spawnAccum > 0.028) {
      spawnAccum = 0;
      const emitFrom = (p: THREE.Vector3) => {
        const idx = trailCursor % trailCount;
        trailCursor += 1;
        trailPos[idx * 3] = p.x + (Math.random() - 0.5) * 0.28;
        trailPos[idx * 3 + 1] = p.y + (Math.random() - 0.5) * 0.22;
        trailPos[idx * 3 + 2] = p.z + (Math.random() - 0.5) * 0.2;
        trailLife[idx] = 0.95;
      };
      emitFrom(b1.root.position);
      if (b2Reveal > 0.25) emitFrom(b2.root.position);
    }
    trailPosAttr.needsUpdate = true;
    trailLifeAttr.needsUpdate = true;
  };

  const dispose = () => {
    for (const b of [b1, b2]) {
      b.geos.forEach((g) => g.dispose());
      b.mats.forEach((m) => m.dispose());
    }
    trailGeo.dispose();
    trailMat.dispose();
  };

  return { group, updatePalette, updateState, dispose };
}

export interface AtmosphereSystem {
  group: THREE.Group;
  updatePalette: (palette: BouquetPalette) => void;
  updateState: (timeline: number, elapsed: number, delta: number) => void;
  dispose: () => void;
}

/** Swirling golden orbital stardust ring + cosmic bokeh background + drifting fallen petals */
export function buildAtmosphere(
  palette: BouquetPalette,
  pixelRatio: number,
): AtmosphereSystem {
  const group = new THREE.Group();

  // 1. Deep void cosmic bokeh / drifting ember stardust
  const starCount = 460;
  const starPos = new Float32Array(starCount * 3);
  const starCol = new Float32Array(starCount * 3);
  const starSize = new Float32Array(starCount);
  const starSeed = new Float32Array(starCount);
  const starAlpha = new Float32Array(starCount);
  const starTint: number[] = [];

  const c1 = new THREE.Color(palette.stardust.primary);
  const c2 = new THREE.Color(palette.stardust.secondary);
  const tmp = new THREE.Color();

  for (let i = 0; i < starCount; i++) {
    const r = 2.6 + hash1(i * 11.3) * 9.5;
    const th = hash1(i * 23.7) * Math.PI * 2;
    const y = (hash1(i * 31.1) - 0.5) * 9.5;
    starPos[i * 3] = Math.cos(th) * r;
    starPos[i * 3 + 1] = y;
    starPos[i * 3 + 2] = Math.sin(th) * r - 1.5;

    const mixT = hash1(i * 7.9);
    starTint.push(mixT);
    tmp.copy(c1).lerp(c2, mixT);
    starCol[i * 3] = tmp.r;
    starCol[i * 3 + 1] = tmp.g;
    starCol[i * 3 + 2] = tmp.b;

    starSize[i] = 0.045 + Math.pow(hash1(i * 17.5), 3.0) * 0.24;
    starSeed[i] = hash1(i * 41.2);
    starAlpha[i] = 0.2 + hash1(i * 13.8) * 0.55;
  }

  const starGeo = new THREE.BufferGeometry();
  starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
  const starColAttr = new THREE.BufferAttribute(starCol, 3);
  starGeo.setAttribute('aColor', starColAttr);
  starGeo.setAttribute('aSize', new THREE.BufferAttribute(starSize, 1));
  starGeo.setAttribute('aSeed', new THREE.BufferAttribute(starSeed, 1));
  starGeo.setAttribute('aAlpha', new THREE.BufferAttribute(starAlpha, 1));

  const starMat = new THREE.ShaderMaterial({
    vertexShader: SPARKLE_VERT,
    fragmentShader: SPARKLE_FRAG,
    uniforms: {
      uTime: { value: 0 },
      uPixelRatio: { value: pixelRatio },
      uReveal: { value: 1 },
      uTwinkleStrength: { value: 0.55 },
      uOpacity: { value: 0.88 },
      uWindVec: { value: new THREE.Vector3(0, 0, 0) },
      uWindFlex: { value: 0.0 },
    },
    transparent: true,
    depthTest: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });

  const starPts = new THREE.Points(starGeo, starMat);
  starPts.renderOrder = 0;
  group.add(starPts);

  // 2. Luminous swirling golden halo orbital ring framing the full bouquet (frames 00:10-00:15)
  const haloCount = 680;
  const haloPos = new Float32Array(haloCount * 3);
  const haloCol = new Float32Array(haloCount * 3);
  const haloSize = new Float32Array(haloCount);
  const haloSeed = new Float32Array(haloCount);
  const haloAlpha = new Float32Array(haloCount);
  const haloAngles: number[] = [];

  for (let i = 0; i < haloCount; i++) {
    const a = (i / haloCount) * Math.PI * 2;
    haloAngles.push(a);
    const spread = (hash1(i * 19.7) - 0.5) * 0.42;
    const rad = 3.15 + spread;
    haloPos[i * 3] = Math.cos(a) * rad;
    haloPos[i * 3 + 1] = 0.25 + Math.sin(a) * (rad * 0.86) + (hash1(i * 7.1) - 0.5) * 0.28;
    haloPos[i * 3 + 2] = Math.sin(a * 2.0) * 0.65 - 0.25;

    haloCol[i * 3] = c1.r;
    haloCol[i * 3 + 1] = c1.g;
    haloCol[i * 3 + 2] = c1.b;
    haloSize[i] = 0.045 + Math.pow(hash1(i * 13.1), 2.2) * 0.14;
    haloSeed[i] = hash1(i * 29.4);
    haloAlpha[i] = 0.3 + hash1(i * 5.9) * 0.62;
  }

  const haloGeo = new THREE.BufferGeometry();
  const haloPosAttr = new THREE.BufferAttribute(haloPos, 3);
  const haloColAttr = new THREE.BufferAttribute(haloCol, 3);
  haloGeo.setAttribute('position', haloPosAttr);
  haloGeo.setAttribute('aColor', haloColAttr);
  haloGeo.setAttribute('aSize', new THREE.BufferAttribute(haloSize, 1));
  haloGeo.setAttribute('aSeed', new THREE.BufferAttribute(haloSeed, 1));
  haloGeo.setAttribute('aAlpha', new THREE.BufferAttribute(haloAlpha, 1));

  const haloMat = new THREE.ShaderMaterial({
    vertexShader: SPARKLE_VERT,
    fragmentShader: SPARKLE_FRAG,
    uniforms: {
      uTime: { value: 0 },
      uPixelRatio: { value: pixelRatio },
      uReveal: { value: 0 },
      uTwinkleStrength: { value: 0.65 },
      uOpacity: { value: 0.92 },
      uWindVec: { value: new THREE.Vector3(0, 0, 0) },
      uWindFlex: { value: 0.0 },
    },
    transparent: true,
    depthTest: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });

  const haloPts = new THREE.Points(haloGeo, haloMat);
  haloPts.renderOrder = 3;
  group.add(haloPts);

  // 3. Soft drifting curved PBR velvet fallen rose petals floating gently through the dark void
  const petalGroup = new THREE.Group();
  const petalShape = new THREE.Shape();
  petalShape.moveTo(0, -0.14);
  petalShape.bezierCurveTo(0.14, -0.08, 0.18, 0.08, 0.06, 0.16);
  petalShape.quadraticCurveTo(0, 0.12, -0.06, 0.16);
  petalShape.bezierCurveTo(-0.18, 0.08, -0.14, -0.08, 0, -0.14);

  const petalGeo = new THREE.ShapeGeometry(petalShape, 10);
  // Gently cup the drifting petal geometry so lighting & velvet sheen catch real 3D curvature
  const fpPos = petalGeo.getAttribute('position') as THREE.BufferAttribute;
  for (let i = 0; i < fpPos.count; i++) {
    const px = fpPos.getX(i);
    const py = fpPos.getY(i);
    const cup = (px * px * 2.4 - py * py * 1.1) * 0.42;
    fpPos.setZ(i, cup);
  }
  fpPos.needsUpdate = true;
  petalGeo.computeVertexNormals();

  const petalMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(palette.roses.hero.mid),
    roughness: 0.66,
    metalness: 0.0,
    sheen: 0.92,
    sheenRoughness: 0.44,
    sheenColor: new THREE.Color(palette.roses.hero.outer),
    emissive: new THREE.Color(palette.roses.hero.mid),
    emissiveIntensity: 0.28,
    transparent: true,
    opacity: 0.82,
    side: THREE.DoubleSide,
    depthWrite: false,
  });

  const floatingPetals: Array<{
    mesh: THREE.Mesh;
    speedY: number;
    swayAmp: number;
    swayFreq: number;
    phase: number;
  }> = [];

  for (let i = 0; i < 16; i++) {
    const m = new THREE.Mesh(petalGeo, petalMat);
    const x = (hash1(i * 15.1) - 0.5) * 9.0;
    const y = (hash1(i * 21.3) - 0.5) * 7.0;
    const z = (hash1(i * 9.7) - 0.5) * 4.0 - 0.5;
    m.position.set(x, y, z);
    m.scale.setScalar(0.55 + hash1(i * 3.3) * 0.75);
    m.rotation.set(hash1(i) * 3, hash1(i + 1) * 3, hash1(i + 2) * 3);
    petalGroup.add(m);
    floatingPetals.push({
      mesh: m,
      speedY: 0.14 + hash1(i * 5.2) * 0.18,
      swayAmp: 0.35 + hash1(i * 8.1) * 0.45,
      swayFreq: 0.45 + hash1(i * 2.9) * 0.55,
      phase: hash1(i * 17.7) * Math.PI * 2,
    });
  }
  group.add(petalGroup);

  const updatePalette = (nextPalette: BouquetPalette) => {
    const nc1 = new THREE.Color(nextPalette.stardust.primary);
    const nc2 = new THREE.Color(nextPalette.stardust.secondary);
    for (let i = 0; i < starCount; i++) {
      tmp.copy(nc1).lerp(nc2, starTint[i]);
      starColAttr.setXYZ(i, tmp.r, tmp.g, tmp.b);
    }
    starColAttr.needsUpdate = true;
    for (let i = 0; i < haloCount; i++) {
      haloColAttr.setXYZ(i, nc1.r, nc1.g, nc1.b);
    }
    haloColAttr.needsUpdate = true;
    petalMat.color.set(nextPalette.roses.hero.mid);
    petalMat.sheenColor.set(nextPalette.roses.hero.outer);
    petalMat.emissive.set(nextPalette.roses.hero.mid);
  };

  const updateState = (timeline: number, elapsed: number, delta: number) => {
    starMat.uniforms.uTime.value = elapsed;
    starPts.rotation.y = elapsed * 0.018;

    const haloReveal = smoothstep(0.68, 0.92, timeline);
    haloMat.uniforms.uTime.value = elapsed;
    haloMat.uniforms.uReveal.value = haloReveal;
    haloPts.rotation.z = elapsed * 0.06;
    haloPts.rotation.y = Math.sin(elapsed * 0.25) * 0.16;

    const dt = Math.min(0.08, delta);
    for (const fp of floatingPetals) {
      fp.mesh.position.y -= fp.speedY * dt;
      fp.mesh.position.x += Math.sin(elapsed * fp.swayFreq + fp.phase) * fp.swayAmp * dt * 0.35;
      fp.mesh.rotation.x += dt * 0.45;
      fp.mesh.rotation.y += dt * 0.62;
      if (fp.mesh.position.y < -4.2) {
        fp.mesh.position.y = 4.2;
      }
    }
  };

  const dispose = () => {
    starGeo.dispose();
    starMat.dispose();
    haloGeo.dispose();
    haloMat.dispose();
    petalGeo.dispose();
    petalMat.dispose();
  };

  return { group, updatePalette, updateState, dispose };
}
