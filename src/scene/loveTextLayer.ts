import * as THREE from 'three';
import { BouquetPalette } from './types';

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = THREE.MathUtils.clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

interface QuoteSpec {
  text: string;
  tier: 'upper' | 'mid' | 'lower';
  angleOffset: number;
  radius: number;
  yBase: number;
  scale: number;
  speed: number;
  revealStart: number;
  revealEnd: number;
  primary?: boolean;
}

const LOVE_QUOTES: QuoteSpec[] = [
  // Prominent hero whispers — visible earliest as the rose blooms
  {
    text: 'I love u',
    tier: 'mid',
    angleOffset: 0.52,
    radius: 3.1,
    yBase: 0.95,
    scale: 1.38,
    speed: 0.055,
    revealStart: 0.14,
    revealEnd: 0.34,
    primary: true,
  },
  {
    text: 'Mi vida',
    tier: 'mid',
    angleOffset: -0.56,
    radius: 3.15,
    yBase: 1.12,
    scale: 1.32,
    speed: 0.055,
    revealStart: 0.2,
    revealEnd: 0.4,
    primary: true,
  },
  {
    text: 'Mi niña',
    tier: 'upper',
    angleOffset: 0.14,
    radius: 2.95,
    yBase: 2.75,
    scale: 1.3,
    speed: 0.048,
    revealStart: 0.28,
    revealEnd: 0.48,
    primary: true,
  },
  // Mid blossom ring wrapping 360° around front, flanks, and back
  {
    text: 'Te amo',
    tier: 'mid',
    angleOffset: 1.48,
    radius: 3.75,
    yBase: 0.45,
    scale: 1.08,
    speed: 0.052,
    revealStart: 0.44,
    revealEnd: 0.66,
  },
  {
    text: 'Forever yours',
    tier: 'mid',
    angleOffset: -1.5,
    radius: 3.8,
    yBase: 0.38,
    scale: 1.1,
    speed: 0.052,
    revealStart: 0.46,
    revealEnd: 0.68,
  },
  {
    text: 'Mi amor',
    tier: 'mid',
    angleOffset: 2.52,
    radius: 3.6,
    yBase: 0.85,
    scale: 1.16,
    speed: 0.052,
    revealStart: 0.48,
    revealEnd: 0.7,
  },
  {
    text: 'My whole heart',
    tier: 'mid',
    angleOffset: -2.55,
    radius: 3.62,
    yBase: 0.65,
    scale: 1.12,
    speed: 0.052,
    revealStart: 0.5,
    revealEnd: 0.72,
  },
  {
    text: 'Always & always',
    tier: 'mid',
    angleOffset: Math.PI,
    radius: 3.55,
    yBase: 1.32,
    scale: 1.12,
    speed: 0.052,
    revealStart: 0.52,
    revealEnd: 0.74,
  },
  // Upper crown ring
  {
    text: 'Mi cielo',
    tier: 'upper',
    angleOffset: 1.95,
    radius: 3.25,
    yBase: 2.38,
    scale: 1.04,
    speed: -0.042,
    revealStart: 0.5,
    revealEnd: 0.72,
  },
  {
    text: 'You & me',
    tier: 'upper',
    angleOffset: -1.85,
    radius: 3.22,
    yBase: 2.45,
    scale: 1.02,
    speed: -0.042,
    revealStart: 0.52,
    revealEnd: 0.74,
  },
  {
    text: 'Eres mi todo',
    tier: 'upper',
    angleOffset: Math.PI + 0.35,
    radius: 3.15,
    yBase: 2.58,
    scale: 1.08,
    speed: -0.042,
    revealStart: 0.54,
    revealEnd: 0.76,
  },
  // Lower whisper ring framing the golden bow & stems
  {
    text: 'Endless love',
    tier: 'lower',
    angleOffset: 0.72,
    radius: 2.95,
    yBase: -1.82,
    scale: 0.98,
    speed: 0.046,
    revealStart: 0.62,
    revealEnd: 0.82,
  },
  {
    text: 'With all my heart',
    tier: 'lower',
    angleOffset: -0.78,
    radius: 3.02,
    yBase: -1.96,
    scale: 1.0,
    speed: 0.046,
    revealStart: 0.64,
    revealEnd: 0.84,
  },
  {
    text: 'Mi vida',
    tier: 'lower',
    angleOffset: 2.4,
    radius: 2.85,
    yBase: -1.72,
    scale: 1.04,
    speed: 0.046,
    revealStart: 0.62,
    revealEnd: 0.82,
  },
  {
    text: 'I love u',
    tier: 'lower',
    angleOffset: -2.45,
    radius: 2.85,
    yBase: -1.68,
    scale: 1.06,
    speed: 0.046,
    revealStart: 0.64,
    revealEnd: 0.84,
  },
];

function paintQuoteCanvas(
  canvas: HTMLCanvasElement,
  text: string,
  primary: boolean,
  palette: BouquetPalette,
): void {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const w = canvas.width;
  const h = canvas.height;
  ctx.clearRect(0, 0, w, h);

  const fontSize = primary ? 52 : 42;
  ctx.font = `italic 500 ${fontSize}px "Cormorant Garamond", Georgia, serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  // Soft outer aura glow matched to the active bouquet palette
  ctx.save();
  ctx.shadowColor = primary ? palette.heart.glow : palette.stardust.secondary;
  ctx.shadowBlur = primary ? 26 : 18;
  ctx.fillStyle = palette.roses.hero.rim;
  ctx.globalAlpha = primary ? 0.92 : 0.8;
  ctx.fillText(text, w / 2, h / 2);
  ctx.restore();

  // Warm gold/pearl second pass for crisp luminous legibility
  ctx.save();
  ctx.shadowColor = palette.stardust.primary;
  ctx.shadowBlur = 8;
  ctx.fillStyle = '#fff9fc';
  ctx.globalAlpha = primary ? 1.0 : 0.9;
  ctx.fillText(text, w / 2, h / 2);
  ctx.restore();

  // Tiny delicate sparkle dot accents flanking primary quotes
  if (primary) {
    const metrics = ctx.measureText(text);
    const half = metrics.width * 0.5 + 26;
    for (const side of [-1, 1]) {
      const gx = w / 2 + side * half;
      const gy = h / 2 + 2;
      const grad = ctx.createRadialGradient(gx, gy, 0, gx, gy, 10);
      grad.addColorStop(0, '#fffdf5');
      grad.addColorStop(0.35, palette.stardust.primary);
      grad.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(gx, gy, 10, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

export interface LoveTextSystem {
  group: THREE.Group;
  setVisible: (visible: boolean) => void;
  updatePalette: (palette: BouquetPalette) => void;
  updateState: (timeline: number, elapsed: number) => void;
  dispose: () => void;
}

interface QuoteEntry {
  spec: QuoteSpec;
  sprite: THREE.Sprite;
  material: THREE.SpriteMaterial;
  texture: THREE.CanvasTexture;
  canvas: HTMLCanvasElement;
}

/**
 * Create a 360-degree floating halo layer of glowing italic love quotes
 * woven seamlessly around the blooming particle rose bouquet.
 */
export function buildLoveTextLayer(palette: BouquetPalette): LoveTextSystem {
  const group = new THREE.Group();
  // Centered right on the vertical stem axis inside bouquetRoot
  group.position.set(0, 0, -0.45);

  let enabled = true;
  let activePalette = palette;
  const entries: QuoteEntry[] = [];

  for (const spec of LOVE_QUOTES) {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 144;
    paintQuoteCanvas(canvas, spec.text, Boolean(spec.primary), palette);

    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.minFilter = THREE.LinearFilter;
    texture.magFilter = THREE.LinearFilter;
    texture.needsUpdate = true;

    const material = new THREE.SpriteMaterial({
      map: texture,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      depthTest: true,
      blending: THREE.AdditiveBlending,
    });

    const sprite = new THREE.Sprite(material);
    const aspect = canvas.width / canvas.height;
    sprite.scale.set(spec.scale * 1.1 * aspect * 0.28, spec.scale * 1.1 * 0.28, 1);
    sprite.renderOrder = 7;
    group.add(sprite);

    entries.push({ spec, sprite, material, texture, canvas });
  }

  // Re-paint once webfont Cormorant Garamond finishes loading for razor-sharp serif elegance
  if (typeof document !== 'undefined' && document.fonts && document.fonts.ready) {
    void document.fonts.ready.then(() => {
      for (const entry of entries) {
        paintQuoteCanvas(
          entry.canvas,
          entry.spec.text,
          Boolean(entry.spec.primary),
          activePalette,
        );
        entry.texture.needsUpdate = true;
      }
    });
  }

  const updatePalette = (nextPalette: BouquetPalette) => {
    activePalette = nextPalette;
    for (const entry of entries) {
      paintQuoteCanvas(
        entry.canvas,
        entry.spec.text,
        Boolean(entry.spec.primary),
        nextPalette,
      );
      entry.texture.needsUpdate = true;
    }
  };

  const setVisible = (visible: boolean) => {
    enabled = visible;
    group.visible = visible;
  };

  const updateState = (timeline: number, elapsed: number) => {
    if (!enabled) {
      group.visible = false;
      return;
    }
    group.visible = true;

    // Pull text gently outward as the single bud expands into the full 360° bouquet
    const spread = smoothstep(0.28, 0.72, timeline);

    for (let i = 0; i < entries.length; i++) {
      const { spec, sprite, material } = entries[i];
      const reveal = smoothstep(spec.revealStart, spec.revealEnd, timeline);
      if (reveal <= 0.005) {
        sprite.visible = false;
        continue;
      }
      sprite.visible = true;

      const angle = spec.angleOffset + elapsed * spec.speed;
      // Start tighter around the hero bud, widen smoothly to orbit the full dome
      const rad = spec.primary
        ? THREE.MathUtils.lerp(1.9, spec.radius, spread)
        : spec.radius;
      const bob = Math.sin(elapsed * 0.85 + i * 1.37) * 0.14;
      const x = Math.sin(angle) * rad;
      const z = Math.cos(angle) * rad * (spec.tier === 'upper' ? 0.92 : 1.0);
      const y = spec.yBase + bob;

      sprite.position.set(x, y, z);

      // Gentle breathing glow twinkle
      const pulse = 0.82 + 0.18 * Math.sin(elapsed * 1.9 + i * 2.1);
      material.opacity = reveal * (spec.primary ? 0.95 : 0.78) * pulse;
    }
  };

  const dispose = () => {
    for (const entry of entries) {
      entry.texture.dispose();
      entry.material.dispose();
    }
  };

  return { group, setVisible, updatePalette, updateState, dispose };
}
