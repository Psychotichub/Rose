import * as THREE from 'three';
import { BouquetPalette, RoseColorSet, RosePlacement } from './types';

const GOLDEN_ANGLE = 2.399963229728653;

/** Deterministic pseudo-random helper so rose stippling stays consistent */
function hash1(n: number): number {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453123;
  return s - Math.floor(s);
}

/**
 * Evaluate a single 3D rose petal point in local rose space.
 * Rose faces +Y when upright (then rotated in bouquet placement).
 * `u` in [-1, 1] across width, `v` in [0, 1] base -> top rim.
 * `petalT` in [0, 1] innermost -> outermost petal.
 * `bloom` in [0, 1] closed bud -> full bloomed rose.
 */
function evaluatePetalPoint(
  out: THREE.Vector3,
  u: number,
  v: number,
  petalIndex: number,
  petalCount: number,
  bloom: number,
  seed: number,
  surfaceOffset = 0,
): void {
  const petalT = petalCount > 1 ? petalIndex / (petalCount - 1) : 0;
  const angle = petalIndex * GOLDEN_ANGLE + seed * 1.3;

  // Inner petals hug tightly even when bloomed; outer petals open wide into a lush ruffled cup
  const openTilt =
    0.04 + Math.pow(petalT, 0.88) * 1.28 * (0.28 + 0.72 * bloom);
  const budTilt = -0.14 + Math.pow(petalT, 1.15) * 0.42;
  const tilt = THREE.MathUtils.lerp(budTilt, openTilt, bloom);

  // Petal dimensions grow naturally from tight heart to broad velvet outer skirt
  const baseWidth = THREE.MathUtils.lerp(0.18, 0.62, Math.pow(petalT, 0.78));
  const petalLength = THREE.MathUtils.lerp(0.46, 1.04, Math.pow(petalT, 0.66));

  // Classic obovate heart-shaped rose petal silhouette
  const widthProfile =
    Math.pow(Math.sin(Math.min(1, v * 0.96) * Math.PI * 0.88), 0.72) *
    (0.32 + 0.78 * Math.pow(v, 0.45));

  // Subtle cleft dip at the very top center lip of outer petals
  const cleft =
    petalT > 0.35 ? 0.05 * Math.exp(-u * u * 18) * Math.pow(v, 3.0) * bloom : 0;

  const px = u * baseWidth * widthProfile;
  const pyLocal = petalLength * (v - cleft);

  // Transverse cup curvature (petal hugs inward around center axis)
  const cupStrength = THREE.MathUtils.lerp(0.14, 0.24, 1.0 - petalT * 0.45);
  const cupZ = cupStrength * u * u * (0.3 + 0.7 * v);

  // Longitudinal arch: inner bud curves slightly inward at top, bloomed lip rolls gracefully outward
  const innerCurve =
    -0.22 * (1.0 - bloom) * Math.pow(v, 2.2) * (0.5 + 0.5 * petalT);
  const lipRoll =
    Math.pow(Math.max(0, (v - 0.52) / 0.48), 2.15) *
    (0.08 + 0.36 * bloom * Math.pow(petalT, 0.65));

  // Subtle outer corner flare (gives crisp pointed rose petal tips)
  const cornerFlare =
    Math.pow(Math.abs(u), 2.2) *
    Math.pow(v, 2.5) *
    (0.04 + 0.14 * bloom * petalT);

  // Organic ruffled edge wave
  const ruffleAmp = (0.012 + 0.036 * bloom * petalT) * Math.pow(v, 1.9);
  const ruffle =
    ruffleAmp *
    Math.sin(u * 4.4 + petalIndex * 2.17 + seed) *
    Math.cos(v * 2.6 + petalIndex);

  // Radial outward offset (tight spiral in bud, fanned layers in full bloom)
  const radialBase =
    THREE.MathUtils.lerp(0.035, 0.17, petalT) * (1.0 - bloom * 0.3) +
    bloom * THREE.MathUtils.lerp(0.02, 0.28, Math.pow(petalT, 1.08));

  // Local radial-forward coordinate (away from rose center = +Z)
  const zLocal = radialBase - cupZ + innerCurve + lipRoll + cornerFlare + ruffle + surfaceOffset;
  const yLocal = pyLocal - Math.pow(petalT, 1.5) * 0.12 * bloom;

  // Pitch petal outward around its base hinge
  const cosT = Math.cos(tilt);
  const sinT = Math.sin(tilt);
  const yRot = yLocal * cosT - zLocal * sinT;
  const zRot = yLocal * sinT + zLocal * cosT;

  // Slight vertical drop for outer petals so bloom forms a lush dome
  const yFinal = yRot + (1.0 - petalT) * 0.06 * (1.0 - bloom * 0.3) - 0.08;

  // Rotate around rose Y-axis by golden angle
  const cosA = Math.cos(angle);
  const sinA = Math.sin(angle);
  out.set(
    px * cosA + zRot * sinA,
    yFinal,
    -px * sinA + zRot * cosA,
  );
}

/**
 * Evaluate a single point on the green calyx sepal beneath the rose
 */
function evaluateSepalPoint(
  out: THREE.Vector3,
  u: number,
  v: number,
  sepalIdx: number,
  bloom: number,
  seed: number,
): void {
  const angle = (sepalIdx / 5) * Math.PI * 2 + seed * 0.7;
  const widthProfile = (1.0 - Math.pow(v, 0.85)) * 0.14;
  const length = 0.56;
  const tilt = THREE.MathUtils.lerp(0.46, 1.15, bloom);

  const px = u * widthProfile;
  const py = v * length;
  const arch = Math.pow(v, 1.8) * (0.12 + 0.14 * bloom);
  const radial = 0.08 + arch;

  const cosT = Math.cos(tilt);
  const sinT = Math.sin(tilt);
  const yRot = py * cosT - radial * sinT - 0.16;
  const zRot = py * sinT + radial * cosT;

  const cosA = Math.cos(angle);
  const sinA = Math.sin(angle);
  out.set(px * cosA + zRot * sinA, yRot, -px * sinA + zRot * cosA);
}

const _pClosed = new THREE.Vector3();
const _pOpen = new THREE.Vector3();
const _cInner = new THREE.Color();
const _cMid = new THREE.Color();
const _cOuter = new THREE.Color();
const _cRim = new THREE.Color();
const _cVelvet = new THREE.Color();
const _tmpCol = new THREE.Color();

export interface BuiltRose {
  group: THREE.Group;
  placement: RosePlacement;
  occluderMat: THREE.ShaderMaterial;
  stippleMat: THREE.ShaderMaterial;
  rimGlowMat: THREE.ShaderMaterial;
  stemMat: THREE.ShaderMaterial;
  setTextEnabled: (enabled: boolean) => void;
  updatePalette: (palette: BouquetPalette) => void;
  updateState: (timeline: number, elapsed: number) => void;
  dispose: () => void;
}

const OCCLUDER_VERT = /* glsl */ `
  attribute vec3 aPosOpen;
  attribute float aPetalT;
  attribute float aV;
  attribute vec2 aPetalUv;
  uniform float uBloom;
  uniform float uTime;
  uniform float uSeed;
  varying float vPetalT;
  varying float vV;
  varying vec2 vUv;
  varying float vViewDist;

  void main() {
    float delay = (1.0 - aPetalT) * 0.18;
    float localBloom = clamp((uBloom - delay) / 0.82, 0.0, 1.0);
    localBloom = localBloom * localBloom * (3.0 - 2.0 * localBloom);

    vec3 pos = mix(position, aPosOpen, localBloom);
    float breeze = sin(uTime * 1.15 + uSeed * 2.0 + aPetalT * 3.0) * 0.012 * aV;
    pos.x += breeze;
    pos.z += cos(uTime * 0.9 + uSeed) * 0.008 * aV;

    vec4 mvPos = modelViewMatrix * vec4(pos, 1.0);
    vPetalT = aPetalT;
    vV = aV;
    vUv = aPetalUv;
    vViewDist = length(mvPos.xyz);
    gl_Position = projectionMatrix * mvPos;
  }
`;

const OCCLUDER_FRAG = /* glsl */ `
  uniform vec3 uVelvetColor;
  uniform vec3 uInnerColor;
  uniform vec3 uMidColor;
  uniform vec3 uOuterColor;
  uniform vec3 uRimColor;
  uniform sampler2D uTextMap;
  uniform float uOpacity;
  uniform float uTextRevealOn;
  varying float vPetalT;
  varying float vV;
  varying vec2 vUv;
  varying float vViewDist;

  void main() {
    // Flip horizontal UV on petal backs so love quotes always read cleanly left-to-right!
    vec2 sampleUv = vUv;
    if (!gl_FrontFacing) {
      sampleUv.x = 1.0 - sampleUv.x;
    }

    float shade = smoothstep(0.0, 0.92, vV) * (0.48 + 0.52 * vPetalT);
    vec3 velvetCol = mix(uVelvetColor, uInnerColor * 0.62, shade);

    // Subtle whisper visible at medium range, razor-sharp illuminated poetry up close!
    float zoomReveal = smoothstep(7.2, 2.5, vViewDist);
    float farHint = 0.08 + 0.92 * zoomReveal;
    float textMask = texture2D(uTextMap, sampleUv).r * uTextRevealOn;

    // Color the woven love letters with the rose's own glowing inner->mid->outer->pearl palette
    vec3 textGrad = mix(uInnerColor * 1.25, uMidColor * 1.28, smoothstep(0.1, 0.58, vV));
    textGrad = mix(textGrad, uOuterColor * 1.32, smoothstep(0.54, 0.94, vV));
    textGrad = mix(textGrad, uRimColor * 1.2, smoothstep(0.75, 1.0, vV) * 0.68);

    // Add extra luminous warmth when deeply zoomed in so the entire petal looks woven of love text
    float boost = mix(0.45, 1.35, zoomReveal);
    vec3 col = velvetCol + textGrad * textMask * farHint * boost;

    gl_FragColor = vec4(col, uOpacity);
  }
`;

const STIPPLE_VERT = /* glsl */ `
  attribute vec3 aPosOpen;
  attribute float aPetalT;
  attribute float aV;
  attribute float aEdge;
  attribute float aSize;
  attribute float aSeed;
  attribute float aColorMix;

  uniform float uBloom;
  uniform float uTime;
  uniform float uPixelRatio;
  uniform float uRoseSeed;
  uniform vec3 uVelvetColor;
  uniform vec3 uInnerColor;
  uniform vec3 uMidColor;
  uniform vec3 uOuterColor;
  uniform vec3 uRimColor;

  varying vec3 vColor;
  varying float vAlpha;
  varying float vEdge;
  varying float vViewDist;

  void main() {
    // Organic unfurling wave from outer skirt inward (heart unfolds last)
    float delay = (1.0 - aPetalT) * 0.18;
    float localBloom = clamp((uBloom - delay) / 0.82, 0.0, 1.0);
    localBloom = localBloom * localBloom * (3.0 - 2.0 * localBloom);

    vec3 pos = mix(position, aPosOpen, localBloom);
    float breeze = sin(uTime * 1.15 + uRoseSeed * 2.0 + aPetalT * 3.0) * 0.012 * aV;
    pos.x += breeze;
    pos.z += cos(uTime * 0.9 + uRoseSeed) * 0.008 * aV;

    vec4 mvPos = modelViewMatrix * vec4(pos, 1.0);
    float twinkle = 0.78 + 0.22 * sin(uTime * 3.6 + aSeed * 37.0);
    float distScale = 230.0 / max(1.0, -mvPos.z);

    gl_PointSize = clamp(aSize * distScale * uPixelRatio * twinkle, 1.15, 11.5);
    gl_Position = projectionMatrix * mvPos;

    // Color layering: velvet base -> deep crimson -> vivid mid -> luminous outer lip -> pearlescent rim
    vec3 bodyCol = mix(uInnerColor, uMidColor, smoothstep(0.08, 0.58, aV));
    bodyCol = mix(bodyCol, uOuterColor, smoothstep(0.54, 0.96, aV));
    // Subtle deep velvet shadow near inner cup so overlapping layers pop
    float depthShade = mix(0.45, 1.08, smoothstep(0.0, 0.82, aV) * (0.55 + 0.45 * aPetalT));
    bodyCol = mix(uVelvetColor, bodyCol, depthShade);
    // Warm-cool micro stipple variation
    bodyCol *= 0.88 + 0.24 * aColorMix;

    vec3 finalCol = mix(bodyCol, uRimColor, smoothstep(0.35, 0.98, aEdge) * 0.92);
    // Boost shimmer on rim stipples
    float rimBoost = 1.0 + aEdge * 0.35 * twinkle;
    vColor = finalCol * rimBoost;
    vAlpha = mix(0.76, 1.0, aEdge) * (0.72 + 0.28 * twinkle);
    vEdge = aEdge;
    vViewDist = length(mvPos.xyz);
  }
`;

const STIPPLE_FRAG = /* glsl */ `
  uniform float uOpacity;
  uniform float uTextRevealOn;
  varying vec3 vColor;
  varying float vAlpha;
  varying float vEdge;
  varying float vViewDist;

  void main() {
    vec2 uv = gl_PointCoord - vec2(0.5);
    float r = length(uv);
    if (r > 0.5) discard;
    float softness = mix(0.18, 0.28, vEdge);
    float circle = smoothstep(0.5, softness, r);
    // Crisp hot center for beaded stipple sparkle
    float core = smoothstep(0.28, 0.0, r) * 0.45 * (0.4 + 0.6 * vEdge);
    vec3 col = vColor + vec3(core);

    // Smoothly part interior stipple dots on close-up zoom so the woven petal love text shines through!
    // Outer beaded rim dots remain crisp & sparkling to preserve every petal's glowing contour.
    float closeFade = smoothstep(5.4, 2.3, vViewDist) * uTextRevealOn;
    float bodyRetention = mix(1.0, mix(0.18, 0.85, vEdge), closeFade);

    gl_FragColor = vec4(col, circle * vAlpha * uOpacity * bodyRetention);
  }
`;

const STEM_VERT = /* glsl */ `
  attribute float aGrowth;
  attribute float aSize;
  attribute float aSeed;
  attribute float aShade;
  attribute vec3 aBaseColor;

  uniform float uAppear;
  uniform float uTime;
  uniform float uPixelRatio;

  varying vec3 vColor;
  varying float vAlpha;

  void main() {
    float vis = smoothstep(aGrowth - 0.08, aGrowth + 0.04, uAppear);
    vec3 pos = position;
    pos.x += sin(uTime * 1.1 + pos.y * 0.8 + aSeed) * 0.015 * aGrowth;

    vec4 mvPos = modelViewMatrix * vec4(pos, 1.0);
    float twinkle = 0.85 + 0.15 * sin(uTime * 2.8 + aSeed * 25.0);
    float distScale = 220.0 / max(1.0, -mvPos.z);

    gl_PointSize = clamp(aSize * distScale * uPixelRatio * twinkle * vis, 0.0, 9.0);
    gl_Position = projectionMatrix * mvPos;

    vColor = aBaseColor * (0.7 + 0.55 * aShade) * twinkle;
    vAlpha = vis * (0.65 + 0.35 * aShade);
  }
`;

const STEM_FRAG = /* glsl */ `
  uniform float uOpacity;
  varying vec3 vColor;
  varying float vAlpha;

  void main() {
    if (vAlpha <= 0.01) discard;
    vec2 uv = gl_PointCoord - vec2(0.5);
    float r = length(uv);
    if (r > 0.5) discard;
    float dotMask = smoothstep(0.5, 0.14, r);
    gl_FragColor = vec4(vColor, dotMask * vAlpha * uOpacity);
  }
`;

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = THREE.MathUtils.clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

/** Build a single composite 3D stippled particle rose + curved stem + leaves */
export function buildRose(
  placement: RosePlacement,
  palette: BouquetPalette,
  pixelRatio: number,
  petalTextTexture: THREE.Texture,
): BuiltRose {
  const group = new THREE.Group();
  const headGroup = new THREE.Group();
  group.add(headGroup);

  const colors: RoseColorSet = palette.roses[placement.colorKey];
  _cVelvet.set(colors.velvet);
  _cInner.set(colors.inner);
  _cMid.set(colors.mid);
  _cOuter.set(colors.outer);
  _cRim.set(colors.rim);

  const petalCount = placement.petalCount;
  const maxOpen = placement.maxOpenness;
  const seed = placement.seed;

  // ------------------------------------------------------------------
  // 1. Dark Velvet + Woven Love-Quotes Petal Mesh (gives 3D depth & close-up poetry!)
  // ------------------------------------------------------------------
  const uSegs = placement.isHero ? 12 : 9;
  const vSegs = placement.isHero ? 10 : 8;

  const occClosed: number[] = [];
  const occOpen: number[] = [];
  const occPetalT: number[] = [];
  const occV: number[] = [];
  const occUv: number[] = [];
  const occIndices: number[] = [];

  let vertCursor = 0;
  for (let p = 0; p < petalCount; p++) {
    const petalT = petalCount > 1 ? p / (petalCount - 1) : 0;
    // Offset atlas sampling per petal so every petal shows unique love lines!
    const uvOffsetX = hash1(seed * 31.7 + p * 7.3) * 0.9;
    const uvOffsetY = hash1(seed * 19.1 + p * 13.7) * 0.9;
    for (let iv = 0; iv <= vSegs; iv++) {
      const v = iv / vSegs;
      for (let iu = 0; iu <= uSegs; iu++) {
        const uNorm = iu / uSegs;
        const u = uNorm * 2 - 1;
        // Center the occluder right between front/back stipple layers so both faces sparkle cleanly
        evaluatePetalPoint(_pClosed, u, v, p, petalCount, 0.0, seed, 0.0);
        evaluatePetalPoint(_pOpen, u, v, p, petalCount, maxOpen, seed, 0.0);

        occClosed.push(_pClosed.x, _pClosed.y, _pClosed.z);
        occOpen.push(_pOpen.x, _pOpen.y, _pOpen.z);
        occPetalT.push(petalT);
        occV.push(v);
        occUv.push(uNorm * 1.65 + uvOffsetX, v * 1.35 + uvOffsetY);
      }
    }
    const row = uSegs + 1;
    for (let iv = 0; iv < vSegs; iv++) {
      for (let iu = 0; iu < uSegs; iu++) {
        const a = vertCursor + iv * row + iu;
        const b = a + 1;
        const c = a + row;
        const d = c + 1;
        occIndices.push(a, b, d, a, d, c);
      }
    }
    vertCursor += (vSegs + 1) * row;
  }

  const occGeo = new THREE.BufferGeometry();
  occGeo.setAttribute('position', new THREE.Float32BufferAttribute(occClosed, 3));
  occGeo.setAttribute('aPosOpen', new THREE.Float32BufferAttribute(occOpen, 3));
  occGeo.setAttribute('aPetalT', new THREE.Float32BufferAttribute(occPetalT, 1));
  occGeo.setAttribute('aV', new THREE.Float32BufferAttribute(occV, 1));
  occGeo.setAttribute('aPetalUv', new THREE.Float32BufferAttribute(occUv, 2));
  occGeo.setIndex(occIndices);

  const occluderMat = new THREE.ShaderMaterial({
    vertexShader: OCCLUDER_VERT,
    fragmentShader: OCCLUDER_FRAG,
    uniforms: {
      uBloom: { value: 0 },
      uTime: { value: 0 },
      uSeed: { value: seed },
      uVelvetColor: { value: _cVelvet.clone() },
      uInnerColor: { value: _cInner.clone() },
      uMidColor: { value: _cMid.clone() },
      uOuterColor: { value: _cOuter.clone() },
      uRimColor: { value: _cRim.clone() },
      uTextMap: { value: petalTextTexture },
      uTextRevealOn: { value: 1.0 },
      uOpacity: { value: 1 },
    },
    side: THREE.DoubleSide,
    depthWrite: true,
    depthTest: true,
    transparent: false,
    polygonOffset: true,
    polygonOffsetFactor: 1,
    polygonOffsetUnits: 1,
  });

  const occMesh = new THREE.Mesh(occGeo, occluderMat);
  occMesh.renderOrder = 1;
  headGroup.add(occMesh);

  // ------------------------------------------------------------------
  // 2. Dense Velvet Body Stipple Dots + Luminous Rim Beading
  // ------------------------------------------------------------------
  const bodyClosed: number[] = [];
  const bodyOpen: number[] = [];
  const bodyPetalT: number[] = [];
  const bodyV: number[] = [];
  const bodyEdge: number[] = [];
  const bodySize: number[] = [];
  const bodySeed: number[] = [];
  const bodyColorMix: number[] = [];

  const rimClosed: number[] = [];
  const rimOpen: number[] = [];
  const rimPetalT: number[] = [];
  const rimV: number[] = [];
  const rimEdge: number[] = [];
  const rimSize: number[] = [];
  const rimSeed: number[] = [];
  const rimColorMix: number[] = [];

  const bodyDotsPerPetal = placement.isHero ? 260 : 120;
  const rimDotsPerPetal = placement.isHero ? 88 : 44;
  let counter = seed * 997;

  for (let p = 0; p < petalCount; p++) {
    const petalT = petalCount > 1 ? p / (petalCount - 1) : 0;

    // Surface stipple dots (slightly denser toward the upper luminous half of each petal)
    for (let d = 0; d < bodyDotsPerPetal; d++) {
      counter += 1;
      const r1 = hash1(counter);
      const r2 = hash1(counter + 17.3);
      const r3 = hash1(counter + 41.9);

      const u = (r1 * 2 - 1) * 0.99;
      // Bias slightly toward upper lip for rich velvet density where visible
      const v = Math.pow(r2, 0.72) * 0.99;
      const edgeU = smoothstep(0.8, 1.0, Math.abs(u));
      const edgeV = smoothstep(0.84, 1.0, v);
      const edge = Math.max(edgeU * 0.75, edgeV);

      // Alternate stipples cleanly onto both the inner cup (-0.016) and outer convex (+0.016) faces
      // so roses look lush, textured, and luminous from front, side, AND behind!
      const sideOffset = d % 2 === 0 ? -0.016 : 0.016;
      evaluatePetalPoint(_pClosed, u, v, p, petalCount, 0.0, seed, sideOffset);
      evaluatePetalPoint(_pOpen, u, v, p, petalCount, maxOpen, seed, sideOffset);

      bodyClosed.push(_pClosed.x, _pClosed.y, _pClosed.z);
      bodyOpen.push(_pOpen.x, _pOpen.y, _pOpen.z);
      bodyPetalT.push(petalT);
      bodyV.push(v);
      bodyEdge.push(edge);
      bodySize.push((placement.isHero ? 0.072 : 0.076) + r3 * 0.052 + edge * 0.025);
      bodySeed.push(r3);
      bodyColorMix.push(hash1(counter + 83.1));
    }

    // Crisp beaded pearlescent rim ridge right along the curved top & side edges
    for (let d = 0; d < rimDotsPerPetal; d++) {
      counter += 1;
      const frac = d / (rimDotsPerPetal - 1);
      const rNoise = hash1(counter + 5.1);
      let u = 0;
      let v = 1;
      if (frac < 0.76) {
        // Upper lip ridge
        const uf = frac / 0.76;
        u = uf * 2 - 1;
        v = 0.96 + rNoise * 0.04;
      } else {
        // Upper side borders
        const sf = (frac - 0.76) / 0.24;
        u = (sf < 0.5 ? -1 : 1) * (0.94 + rNoise * 0.06);
        v = 0.45 + ((sf % 0.5) * 2) * 0.55;
      }

      const rimOffset = d % 2 === 0 ? 0.014 : -0.014;
      evaluatePetalPoint(_pClosed, u, v, p, petalCount, 0.0, seed, rimOffset);
      evaluatePetalPoint(_pOpen, u, v, p, petalCount, maxOpen, seed, rimOffset);

      // Push into body pass too so rim is crisp under normal depth test
      bodyClosed.push(_pClosed.x, _pClosed.y, _pClosed.z);
      bodyOpen.push(_pOpen.x, _pOpen.y, _pOpen.z);
      bodyPetalT.push(petalT);
      bodyV.push(v);
      bodyEdge.push(0.96);
      bodySize.push((placement.isHero ? 0.064 : 0.068) + rNoise * 0.044);
      bodySeed.push(rNoise);
      bodyColorMix.push(0.85 + rNoise * 0.15);

      // Every other rim dot gets an ethereal additive glow halo!
      if (d % 2 === 0) {
        rimClosed.push(_pClosed.x, _pClosed.y, _pClosed.z);
        rimOpen.push(_pOpen.x, _pOpen.y, _pOpen.z);
        rimPetalT.push(petalT);
        rimV.push(v);
        rimEdge.push(1.0);
        rimSize.push((placement.isHero ? 0.125 : 0.115) + rNoise * 0.065);
        rimSeed.push(rNoise);
        rimColorMix.push(1.0);
      }
    }
  }

  const bodyGeo = new THREE.BufferGeometry();
  bodyGeo.setAttribute('position', new THREE.Float32BufferAttribute(bodyClosed, 3));
  bodyGeo.setAttribute('aPosOpen', new THREE.Float32BufferAttribute(bodyOpen, 3));
  bodyGeo.setAttribute('aPetalT', new THREE.Float32BufferAttribute(bodyPetalT, 1));
  bodyGeo.setAttribute('aV', new THREE.Float32BufferAttribute(bodyV, 1));
  bodyGeo.setAttribute('aEdge', new THREE.Float32BufferAttribute(bodyEdge, 1));
  bodyGeo.setAttribute('aSize', new THREE.Float32BufferAttribute(bodySize, 1));
  bodyGeo.setAttribute('aSeed', new THREE.Float32BufferAttribute(bodySeed, 1));
  bodyGeo.setAttribute('aColorMix', new THREE.Float32BufferAttribute(bodyColorMix, 1));

  const stippleMat = new THREE.ShaderMaterial({
    vertexShader: STIPPLE_VERT,
    fragmentShader: STIPPLE_FRAG,
    uniforms: {
      uBloom: { value: 0 },
      uTime: { value: 0 },
      uPixelRatio: { value: pixelRatio },
      uRoseSeed: { value: seed },
      uVelvetColor: { value: _cVelvet.clone() },
      uInnerColor: { value: _cInner.clone() },
      uMidColor: { value: _cMid.clone() },
      uOuterColor: { value: _cOuter.clone() },
      uRimColor: { value: _cRim.clone() },
      uTextRevealOn: { value: 1.0 },
      uOpacity: { value: 1 },
    },
    transparent: true,
    depthTest: true,
    depthWrite: false,
    blending: THREE.NormalBlending,
  });

  const bodyPoints = new THREE.Points(bodyGeo, stippleMat);
  bodyPoints.renderOrder = 2;
  headGroup.add(bodyPoints);

  const rimGeo = new THREE.BufferGeometry();
  rimGeo.setAttribute('position', new THREE.Float32BufferAttribute(rimClosed, 3));
  rimGeo.setAttribute('aPosOpen', new THREE.Float32BufferAttribute(rimOpen, 3));
  rimGeo.setAttribute('aPetalT', new THREE.Float32BufferAttribute(rimPetalT, 1));
  rimGeo.setAttribute('aV', new THREE.Float32BufferAttribute(rimV, 1));
  rimGeo.setAttribute('aEdge', new THREE.Float32BufferAttribute(rimEdge, 1));
  rimGeo.setAttribute('aSize', new THREE.Float32BufferAttribute(rimSize, 1));
  rimGeo.setAttribute('aSeed', new THREE.Float32BufferAttribute(rimSeed, 1));
  rimGeo.setAttribute('aColorMix', new THREE.Float32BufferAttribute(rimColorMix, 1));

  const rimGlowMat = new THREE.ShaderMaterial({
    vertexShader: STIPPLE_VERT,
    fragmentShader: STIPPLE_FRAG,
    uniforms: {
      uBloom: { value: 0 },
      uTime: { value: 0 },
      uPixelRatio: { value: pixelRatio },
      uRoseSeed: { value: seed },
      uVelvetColor: { value: _cVelvet.clone() },
      uInnerColor: { value: _cInner.clone() },
      uMidColor: { value: _cMid.clone() },
      uOuterColor: { value: _cOuter.clone() },
      uRimColor: { value: _cRim.clone() },
      uTextRevealOn: { value: 1.0 },
      uOpacity: { value: 0.34 },
    },
    transparent: true,
    depthTest: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });

  const rimPoints = new THREE.Points(rimGeo, rimGlowMat);
  rimPoints.renderOrder = 3;
  headGroup.add(rimPoints);

  // Position & orient rose head inside group
  headGroup.position.set(...placement.position);
  headGroup.rotation.set(...placement.rotation);
  headGroup.scale.setScalar(placement.scale);

  // ------------------------------------------------------------------
  // 3. Green Stippled Stem + Sepals + Serrated Leaves
  // ------------------------------------------------------------------
  const stemPos: number[] = [];
  const stemGrowth: number[] = [];
  const stemSize: number[] = [];
  const stemSeed: number[] = [];
  const stemShade: number[] = [];
  const stemColor: number[] = [];

  const stemDark = new THREE.Color(palette.stem.dark);
  const stemMid = new THREE.Color(palette.stem.mid);
  const stemHi = new THREE.Color(palette.stem.highlight);

  // Stem curve runs from rose head base -> centered gathered waist (z = -0.45) -> flared bottom tip
  const bouquetCenterZ = -0.45;
  const headBase = new THREE.Vector3(0, -0.14 * placement.scale, 0)
    .applyEuler(new THREE.Euler(...placement.rotation))
    .add(new THREE.Vector3(...placement.position));
  const waistPt = new THREE.Vector3(
    placement.stemEndOffset[0] * 0.24,
    -2.02,
    bouquetCenterZ + (placement.position[2] - bouquetCenterZ) * 0.14,
  );
  const midControl = new THREE.Vector3(
    (headBase.x + waistPt.x) * 0.5 + placement.stemControlOffset[0] * 0.45,
    (headBase.y + waistPt.y) * 0.5 + placement.stemControlOffset[1] * 0.25,
    (headBase.z + waistPt.z) * 0.5 + placement.stemControlOffset[2] * 0.42,
  );
  const bottomPt = new THREE.Vector3(
    placement.stemEndOffset[0] * 1.12,
    placement.stemEndOffset[1],
    bouquetCenterZ + (placement.position[2] - bouquetCenterZ) * 0.42,
  );

  const curve = new THREE.CatmullRomCurve3([headBase, midControl, waistPt, bottomPt]);
  const stemSamples = placement.isHero ? 260 : 170;
  for (let s = 0; s < stemSamples; s++) {
    const t = s / (stemSamples - 1);
    const pt = curve.getPoint(t);
    const rings = placement.isHero ? 6 : 4;
    for (let r = 0; r < rings; r++) {
      counter += 1;
      const a = (r / rings) * Math.PI * 2 + t * 14.0 + hash1(counter) * 0.4;
      const rad = THREE.MathUtils.lerp(0.068, 0.04, t) * (placement.isHero ? 1.15 : 0.92);
      stemPos.push(
        pt.x + Math.cos(a) * rad,
        pt.y,
        pt.z + Math.sin(a) * rad,
      );
      stemGrowth.push(placement.isHero ? 0.0 : 1.0 - t * 0.85);
      stemSize.push(0.046 + hash1(counter + 9.2) * 0.036);
      stemSeed.push(hash1(counter + 3.1));
      const shade = 0.45 + 0.55 * Math.max(0, Math.cos(a - 0.8));
      stemShade.push(shade);
      _tmpCol.copy(stemDark).lerp(stemMid, shade * 0.85).lerp(stemHi, Math.pow(shade, 3) * 0.7);
      stemColor.push(_tmpCol.r, _tmpCol.g, _tmpCol.b);
    }
  }

  // Rounded botanical green calyx bulb (receptacle) sealing the base of every rose from behind/below
  const calyxLocal = new THREE.Vector3();
  const euler = new THREE.Euler(...placement.rotation);
  const calyxDots = placement.isHero ? 210 : 120;
  for (let d = 0; d < calyxDots; d++) {
    counter += 1;
    const t = hash1(counter); // 0 = stem top -> 1 = wide petal cradle
    const a = hash1(counter + 2.9) * Math.PI * 2;
    const rad = THREE.MathUtils.lerp(0.06, 0.28, Math.pow(t, 0.72));
    const cy = THREE.MathUtils.lerp(-0.34, -0.05, t);
    calyxLocal.set(Math.cos(a) * rad, cy, Math.sin(a) * rad);
    calyxLocal.multiplyScalar(placement.scale).applyEuler(euler).add(new THREE.Vector3(...placement.position));
    stemPos.push(calyxLocal.x, calyxLocal.y, calyxLocal.z);
    stemGrowth.push(placement.isHero ? 0.0 : 0.82);
    stemSize.push(0.054 + hash1(counter + 8.4) * 0.03);
    stemSeed.push(hash1(counter + 15.2));
    const sh = 0.4 + 0.6 * t;
    stemShade.push(sh);
    _tmpCol.copy(stemDark).lerp(stemMid, sh * 0.85).lerp(stemHi, Math.pow(t, 2.2) * 0.5);
    stemColor.push(_tmpCol.r, _tmpCol.g, _tmpCol.b);
  }

  // Sepal calyx dots wrapping under the rose head
  const sepalLocal = new THREE.Vector3();
  for (let sep = 0; sep < 5; sep++) {
    const sepDots = placement.isHero ? 72 : 40;
    for (let d = 0; d < sepDots; d++) {
      counter += 1;
      const u = (hash1(counter) * 2 - 1);
      const v = hash1(counter + 11.4);
      evaluateSepalPoint(sepalLocal, u, v, sep, maxOpen * 0.85, seed);
      sepalLocal.multiplyScalar(placement.scale).applyEuler(euler).add(new THREE.Vector3(...placement.position));
      stemPos.push(sepalLocal.x, sepalLocal.y, sepalLocal.z);
      stemGrowth.push(placement.isHero ? 0.0 : 0.85);
      stemSize.push(0.048 + hash1(counter + 18.2) * 0.03);
      stemSeed.push(hash1(counter + 27.1));
      const edge = Math.abs(u);
      stemShade.push(0.45 + 0.55 * Math.max(v, edge));
      _tmpCol.copy(stemMid).lerp(stemHi, Math.max(v * 0.7, edge * 0.85));
      stemColor.push(_tmpCol.r, _tmpCol.g, _tmpCol.b);
    }
  }

  // Lush serrated rose leaves radiating from the stems
  if (placement.hasLeaves) {
    const leafPairs = placement.isHero ? 2 : 1;
    for (let lp = 0; lp < leafPairs; lp++) {
      const stemT = lp === 0 ? 0.28 : 0.48;
      const basePt = curve.getPoint(stemT);
      const sides = lp === 0 ? [-1, 1] : [placement.position[0] >= 0 ? 1 : -1];
      for (const side of sides) {
        const leafYaw = side * (0.75 + hash1(seed + lp * 7) * 0.55) + (placement.position[0] * 0.22);
        const leafLen = (placement.isHero ? 0.92 : 0.76) * (0.85 + hash1(seed + side) * 0.25);
        const leafDots = placement.isHero ? 165 : 120;

        for (let d = 0; d < leafDots; d++) {
          counter += 1;
          const v = Math.pow(hash1(counter), 0.78);
          const u = (hash1(counter + 12.6) * 2 - 1);
          // Serrated rose leaf outline
          const serration = 1.0 + 0.12 * Math.sin(v * Math.PI * 12.0);
          const w = Math.sin(v * Math.PI) * 0.29 * serration * (1.0 - v * 0.15);
          const lx = u * w;
          const ly = v * leafLen * 0.48 - v * v * 0.22;
          const lz = v * leafLen * 0.88;
          // Fold slightly along midrib
          const foldY = Math.abs(u) * 0.055;

          const cosY = Math.cos(leafYaw);
          const sinY = Math.sin(leafYaw);
          const wx = basePt.x + (lx * cosY + lz * sinY) * side * (Math.abs(side));
          const wy = basePt.y + ly + foldY;
          const wz = basePt.z + (-lx * sinY + lz * cosY) * 0.65 - 0.1;

          // Brighter veins & rim edges
          const isEdge = smoothstep(0.76, 1.0, Math.abs(u));
          const isVein = Math.exp(-Math.abs(u) * 16.0);
          const hi = Math.max(isEdge * 0.85, isVein * 0.65);

          stemPos.push(wx, wy, wz);
          stemGrowth.push(placement.isHero ? 0.0 : 0.72 + v * 0.22);
          stemSize.push(0.044 + hi * 0.032 + hash1(counter + 21) * 0.024);
          stemSeed.push(hash1(counter + 31));
          stemShade.push(0.38 + 0.62 * hi);
          _tmpCol.copy(stemDark).lerp(stemMid, 0.55 + v * 0.4).lerp(stemHi, hi * 0.9);
          stemColor.push(_tmpCol.r, _tmpCol.g, _tmpCol.b);
        }
      }
    }
  }

  const stemGeo = new THREE.BufferGeometry();
  stemGeo.setAttribute('position', new THREE.Float32BufferAttribute(stemPos, 3));
  stemGeo.setAttribute('aGrowth', new THREE.Float32BufferAttribute(stemGrowth, 1));
  stemGeo.setAttribute('aSize', new THREE.Float32BufferAttribute(stemSize, 1));
  stemGeo.setAttribute('aSeed', new THREE.Float32BufferAttribute(stemSeed, 1));
  stemGeo.setAttribute('aShade', new THREE.Float32BufferAttribute(stemShade, 1));
  stemGeo.setAttribute('aBaseColor', new THREE.Float32BufferAttribute(stemColor, 3));

  const stemMat = new THREE.ShaderMaterial({
    vertexShader: STEM_VERT,
    fragmentShader: STEM_FRAG,
    uniforms: {
      uAppear: { value: placement.isHero ? 1 : 0 },
      uTime: { value: 0 },
      uPixelRatio: { value: pixelRatio },
      uOpacity: { value: 1 },
    },
    transparent: true,
    depthTest: true,
    depthWrite: false,
    blending: THREE.NormalBlending,
  });

  const stemPoints = new THREE.Points(stemGeo, stemMat);
  stemPoints.renderOrder = 2;
  group.add(stemPoints);

  const setTextEnabled = (enabled: boolean) => {
    const val = enabled ? 1.0 : 0.0;
    occluderMat.uniforms.uTextRevealOn.value = val;
    stippleMat.uniforms.uTextRevealOn.value = val;
    rimGlowMat.uniforms.uTextRevealOn.value = val;
  };

  const updatePalette = (nextPalette: BouquetPalette) => {
    const nc = nextPalette.roses[placement.colorKey];
    occluderMat.uniforms.uVelvetColor.value.set(nc.velvet);
    occluderMat.uniforms.uInnerColor.value.set(nc.inner);
    occluderMat.uniforms.uMidColor.value.set(nc.mid);
    occluderMat.uniforms.uOuterColor.value.set(nc.outer);
    occluderMat.uniforms.uRimColor.value.set(nc.rim);

    for (const mat of [stippleMat, rimGlowMat]) {
      mat.uniforms.uVelvetColor.value.set(nc.velvet);
      mat.uniforms.uInnerColor.value.set(nc.inner);
      mat.uniforms.uMidColor.value.set(nc.mid);
      mat.uniforms.uOuterColor.value.set(nc.outer);
      mat.uniforms.uRimColor.value.set(nc.rim);
    }

    // Recolor stems
    const nd = new THREE.Color(nextPalette.stem.dark);
    const nm = new THREE.Color(nextPalette.stem.mid);
    const nh = new THREE.Color(nextPalette.stem.highlight);
    const colAttr = stemGeo.getAttribute('aBaseColor') as THREE.BufferAttribute;
    const shadeAttr = stemGeo.getAttribute('aShade') as THREE.BufferAttribute;
    for (let i = 0; i < colAttr.count; i++) {
      const sh = shadeAttr.getX(i);
      _tmpCol.copy(nd).lerp(nm, sh * 0.85).lerp(nh, Math.pow(sh, 2.6) * 0.72);
      colAttr.setXYZ(i, _tmpCol.r, _tmpCol.g, _tmpCol.b);
    }
    colAttr.needsUpdate = true;
  };

  const updateState = (timeline: number, elapsed: number) => {
    const appear = placement.isHero
      ? 1.0
      : smoothstep(placement.appearStart, placement.appearEnd, timeline);
    const bloom = smoothstep(placement.bloomStart, placement.bloomEnd, timeline);

    headGroup.visible = appear > 0.005;
    // Companion roses scale up smoothly from 0.25 -> full scale as they sprout
    const headScale = placement.isHero
      ? placement.scale * THREE.MathUtils.lerp(0.88, 1.0, bloom)
      : placement.scale * THREE.MathUtils.lerp(0.22, 1.0, appear);
    headGroup.scale.setScalar(headScale);

    // Subtle organic breathing sway on each bloom
    const sway = Math.sin(elapsed * 0.85 + seed * 1.7) * 0.028;
    headGroup.rotation.set(
      placement.rotation[0] + sway * 0.5,
      placement.rotation[1] + Math.cos(elapsed * 0.65 + seed) * 0.025,
      placement.rotation[2] + sway,
    );

    occluderMat.uniforms.uBloom.value = bloom;
    occluderMat.uniforms.uTime.value = elapsed;
    occluderMat.uniforms.uOpacity.value = appear;

    stippleMat.uniforms.uBloom.value = bloom;
    stippleMat.uniforms.uTime.value = elapsed;
    stippleMat.uniforms.uOpacity.value = appear;

    rimGlowMat.uniforms.uBloom.value = bloom;
    rimGlowMat.uniforms.uTime.value = elapsed;
    rimGlowMat.uniforms.uOpacity.value = appear * 0.38;

    stemMat.uniforms.uAppear.value = placement.isHero ? 1.0 : appear;
    stemMat.uniforms.uTime.value = elapsed;
    stemMat.uniforms.uOpacity.value = placement.isHero ? 1.0 : Math.min(1.0, appear * 1.25);
  };

  const dispose = () => {
    occGeo.dispose();
    bodyGeo.dispose();
    rimGeo.dispose();
    stemGeo.dispose();
    occluderMat.dispose();
    stippleMat.dispose();
    rimGlowMat.dispose();
    stemMat.dispose();
  };

  return {
    group,
    placement,
    occluderMat,
    stippleMat,
    rimGlowMat,
    stemMat,
    setTextEnabled,
    updatePalette,
    updateState,
    dispose,
  };
}
