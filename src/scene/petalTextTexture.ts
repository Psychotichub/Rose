import * as THREE from 'three';

const PETAL_PHRASES = [
  'I love u',
  'Mi vida',
  'Mi niña',
  'Te amo',
  'Mi amor',
  'Forever yours',
  'Mi cielo',
  'Eres mi todo',
  'My whole heart',
  'Always & always',
  'You & me',
  'Endless love',
  'With all my heart',
  'Para siempre',
  'Sweetheart',
  'My favorite soul',
  'Amor mío',
  'Yours truly',
];

let cachedTexture: THREE.CanvasTexture | null = null;
let cachedCanvas: HTMLCanvasElement | null = null;
let fontRefreshBound = false;

function paintPetalTextAtlas(canvas: HTMLCanvasElement): void {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const W = canvas.width;
  const H = canvas.height;
  ctx.clearRect(0, 0, W, H);
  // Transparent dark backing so shader uses RGB brightness / alpha cleanly
  ctx.fillStyle = '#000000';
  ctx.fillRect(0, 0, W, H);

  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';

  // Pack ultra-fine calligraphic rows densely so petals look woven from microscopic glowing poetry
  const rowCount = 84;
  const rowHeight = H / rowCount;
  let phraseIdx = 0;

  for (let row = 0; row < rowCount; row++) {
    const y = (row + 0.5) * rowHeight;
    let x = -((row * 89) % 260);
    const fontSize = row % 3 === 0 ? 19 : row % 2 === 0 ? 17 : 15;
    const isBoldRow = row % 3 === 0;
    ctx.font = `italic ${isBoldRow ? 600 : 500} ${fontSize}px "Cormorant Garamond", Georgia, serif`;

    while (x < W + 160) {
      const phrase = PETAL_PHRASES[phraseIdx % PETAL_PHRASES.length];
      phraseIdx += 1;

      const textWidth = ctx.measureText(phrase).width;

      // Crisp micro-glow so ultra-small letters stay distinct and legible up close
      ctx.save();
      ctx.shadowColor = 'rgba(255, 255, 255, 0.7)';
      ctx.shadowBlur = isBoldRow ? 2.2 : 1.4;
      ctx.fillStyle = isBoldRow ? 'rgba(255, 255, 255, 1.0)' : 'rgba(240, 232, 238, 0.9)';
      ctx.fillText(phrase, x, y);
      ctx.restore();

      const sepX = x + textWidth + 7;
      ctx.fillStyle = 'rgba(255, 255, 255, 0.75)';
      ctx.beginPath();
      ctx.arc(sepX, y + 0.5, 1.0, 0, Math.PI * 2);
      ctx.fill();

      x += textWidth + 14;
    }
  }
}

/**
 * Shared procedural high-DPI typographic atlas rendered onto an offscreen canvas.
 * Embedded inside every 3D rose petal and revealed sharply when zoomed in.
 */
export function getPetalTextTexture(maxAnisotropy = 4): THREE.CanvasTexture {
  if (cachedTexture) {
    return cachedTexture;
  }

  const canvas = document.createElement('canvas');
  canvas.width = 2048;
  canvas.height = 2048;
  paintPetalTextAtlas(canvas);

  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.magFilter = THREE.LinearFilter;
  texture.generateMipmaps = true;
  texture.anisotropy = Math.min(8, Math.max(1, maxAnisotropy));
  texture.colorSpace = THREE.NoColorSpace; // used as luminous luminance mask in shader
  texture.needsUpdate = true;

  cachedCanvas = canvas;
  cachedTexture = texture;

  if (!fontRefreshBound && typeof document !== 'undefined' && document.fonts?.ready) {
    fontRefreshBound = true;
    void document.fonts.ready.then(() => {
      if (cachedCanvas && cachedTexture) {
        paintPetalTextAtlas(cachedCanvas);
        cachedTexture.needsUpdate = true;
      }
    });
  }

  return texture;
}
