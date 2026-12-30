export type PaletteId = 'crimson' | 'sapphire' | 'champagne' | 'autumn';

export type AnimationStyleId =
  | 'cinema'
  | 'poetry'
  | 'orbit'
  | 'macro'
  | 'spiral'
  | 'heartbeat'
  | 'halo'
  | 'waltz'
  | 'spotlight'
  | 'pendulum'
  | 'stardust';

export interface AnimationStyleOption {
  id: AnimationStyleId;
  name: string;
  description: string;
}

export type FlowerStyleId =
  | 'rose'
  | 'lotus'
  | 'tulip'
  | 'lily'
  | 'sakura'
  | 'peony'
  | 'camellia'
  | 'carnation'
  | 'hibiscus';

export interface FlowerStyleOption {
  id: FlowerStyleId;
  name: string;
  description: string;
}

export interface RoseColorSet {
  velvet: string; // Deep occluded petal base
  inner: string; // Inner rose body
  mid: string; // Mid petal body
  outer: string; // Outer lip glow
  rim: string; // Luminous beaded edge highlight
}

export interface BouquetPalette {
  id: PaletteId;
  name: string;
  swatch: string;
  accentHex: string;
  backgroundHex: string;
  roses: {
    hero: RoseColorSet;
    coral: RoseColorSet;
    magenta: RoseColorSet;
    berry: RoseColorSet;
    orchid: RoseColorSet;
    peach: RoseColorSet;
    lavender: RoseColorSet;
  };
  stem: {
    dark: string;
    mid: string;
    highlight: string;
  };
  ribbon: {
    shadow: string;
    gold: string;
    highlight: string;
  };
  heart: {
    core: string;
    glow: string;
    rim: string;
  };
  butterfly: {
    inner: string;
    mid: string;
    edge: string;
    trail: string;
  };
  stardust: {
    primary: string;
    secondary: string;
  };
  accentFlowers: {
    blue: string;
    cream: string;
    pink: string;
  };
}

export interface RosePlacement {
  id: string;
  colorKey: keyof BouquetPalette['roses'];
  position: [number, number, number];
  rotation: [number, number, number];
  scale: number;
  petalCount: number;
  isHero?: boolean;
  /** Timeline window [start, end] in [0, 1] when this rose blooms into the bouquet */
  appearStart: number;
  appearEnd: number;
  bloomStart: number;
  bloomEnd: number;
  /** Extra openness when fully bloomed (0.65 = lush half-open bud, 1.0 = full open rose) */
  maxOpenness: number;
  /** Control curve bend for the stem */
  stemControlOffset: [number, number, number];
  stemEndOffset: [number, number];
  seed: number;
  hasLeaves?: boolean;
}

export interface BloomStage {
  label: string;
  threshold: number;
}
