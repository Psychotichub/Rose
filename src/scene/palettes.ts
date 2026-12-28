import * as THREE from 'three';
import { BouquetPalette, BloomStage, FlowerStyleId, PaletteId, RosePlacement } from './types';

export const BLOOM_STAGES: BloomStage[] = [
  { label: 'Rosebud', threshold: 0 },
  { label: 'First Bloom', threshold: 0.2 },
  { label: 'Bouquet Unfurls', threshold: 0.44 },
  { label: 'Golden Ribbon', threshold: 0.68 },
  { label: 'Full Arrangement', threshold: 0.85 },
];

export const BOUQUET_PALETTES: Record<PaletteId, BouquetPalette> = {
  crimson: {
    id: 'crimson',
    name: 'Crimson',
    swatch: '#d91d5c',
    accentHex: '#e63d76',
    backgroundHex: '#040104',
    roses: {
      hero: {
        velvet: '#2a0211',
        inner: '#7d0930',
        mid: '#c81450',
        outer: '#f04b86',
        rim: '#ffe7f1',
      },
      coral: {
        velvet: '#2c0905',
        inner: '#8c2014',
        mid: '#d9482e',
        outer: '#ff8a5c',
        rim: '#ffede0',
      },
      magenta: {
        velvet: '#240320',
        inner: '#700d5c',
        mid: '#bf1f98',
        outer: '#f568d6',
        rim: '#ffe6fa',
      },
      berry: {
        velvet: '#260212',
        inner: '#6e0b35',
        mid: '#b01451',
        outer: '#e8538e',
        rim: '#ffe0ee',
      },
      orchid: {
        velvet: '#1e0424',
        inner: '#5c1269',
        mid: '#9f26a6',
        outer: '#df6fe6',
        rim: '#fce8ff',
      },
      peach: {
        velvet: '#2b0a07',
        inner: '#82281d',
        mid: '#d1553b',
        outer: '#f79474',
        rim: '#ffece3',
      },
      lavender: {
        velvet: '#23061e',
        inner: '#691c59',
        mid: '#b5459b',
        outer: '#eb8fd4',
        rim: '#ffeafb',
      },
    },
    stem: {
      dark: '#062014',
      mid: '#155c3c',
      highlight: '#49b87a',
    },
    ribbon: {
      shadow: '#543510',
      gold: '#cfa04e',
      highlight: '#fff2be',
    },
    heart: {
      core: '#b81d62',
      glow: '#ff4fa0',
      rim: '#ffe3f1',
    },
    butterfly: {
      inner: '#0c5280',
      mid: '#22c1e6',
      edge: '#b8f7ff',
      trail: '#ffebb0',
    },
    stardust: {
      primary: '#ffd88a',
      secondary: '#ff96c5',
    },
    accentFlowers: {
      blue: '#6e9cff',
      cream: '#fff2d8',
      pink: '#ff8cc2',
    },
  },
  sapphire: {
    id: 'sapphire',
    name: 'Sapphire',
    swatch: '#2c6fe0',
    accentHex: '#4f92ff',
    backgroundHex: '#02040a',
    roses: {
      hero: {
        velvet: '#040a2a',
        inner: '#102d8a',
        mid: '#2259d9',
        outer: '#569bff',
        rim: '#e6f4ff',
      },
      coral: {
        velvet: '#041c29',
        inner: '#0d4e73',
        mid: '#1c88b8',
        outer: '#5bd3f2',
        rim: '#e5fbff',
      },
      magenta: {
        velvet: '#14062b',
        inner: '#431887',
        mid: '#6e38cc',
        outer: '#a878ff',
        rim: '#f0e8ff',
      },
      berry: {
        velvet: '#081230',
        inner: '#173a8a',
        mid: '#2e63c9',
        outer: '#74a7ff',
        rim: '#ebf3ff',
      },
      orchid: {
        velvet: '#100729',
        inner: '#341e7a',
        mid: '#5d3cb8',
        outer: '#9a80f0',
        rim: '#eeeaff',
      },
      peach: {
        velvet: '#051f26',
        inner: '#125e70',
        mid: '#2ea0b0',
        outer: '#7ae2eb',
        rim: '#e6fcff',
      },
      lavender: {
        velvet: '#110c2e',
        inner: '#312b80',
        mid: '#5958c4',
        outer: '#9aa0f5',
        rim: '#eef0ff',
      },
    },
    stem: {
      dark: '#041b1e',
      mid: '#104e54',
      highlight: '#49a8ad',
    },
    ribbon: {
      shadow: '#3b4252',
      gold: '#a6b8cf',
      highlight: '#f2f7ff',
    },
    heart: {
      core: '#1d6dd4',
      glow: '#58c7ff',
      rim: '#e8faff',
    },
    butterfly: {
      inner: '#3e2185',
      mid: '#9f6cff',
      edge: '#f0e3ff',
      trail: '#bceeff',
    },
    stardust: {
      primary: '#b8dcff',
      secondary: '#d0b0ff',
    },
    accentFlowers: {
      blue: '#7cc7ff',
      cream: '#edf5ff',
      pink: '#b5a8ff',
    },
  },
  champagne: {
    id: 'champagne',
    name: 'Champagne',
    swatch: '#d99e91',
    accentHex: '#e8b3a5',
    backgroundHex: '#050304',
    roses: {
      hero: {
        velvet: '#291212',
        inner: '#7a3d3c',
        mid: '#c77c77',
        outer: '#f2bfb5',
        rim: '#fff5f0',
      },
      coral: {
        velvet: '#291910',
        inner: '#7a5234',
        mid: '#c79263',
        outer: '#f2cfa5',
        rim: '#fff8ec',
      },
      magenta: {
        velvet: '#261019',
        inner: '#73344e',
        mid: '#bf6b8a',
        outer: '#f0afc4',
        rim: '#fff0f5',
      },
      berry: {
        velvet: '#241418',
        inner: '#693c46',
        mid: '#b0717e',
        outer: '#e6b5be',
        rim: '#fff2f4',
      },
      orchid: {
        velvet: '#21151d',
        inner: '#614256',
        mid: '#a67d96',
        outer: '#debfd2',
        rim: '#fcf4f9',
      },
      peach: {
        velvet: '#261610',
        inner: '#734a35',
        mid: '#bd8566',
        outer: '#ebc3aa',
        rim: '#fff6ee',
      },
      lavender: {
        velvet: '#24191e',
        inner: '#6b4d5a',
        mid: '#b38b9b',
        outer: '#e8cbd6',
        rim: '#fff7fa',
      },
    },
    stem: {
      dark: '#0e1d16',
      mid: '#2b523e',
      highlight: '#7ca88b',
    },
    ribbon: {
      shadow: '#5e4324',
      gold: '#d6b278',
      highlight: '#fff7dc',
    },
    heart: {
      core: '#c2697a',
      glow: '#f7a6b6',
      rim: '#fff2f5',
    },
    butterfly: {
      inner: '#6b5328',
      mid: '#e6be78',
      edge: '#fff4d6',
      trail: '#ffeed6',
    },
    stardust: {
      primary: '#ffe9c2',
      secondary: '#ffd4cc',
    },
    accentFlowers: {
      blue: '#cfe0f5',
      cream: '#fff9ed',
      pink: '#f7c6c6',
    },
  },
  autumn: {
    id: 'autumn',
    name: 'Autumn',
    swatch: '#c95024',
    accentHex: '#e06736',
    backgroundHex: '#050202',
    roses: {
      hero: {
        velvet: '#290606',
        inner: '#7a1612',
        mid: '#c4321d',
        outer: '#f27848',
        rim: '#ffede0',
      },
      coral: {
        velvet: '#290e04',
        inner: '#80340e',
        mid: '#d16b1d',
        outer: '#ffad4d',
        rim: '#fff5d9',
      },
      magenta: {
        velvet: '#26040e',
        inner: '#6e1028',
        mid: '#ad1f43',
        outer: '#e05875',
        rim: '#ffe6ec',
      },
      berry: {
        velvet: '#240507',
        inner: '#631214',
        mid: '#9e2824',
        outer: '#db6353',
        rim: '#ffeae6',
      },
      orchid: {
        velvet: '#240a0e',
        inner: '#632028',
        mid: '#a13e48',
        outer: '#de7c7e',
        rim: '#fff0ef',
      },
      peach: {
        velvet: '#291206',
        inner: '#7a3f16',
        mid: '#c4742d',
        outer: '#f2b166',
        rim: '#fff4de',
      },
      lavender: {
        velvet: '#240c0a',
        inner: '#662b1f',
        mid: '#ab5338',
        outer: '#e69470',
        rim: '#ffefe6',
      },
    },
    stem: {
      dark: '#181c0c',
      mid: '#424d1d',
      highlight: '#96a64c',
    },
    ribbon: {
      shadow: '#4d2b0c',
      gold: '#c78a34',
      highlight: '#ffe8a8',
    },
    heart: {
      core: '#ad2429',
      glow: '#f25c49',
      rim: '#ffe8e0',
    },
    butterfly: {
      inner: '#0c5a6e',
      mid: '#2bc4c9',
      edge: '#ccfffc',
      trail: '#ffe3a3',
    },
    stardust: {
      primary: '#ffd285',
      secondary: '#ff9666',
    },
    accentFlowers: {
      blue: '#7ac7c4',
      cream: '#fff2d1',
      pink: '#ffa17d',
    },
  },
};

export const RIBBON_WAIST_Y = -2.02;
export const BOUQUET_CENTER_Z = -0.45;
export const DOME_CENTER_Y = 0.56;
export const DOME_RADIUS = 1.66;
export const DOME_AIM_FOCAL_Y = -0.25;

const _up = new THREE.Vector3(0, 1, 0);
const _dir = new THREE.Vector3();
const _quat = new THREE.Quaternion();
const _euler = new THREE.Euler(0, 0, 0, 'XYZ');

function makeDomePlacement(config: {
  id: string;
  colorKey: keyof BouquetPalette['roses'];
  polarDeg: number;
  azimuthDeg: number;
  radiusOffset?: number;
  tiltJitter?: [number, number];
  scale: number;
  petalCount: number;
  isHero?: boolean;
  appearStart: number;
  appearEnd: number;
  bloomStart: number;
  bloomEnd: number;
  maxOpenness: number;
  stemEndY: number;
  seed: number;
  hasLeaves?: boolean;
}): RosePlacement {
  const polar = THREE.MathUtils.degToRad(config.polarDeg);
  const azim = THREE.MathUtils.degToRad(config.azimuthDeg);
  const radius = DOME_RADIUS + (config.radiusOffset ?? 0);
  const ringR = radius * Math.sin(polar);
  const x = ringR * Math.sin(azim);
  const y = DOME_CENTER_Y + radius * Math.cos(polar);
  const z = BOUQUET_CENTER_Z + ringR * Math.cos(azim);

  // Orient every flower strictly radially outward from a focal point slightly below dome center
  // so every ring shows open, inviting blossoms uniformly from front, back, left, right, and top.
  _dir.set(x, y - DOME_AIM_FOCAL_Y, z - BOUQUET_CENTER_Z);
  if (_dir.lengthSq() < 1e-6) {
    _dir.set(0, 1, 0);
  } else {
    _dir.normalize();
  }
  _quat.setFromUnitVectors(_up, _dir);
  _euler.setFromQuaternion(_quat, 'XYZ');

  const tx = config.tiltJitter?.[0] ?? 0;
  const tz = config.tiltJitter?.[1] ?? 0;
  const dz = z - BOUQUET_CENTER_Z;
  return {
    id: config.id,
    colorKey: config.colorKey,
    position: [Number(x.toFixed(4)), Number(y.toFixed(4)), Number(z.toFixed(4))],
    rotation: [
      Number((_euler.x + tx).toFixed(4)),
      Number(_euler.y.toFixed(4)),
      Number((_euler.z + tz).toFixed(4)),
    ],
    scale: config.scale,
    petalCount: config.petalCount,
    isHero: config.isHero,
    appearStart: config.appearStart,
    appearEnd: config.appearEnd,
    bloomStart: config.bloomStart,
    bloomEnd: config.bloomEnd,
    maxOpenness: config.maxOpenness,
    stemControlOffset: [
      Number((x * 0.28).toFixed(4)),
      -0.42,
      Number((dz * 0.28).toFixed(4)),
    ],
    stemEndOffset: [Number((x * 0.42).toFixed(4)), config.stemEndY],
    seed: config.seed,
    hasLeaves: config.hasLeaves,
  };
}

const UPPER_COLORS: Array<keyof BouquetPalette['roses']> = [
  'coral',
  'magenta',
  'berry',
  'orchid',
  'peach',
  'lavender',
];

const EQUATOR_COLORS: Array<keyof BouquetPalette['roses']> = [
  'hero',
  'peach',
  'orchid',
  'coral',
  'hero',
  'lavender',
  'magenta',
  'berry',
];

const LOWER_COLORS: Array<keyof BouquetPalette['roses']> = [
  'berry',
  'lavender',
  'coral',
  'magenta',
  'orchid',
  'peach',
];

/** Perfectly circular 360° dome bouquet (1 apex crown + 6 upper + 8 equator + 6 lower = 21 blooms) */
export const ROSE_PLACEMENTS: RosePlacement[] = [
  // Apex crown hero blossom — upright at the exact center pole of the circular bouquet
  makeDomePlacement({
    id: 'hero',
    colorKey: 'hero',
    polarDeg: 0,
    azimuthDeg: 0,
    scale: 1.08,
    petalCount: 44,
    isHero: true,
    appearStart: 0.0,
    appearEnd: 0.01,
    bloomStart: 0.03,
    bloomEnd: 0.34,
    maxOpenness: 1.0,
    stemEndY: -3.52,
    seed: 1.0,
    hasLeaves: true,
  }),
  // Upper circular ring: 6 evenly spaced blooms at 60° intervals
  ...UPPER_COLORS.map((colorKey, i) =>
    makeDomePlacement({
      id: `upper-${i}-${colorKey}`,
      colorKey,
      polarDeg: 43,
      azimuthDeg: i * 60,
      scale: 0.88,
      petalCount: 34,
      appearStart: 0.34 + (i % 3) * 0.035,
      appearEnd: 0.5 + (i % 3) * 0.035,
      bloomStart: 0.4 + (i % 3) * 0.035,
      bloomEnd: 0.68 + (i % 3) * 0.025,
      maxOpenness: 0.94,
      stemEndY: -3.44,
      seed: 2.3 + i * 1.4,
      hasLeaves: true,
    }),
  ),
  // Equator circular ring: 8 staggered blooms at 45° intervals (+22.5° offset)
  ...EQUATOR_COLORS.map((colorKey, i) =>
    makeDomePlacement({
      id: `equator-${i}-${colorKey}`,
      colorKey,
      polarDeg: 80,
      azimuthDeg: i * 45 + 22.5,
      scale: 0.9,
      petalCount: 32,
      appearStart: 0.4 + (i % 4) * 0.025,
      appearEnd: 0.56 + (i % 4) * 0.025,
      bloomStart: 0.46 + (i % 4) * 0.025,
      bloomEnd: 0.72 + (i % 4) * 0.02,
      maxOpenness: 0.96,
      stemEndY: -3.48,
      seed: 11.1 + i * 1.35,
      hasLeaves: true,
    }),
  ),
  // Lower skirt circular ring: 6 evenly spaced blooms framing the collar and bow
  ...LOWER_COLORS.map((colorKey, i) =>
    makeDomePlacement({
      id: `lower-${i}-${colorKey}`,
      colorKey,
      polarDeg: 116,
      azimuthDeg: i * 60,
      scale: 0.82,
      petalCount: 30,
      appearStart: 0.46 + (i % 3) * 0.03,
      appearEnd: 0.63 + (i % 3) * 0.03,
      bloomStart: 0.51 + (i % 3) * 0.03,
      bloomEnd: 0.76 + (i % 3) * 0.02,
      maxOpenness: 0.9,
      stemEndY: -3.5,
      seed: 22.4 + i * 1.5,
      hasLeaves: true,
    }),
  ),
];

function seededSigned(seed: number): number {
  const s = Math.sin(seed * 127.1 + 311.7) * 43758.5453123;
  return (s - Math.floor(s)) * 2 - 1;
}

/**
 * Natural florist-composed circular bouquet specifically tailored for roses:
 * slightly wider breathing room, layered in/out depth, varied rosebud openness,
 * and subtle organic tilts so roses read as lush real flowers instead of rigid clones.
 */
export const ROSE_BOUQUET_PLACEMENTS: RosePlacement[] = [
  makeDomePlacement({
    id: 'rose-hero',
    colorKey: 'hero',
    polarDeg: 0,
    azimuthDeg: 0,
    radiusOffset: 0.14,
    tiltJitter: [0.04, -0.03],
    scale: 1.06,
    petalCount: 46,
    isHero: true,
    appearStart: 0.0,
    appearEnd: 0.01,
    bloomStart: 0.03,
    bloomEnd: 0.34,
    maxOpenness: 0.96,
    stemEndY: -3.52,
    seed: 1.0,
    hasLeaves: true,
  }),
  ...UPPER_COLORS.map((colorKey, i) => {
    const alt = i % 2 === 0 ? 1 : -1;
    const j1 = seededSigned(31.4 + i * 7.1);
    const j2 = seededSigned(52.8 + i * 9.3);
    return makeDomePlacement({
      id: `rose-upper-${i}-${colorKey}`,
      colorKey,
      polarDeg: 45 + alt * 2.5 + j1 * 1.8,
      azimuthDeg: i * 60 + j2 * 4.5,
      radiusOffset: 0.12 + alt * 0.07 + j1 * 0.03,
      tiltJitter: [j1 * 0.06, j2 * 0.06],
      scale: alt > 0 ? 0.9 : 0.78,
      petalCount: alt > 0 ? 38 : 30,
      appearStart: 0.34 + (i % 3) * 0.035,
      appearEnd: 0.5 + (i % 3) * 0.035,
      bloomStart: 0.4 + (i % 3) * 0.035,
      bloomEnd: 0.68 + (i % 3) * 0.025,
      maxOpenness: alt > 0 ? 0.94 : 0.74,
      stemEndY: -3.45,
      seed: 3.1 + i * 1.9,
      hasLeaves: true,
    });
  }),
  ...EQUATOR_COLORS.map((colorKey, i) => {
    const alt = i % 2 === 0 ? 1 : -1;
    const j1 = seededSigned(71.2 + i * 11.7);
    const j2 = seededSigned(89.6 + i * 5.9);
    return makeDomePlacement({
      id: `rose-equator-${i}-${colorKey}`,
      colorKey,
      polarDeg: 81 + alt * 3.0 + j1 * 2.0,
      azimuthDeg: i * 45 + 22.5 + j2 * 4.0,
      radiusOffset: 0.14 + alt * 0.08 + j2 * 0.03,
      tiltJitter: [j2 * 0.07, j1 * 0.07],
      scale: alt > 0 ? 0.92 : 0.8,
      petalCount: alt > 0 ? 36 : 30,
      appearStart: 0.4 + (i % 4) * 0.025,
      appearEnd: 0.56 + (i % 4) * 0.025,
      bloomStart: 0.46 + (i % 4) * 0.025,
      bloomEnd: 0.72 + (i % 4) * 0.02,
      maxOpenness: alt > 0 ? 0.95 : 0.76,
      stemEndY: -3.49,
      seed: 12.7 + i * 1.75,
      hasLeaves: true,
    });
  }),
  ...LOWER_COLORS.map((colorKey, i) => {
    const alt = i % 2 === 0 ? 1 : -1;
    const j1 = seededSigned(103.5 + i * 8.3);
    const j2 = seededSigned(127.9 + i * 6.7);
    return makeDomePlacement({
      id: `rose-lower-${i}-${colorKey}`,
      colorKey,
      polarDeg: 114 + alt * 2.5 + j1 * 1.6,
      azimuthDeg: i * 60 + j2 * 4.5,
      radiusOffset: 0.09 + alt * 0.06,
      tiltJitter: [j1 * 0.065, j2 * 0.065],
      scale: alt > 0 ? 0.84 : 0.74,
      petalCount: alt > 0 ? 32 : 26,
      appearStart: 0.46 + (i % 3) * 0.03,
      appearEnd: 0.63 + (i % 3) * 0.03,
      bloomStart: 0.51 + (i % 3) * 0.03,
      bloomEnd: 0.76 + (i % 3) * 0.02,
      maxOpenness: alt > 0 ? 0.86 : 0.68,
      stemEndY: -3.51,
      seed: 24.2 + i * 2.1,
      hasLeaves: true,
    });
  }),
];

export function getPlacementsForFlower(flowerStyle: FlowerStyleId): RosePlacement[] {
  return flowerStyle === 'rose' ? ROSE_BOUQUET_PLACEMENTS : ROSE_PLACEMENTS;
}
