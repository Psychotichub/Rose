import * as THREE from 'three';
import { BotanicalPbrTextures } from './petalPbrTextures';
import { BouquetPalette, FlowerStyleId, RoseColorSet, RosePlacement } from './types';

const GOLDEN_ANGLE = 2.399963229728653;

function flowerAnimCode(style: FlowerStyleId): number {
  switch (style) {
    case 'lotus':
    case 'camellia':
      return 1;
    case 'tulip':
      return 2;
    case 'lily':
    case 'hibiscus':
      return 3;
    case 'sakura':
    case 'carnation':
      return 4;
    default:
      return 0;
  }
}

/** Deterministic pseudo-random helper so flower stippling stays consistent */
function hash1(n: number): number {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453123;
  return s - Math.floor(s);
}

/**
 * Evaluate a single 3D flower petal point in local flower space.
 * Supports Rose, Lotus, Tulip, Lily, and Sakura silhouettes.
 * Flower faces +Y when upright (then rotated in bouquet placement).
 */
function evaluatePetalPoint(
  out: THREE.Vector3,
  u: number,
  v: number,
  petalIndex: number,
  petalCount: number,
  bloom: number,
  seed: number,
  flowerStyle: FlowerStyleId,
  surfaceOffset = 0,
): void {
  const petalT = petalCount > 1 ? petalIndex / (petalCount - 1) : 0;

  if (flowerStyle === 'lotus') {
    const tiers = petalCount >= 22 ? 4 : 3;
    const perTier = Math.max(5, Math.round(petalCount / tiers));
    const tierIdx = Math.min(tiers - 1, Math.floor(petalIndex / perTier));
    const tierFrac = tiers > 1 ? tierIdx / (tiers - 1) : 0;
    const idxInTier = petalIndex % perTier;
    const pJitter1 = hash1(seed * 37.1 + petalIndex * 11.3) * 2 - 1;
    const pJitter2 = hash1(seed * 23.7 + petalIndex * 19.1) * 2 - 1;
    const pJitter3 = hash1(seed * 13.9 + petalIndex * 7.3) * 2 - 1;
    const angle =
      (idxInTier / perTier) * Math.PI * 2 +
      tierIdx * (Math.PI / perTier) +
      seed * 0.4 +
      pJitter1 * 0.055;

    const budTilt = 0.06 + tierFrac * 0.24 + pJitter2 * 0.018;
    const openTilt =
      0.22 + tierFrac * 0.78 * (0.4 + 0.6 * bloom) + pJitter2 * 0.038 * bloom;
    const tilt = THREE.MathUtils.lerp(budTilt, openTilt, bloom);

    const baseWidth =
      THREE.MathUtils.lerp(0.18, 0.31, tierFrac) * (0.94 + pJitter3 * 0.08);
    const petalLength =
      THREE.MathUtils.lerp(0.49, 0.77, tierFrac) * (0.95 + pJitter2 * 0.06);
    // Pointed boat-shaped sacred lotus petal proportioned to sit cleanly in the circular dome
    const widthProfile =
      Math.pow(Math.sin(Math.min(1, v) * Math.PI), 0.72) * (1.0 - Math.pow(v, 3.2) * 0.2);
    const px = u * baseWidth * widthProfile;
    const pyLocal = petalLength * v;

    const cupZ =
      0.22 * u * u * Math.sin(v * Math.PI) + 0.038 * Math.exp(-u * u * 22.0) * v;
    const innerCurve = -0.18 * (1.0 - bloom * 0.68) * Math.pow(v, 2.0);
    const tipCurl = Math.pow(v, 2.55) * (0.04 + 0.14 * bloom * tierFrac);
    const radialBase =
      THREE.MathUtils.lerp(0.05, 0.145, tierFrac) * (1.0 - bloom * 0.12);

    const zLocal = radialBase - cupZ + innerCurve + tipCurl + surfaceOffset;
    const yLocal = pyLocal - tierFrac * 0.08 * bloom;

    const cosT = Math.cos(tilt);
    const sinT = Math.sin(tilt);
    const yRot = yLocal * cosT - zLocal * sinT - 0.1;
    const zRot = yLocal * sinT + zLocal * cosT;

    const cosA = Math.cos(angle);
    const sinA = Math.sin(angle);
    out.set(px * cosA + zRot * sinA, yRot, -px * sinA + zRot * cosA);
    return;
  }

  if (flowerStyle === 'tulip') {
    const tiers = 2;
    const perTier = Math.max(3, Math.ceil(petalCount / tiers));
    const tierIdx = Math.min(1, Math.floor(petalIndex / perTier));
    const idxInTier = petalIndex % perTier;
    const pJitter1 = hash1(seed * 33.7 + petalIndex * 15.1) * 2 - 1;
    const pJitter2 = hash1(seed * 21.3 + petalIndex * 11.7) * 2 - 1;
    const pJitter3 = hash1(seed * 19.1 + petalIndex * 5.9) * 2 - 1;
    const angle =
      (idxInTier / perTier) * Math.PI * 2 +
      tierIdx * (Math.PI / perTier) +
      seed * 0.35 +
      pJitter1 * 0.05;

    // Closed egg goblet opening into a refined sculpted chalice matching rose dome footprint
    const budTilt = 0.02 + tierIdx * 0.06 + pJitter2 * 0.015;
    const openTilt =
      0.18 + tierIdx * 0.24 * (0.45 + 0.55 * bloom) + pJitter2 * 0.032 * bloom;
    const tilt = THREE.MathUtils.lerp(budTilt, openTilt, bloom);

    const baseWidth =
      THREE.MathUtils.lerp(0.32, 0.4, tierIdx) * (0.94 + pJitter3 * 0.07);
    const petalLength =
      THREE.MathUtils.lerp(0.84, 0.78, tierIdx) * (0.95 + pJitter2 * 0.06);
    const widthProfile =
      Math.pow(Math.sin(Math.min(1, v * 0.94) * Math.PI), 0.6) *
      (0.45 + 0.6 * Math.sin(v * Math.PI * 0.72));

    const px = u * baseWidth * widthProfile;
    const pyLocal = petalLength * v;

    // Deep sculptural goblet cup bowing outward mid-petal and curving inward near rim
    const bellyBulge = Math.sin(v * Math.PI) * (0.19 + 0.055 * tierIdx);
    const cupZ = 0.24 * u * u * (0.35 + 0.65 * Math.sin(v * Math.PI));
    const lipFlare = Math.pow(Math.max(0, (v - 0.68) / 0.32), 2.0) * 0.11 * bloom;
    const inwardTip = -0.2 * (1.0 - bloom * 0.68) * Math.pow(v, 2.35);
    const radialBase = THREE.MathUtils.lerp(0.045, 0.095, tierIdx);

    const zLocal = radialBase + bellyBulge - cupZ + inwardTip + lipFlare + surfaceOffset;
    const yLocal = pyLocal - 0.05;

    const cosT = Math.cos(tilt);
    const sinT = Math.sin(tilt);
    const yRot = yLocal * cosT - zLocal * sinT - 0.11;
    const zRot = yLocal * sinT + zLocal * cosT;

    const cosA = Math.cos(angle);
    const sinA = Math.sin(angle);
    out.set(px * cosA + zRot * sinA, yRot, -px * sinA + zRot * cosA);
    return;
  }

  if (flowerStyle === 'lily') {
    const tiers = 2;
    const perTier = Math.max(3, Math.ceil(petalCount / tiers));
    const tierIdx = Math.min(tiers - 1, Math.floor(petalIndex / perTier));
    const idxInTier = petalIndex % perTier;
    const pJitter1 = hash1(seed * 43.1 + petalIndex * 12.9) * 2 - 1;
    const pJitter2 = hash1(seed * 27.9 + petalIndex * 17.3) * 2 - 1;
    const pJitter3 = hash1(seed * 15.7 + petalIndex * 8.1) * 2 - 1;
    const angle =
      (idxInTier / perTier) * Math.PI * 2 +
      tierIdx * (Math.PI / perTier) +
      seed * 0.25 +
      pJitter1 * 0.06;

    const budTilt = 0.05 + tierIdx * 0.1 + pJitter2 * 0.02;
    const openTilt =
      0.46 + tierIdx * 0.26 * (0.45 + 0.55 * bloom) + pJitter2 * 0.04 * bloom;
    const tilt = THREE.MathUtils.lerp(budTilt, openTilt, bloom);

    const baseWidth =
      THREE.MathUtils.lerp(0.2, 0.27, tierIdx) * (0.94 + pJitter3 * 0.08);
    const petalLength =
      THREE.MathUtils.lerp(0.86, 0.8, tierIdx) * (0.95 + pJitter2 * 0.07);
    // Slender tapering star-shaped stargazer blade sized to keep every lily crisp and separate
    const widthProfile =
      Math.pow(Math.sin(Math.min(1, v) * Math.PI), 0.84) * (1.0 - v * 0.12);
    const edgeWave =
      Math.sin(v * Math.PI * 4.5 + petalIndex) *
      0.024 *
      Math.abs(u) *
      Math.pow(v, 0.9);

    const px = u * baseWidth * widthProfile;
    const pyLocal = petalLength * v;

    // Graceful outward reflex curl and raised central keel
    const reflex = Math.pow(v, 1.95) * (0.09 + 0.39 * bloom);
    const keel = 0.048 * Math.exp(-u * u * 16.0) * (1.0 - v * 0.35);
    const cupZ = 0.14 * u * u * (1.0 - v * 0.62);
    const radialBase = 0.04 + tierIdx * 0.045;

    const zLocal = radialBase + reflex + keel - cupZ + edgeWave + surfaceOffset;
    const yLocal = pyLocal - 0.06;

    const cosT = Math.cos(tilt);
    const sinT = Math.sin(tilt);
    const yRot = yLocal * cosT - zLocal * sinT - 0.09;
    const zRot = yLocal * sinT + zLocal * cosT;

    const cosA = Math.cos(angle);
    const sinA = Math.sin(angle);
    out.set(px * cosA + zRot * sinA, yRot, -px * sinA + zRot * cosA);
    return;
  }

  if (flowerStyle === 'sakura') {
    const tiers = petalCount >= 12 ? 3 : 2;
    const perTier = 5;
    const tierIdx = Math.min(tiers - 1, Math.floor(petalIndex / perTier));
    const tierFrac = tiers > 1 ? tierIdx / (tiers - 1) : 0;
    const idxInTier = petalIndex % perTier;
    const pJitter1 = hash1(seed * 39.3 + petalIndex * 14.3) * 2 - 1;
    const pJitter2 = hash1(seed * 25.1 + petalIndex * 21.7) * 2 - 1;
    const pJitter3 = hash1(seed * 11.9 + petalIndex * 6.7) * 2 - 1;
    const angle =
      (idxInTier / perTier) * Math.PI * 2 +
      tierIdx * (Math.PI / perTier) +
      seed * 0.5 +
      pJitter1 * 0.06;

    const budTilt = 0.18 + tierFrac * 0.18 + pJitter2 * 0.02;
    const openTilt =
      0.56 + tierFrac * 0.38 * (0.45 + 0.55 * bloom) + pJitter2 * 0.04 * bloom;
    const tilt = THREE.MathUtils.lerp(budTilt, openTilt, bloom);

    const baseWidth =
      THREE.MathUtils.lerp(0.28, 0.38, tierFrac) * (0.94 + pJitter3 * 0.08);
    const petalLength =
      THREE.MathUtils.lerp(0.56, 0.72, tierFrac) * (0.95 + pJitter2 * 0.06);
    // Dainty cupped cherry blossom fan silhouette with crisp V-notch heart tip
    const widthProfile =
      Math.pow(Math.sin(Math.min(1, v * 0.92) * Math.PI * 0.92), 0.62) *
      (0.28 + 0.8 * Math.pow(v, 0.48));
    const notch = 0.16 * Math.exp(-Math.pow(u * 3.8, 2)) * Math.pow(v, 3.2);

    const px = u * baseWidth * widthProfile;
    const pyLocal = petalLength * (v - notch);

    const cupZ = 0.17 * u * u * (0.35 + 0.65 * v);
    const softBow = Math.sin(v * Math.PI) * 0.085 * bloom;
    const flutter =
      0.02 * Math.sin(u * 3.2 + petalIndex * 1.9) * Math.pow(v, 1.8) * bloom;
    const radialBase = 0.035 + tierFrac * 0.062;

    const zLocal = radialBase + softBow - cupZ + flutter + surfaceOffset;
    const yLocal = pyLocal - tierFrac * 0.045;

    const cosT = Math.cos(tilt);
    const sinT = Math.sin(tilt);
    const yRot = yLocal * cosT - zLocal * sinT - 0.06;
    const zRot = yLocal * sinT + zLocal * cosT;

    const cosA = Math.cos(angle);
    const sinA = Math.sin(angle);
    out.set(px * cosA + zRot * sinA, yRot, -px * sinA + zRot * cosA);
    return;
  }

  if (flowerStyle === 'peony') {
    const pJitter1 = hash1(seed * 41.7 + petalIndex * 16.3) * 2 - 1;
    const pJitter2 = hash1(seed * 27.3 + petalIndex * 19.7) * 2 - 1;
    const pJitter3 = hash1(seed * 13.1 + petalIndex * 8.9) * 2 - 1;
    const angle = petalIndex * GOLDEN_ANGLE + seed * 1.15 + pJitter1 * 0.12;

    // Lush cloud-like rounded peony bomb: dense curved inner ruffles cupped inside silky guard petals
    const budTilt = -0.14 + Math.pow(petalT, 1.2) * 0.28 + pJitter2 * 0.03;
    const openTilt =
      0.08 + Math.pow(petalT, 1.05) * 0.84 * (0.42 + 0.58 * bloom) + pJitter2 * 0.06 * bloom;
    const tilt = THREE.MathUtils.lerp(budTilt, openTilt, bloom);

    const baseWidth =
      THREE.MathUtils.lerp(0.22, 0.44, Math.pow(petalT, 0.72)) * (0.94 + pJitter3 * 0.08);
    const petalLength =
      THREE.MathUtils.lerp(0.4, 0.78, Math.pow(petalT, 0.65)) * (0.95 + pJitter2 * 0.07);
    const widthProfile =
      Math.pow(Math.sin(Math.min(1, v * 0.96) * Math.PI * 0.92), 0.56) *
      (0.32 + 0.78 * Math.pow(v, 0.4));
    const scallop =
      0.036 * Math.abs(Math.sin(u * Math.PI * 2.2 + petalIndex * 0.7)) * Math.pow(v, 3.0);

    const px = u * baseWidth * widthProfile;
    const pyLocal = petalLength * (v - scallop);

    const cupZ =
      0.26 * u * u * (0.35 + 0.65 * Math.sin(v * Math.PI * 0.82));
    const pleat =
      0.042 * Math.sin(u * 6.5 + petalIndex * 2.4 + seed) * Math.pow(v, 1.45) * (0.55 + 0.45 * bloom);
    const bowlCurve = -0.24 * (1.0 - petalT * 0.35) * Math.pow(v, 2.05) * (1.0 - bloom * 0.35);
    const lipSoft = Math.pow(Math.max(0, (v - 0.72) / 0.28), 2.0) * 0.14 * bloom * petalT;
    const radialBase =
      THREE.MathUtils.lerp(0.035, 0.155, petalT) + bloom * THREE.MathUtils.lerp(0.01, 0.09, petalT);

    const zLocal = radialBase - cupZ + pleat + bowlCurve + lipSoft + surfaceOffset;
    const yLocal = pyLocal - Math.pow(petalT, 1.4) * 0.1 * bloom;

    const cosT = Math.cos(tilt);
    const sinT = Math.sin(tilt);
    const yRot = yLocal * cosT - zLocal * sinT + (1.0 - petalT) * 0.1 - 0.1;
    const zRot = yLocal * sinT + zLocal * cosT;

    const cosA = Math.cos(angle);
    const sinA = Math.sin(angle);
    out.set(px * cosA + zRot * sinA, yRot, -px * sinA + zRot * cosA);
    return;
  }

  if (flowerStyle === 'camellia') {
    // Symmetrical porcelain-smooth imbricated rosette radiating in crisp geometric tiers
    const tiers = petalCount >= 26 ? 5 : 4;
    const perTier = Math.max(5, Math.round(petalCount / tiers));
    const tierIdx = Math.min(tiers - 1, Math.floor(petalIndex / perTier));
    const tierFrac = tiers > 1 ? tierIdx / (tiers - 1) : 0;
    const idxInTier = petalIndex % perTier;
    const pJitter1 = hash1(seed * 31.1 + petalIndex * 9.7) * 2 - 1;
    const pJitter2 = hash1(seed * 19.3 + petalIndex * 15.1) * 2 - 1;
    const angle =
      (idxInTier / perTier) * Math.PI * 2 +
      tierIdx * (Math.PI / perTier) +
      seed * 0.45 +
      pJitter1 * 0.025;

    const budTilt = 0.02 + tierFrac * 0.22 + pJitter2 * 0.012;
    const openTilt =
      0.1 + Math.pow(tierFrac, 0.92) * 0.86 * (0.42 + 0.58 * bloom) + pJitter2 * 0.02 * bloom;
    const tilt = THREE.MathUtils.lerp(budTilt, openTilt, bloom);

    const baseWidth = THREE.MathUtils.lerp(0.19, 0.37, tierFrac);
    const petalLength = THREE.MathUtils.lerp(0.36, 0.72, tierFrac);
    const widthProfile =
      Math.pow(Math.sin(Math.min(1, v * 0.96) * Math.PI * 0.94), 0.58) *
      (0.36 + 0.74 * Math.pow(v, 0.36));

    const px = u * baseWidth * widthProfile;
    const pyLocal = petalLength * v;

    // Smooth glossy camellia spoon-cup with clean gentle outward rim
    const cupZ = 0.22 * u * u * (0.3 + 0.7 * Math.sin(v * Math.PI * 0.85));
    const softBow = Math.sin(v * Math.PI) * 0.065;
    const radialBase = THREE.MathUtils.lerp(0.032, 0.16, tierFrac);

    const zLocal = radialBase + softBow - cupZ + surfaceOffset;
    const yLocal = pyLocal - tierFrac * 0.08 * bloom;

    const cosT = Math.cos(tilt);
    const sinT = Math.sin(tilt);
    const yRot = yLocal * cosT - zLocal * sinT + (1.0 - tierFrac) * 0.08 - 0.08;
    const zRot = yLocal * sinT + zLocal * cosT;

    const cosA = Math.cos(angle);
    const sinA = Math.sin(angle);
    out.set(px * cosA + zRot * sinA, yRot, -px * sinA + zRot * cosA);
    return;
  }

  if (flowerStyle === 'carnation') {
    const pJitter1 = hash1(seed * 47.3 + petalIndex * 13.1) * 2 - 1;
    const pJitter2 = hash1(seed * 29.1 + petalIndex * 22.3) * 2 - 1;
    const pJitter3 = hash1(seed * 17.3 + petalIndex * 7.9) * 2 - 1;
    const angle = petalIndex * GOLDEN_ANGLE + seed * 0.9 + pJitter1 * 0.11;

    // Classic ruffled florist carnation emerging upright from a tight calyx cup
    const budTilt = 0.04 + Math.pow(petalT, 1.15) * 0.24 + pJitter2 * 0.025;
    const openTilt =
      0.14 + Math.pow(petalT, 0.95) * 0.74 * (0.4 + 0.6 * bloom) + pJitter2 * 0.055 * bloom;
    const tilt = THREE.MathUtils.lerp(budTilt, openTilt, bloom);

    const baseWidth =
      THREE.MathUtils.lerp(0.18, 0.34, Math.pow(petalT, 0.72)) * (0.94 + pJitter3 * 0.08);
    const petalLength =
      THREE.MathUtils.lerp(0.42, 0.76, Math.pow(petalT, 0.62)) * (0.95 + pJitter2 * 0.06);
    // Fan-shaped clove petal flaring broadly toward the serrated "pinked" tip
    const widthProfile = 0.22 + 0.86 * Math.pow(v, 0.62);
    const pinkedEdge =
      0.085 * Math.pow(Math.abs(Math.sin(u * Math.PI * 3.5 + petalIndex * 0.5)), 0.7) * Math.pow(v, 3.6);

    const px = u * baseWidth * widthProfile;
    const pyLocal = petalLength * (v - pinkedEdge);

    // Signature crisp crinkled ruffle pleats across the upper half of every petal
    const crinkle =
      (0.024 + 0.062 * Math.pow(v, 1.45)) *
      Math.sin(u * 9.5 + petalIndex * 3.1 + seed) *
      (0.45 + 0.55 * bloom);
    const cupZ = 0.18 * u * u * (0.35 + 0.65 * v);
    const upperFlare = Math.pow(Math.max(0, (v - 0.52) / 0.48), 1.8) * 0.2 * bloom * petalT;
    const radialBase = THREE.MathUtils.lerp(0.025, 0.095, petalT);

    const zLocal = radialBase - cupZ + crinkle + upperFlare + surfaceOffset;
    const yLocal = pyLocal - 0.06;

    const cosT = Math.cos(tilt);
    const sinT = Math.sin(tilt);
    const yRot = yLocal * cosT - zLocal * sinT + (1.0 - petalT) * 0.07 - 0.08;
    const zRot = yLocal * sinT + zLocal * cosT;

    const cosA = Math.cos(angle);
    const sinA = Math.sin(angle);
    out.set(px * cosA + zRot * sinA, yRot, -px * sinA + zRot * cosA);
    return;
  }

  if (flowerStyle === 'hibiscus') {
    // Iconic 5-petal velvety overlapping trumpet swirl with scalloped gently waved rims
    const pJitter1 = hash1(seed * 35.9 + petalIndex * 11.7) * 2 - 1;
    const pJitter2 = hash1(seed * 23.1 + petalIndex * 17.9) * 2 - 1;
    const angle = (petalIndex / Math.max(1, petalCount)) * Math.PI * 2 + seed * 0.5 + pJitter1 * 0.04;

    const budTilt = 0.14 + pJitter2 * 0.02;
    const openTilt = 0.86 + pJitter2 * 0.045 * bloom;
    const tilt = THREE.MathUtils.lerp(budTilt, openTilt, bloom);

    const baseWidth = 0.48 * (0.96 + pJitter1 * 0.05);
    const petalLength = 0.82 * (0.96 + pJitter2 * 0.05);
    // Broad rounded fan-trumpet silhouette slightly swirling on one edge
    const widthProfile =
      Math.pow(Math.sin(Math.min(1, v * 0.94) * Math.PI * 0.92), 0.58) *
      (0.24 + 0.86 * Math.pow(v, 0.52));
    const swirlBias = u * 0.045 * Math.pow(v, 1.4);
    const scallopWave =
      0.03 * Math.sin(u * 5.2 + petalIndex * 1.4) * Math.pow(v, 2.4) * bloom;

    const px = (u * baseWidth * widthProfile) + swirlBias;
    const pyLocal = petalLength * v;

    // Graceful trumpet funnel curving upward at center and flaring smoothly outward at lip
    const funnelCup = 0.22 * u * u * (0.4 + 0.6 * v);
    const reflexLip = Math.pow(v, 2.2) * (0.08 + 0.34 * bloom);
    const radialBase = 0.04 + (petalIndex % 2) * 0.015;

    const zLocal = radialBase - funnelCup + reflexLip + scallopWave + surfaceOffset;
    const yLocal = pyLocal - 0.06;

    const cosT = Math.cos(tilt);
    const sinT = Math.sin(tilt);
    const yRot = yLocal * cosT - zLocal * sinT - 0.08;
    const zRot = yLocal * sinT + zLocal * cosT;

    const cosA = Math.cos(angle);
    const sinA = Math.sin(angle);
    out.set(px * cosA + zRot * sinA, yRot, -px * sinA + zRot * cosA);
    return;
  }

  // Classic realistic high-centered velvet garden rose (other flower styles above are untouched)
  const pJitter1 = hash1(seed * 41.3 + petalIndex * 13.7) * 2 - 1;
  const pJitter2 = hash1(seed * 29.7 + petalIndex * 23.1) * 2 - 1;
  const pJitter3 = hash1(seed * 17.9 + petalIndex * 7.1) * 2 - 1;

  const angle = petalIndex * GOLDEN_ANGLE + seed * 1.3 + pJitter1 * 0.085;

  // Inner petals coil tightly into a raised velvet spiral; outer guard petals cup gracefully without splaying flat
  const openCurve = Math.pow(petalT, 1.08);
  const openTilt =
    0.06 + openCurve * 1.02 * (0.34 + 0.66 * bloom) + pJitter2 * 0.045 * bloom;
  const budTilt = -0.18 + Math.pow(petalT, 1.35) * 0.34 + pJitter2 * 0.02;
  const tilt = THREE.MathUtils.lerp(budTilt, openTilt, bloom);

  // Compact natural proportions so neighboring roses nestle cleanly in a circular bouquet
  const baseWidth =
    THREE.MathUtils.lerp(0.15, 0.49, Math.pow(petalT, 0.76)) * (0.94 + pJitter3 * 0.08);
  const petalLength =
    THREE.MathUtils.lerp(0.42, 0.88, Math.pow(petalT, 0.68)) * (0.95 + pJitter2 * 0.07);

  // Broad rounded-heart rose petal silhouette with pinched velvet base
  const widthProfile =
    Math.pow(Math.sin(Math.min(1, v * 0.96) * Math.PI * 0.89), 0.66) *
    (0.28 + 0.82 * Math.pow(v, 0.42));

  // Delicate cleft dip at the very top center lip of outer petals
  const cleft =
    petalT > 0.4 ? 0.042 * Math.exp(-u * u * 20) * Math.pow(v, 3.1) * bloom : 0;

  const px = u * baseWidth * widthProfile;
  const pyLocal = petalLength * (v - cleft);

  // Deeper sculptural cup curvature gives crisp shadowed folds between layered rose whorls
  const cupStrength = THREE.MathUtils.lerp(0.19, 0.28, 1.0 - petalT * 0.38);
  const cupZ = cupStrength * u * u * (0.38 + 0.62 * Math.sin(v * Math.PI * 0.78));

  // High-centered spiral pinch inside, classic reflexed velvet roll on mature outer lip
  const innerCurve =
    -0.25 * (1.0 - bloom * 0.65) * Math.pow(v, 2.0) * (1.0 - petalT * 0.45);
  const lipRoll =
    Math.pow(Math.max(0, (v - 0.56) / 0.44), 2.0) *
    (0.05 + 0.32 * bloom * Math.pow(petalT, 0.82));

  // Crisp pointed reflexed corners characteristic of real hybrid tea roses
  const cornerFlare =
    Math.pow(Math.abs(u), 2.1) *
    Math.pow(v, 2.3) *
    (0.04 + 0.14 * bloom * petalT);

  // Subtle organic ruffled edge wave
  const ruffleAmp = (0.008 + 0.024 * bloom * petalT) * Math.pow(v, 1.85);
  const ruffle =
    ruffleAmp *
    Math.sin(u * 4.2 + petalIndex * 2.17 + seed) *
    Math.cos(v * 2.5 + petalIndex);

  // Tight concentric spiral spacing for an authentic layered rose heart
  const radialBase =
    THREE.MathUtils.lerp(0.03, 0.14, petalT) * (1.0 - bloom * 0.2) +
    bloom * THREE.MathUtils.lerp(0.015, 0.21, Math.pow(petalT, 1.15));

  // Local radial-forward coordinate (away from rose center = +Z)
  const zLocal = radialBase - cupZ + innerCurve + lipRoll + cornerFlare + ruffle + surfaceOffset;
  const yLocal = pyLocal - Math.pow(petalT, 1.65) * 0.14 * bloom;

  // Pitch petal outward around its base hinge
  const cosT = Math.cos(tilt);
  const sinT = Math.sin(tilt);
  const yRot = yLocal * cosT - zLocal * sinT;
  const zRot = yLocal * sinT + zLocal * cosT;

  // Keep inner heart slightly raised above outer guard petals for an iconic high-centered rose dome
  const yFinal = yRot + (1.0 - petalT) * 0.12 * (1.0 - bloom * 0.25) - 0.08;

  // Rotate around rose Y-axis by jittered golden angle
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
const _duPt = new THREE.Vector3();
const _dvPt = new THREE.Vector3();
const _edgeU = new THREE.Vector3();
const _edgeV = new THREE.Vector3();
const _nClosed = new THREE.Vector3();
const _nOpen = new THREE.Vector3();
const _cInner = new THREE.Color();
const _cMid = new THREE.Color();
const _cOuter = new THREE.Color();
const _cRim = new THREE.Color();
const _cVelvet = new THREE.Color();
const _tmpCol = new THREE.Color();

/** Compute smooth analytic-style vertex normal on a parametric flower petal surface */
function evaluatePetalNormal(
  out: THREE.Vector3,
  center: THREE.Vector3,
  u: number,
  v: number,
  petalIndex: number,
  petalCount: number,
  bloom: number,
  seed: number,
  flowerStyle: FlowerStyleId,
): void {
  const eps = 0.02;
  const u2 = Math.min(1, u + eps);
  const u1 = Math.max(-1, u - eps);
  const v2 = Math.min(1, v + eps);
  const v1 = Math.max(0, v - eps);

  evaluatePetalPoint(_duPt, u2, v, petalIndex, petalCount, bloom, seed, flowerStyle, 0);
  evaluatePetalPoint(_edgeU, u1, v, petalIndex, petalCount, bloom, seed, flowerStyle, 0);
  _duPt.sub(_edgeU);

  evaluatePetalPoint(_dvPt, u, v2, petalIndex, petalCount, bloom, seed, flowerStyle, 0);
  evaluatePetalPoint(_edgeV, u, v1, petalIndex, petalCount, bloom, seed, flowerStyle, 0);
  _dvPt.sub(_edgeV);

  out.crossVectors(_duPt, _dvPt);
  if (out.lengthSq() < 1e-8) {
    out.copy(center).normalize();
    if (out.lengthSq() < 1e-6) out.set(0, 1, 0);
  } else {
    out.normalize();
  }
}

export interface BuiltRose {
  group: THREE.Group;
  placement: RosePlacement;
  occluderMat: THREE.MeshPhysicalMaterial;
  stippleMat: THREE.ShaderMaterial;
  rimGlowMat: THREE.ShaderMaterial;
  stemMat: THREE.ShaderMaterial;
  setTextEnabled: (enabled: boolean) => void;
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

const PETAL_MORPH_GLSL_COMMON = /* glsl */ `
  attribute vec3 aPosOpen;
  attribute vec3 aNormOpen;
  attribute float aPetalT;
  attribute float aV;
  attribute vec2 aPetalUv;
  uniform float uBloom;
  uniform float uTime;
  uniform float uSeed;
  uniform float uFlowerAnim;
  uniform vec3 uWindVec;
  varying float vPetalT;
  varying float vPetalV;
  varying vec2 vPetalUv;
`;

const PETAL_MORPH_GLSL_CALC = /* glsl */ `
  float delay = (1.0 - aPetalT) * 0.18;
  float waveSpeed = 1.48;
  float flutterScale = 1.0;
  if (uFlowerAnim > 0.5 && uFlowerAnim < 1.5) {
    delay = aPetalT * 0.2;
    waveSpeed = 0.96;
    flutterScale = 0.85;
  } else if (uFlowerAnim > 1.5 && uFlowerAnim < 2.5) {
    delay = (1.0 - aPetalT) * 0.08;
    waveSpeed = 1.15;
    flutterScale = 0.92;
  } else if (uFlowerAnim > 2.5 && uFlowerAnim < 3.5) {
    delay = (1.0 - aPetalT) * 0.12;
    waveSpeed = 1.65;
    flutterScale = 1.24;
  } else if (uFlowerAnim > 3.5) {
    delay = aPetalT * 0.14;
    waveSpeed = 2.05;
    flutterScale = 1.38;
  }
  float localBloom = clamp((uBloom - delay) / max(0.72, 1.0 - delay), 0.0, 1.0);
  localBloom = localBloom * localBloom * (3.0 - 2.0 * localBloom);
`;

const PETAL_VERTEX_DISPLACE_GLSL = /* glsl */ `
  vec3 morphedPos = mix(transformed, aPosOpen, localBloom);
  float tipFlex = aV * aV;

  if (uFlowerAnim > 0.5 && uFlowerAnim < 1.5) {
    float breath = sin(uTime * 0.95 - aPetalT * 2.6 + uSeed) * 0.036 * tipFlex;
    morphedPos.y += breath;
  } else if (uFlowerAnim > 2.5 && uFlowerAnim < 3.5) {
    float spring = sin(uTime * 1.9 + aPetalT * 3.8 + uSeed * 1.4) * 0.032 * tipFlex;
    morphedPos.xz *= 1.0 + spring * 0.85;
  } else if (uFlowerAnim > 3.5) {
    float flutter = sin(uTime * 3.1 + morphedPos.x * 3.0 + aPetalT * 6.0 + uSeed) * 0.022 * tipFlex;
    morphedPos.y += flutter;
  }

  float gustWave = sin(uTime * waveSpeed + uSeed * 2.1 + aPetalT * 4.2 + morphedPos.x * 1.5);
  float crossWave = cos(uTime * (waveSpeed * 0.74) + uSeed * 1.3 + morphedPos.y * 1.7 - morphedPos.z * 1.4);
  float windAmp = (0.018 + 0.058 * uWindVec.z) * flutterScale;
  morphedPos.x += (gustWave * windAmp + uWindVec.x * 0.13 * flutterScale) * tipFlex;
  morphedPos.z += (crossWave * windAmp * 0.78 + uWindVec.y * 0.11 * flutterScale) * tipFlex;
  morphedPos.y += (sin(uTime * 1.85 + aPetalT * 5.0 + uSeed) * 0.01 * (0.4 + uWindVec.z) * flutterScale
    - 0.022 * (abs(uWindVec.x) + abs(uWindVec.y))) * tipFlex;

  transformed = morphedPos;
  vPetalT = aPetalT;
  vPetalV = aV;
  vPetalUv = aPetalUv;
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
  uniform float uFlowerAnim;
  uniform vec3 uWindVec; // x = lateral lag, y = depth lag, z = gust strength [0..1]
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
    float delay = (1.0 - aPetalT) * 0.18;
    float waveSpeed = 1.48;
    float flutterScale = 1.0;
    if (uFlowerAnim > 0.5 && uFlowerAnim < 1.5) {
      delay = aPetalT * 0.2;
      waveSpeed = 0.96;
      flutterScale = 0.85;
    } else if (uFlowerAnim > 1.5 && uFlowerAnim < 2.5) {
      delay = (1.0 - aPetalT) * 0.08;
      waveSpeed = 1.15;
      flutterScale = 0.92;
    } else if (uFlowerAnim > 2.5 && uFlowerAnim < 3.5) {
      delay = (1.0 - aPetalT) * 0.12;
      waveSpeed = 1.65;
      flutterScale = 1.24;
    } else if (uFlowerAnim > 3.5) {
      delay = aPetalT * 0.14;
      waveSpeed = 2.05;
      flutterScale = 1.38;
    }

    float localBloom = clamp((uBloom - delay) / max(0.72, 1.0 - delay), 0.0, 1.0);
    localBloom = localBloom * localBloom * (3.0 - 2.0 * localBloom);

    vec3 pos = mix(position, aPosOpen, localBloom);
    float tipFlex = aV * aV;

    // Distinct organic petal motion per flower species (matches OCCLUDER_VERT identically)
    if (uFlowerAnim > 0.5 && uFlowerAnim < 1.5) {
      float breath = sin(uTime * 0.95 - aPetalT * 2.6 + uRoseSeed) * 0.036 * tipFlex;
      pos.y += breath;
    } else if (uFlowerAnim > 2.5 && uFlowerAnim < 3.5) {
      float spring = sin(uTime * 1.9 + aPetalT * 3.8 + uRoseSeed * 1.4) * 0.032 * tipFlex;
      pos.xz *= 1.0 + spring * 0.85;
    } else if (uFlowerAnim > 3.5) {
      float flutter = sin(uTime * 3.1 + pos.x * 3.0 + aPetalT * 6.0 + uRoseSeed) * 0.022 * tipFlex;
      pos.y += flutter;
    }

    float gustWave = sin(uTime * waveSpeed + uRoseSeed * 2.1 + aPetalT * 4.2 + pos.x * 1.5);
    float crossWave = cos(uTime * (waveSpeed * 0.74) + uRoseSeed * 1.3 + pos.y * 1.7 - pos.z * 1.4);
    float windAmp = (0.018 + 0.058 * uWindVec.z) * flutterScale;
    pos.x += (gustWave * windAmp + uWindVec.x * 0.13 * flutterScale) * tipFlex;
    pos.z += (crossWave * windAmp * 0.78 + uWindVec.y * 0.11 * flutterScale) * tipFlex;
    pos.y += (sin(uTime * 1.85 + aPetalT * 5.0 + uRoseSeed) * 0.01 * (0.4 + uWindVec.z) * flutterScale
      - 0.022 * (abs(uWindVec.x) + abs(uWindVec.y))) * tipFlex;

    vec4 mvPos = modelViewMatrix * vec4(pos, 1.0);
    float twinkle = 0.78 + 0.22 * sin(uTime * 3.6 + aSeed * 37.0);
    float distScale = 230.0 / max(1.0, -mvPos.z);

    float maxPointPx = 11.5 * max(1.0, uPixelRatio);
    gl_PointSize = clamp(aSize * distScale * uPixelRatio * twinkle, 1.15, maxPointPx);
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
  uniform vec3 uWindVec;

  varying vec3 vColor;
  varying float vAlpha;

  void main() {
    float vis = smoothstep(aGrowth - 0.08, aGrowth + 0.04, uAppear);
    vec3 pos = position;
    float heightFlex = smoothstep(-2.0, 2.2, pos.y);
    float swayWave = sin(uTime * 1.2 + pos.y * 0.9 + aSeed * 1.8) * (0.016 + 0.032 * uWindVec.z);
    pos.x += (swayWave + uWindVec.x * 0.085) * heightFlex;
    pos.z += (cos(uTime * 0.95 + pos.x * 0.7 + aSeed) * (0.01 + 0.022 * uWindVec.z) + uWindVec.y * 0.07) * heightFlex;

    vec4 mvPos = modelViewMatrix * vec4(pos, 1.0);
    float twinkle = 0.85 + 0.15 * sin(uTime * 2.8 + aSeed * 25.0);
    float distScale = 220.0 / max(1.0, -mvPos.z);

    float maxPointPx = 9.0 * max(1.0, uPixelRatio);
    gl_PointSize = clamp(aSize * distScale * uPixelRatio * twinkle * vis, 0.0, maxPointPx);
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


function evaluateLeafBladePoint(
  out: THREE.Vector3,
  u: number,
  v: number,
  leafLen: number,
  leafWidth: number,
  flowerStyle: FlowerStyleId,
): void {
  let wShape = 0;
  let archDrop = 0;
  let rise = 0;
  let fwd = 0;
  let cup = 0;

  if (flowerStyle === 'lotus') {
    // Broad cupped circular-ovate water lily pad style leaf
    wShape = Math.pow(Math.sin(Math.min(1, v) * Math.PI), 0.52) * 1.38;
    rise = v * leafLen * 0.28;
    archDrop = Math.pow(v, 1.8) * 0.16 * leafLen;
    fwd = v * leafLen * 0.92;
    cup = u * u * 0.12 * leafLen * Math.sin(v * Math.PI);
  } else if (flowerStyle === 'tulip') {
    // Long sleek upward-sweeping sword leaf cupping along the stem
    wShape = Math.pow(Math.sin(Math.min(1, v * 0.96) * Math.PI), 0.65) * (0.95 - v * 0.22);
    rise = v * leafLen * 0.95;
    archDrop = Math.pow(v, 2.3) * 0.34 * leafLen;
    fwd = v * leafLen * 0.42 + Math.pow(v, 2.0) * 0.28 * leafLen;
    cup = u * u * 0.14 * leafLen * (1.0 - v * 0.4);
  } else if (flowerStyle === 'lily') {
    // Slender glossy arching lanceolate lily blade
    wShape = Math.pow(Math.sin(Math.min(1, v) * Math.PI), 0.78) * 0.78;
    rise = v * leafLen * 0.56;
    archDrop = Math.pow(v, 1.9) * 0.52 * leafLen;
    fwd = v * leafLen * 0.94;
    cup = Math.abs(u) * 0.05 * leafLen;
  } else if (flowerStyle === 'sakura') {
    // Finely-toothed broad delicate oval cherry blossom leaf
    const serration = 1.0 + 0.09 * Math.sin(v * Math.PI * 14.0);
    wShape = Math.sin(v * Math.PI) * 1.08 * serration;
    rise = v * leafLen * 0.42;
    archDrop = Math.pow(v, 2.0) * 0.26 * leafLen;
    fwd = v * leafLen * 0.88;
    cup = Math.abs(u) * 0.065 * leafLen;
  } else if (flowerStyle === 'peony' || flowerStyle === 'camellia') {
    // Glossy broad elliptical foliage cradling the lush rounded bloom
    wShape = Math.pow(Math.sin(Math.min(1, v) * Math.PI), 0.62) * 1.12;
    rise = v * leafLen * 0.44;
    archDrop = Math.pow(v, 1.95) * 0.28 * leafLen;
    fwd = v * leafLen * 0.9;
    cup = u * u * 0.09 * leafLen;
  } else if (flowerStyle === 'carnation') {
    // Slender silvery-arched grass-like carnation blade
    wShape = Math.pow(Math.sin(Math.min(1, v) * Math.PI), 0.88) * 0.56;
    rise = v * leafLen * 0.62;
    archDrop = Math.pow(v, 2.0) * 0.46 * leafLen;
    fwd = v * leafLen * 0.92;
    cup = Math.abs(u) * 0.075 * leafLen;
  } else if (flowerStyle === 'hibiscus') {
    // Broad glossy serrated tropical hibiscus leaf
    const serration = 1.0 + 0.1 * Math.sin(v * Math.PI * 10.0);
    wShape = Math.pow(Math.sin(Math.min(1, v * 0.96) * Math.PI), 0.65) * 1.18 * serration;
    rise = v * leafLen * 0.38;
    archDrop = Math.pow(v, 1.9) * 0.24 * leafLen;
    fwd = v * leafLen * 0.92;
    cup = Math.abs(u) * 0.06 * leafLen;
  } else {
    // Classic serrated rose leaflet with crisp pointed tip and subtle fold
    const serration = 1.0 + 0.12 * Math.sin(v * Math.PI * 12.0);
    wShape = Math.sin(Math.min(1, v * 0.98) * Math.PI) * serration * (1.0 - v * 0.12);
    rise = v * leafLen * 0.48;
    archDrop = Math.pow(v, 2.05) * 0.32 * leafLen;
    fwd = v * leafLen * 0.9;
    cup = Math.abs(u) * 0.068 * leafLen;
  }

  out.set(u * leafWidth * wShape, rise - archDrop + cup, fwd);
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = THREE.MathUtils.clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

/** Build a single composite 3D PBR + stippled particle flower (Rose, Lotus, Tulip, Lily, or Sakura) + stem + leaves */
export function buildRose(
  placement: RosePlacement,
  palette: BouquetPalette,
  pixelRatio: number,
  petalTextTexture: THREE.Texture,
  pbrTextures: BotanicalPbrTextures,
  flowerStyle: FlowerStyleId = 'rose',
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

  const animCode = flowerAnimCode(flowerStyle);
  const petalCount =
    flowerStyle === 'lotus'
      ? placement.isHero
        ? 24
        : 18
      : flowerStyle === 'tulip'
        ? placement.isHero
          ? 10
          : 8
        : flowerStyle === 'lily'
          ? placement.isHero
            ? 10
            : 6
          : flowerStyle === 'sakura'
            ? placement.isHero
              ? 15
              : 10
            : flowerStyle === 'peony'
              ? placement.isHero
                ? 34
                : 24
              : flowerStyle === 'camellia'
                ? placement.isHero
                  ? 30
                  : 22
                : flowerStyle === 'carnation'
                  ? placement.isHero
                    ? 28
                    : 20
                  : flowerStyle === 'hibiscus'
                    ? 5
                    : placement.petalCount;
  const maxOpen = placement.maxOpenness;
  const seed = placement.seed;

  // ------------------------------------------------------------------
  // 1. Procedural PBR Velvet + Dewy Clearcoat + Emissive Woven Poetry Petals
  // ------------------------------------------------------------------
  const uSegs = placement.isHero ? 16 : 12;
  const vSegs = placement.isHero ? 13 : 10;

  const occClosed: number[] = [];
  const occOpen: number[] = [];
  const occNormClosed: number[] = [];
  const occNormOpen: number[] = [];
  const occBaseUv: number[] = [];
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
        evaluatePetalPoint(_pClosed, u, v, p, petalCount, 0.0, seed, flowerStyle, 0.0);
        evaluatePetalPoint(_pOpen, u, v, p, petalCount, maxOpen, seed, flowerStyle, 0.0);
        evaluatePetalNormal(_nClosed, _pClosed, u, v, p, petalCount, 0.0, seed, flowerStyle);
        evaluatePetalNormal(_nOpen, _pOpen, u, v, p, petalCount, maxOpen, seed, flowerStyle);

        occClosed.push(_pClosed.x, _pClosed.y, _pClosed.z);
        occOpen.push(_pOpen.x, _pOpen.y, _pOpen.z);
        occNormClosed.push(_nClosed.x, _nClosed.y, _nClosed.z);
        occNormOpen.push(_nOpen.x, _nOpen.y, _nOpen.z);
        occBaseUv.push(uNorm, v);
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
  occGeo.setAttribute('normal', new THREE.Float32BufferAttribute(occNormClosed, 3));
  occGeo.setAttribute('uv', new THREE.Float32BufferAttribute(occBaseUv, 2));
  occGeo.setAttribute('aPosOpen', new THREE.Float32BufferAttribute(occOpen, 3));
  occGeo.setAttribute('aNormOpen', new THREE.Float32BufferAttribute(occNormOpen, 3));
  occGeo.setAttribute('aPetalT', new THREE.Float32BufferAttribute(occPetalT, 1));
  occGeo.setAttribute('aV', new THREE.Float32BufferAttribute(occV, 1));
  occGeo.setAttribute('aPetalUv', new THREE.Float32BufferAttribute(occUv, 2));
  occGeo.setIndex(occIndices);

  const petalUniforms = {
    uBloom: { value: 0 },
    uTime: { value: 0 },
    uSeed: { value: seed },
    uFlowerAnim: { value: animCode },
    uWindVec: { value: new THREE.Vector3(0, 0, 0) },
    uVelvetColor: { value: _cVelvet.clone() },
    uInnerColor: { value: _cInner.clone() },
    uMidColor: { value: _cMid.clone() },
    uOuterColor: { value: _cOuter.clone() },
    uRimColor: { value: _cRim.clone() },
    uTextMap: { value: petalTextTexture },
    uTextRevealOn: { value: 1.0 },
  };

  const occluderMat = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    roughness: 1.0,
    roughnessMap: pbrTextures.petalRoughnessMap,
    metalness: 0.0,
    sheen: 0.52,
    sheenRoughness: 0.56,
    sheenColor: _cOuter.clone(),
    clearcoat: 0.09,
    clearcoatRoughness: 0.42,
    normalMap: pbrTextures.petalNormalMap,
    normalScale: new THREE.Vector2(1.2, 1.2),
    emissive: _cOuter.clone(),
    emissiveMap: pbrTextures.petalEmissiveMap,
    emissiveIntensity: 0.12,
    side: THREE.DoubleSide,
    depthWrite: true,
    depthTest: true,
    transparent: false,
    polygonOffset: true,
    polygonOffsetFactor: 1,
    polygonOffsetUnits: 1,
  });

  occluderMat.customProgramCacheKey = () => 'rose-petal-pbr-v1';
  occluderMat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, petalUniforms);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\n${PETAL_MORPH_GLSL_COMMON}`)
      .replace(
        '#include <beginnormal_vertex>',
        `#include <beginnormal_vertex>\n${PETAL_MORPH_GLSL_CALC}\nobjectNormal = normalize(mix(objectNormal, aNormOpen, localBloom));`,
      )
      .replace('#include <begin_vertex>', `#include <begin_vertex>\n${PETAL_VERTEX_DISPLACE_GLSL}`);

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform vec3 uVelvetColor;
        uniform vec3 uInnerColor;
        uniform vec3 uMidColor;
        uniform vec3 uOuterColor;
        uniform vec3 uRimColor;
        uniform sampler2D uTextMap;
        uniform float uTextRevealOn;
        varying float vPetalT;
        varying float vPetalV;
        varying vec2 vPetalUv;`,
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        float petalShade = pow(smoothstep(0.0, 0.95, vPetalV) * (0.28 + 0.72 * vPetalT), 1.32);
        vec3 basePetal = mix(uVelvetColor * 0.65, uInnerColor, smoothstep(0.06, 0.5, vPetalV));
        basePetal = mix(basePetal, uMidColor, smoothstep(0.36, 0.8, vPetalV) * (0.48 + 0.52 * vPetalT));
        basePetal = mix(basePetal, uOuterColor, smoothstep(0.72, 0.98, vPetalV) * 0.88);
        basePetal = mix(uVelvetColor * 0.26, basePetal, 0.18 + 0.82 * petalShade);
        diffuseColor.rgb = basePetal;`,
      )
      .replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
        vec2 poetryUv = vPetalUv;
        if (!gl_FrontFacing) {
          poetryUv.x = 1.0 - poetryUv.x;
        }
        float vDist = length(vViewPosition);
        float zoomReveal = smoothstep(7.2, 2.5, vDist);
        float farHint = 0.05 + 0.95 * zoomReveal;
        float textMask = texture2D(uTextMap, poetryUv).r * uTextRevealOn;
        vec3 textGrad = mix(uInnerColor * 1.15, uMidColor * 1.22, smoothstep(0.1, 0.58, vPetalV));
        textGrad = mix(textGrad, uOuterColor * 1.26, smoothstep(0.54, 0.94, vPetalV));
        textGrad = mix(textGrad, uRimColor * 1.25, smoothstep(0.75, 1.0, vPetalV) * 0.72);
        float poetryBoost = mix(0.28, 1.26, zoomReveal);
        float rimLipEm = smoothstep(0.86, 1.0, vPetalV) * 0.14;
        totalEmissiveRadiance = totalEmissiveRadiance * (0.2 + 0.8 * vPetalT)
          + uRimColor * rimLipEm
          + textGrad * textMask * farHint * poetryBoost;`,
      );
  };

  // Matching depth material so soft PCF shadows follow every blooming/swaying petal in real time
  const petalDepthMat = new THREE.MeshDepthMaterial({
    depthPacking: THREE.RGBADepthPacking,
    side: THREE.DoubleSide,
  });
  petalDepthMat.customProgramCacheKey = () => 'rose-petal-depth-v1';
  petalDepthMat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, petalUniforms);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\n${PETAL_MORPH_GLSL_COMMON}`)
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>\n${PETAL_MORPH_GLSL_CALC}\n${PETAL_VERTEX_DISPLACE_GLSL}`,
      );
  };

  const occMesh = new THREE.Mesh(occGeo, occluderMat);
  occMesh.customDepthMaterial = petalDepthMat;
  occMesh.castShadow = true;
  occMesh.receiveShadow = true;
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

  const densityBoost =
    flowerStyle === 'tulip' || flowerStyle === 'hibiscus'
      ? 1.55
      : flowerStyle === 'lily'
        ? 1.45
        : flowerStyle === 'sakura'
          ? 1.25
          : 1.0;
  const bodyDotsPerPetal = Math.round((placement.isHero ? 260 : 120) * densityBoost);
  const rimDotsPerPetal = Math.round((placement.isHero ? 88 : 44) * Math.min(1.25, densityBoost));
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
      evaluatePetalPoint(_pClosed, u, v, p, petalCount, 0.0, seed, flowerStyle, sideOffset);
      evaluatePetalPoint(_pOpen, u, v, p, petalCount, maxOpen, seed, flowerStyle, sideOffset);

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
      evaluatePetalPoint(_pClosed, u, v, p, petalCount, 0.0, seed, flowerStyle, rimOffset);
      evaluatePetalPoint(_pOpen, u, v, p, petalCount, maxOpen, seed, flowerStyle, rimOffset);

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
      uFlowerAnim: { value: animCode },
      uWindVec: { value: new THREE.Vector3(0, 0, 0) },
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
      uFlowerAnim: { value: animCode },
      uWindVec: { value: new THREE.Vector3(0, 0, 0) },
      uVelvetColor: { value: _cVelvet.clone() },
      uInnerColor: { value: _cInner.clone() },
      uMidColor: { value: _cMid.clone() },
      uOuterColor: { value: _cOuter.clone() },
      uRimColor: { value: _cRim.clone() },
      uTextRevealOn: { value: 1.0 },
      uOpacity: { value: 0.2 },
    },
    transparent: true,
    depthTest: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });

  const rimPoints = new THREE.Points(rimGeo, rimGlowMat);
  rimPoints.renderOrder = 3;
  headGroup.add(rimPoints);

  // Position & orient flower head inside group
  headGroup.position.set(...placement.position);
  headGroup.rotation.set(...placement.rotation);
  headGroup.scale.setScalar(placement.scale);

  // Delicate luminous golden stamen crown for Lotus, Lily, Sakura, Peony, Camellia, and Hibiscus blossoms
  let stamenGeo: THREE.BufferGeometry | null = null;
  let stamenMat: THREE.ShaderMaterial | null = null;
  if (
    flowerStyle === 'lotus' ||
    flowerStyle === 'lily' ||
    flowerStyle === 'sakura' ||
    flowerStyle === 'peony' ||
    flowerStyle === 'camellia' ||
    flowerStyle === 'hibiscus'
  ) {
    const stPos: number[] = [];
    const stGrowth: number[] = [];
    const stSize: number[] = [];
    const stSeed: number[] = [];
    const stShade: number[] = [];
    const stCol: number[] = [];
    const goldMid = new THREE.Color(palette.ribbon.gold);
    const goldHi = new THREE.Color(palette.ribbon.highlight);

    if (flowerStyle === 'lotus' || flowerStyle === 'peony' || flowerStyle === 'camellia') {
      const count = placement.isHero
        ? flowerStyle === 'lotus'
          ? 140
          : 82
        : flowerStyle === 'lotus'
          ? 88
          : 54;
      for (let i = 0; i < count; i++) {
        const a = (i / count) * Math.PI * 2 + hash1(seed + i) * 0.35;
        const spread = flowerStyle === 'peony' ? 0.12 : flowerStyle === 'camellia' ? 0.095 : 0.135;
        const r = 0.04 + hash1(seed + i * 3.1) * spread;
        const h =
          (flowerStyle === 'lotus' ? 0.11 : 0.14) +
          Math.cos(r * 6.4) * 0.055 +
          hash1(seed + i * 7.2) * 0.09;
        stPos.push(Math.cos(a) * r, h, Math.sin(a) * r);
        stGrowth.push(0.25 + hash1(i * 1.9) * 0.35);
        stSize.push(0.044 + hash1(i * 4.3) * 0.032);
        stSeed.push(hash1(i * 9.1));
        const sh = 0.72 + hash1(i * 2.7) * 0.28;
        stShade.push(sh);
        _tmpCol.copy(goldMid).lerp(goldHi, sh * 0.8);
        stCol.push(_tmpCol.r, _tmpCol.g, _tmpCol.b);
      }
    } else if (flowerStyle === 'hibiscus') {
      // Iconic projecting central golden stamen column tipped with clustered anthers
      const coreSegs = 20;
      for (let k = 0; k < coreSegs; k++) {
        const t = k / (coreSegs - 1);
        const h = 0.04 + t * 0.72;
        const rad = THREE.MathUtils.lerp(0.036, 0.018, t);
        const ring = k >= coreSegs - 3 ? 5 : 3;
        for (let r = 0; r < ring; r++) {
          const a = (r / ring) * Math.PI * 2 + t * 4.2 + seed;
          stPos.push(Math.cos(a) * rad, h, Math.sin(a) * rad);
          stGrowth.push(t * 0.48);
          stSize.push(k >= coreSegs - 2 ? 0.078 : 0.042);
          stSeed.push(hash1(k * 7 + r));
          const sh = k >= coreSegs - 2 ? 1.0 : 0.55 + t * 0.35;
          stShade.push(sh);
          _tmpCol.copy(goldMid).lerp(goldHi, sh * 0.9);
          stCol.push(_tmpCol.r, _tmpCol.g, _tmpCol.b);
        }
      }
      // Pollen anthers clustered around the upper third of the column
      const anthers = placement.isHero ? 36 : 24;
      for (let i = 0; i < anthers; i++) {
        const t = 0.56 + hash1(seed + i * 2.3) * 0.4;
        const a = hash1(seed + i * 7.7) * Math.PI * 2;
        const r = 0.05 + hash1(seed + i * 4.1) * 0.065;
        const h = 0.04 + t * 0.72;
        stPos.push(Math.cos(a) * r, h, Math.sin(a) * r);
        stGrowth.push(0.32 + t * 0.32);
        stSize.push(0.056 + hash1(i * 5.9) * 0.025);
        stSeed.push(hash1(i * 11.3));
        stShade.push(0.95);
        _tmpCol.copy(goldMid).lerp(goldHi, 0.92);
        stCol.push(_tmpCol.r, _tmpCol.g, _tmpCol.b);
      }
    } else if (flowerStyle === 'lily') {
      const stalks = placement.isHero ? 7 : 6;
      for (let s = 0; s < stalks; s++) {
        const a = (s / stalks) * Math.PI * 2 + seed * 0.5;
        const segs = 14;
        for (let k = 0; k < segs; k++) {
          const t = k / (segs - 1);
          const r = 0.03 + Math.pow(t, 1.35) * 0.26;
          const h = 0.05 + t * 0.62 - Math.pow(t, 3.0) * 0.14;
          const isAnther = k >= segs - 2;
          stPos.push(Math.cos(a) * r, h, Math.sin(a) * r);
          stGrowth.push(t * 0.55);
          stSize.push(isAnther ? 0.094 : 0.036);
          stSeed.push(hash1(s * 17 + k));
          const sh = isAnther ? 1.0 : 0.45 + t * 0.4;
          stShade.push(sh);
          _tmpCol.copy(goldMid).lerp(goldHi, isAnther ? 0.95 : t * 0.55);
          stCol.push(_tmpCol.r, _tmpCol.g, _tmpCol.b);
        }
      }
    } else {
      // Sakura dainty glowing center filaments
      const filaments = placement.isHero ? 26 : 18;
      for (let f = 0; f < filaments; f++) {
        const a = (f / filaments) * Math.PI * 2 + hash1(seed + f) * 0.25;
        const tilt = 0.3 + hash1(f * 3.7) * 0.38;
        for (let k = 0; k < 5; k++) {
          const t = k / 4;
          const r = 0.025 + t * Math.sin(tilt) * 0.24;
          const h = 0.04 + t * Math.cos(tilt) * 0.24;
          const isTip = k === 4;
          stPos.push(Math.cos(a) * r, h, Math.sin(a) * r);
          stGrowth.push(0.18 + t * 0.35);
          stSize.push(isTip ? 0.072 : 0.029);
          stSeed.push(hash1(f * 13 + k));
          const sh = isTip ? 1.0 : 0.55;
          stShade.push(sh);
          _tmpCol.copy(goldMid).lerp(goldHi, isTip ? 0.92 : 0.38);
          stCol.push(_tmpCol.r, _tmpCol.g, _tmpCol.b);
        }
      }
    }

    stamenGeo = new THREE.BufferGeometry();
    stamenGeo.setAttribute('position', new THREE.Float32BufferAttribute(stPos, 3));
    stamenGeo.setAttribute('aGrowth', new THREE.Float32BufferAttribute(stGrowth, 1));
    stamenGeo.setAttribute('aSize', new THREE.Float32BufferAttribute(stSize, 1));
    stamenGeo.setAttribute('aSeed', new THREE.Float32BufferAttribute(stSeed, 1));
    stamenGeo.setAttribute('aShade', new THREE.Float32BufferAttribute(stShade, 1));
    stamenGeo.setAttribute('aBaseColor', new THREE.Float32BufferAttribute(stCol, 3));

    stamenMat = new THREE.ShaderMaterial({
      vertexShader: STEM_VERT,
      fragmentShader: STEM_FRAG,
      uniforms: {
        uAppear: { value: placement.isHero ? 1 : 0 },
        uTime: { value: 0 },
        uPixelRatio: { value: pixelRatio },
        uWindVec: { value: new THREE.Vector3(0, 0, 0) },
        uOpacity: { value: 1 },
      },
      transparent: true,
      depthTest: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });

    const stamenPts = new THREE.Points(stamenGeo, stamenMat);
    stamenPts.renderOrder = 4;
    headGroup.add(stamenPts);
  }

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

  // Stem curve runs from rose head base -> circular gathered waist (z = -0.45) -> circular flared bottom tip
  const bouquetCenterZ = -0.45;
  const dxStem = placement.position[0];
  const dzStem = placement.position[2] - bouquetCenterZ;
  const headBase = new THREE.Vector3(0, -0.14 * placement.scale, 0)
    .applyEuler(new THREE.Euler(...placement.rotation))
    .add(new THREE.Vector3(...placement.position));
  const waistPt = new THREE.Vector3(
    dxStem * 0.16,
    -2.02,
    bouquetCenterZ + dzStem * 0.16,
  );
  const midControl = new THREE.Vector3(
    (headBase.x + waistPt.x) * 0.5 + placement.stemControlOffset[0] * 0.35,
    (headBase.y + waistPt.y) * 0.5 + placement.stemControlOffset[1] * 0.2,
    (headBase.z + waistPt.z) * 0.5 + placement.stemControlOffset[2] * 0.35,
  );
  const bottomPt = new THREE.Vector3(
    dxStem * 0.42,
    placement.stemEndOffset[1],
    bouquetCenterZ + dzStem * 0.42,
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

  // Solid procedural PBR botanical stem tube + LatheGeometry calyx bulb + 3D sepals
  const stemSolidMat = new THREE.MeshStandardMaterial({
    color: stemMid.clone(),
    roughness: 1.0,
    roughnessMap: pbrTextures.leafRoughnessMap,
    metalness: 0.03,
    normalMap: pbrTextures.leafNormalMap,
    normalScale: new THREE.Vector2(0.75, 0.75),
    emissive: stemDark.clone(),
    emissiveIntensity: 0.1,
  });

  const stemTubeGeo = new THREE.TubeGeometry(curve, 24, placement.isHero ? 0.056 : 0.044, 8, false);
  // Subtle organic taper from sturdy flower neck toward slender bottom stem
  const tubePos = stemTubeGeo.getAttribute('position') as THREE.BufferAttribute;
  const centerPt = new THREE.Vector3();
  const radialVec = new THREE.Vector3();
  for (let vi = 0; vi < tubePos.count; vi++) {
    const ringIdx = Math.floor(vi / 9);
    const tCurve = Math.min(1, ringIdx / 24);
    curve.getPointAt(tCurve, centerPt);
    radialVec.fromBufferAttribute(tubePos, vi).sub(centerPt);
    const taper = THREE.MathUtils.lerp(1.12, 0.62, tCurve);
    tubePos.setXYZ(
      vi,
      centerPt.x + radialVec.x * taper,
      centerPt.y + radialVec.y * taper,
      centerPt.z + radialVec.z * taper,
    );
  }
  tubePos.needsUpdate = true;
  stemTubeGeo.computeVertexNormals();
  const stemTubeMesh = new THREE.Mesh(stemTubeGeo, stemSolidMat);
  stemTubeMesh.castShadow = true;
  stemTubeMesh.receiveShadow = true;
  stemTubeMesh.renderOrder = 0;
  group.add(stemTubeMesh);

  // Sculpted botanical receptacle calyx bulb sealing the flower base
  const calyxProfile = [
    new THREE.Vector2(0.038, -0.34),
    new THREE.Vector2(0.068, -0.26),
    new THREE.Vector2(0.165, -0.17),
    new THREE.Vector2(0.245, -0.09),
    new THREE.Vector2(0.21, -0.04),
  ];
  const calyxGeo = new THREE.LatheGeometry(calyxProfile, 14);
  calyxGeo.computeVertexNormals();
  const calyxMesh = new THREE.Mesh(calyxGeo, stemSolidMat);
  calyxMesh.castShadow = true;
  calyxMesh.receiveShadow = true;
  calyxMesh.renderOrder = 0;
  headGroup.add(calyxMesh);

  // 5 sculpted curved 3D solid sepal blades cupping beneath the outer petals
  const sepalSolidPos: number[] = [];
  const sepalSolidUv: number[] = [];
  const sepalSolidIdx: number[] = [];
  let sepCursor = 0;
  const _sepPt = new THREE.Vector3();
  const sepUSegs = 4;
  const sepVSegs = 6;
  for (let sep = 0; sep < 5; sep++) {
    for (let iv = 0; iv <= sepVSegs; iv++) {
      const v = iv / sepVSegs;
      for (let iu = 0; iu <= sepUSegs; iu++) {
        const uNorm = iu / sepUSegs;
        const u = uNorm * 2 - 1;
        evaluateSepalPoint(_sepPt, u, v, sep, maxOpen * 0.85, seed);
        sepalSolidPos.push(_sepPt.x, _sepPt.y, _sepPt.z);
        sepalSolidUv.push(uNorm, v);
      }
    }
    const row = sepUSegs + 1;
    for (let iv = 0; iv < sepVSegs; iv++) {
      for (let iu = 0; iu < sepUSegs; iu++) {
        const a = sepCursor + iv * row + iu;
        const b = a + 1;
        const c = a + row;
        const d = c + 1;
        sepalSolidIdx.push(a, b, d, a, d, c);
      }
    }
    sepCursor += (sepVSegs + 1) * row;
  }
  const sepalSolidGeo = new THREE.BufferGeometry();
  sepalSolidGeo.setAttribute('position', new THREE.Float32BufferAttribute(sepalSolidPos, 3));
  sepalSolidGeo.setAttribute('uv', new THREE.Float32BufferAttribute(sepalSolidUv, 2));
  sepalSolidGeo.setIndex(sepalSolidIdx);
  sepalSolidGeo.computeVertexNormals();
  const sepalSolidMat = stemSolidMat.clone();
  sepalSolidMat.side = THREE.DoubleSide;
  const sepalSolidMesh = new THREE.Mesh(sepalSolidGeo, sepalSolidMat);
  sepalSolidMesh.castShadow = true;
  sepalSolidMesh.receiveShadow = true;
  sepalSolidMesh.renderOrder = 1;
  headGroup.add(sepalSolidMesh);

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

  // Lush species-matched 3D botanical leaves + sparkling veins/edges radiating from stems & bouquet collar
  const leafPos: number[] = [];
  const leafUv: number[] = [];
  const leafGrowth: number[] = [];
  const leafSeedArr: number[] = [];
  const leafIndices: number[] = [];
  let leafVertCursor = 0;

  const _leafPt = new THREE.Vector3();
  const appendLeaf = (
    origin: THREE.Vector3,
    yaw: number,
    pitch: number,
    roll: number,
    leafLen: number,
    leafWidth: number,
    growth: number,
    leafSeed: number,
    dotDensityScale = 1.0,
  ) => {
    const eulerLeaf = new THREE.Euler(pitch, yaw, roll, 'YXZ');
    const uSeg = 6;
    const vSeg = 8;

    // 1. Solid velvet 3D botanical leaf mesh
    for (let iv = 0; iv <= vSeg; iv++) {
      const v = iv / vSeg;
      for (let iu = 0; iu <= uSeg; iu++) {
        const u = (iu / uSeg) * 2 - 1;
        evaluateLeafBladePoint(_leafPt, u, v, leafLen, leafWidth, flowerStyle);
        _leafPt.applyEuler(eulerLeaf).add(origin);
        leafPos.push(_leafPt.x, _leafPt.y, _leafPt.z);
        leafUv.push(u, v);
        leafGrowth.push(growth + v * 0.14);
        leafSeedArr.push(leafSeed);
      }
    }
    const row = uSeg + 1;
    for (let iv = 0; iv < vSeg; iv++) {
      for (let iu = 0; iu < uSeg; iu++) {
        const a = leafVertCursor + iv * row + iu;
        const b = a + 1;
        const c = a + row;
        const d = c + 1;
        leafIndices.push(a, b, d, a, d, c);
      }
    }
    leafVertCursor += (vSeg + 1) * row;

    // 2. Sparkling emerald edge beading, midrib & chevron vein stipples
    const leafDots = Math.round((placement.isHero ? 150 : 96) * dotDensityScale);
    for (let d = 0; d < leafDots; d++) {
      counter += 1;
      const isEdgeSample = d % 3 === 0;
      const isMidribSample = d % 5 === 0;
      const v = Math.pow(hash1(counter), 0.78);
      let u = hash1(counter + 12.6) * 2 - 1;
      if (isMidribSample) {
        u *= 0.08;
      } else if (isEdgeSample) {
        u = (hash1(counter + 4.1) < 0.5 ? -1 : 1) * (0.86 + hash1(counter + 8.3) * 0.14);
      }
      evaluateLeafBladePoint(_leafPt, u, v, leafLen, leafWidth, flowerStyle);
      _leafPt.applyEuler(eulerLeaf).add(origin);

      const isEdge = smoothstep(0.76, 1.0, Math.abs(u));
      const isVein = Math.exp(-Math.abs(u) * 16.0);
      const chevron =
        Math.pow(Math.max(0, Math.sin((v - Math.abs(u) * 0.52) * 34.0)), 5.0) * 0.5;
      const hi = Math.max(isEdge * 0.9, isVein * 0.78, chevron);

      stemPos.push(_leafPt.x, _leafPt.y, _leafPt.z);
      stemGrowth.push(placement.isHero ? 0.0 : growth + v * 0.18);
      stemSize.push(0.042 + hi * 0.032 + hash1(counter + 21) * 0.02);
      stemSeed.push(hash1(counter + 31));
      stemShade.push(0.42 + 0.58 * hi);
      _tmpCol.copy(stemDark).lerp(stemMid, 0.52 + v * 0.42).lerp(stemHi, hi * 0.92);
      stemColor.push(_tmpCol.r, _tmpCol.g, _tmpCol.b);
    }
  };

  if (placement.hasLeaves) {
    const outAngleBase = Math.atan2(placement.position[0], placement.position[2] + 0.45);
    const stemNodes = placement.isHero ? [0.24, 0.44] : [0.26, 0.46];
    const baseLen =
      flowerStyle === 'tulip'
        ? placement.isHero
          ? 1.42
          : 1.2
        : flowerStyle === 'lily'
          ? placement.isHero
            ? 1.26
            : 1.04
          : flowerStyle === 'lotus'
            ? placement.isHero
              ? 1.08
              : 0.92
            : placement.isHero
              ? 1.12
              : 0.92;
    const baseWidth =
      flowerStyle === 'lotus'
        ? baseLen * 0.44
        : flowerStyle === 'tulip'
          ? baseLen * 0.22
          : flowerStyle === 'lily'
            ? baseLen * 0.18
            : baseLen * 0.34;

    for (let ni = 0; ni < stemNodes.length; ni++) {
      const basePt = curve.getPoint(stemNodes[ni]);
      const growthBase = placement.isHero ? 0.0 : 0.68 + ni * 0.1;
      const sides = ni === 0 ? [-1, 1] : [placement.position[0] >= 0 ? 1 : -1];

      for (const side of sides) {
        const yaw =
          outAngleBase +
          side * (0.68 + hash1(seed + ni * 7 + side) * 0.42);
        const pitch =
          flowerStyle === 'tulip'
            ? -0.25 + ni * 0.12
            : flowerStyle === 'lotus'
              ? 0.22 + ni * 0.14
              : 0.08 + ni * 0.15;
        const roll = side * 0.14;
        const lLen = baseLen * (ni === 0 ? 1.0 : 0.88) * (0.88 + hash1(seed + side * 3) * 0.24);
        const lWid = baseWidth * (ni === 0 ? 1.0 : 0.92);

        // Main leaflet
        appendLeaf(basePt, yaw, pitch, roll, lLen, lWid, growthBase, seed + ni * 3.1 + side, 1.0);

        // Rose & Sakura get classic flanking compound side leaflets!
        if ((flowerStyle === 'rose' || flowerStyle === 'sakura') && ni === 0) {
          const petiolePt = new THREE.Vector3(0, lLen * 0.14, lLen * 0.28)
            .applyEuler(new THREE.Euler(pitch, yaw, roll, 'YXZ'))
            .add(basePt);
          appendLeaf(
            petiolePt,
            yaw - 0.72,
            pitch + 0.1,
            -0.15,
            lLen * 0.64,
            lWid * 0.72,
            growthBase + 0.06,
            seed + 11.4 + side,
            0.65,
          );
          appendLeaf(
            petiolePt,
            yaw + 0.72,
            pitch + 0.1,
            0.15,
            lLen * 0.64,
            lWid * 0.72,
            growthBase + 0.06,
            seed + 17.8 + side,
            0.65,
          );
        }
      }
    }

    // Lush outward-framing lower collar leaves just above the golden bow on outer blossoms
    const radialDist = Math.hypot(placement.position[0], placement.position[2] + 0.45);
    if (radialDist > 1.1) {
      const collarPt = curve.getPoint(0.62);
      const collarLen = baseLen * (flowerStyle === 'lotus' ? 1.25 : 1.08);
      const collarWid = baseWidth * (flowerStyle === 'lotus' ? 1.15 : 1.0);
      appendLeaf(
        collarPt,
        outAngleBase + (hash1(seed * 5.2) - 0.5) * 0.35,
        flowerStyle === 'tulip' ? -0.18 : 0.28,
        0,
        collarLen,
        collarWid,
        placement.isHero ? 0.0 : 0.78,
        seed + 29.3,
        0.9,
      );
    }
  }

  let leafGeo: THREE.BufferGeometry | null = null;
  let leafMat: THREE.MeshPhysicalMaterial | null = null;
  let leafMesh: THREE.Mesh | null = null;
  const leafUniforms = {
    uAppear: { value: placement.isHero ? 1 : 0 },
    uTime: { value: 0 },
    uWindVec: { value: new THREE.Vector3(0, 0, 0) },
    uDarkColor: { value: stemDark.clone() },
    uMidColor: { value: stemMid.clone() },
    uHighlightColor: { value: stemHi.clone() },
  };
  if (leafPos.length > 0) {
    const leafBaseUv: number[] = [];
    for (let i = 0; i < leafUv.length; i += 2) {
      leafBaseUv.push((leafUv[i] + 1) * 0.5, leafUv[i + 1]);
    }
    leafGeo = new THREE.BufferGeometry();
    leafGeo.setAttribute('position', new THREE.Float32BufferAttribute(leafPos, 3));
    leafGeo.setAttribute('uv', new THREE.Float32BufferAttribute(leafBaseUv, 2));
    leafGeo.setAttribute('aLeafUv', new THREE.Float32BufferAttribute(leafUv, 2));
    leafGeo.setAttribute('aGrowth', new THREE.Float32BufferAttribute(leafGrowth, 1));
    leafGeo.setAttribute('aSeed', new THREE.Float32BufferAttribute(leafSeedArr, 1));
    leafGeo.setIndex(leafIndices);
    leafGeo.computeVertexNormals();

    leafMat = new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      roughness: 1.0,
      roughnessMap: pbrTextures.leafRoughnessMap,
      metalness: 0.02,
      sheen: 0.4,
      sheenRoughness: 0.5,
      sheenColor: stemHi.clone(),
      clearcoat: 0.34,
      clearcoatRoughness: 0.32,
      normalMap: pbrTextures.leafNormalMap,
      normalScale: new THREE.Vector2(0.95, 0.95),
      emissive: stemMid.clone(),
      emissiveIntensity: 0.07,
      side: THREE.DoubleSide,
      depthWrite: true,
      depthTest: true,
      transparent: false,
    });

    leafMat.customProgramCacheKey = () => 'rose-leaf-pbr-v1';
    leafMat.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, leafUniforms);
      shader.vertexShader = shader.vertexShader
        .replace(
          '#include <common>',
          `#include <common>
          attribute vec2 aLeafUv;
          attribute float aGrowth;
          attribute float aSeed;
          uniform float uAppear;
          uniform float uTime;
          uniform vec3 uWindVec;
          varying vec2 vLeafUv;
          varying float vLeafVis;`,
        )
        .replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>
          float vis = smoothstep(aGrowth - 0.14, aGrowth + 0.08, uAppear);
          float tipFlex = aLeafUv.y * aLeafUv.y;
          float heightFlex = smoothstep(-2.0, 2.2, transformed.y);
          float flex = max(heightFlex * 0.45, tipFlex * 0.95);
          float wave = sin(uTime * 1.38 + aSeed * 3.1 + aLeafUv.y * 3.4) * (0.02 + 0.055 * uWindVec.z);
          float crossWave = cos(uTime * 1.04 + aSeed * 1.9 + aLeafUv.x * 2.8) * (0.012 + 0.03 * uWindVec.z);
          transformed.x += (wave + uWindVec.x * 0.11) * flex;
          transformed.z += (crossWave + uWindVec.y * 0.09) * flex;
          transformed.y += sin(uTime * 1.7 + aSeed * 4.2 + aLeafUv.y * 2.0) * 0.014 * tipFlex;
          vLeafUv = aLeafUv;
          vLeafVis = vis;`,
        );

      shader.fragmentShader = shader.fragmentShader
        .replace(
          '#include <common>',
          `#include <common>
          uniform vec3 uDarkColor;
          uniform vec3 uMidColor;
          uniform vec3 uHighlightColor;
          varying vec2 vLeafUv;
          varying float vLeafVis;`,
        )
        .replace(
          '#include <color_fragment>',
          `#include <color_fragment>
          if (vLeafVis <= 0.02) discard;
          float lu = vLeafUv.x;
          float lv = vLeafUv.y;
          float absU = abs(lu);
          float midrib = exp(-absU * 18.0) * (1.0 - lv * 0.3);
          float chevron = pow(max(0.0, sin((lv - absU * 0.52) * 34.0)), 6.0) * (1.0 - absU * 0.55) * smoothstep(0.05, 0.25, lv);
          float edgeGlow = smoothstep(0.74, 1.0, absU);
          vec3 lCol = mix(uDarkColor, uMidColor, smoothstep(0.0, 0.9, lv) * 0.85 + 0.15);
          lCol = mix(lCol, uHighlightColor * 0.92, clamp(midrib * 0.65 + chevron * 0.36 + edgeGlow * 0.42, 0.0, 1.0));
          diffuseColor.rgb = lCol;`,
        )
        .replace(
          '#include <emissivemap_fragment>',
          `#include <emissivemap_fragment>
          float eMidrib = exp(-abs(vLeafUv.x) * 18.0) * (1.0 - vLeafUv.y * 0.35);
          float eEdge = smoothstep(0.8, 1.0, abs(vLeafUv.x)) * 0.45;
          totalEmissiveRadiance += uHighlightColor * (eMidrib * 0.24 + eEdge * 0.2);`,
        );
    };

    leafMesh = new THREE.Mesh(leafGeo, leafMat);
    leafMesh.castShadow = true;
    leafMesh.receiveShadow = true;
    leafMesh.renderOrder = 1;
    group.add(leafMesh);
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
      uWindVec: { value: new THREE.Vector3(0, 0, 0) },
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
    petalUniforms.uTextRevealOn.value = val;
    stippleMat.uniforms.uTextRevealOn.value = val;
    rimGlowMat.uniforms.uTextRevealOn.value = val;
  };

  const updatePalette = (nextPalette: BouquetPalette) => {
    const nc = nextPalette.roses[placement.colorKey];
    petalUniforms.uVelvetColor.value.set(nc.velvet);
    petalUniforms.uInnerColor.value.set(nc.inner);
    petalUniforms.uMidColor.value.set(nc.mid);
    petalUniforms.uOuterColor.value.set(nc.outer);
    petalUniforms.uRimColor.value.set(nc.rim);
    occluderMat.sheenColor.set(nc.outer);
    occluderMat.emissive.set(nc.outer);

    for (const mat of [stippleMat, rimGlowMat]) {
      mat.uniforms.uVelvetColor.value.set(nc.velvet);
      mat.uniforms.uInnerColor.value.set(nc.inner);
      mat.uniforms.uMidColor.value.set(nc.mid);
      mat.uniforms.uOuterColor.value.set(nc.outer);
      mat.uniforms.uRimColor.value.set(nc.rim);
    }

    // Recolor stems & calyx & sepals
    const nd = new THREE.Color(nextPalette.stem.dark);
    const nm = new THREE.Color(nextPalette.stem.mid);
    const nh = new THREE.Color(nextPalette.stem.highlight);
    stemSolidMat.color.copy(nm);
    stemSolidMat.emissive.copy(nd);
    sepalSolidMat.color.copy(nm);
    sepalSolidMat.emissive.copy(nd);

    const colAttr = stemGeo.getAttribute('aBaseColor') as THREE.BufferAttribute;
    const shadeAttr = stemGeo.getAttribute('aShade') as THREE.BufferAttribute;
    for (let i = 0; i < colAttr.count; i++) {
      const sh = shadeAttr.getX(i);
      _tmpCol.copy(nd).lerp(nm, sh * 0.85).lerp(nh, Math.pow(sh, 2.6) * 0.72);
      colAttr.setXYZ(i, _tmpCol.r, _tmpCol.g, _tmpCol.b);
    }
    colAttr.needsUpdate = true;

    if (leafMat) {
      leafUniforms.uDarkColor.value.set(nextPalette.stem.dark);
      leafUniforms.uMidColor.value.set(nextPalette.stem.mid);
      leafUniforms.uHighlightColor.value.set(nextPalette.stem.highlight);
      leafMat.sheenColor.set(nextPalette.stem.highlight);
      leafMat.emissive.set(nextPalette.stem.mid);
    }

    if (stamenGeo) {
      const gm = new THREE.Color(nextPalette.ribbon.gold);
      const gh = new THREE.Color(nextPalette.ribbon.highlight);
      const stColAttr = stamenGeo.getAttribute('aBaseColor') as THREE.BufferAttribute;
      const stShadeAttr = stamenGeo.getAttribute('aShade') as THREE.BufferAttribute;
      for (let i = 0; i < stColAttr.count; i++) {
        const sh = stShadeAttr.getX(i);
        _tmpCol.copy(gm).lerp(gh, Math.min(1, sh));
        stColAttr.setXYZ(i, _tmpCol.r, _tmpCol.g, _tmpCol.b);
      }
      stColAttr.needsUpdate = true;
    }
  };

  const updateState = (
    timeline: number,
    elapsed: number,
    windX = 0,
    windZ = 0,
    windStrength = 0,
  ) => {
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

    stemTubeMesh.visible = placement.isHero || appear > 0.28;
    if (leafMesh) {
      leafMesh.visible = placement.isHero || appear > 0.35;
    }

    // Subtle organic breathing sway + gentle wind nod/twist inertia tuned per flower species
    const swayFreq =
      flowerStyle === 'sakura' || flowerStyle === 'carnation'
        ? 1.25
        : flowerStyle === 'lily' || flowerStyle === 'hibiscus'
          ? 1.05
          : flowerStyle === 'lotus' || flowerStyle === 'camellia'
            ? 0.65
            : 0.85;
    const swayScale =
      flowerStyle === 'tulip'
        ? 1.25
        : flowerStyle === 'sakura' || flowerStyle === 'hibiscus'
          ? 1.15
          : flowerStyle === 'lotus' || flowerStyle === 'peony'
            ? 0.82
            : 1.0;
    const sway = Math.sin(elapsed * swayFreq + seed * 1.7) * (0.028 + 0.032 * windStrength) * swayScale;
    const windPitch = windZ * 0.095 * swayScale;
    const windRoll = -windX * 0.11 * swayScale;
    const windYaw = Math.sin(elapsed * 0.65 + seed) * 0.02 + windX * 0.065;
    headGroup.rotation.set(
      placement.rotation[0] + sway * 0.5 + windPitch,
      placement.rotation[1] + windYaw,
      placement.rotation[2] + sway + windRoll,
    );

    petalUniforms.uBloom.value = bloom;
    petalUniforms.uTime.value = elapsed;
    petalUniforms.uWindVec.value.set(windX, windZ, windStrength);

    stippleMat.uniforms.uBloom.value = bloom;
    stippleMat.uniforms.uTime.value = elapsed;
    stippleMat.uniforms.uOpacity.value = appear;
    stippleMat.uniforms.uWindVec.value.set(windX, windZ, windStrength);

    rimGlowMat.uniforms.uBloom.value = bloom;
    rimGlowMat.uniforms.uTime.value = elapsed;
    rimGlowMat.uniforms.uOpacity.value = appear * 0.38;
    rimGlowMat.uniforms.uWindVec.value.set(windX, windZ, windStrength);

    stemMat.uniforms.uAppear.value = placement.isHero ? 1.0 : appear;
    stemMat.uniforms.uTime.value = elapsed;
    stemMat.uniforms.uOpacity.value = placement.isHero ? 1.0 : Math.min(1.0, appear * 1.25);
    stemMat.uniforms.uWindVec.value.set(windX, windZ, windStrength);

    leafUniforms.uAppear.value = placement.isHero ? 1.0 : appear;
    leafUniforms.uTime.value = elapsed;
    leafUniforms.uWindVec.value.set(windX, windZ, windStrength);

    if (stamenMat) {
      stamenMat.uniforms.uAppear.value = placement.isHero ? bloom : bloom * appear;
      stamenMat.uniforms.uTime.value = elapsed;
      stamenMat.uniforms.uOpacity.value = appear * 0.95;
      stamenMat.uniforms.uWindVec.value.set(windX, windZ, windStrength);
    }
  };

  const dispose = () => {
    occGeo.dispose();
    bodyGeo.dispose();
    rimGeo.dispose();
    stemGeo.dispose();
    stemTubeGeo.dispose();
    calyxGeo.dispose();
    sepalSolidGeo.dispose();
    occluderMat.dispose();
    petalDepthMat.dispose();
    stemSolidMat.dispose();
    sepalSolidMat.dispose();
    stippleMat.dispose();
    rimGlowMat.dispose();
    stemMat.dispose();
    leafGeo?.dispose();
    leafMat?.dispose();
    stamenGeo?.dispose();
    stamenMat?.dispose();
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
