import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { BokehPass } from 'three/addons/postprocessing/BokehPass.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import {
  buildAccentFlowers,
  buildAtmosphere,
  buildButterflies,
  buildRibbonAndHeart,
  AtmosphereSystem,
  ButterflySystem,
  RibbonAndHeartSystem,
} from './bouquetExtras';
import { buildGalaxyBackdrop, GalaxyBackdropSystem } from './galaxyBackdrop';
import { buildLoveTextLayer, LoveTextSystem } from './loveTextLayer';
import { BOUQUET_PALETTES, getPlacementsForFlower, RIBBON_WAIST_Y } from './palettes';
import { BotanicalPbrTextures, getBotanicalPbrTextures } from './petalPbrTextures';
import { getPetalTextTexture } from './petalTextTexture';
import { buildRose, BuiltRose } from './roseBuilder';
import {
  AnimationStyleId,
  AnimationStyleOption,
  BouquetPalette,
  FlowerStyleId,
  FlowerStyleOption,
  PaletteId,
} from './types';

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = THREE.MathUtils.clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

/** Full source duration before trimming the opening 4s intro (seconds at 1× speed) */
const FULL_CYCLE_SEC = 22.0;
const TRIM_START_SEC = 4.0;
const TIMELINE_START = TRIM_START_SEC / FULL_CYCLE_SEC;
/** Visible duration of the bloom film after skipping the first 4s */
export const VISIBLE_DURATION_SEC = FULL_CYCLE_SEC - TRIM_START_SEC;

interface CameraKeyframe {
  t: number;
  yaw: number;
  elev: number;
  dist: number;
  targetY: number;
  targetZ: number;
  fov: number;
}

export const ANIMATION_STYLES: AnimationStyleOption[] = [
  { id: 'cinema', name: 'Cinema', description: 'Sweeping 5-act crane reveal' },
  { id: 'poetry', name: 'Poetry Zoom', description: 'Zoom to petal text & pull wide' },
  { id: 'orbit', name: '360° Orbit', description: 'Continuous full-dome glide' },
  { id: 'macro', name: 'Petal Drift', description: 'Close-up poetry sweep' },
  { id: 'spiral', name: 'Spiral Rise', description: 'Helix ascending from heart' },
  { id: 'heartbeat', name: 'Heartbeat', description: 'Tender pulsing hero frame' },
  { id: 'halo', name: 'Halo Tilt', description: 'Overhead crown to hero arc' },
  { id: 'waltz', name: 'Waltz', description: 'Figure-8 ballroom sway' },
  { id: 'spotlight', name: 'Spotlight', description: 'Ribbon bow to starry crown' },
  { id: 'pendulum', name: 'Pendulum', description: 'Soft arc across the blooms' },
  { id: 'stardust', name: 'Stardust', description: 'Deep cosmic pull-back' },
];

export const FLOWER_STYLES: FlowerStyleOption[] = [
  { id: 'rose', name: 'Rose', description: 'Velvet spiral unfurling bloom' },
  { id: 'peony', name: 'Peony', description: 'Lush ruffled cloud of romance' },
  { id: 'tulip', name: 'Tulip', description: 'Tall sculpted goblet chalice' },
  { id: 'camellia', name: 'Camellia', description: 'Porcelain rosette of devotion' },
  { id: 'carnation', name: 'Carnation', description: 'Scalloped petals of deep love' },
  { id: 'hibiscus', name: 'Hibiscus', description: 'Velvet trumpet of passion' },
  { id: 'lily', name: 'Lily', description: 'Star-burst reflexed petals' },
  { id: 'lotus', name: 'Lotus', description: 'Tiered serene water blossom' },
  { id: 'sakura', name: 'Sakura', description: 'Fluttering cherry blossom' },
];

const CINEMATIC_KEYFRAMES: CameraKeyframe[] = [
  // Act I: Intimate close-up on the awakening upright crown rosebud
  { t: 0.0, yaw: -0.34, elev: 0.42, dist: 3.3, targetY: 2.18, targetZ: 0.0, fov: 35 },
  // Act II: Rising arc peering right into the opening velvet spiral & woven love text
  { t: 0.18, yaw: 0.28, elev: 0.64, dist: 3.6, targetY: 2.16, targetZ: 0.0, fov: 38 },
  // Act IIIa: Graceful hero portrait pull-back as the upper ring unfurls
  { t: 0.38, yaw: -0.22, elev: 0.26, dist: 6.1, targetY: 0.72, targetZ: 0.0, fov: 41 },
  // Act IIIb: Sweeping right-flank crane rise as the full circular 360° bouquet blooms
  { t: 0.56, yaw: 0.62, elev: 0.28, dist: 8.85, targetY: 0.18, targetZ: 0.0, fov: 44 },
  // Act IV: Tender downward crane dip spotlighting the golden ribbon bow & pink heart
  { t: 0.72, yaw: -0.26, elev: -0.14, dist: 6.95, targetY: -1.18, targetZ: 0.22, fov: 39 },
  // Act V: Majestic wide hero reveal framing the entire circular arrangement & stardust halo
  { t: 0.88, yaw: 0.06, elev: 0.08, dist: 10.65, targetY: -0.25, targetZ: 0.0, fov: 42 },
  { t: 1.0, yaw: 0.0, elev: 0.06, dist: 10.65, targetY: -0.28, targetZ: 0.0, fov: 42 },
];

const ORBIT_KEYFRAMES: CameraKeyframe[] = [
  { t: 0.0, yaw: 0.0, elev: 0.14, dist: 9.6, targetY: 0.05, targetZ: 0.0, fov: 42 },
  { t: 0.25, yaw: Math.PI * 0.5, elev: 0.28, dist: 10.4, targetY: -0.05, targetZ: 0.0, fov: 43 },
  { t: 0.52, yaw: Math.PI, elev: 0.18, dist: 10.8, targetY: -0.12, targetZ: 0.0, fov: 43 },
  { t: 0.78, yaw: Math.PI * 1.5, elev: 0.24, dist: 10.4, targetY: -0.1, targetZ: 0.0, fov: 42 },
  { t: 1.0, yaw: Math.PI * 2.0, elev: 0.12, dist: 10.65, targetY: -0.22, targetZ: 0.0, fov: 42 },
];

const MACRO_KEYFRAMES: CameraKeyframe[] = [
  { t: 0.0, yaw: -0.22, elev: 0.56, dist: 3.35, targetY: 2.16, targetZ: 0.0, fov: 35 },
  { t: 0.24, yaw: 0.34, elev: 0.48, dist: 3.75, targetY: 1.98, targetZ: 0.0, fov: 36 },
  { t: 0.45, yaw: -0.45, elev: 0.32, dist: 4.85, targetY: 1.25, targetZ: 0.0, fov: 38 },
  { t: 0.66, yaw: 0.42, elev: -0.08, dist: 5.4, targetY: -0.55, targetZ: 0.15, fov: 37 },
  { t: 0.86, yaw: -0.1, elev: 0.14, dist: 9.8, targetY: -0.18, targetZ: 0.0, fov: 42 },
  { t: 1.0, yaw: 0.0, elev: 0.08, dist: 10.65, targetY: -0.26, targetZ: 0.0, fov: 42 },
];

const SPIRAL_KEYFRAMES: CameraKeyframe[] = [
  { t: 0.0, yaw: -0.45, elev: -0.22, dist: 6.2, targetY: -1.62, targetZ: 0.35, fov: 39 },
  { t: 0.28, yaw: Math.PI * 0.45, elev: -0.02, dist: 8.6, targetY: -0.55, targetZ: 0.1, fov: 41 },
  { t: 0.56, yaw: Math.PI * 1.15, elev: 0.42, dist: 10.1, targetY: 0.45, targetZ: 0.0, fov: 43 },
  { t: 0.8, yaw: Math.PI * 1.75, elev: 0.56, dist: 10.4, targetY: 0.25, targetZ: 0.0, fov: 43 },
  { t: 1.0, yaw: Math.PI * 2.0, elev: 0.1, dist: 10.65, targetY: -0.26, targetZ: 0.0, fov: 42 },
];

const HEARTBEAT_KEYFRAMES: CameraKeyframe[] = [
  { t: 0.0, yaw: -0.06, elev: 0.06, dist: 10.2, targetY: -0.18, targetZ: 0.0, fov: 42 },
  { t: 0.5, yaw: 0.08, elev: 0.1, dist: 9.9, targetY: -0.2, targetZ: 0.0, fov: 41 },
  { t: 1.0, yaw: 0.0, elev: 0.06, dist: 10.45, targetY: -0.25, targetZ: 0.0, fov: 42 },
];

const HALO_KEYFRAMES: CameraKeyframe[] = [
  // Overhead mandala gaze descending gracefully over the circular crown
  { t: 0.0, yaw: -0.35, elev: 0.94, dist: 7.4, targetY: 0.65, targetZ: 0.0, fov: 40 },
  { t: 0.28, yaw: 0.65, elev: 0.86, dist: 8.6, targetY: 0.35, targetZ: 0.0, fov: 42 },
  { t: 0.58, yaw: 1.55, elev: 0.48, dist: 9.8, targetY: 0.05, targetZ: 0.0, fov: 43 },
  { t: 0.82, yaw: 2.35, elev: 0.24, dist: 10.4, targetY: -0.18, targetZ: 0.0, fov: 42 },
  { t: 1.0, yaw: Math.PI, elev: 0.14, dist: 10.65, targetY: -0.24, targetZ: 0.0, fov: 42 },
];

const WALTZ_KEYFRAMES: CameraKeyframe[] = [
  { t: 0.0, yaw: -0.58, elev: 0.12, dist: 8.8, targetY: 0.15, targetZ: 0.0, fov: 41 },
  { t: 0.25, yaw: 0.52, elev: 0.32, dist: 9.4, targetY: 0.05, targetZ: 0.0, fov: 42 },
  { t: 0.5, yaw: -0.48, elev: -0.04, dist: 9.9, targetY: -0.22, targetZ: 0.0, fov: 42 },
  { t: 0.75, yaw: 0.42, elev: 0.22, dist: 10.2, targetY: -0.16, targetZ: 0.0, fov: 42 },
  { t: 1.0, yaw: 0.0, elev: 0.1, dist: 10.55, targetY: -0.22, targetZ: 0.0, fov: 42 },
];

const SPOTLIGHT_KEYFRAMES: CameraKeyframe[] = [
  // Low heroic reveal starting right at the golden ribbon & glowing heart
  { t: 0.0, yaw: 0.14, elev: -0.36, dist: 5.0, targetY: -1.55, targetZ: 0.32, fov: 37 },
  { t: 0.28, yaw: -0.18, elev: -0.16, dist: 6.1, targetY: -0.65, targetZ: 0.16, fov: 39 },
  { t: 0.56, yaw: 0.22, elev: 0.14, dist: 7.4, targetY: 0.58, targetZ: 0.0, fov: 40 },
  { t: 0.8, yaw: -0.08, elev: 0.34, dist: 9.3, targetY: 0.12, targetZ: 0.0, fov: 42 },
  { t: 1.0, yaw: 0.0, elev: 0.08, dist: 10.65, targetY: -0.24, targetZ: 0.0, fov: 42 },
];

const PENDULUM_KEYFRAMES: CameraKeyframe[] = [
  { t: 0.0, yaw: -0.82, elev: 0.14, dist: 9.8, targetY: -0.12, targetZ: 0.0, fov: 42 },
  { t: 0.34, yaw: 0.78, elev: 0.18, dist: 9.6, targetY: -0.14, targetZ: 0.0, fov: 42 },
  { t: 0.68, yaw: -0.66, elev: 0.12, dist: 10.1, targetY: -0.2, targetZ: 0.0, fov: 42 },
  { t: 1.0, yaw: 0.0, elev: 0.1, dist: 10.55, targetY: -0.22, targetZ: 0.0, fov: 42 },
];

const STARDUST_KEYFRAMES: CameraKeyframe[] = [
  // Intimate opening inside the crown widening into a sweeping deep-galaxy miniature
  { t: 0.0, yaw: -0.18, elev: 0.44, dist: 3.6, targetY: 1.95, targetZ: 0.0, fov: 36 },
  { t: 0.24, yaw: 0.28, elev: 0.24, dist: 7.2, targetY: 0.45, targetZ: 0.0, fov: 43 },
  { t: 0.56, yaw: -0.32, elev: 0.14, dist: 16.8, targetY: -0.2, targetZ: 0.0, fov: 48 },
  { t: 0.8, yaw: 0.16, elev: 0.1, dist: 14.2, targetY: -0.24, targetZ: 0.0, fov: 45 },
  { t: 1.0, yaw: 0.0, elev: 0.08, dist: 10.85, targetY: -0.24, targetZ: 0.0, fov: 42 },
];

const POETRY_KEYFRAMES: CameraKeyframe[] = [
  // Act I: Ultra-close opening right inside the hero flower's glowing petal text layer
  { t: 0.0, yaw: -0.06, elev: 0.84, dist: 1.52, targetY: 2.4, targetZ: -0.45, fov: 36 },
  // Act IIa: Crystal-clear close hold as the petals unfurl and woven quotes fill the frame
  { t: 0.22, yaw: 0.04, elev: 0.78, dist: 1.58, targetY: 2.38, targetZ: -0.45, fov: 35 },
  // Act IIb: Slow intimate pan across the curved velvet petals to read the woven text
  { t: 0.42, yaw: 0.28, elev: 0.72, dist: 1.72, targetY: 2.32, targetZ: -0.43, fov: 35 },
  // Act III: Glide close across the front bloom layer & drifting golden love quotes
  { t: 0.6, yaw: 0.14, elev: 0.26, dist: 2.18, targetY: 1.12, targetZ: 1.05, fov: 36 },
  // Act IV: Sweeping crane pull-out revealing the full blooming circular bouquet & heart
  { t: 0.84, yaw: -0.22, elev: 0.15, dist: 9.85, targetY: -0.12, targetZ: 0.0, fov: 41 },
  // Act V: Majestic wide cinema hold showcasing the entire arrangement
  { t: 1.0, yaw: 0.0, elev: 0.08, dist: 11.35, targetY: -0.24, targetZ: 0.0, fov: 42 },
];

const STYLE_KEYFRAMES: Record<AnimationStyleId, CameraKeyframe[]> = {
  cinema: CINEMATIC_KEYFRAMES,
  poetry: POETRY_KEYFRAMES,
  orbit: ORBIT_KEYFRAMES,
  macro: MACRO_KEYFRAMES,
  spiral: SPIRAL_KEYFRAMES,
  heartbeat: HEARTBEAT_KEYFRAMES,
  halo: HALO_KEYFRAMES,
  waltz: WALTZ_KEYFRAMES,
  spotlight: SPOTLIGHT_KEYFRAMES,
  pendulum: PENDULUM_KEYFRAMES,
  stardust: STARDUST_KEYFRAMES,
};

function createBacklightTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createRadialGradient(256, 256, 12, 256, 256, 256);
    grad.addColorStop(0, 'rgba(255, 255, 255, 0.52)');
    grad.addColorStop(0.28, 'rgba(255, 255, 255, 0.24)');
    grad.addColorStop(0.62, 'rgba(255, 255, 255, 0.07)');
    grad.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 512, 512);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export interface EngineCallbacks {
  onProgress?: (progress: number) => void;
  onWebglError?: () => void;
}

export class RoseBouquetEngine {
  private container: HTMLElement;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private controls: OrbitControls;
  private bouquetRoot: THREE.Group;

  private roses: BuiltRose[] = [];
  private ribbonSystem: RibbonAndHeartSystem;
  private accentFlowers: RibbonAndHeartSystem;
  private butterflies: ButterflySystem;
  private atmosphere: AtmosphereSystem;
  private loveText: LoveTextSystem;
  private galaxy: GalaxyBackdropSystem;
  private auraSprite: THREE.Sprite;
  private auraTexture: THREE.CanvasTexture;
  private auraMaterial: THREE.SpriteMaterial;
  private envRenderTarget: THREE.WebGLRenderTarget;
  private keyLight: THREE.DirectionalLight;
  private rimLight: THREE.DirectionalLight;
  private hemiLight: THREE.HemisphereLight;
  private heartLight: THREE.PointLight;
  private composer: EffectComposer | null = null;
  private bokehPass: BokehPass | null = null;
  private bloomPass: UnrealBloomPass | null = null;
  private pbrTextures: BotanicalPbrTextures;

  private isSoftwareGl: boolean;
  private pixelRatio: number;
  private palette: BouquetPalette;

  private isPlaying = true;
  private playbackSpeed = 1.0;
  private animationStyle: AnimationStyleId = 'cinema';
  private flowerStyle: FlowerStyleId = 'rose';
  private loveTextEnabled = true;
  private petalTextTexture: THREE.Texture;
  private timeline = TIMELINE_START; // TIMELINE_START -> 1.0 (internal raw timeline)
  private elapsed = 0.0;
  private lastFrameTs = 0;
  private frameId = 0;
  private disposed = false;

  // Camera choreography state
  private userHasOrbited = false;
  private showcaseAngle = 0;
  private _desiredPos = new THREE.Vector3();
  private _desiredTarget = new THREE.Vector3();
  private lastFov = 42;
  private prevCamAzimuth: number | null = null;
  private prevCamPolar: number | null = null;
  private windX = 0;
  private windZ = 0;
  private windStrength = 0;
  private callbacks: EngineCallbacks;
  private lastReportedProgress = -1;
  private reportAccum = 0;
  private handleResizeBound: () => void;
  private handleContextLostBound: (e: Event) => void;
  private handleContextRestoredBound: () => void;
  private isExportResizing = false;

  constructor(
    container: HTMLElement,
    initialPaletteId: PaletteId,
    callbacks: EngineCallbacks = {},
    initialFlowerStyle: FlowerStyleId = 'rose',
  ) {
    this.container = container;
    this.callbacks = callbacks;
    this.palette = BOUQUET_PALETTES[initialPaletteId];
    this.flowerStyle = initialFlowerStyle;

    // Detect software WebGL via renderer string (for pacing/cost only; identical scene content)
    this.isSoftwareGl = (() => {
      try {
        const gl = document.createElement('canvas').getContext('webgl2');
        if (!gl) return true;
        const ext = gl.getExtension('WEBGL_debug_renderer_info');
        const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
        const gpu = String(gl.getParameter(param));
        gl.getExtension('WEBGL_lose_context')?.loseContext();
        return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
      } catch {
        return true;
      }
    })();

    this.pixelRatio = this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2);

    try {
      this.renderer = new THREE.WebGLRenderer({
        antialias: !this.isSoftwareGl,
        powerPreference: 'high-performance',
        alpha: false,
        preserveDrawingBuffer: true,
      });
    } catch {
      this.callbacks.onWebglError?.();
      throw new Error('WebGL unavailable');
    }

    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 0.9;
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.setPixelRatio(this.pixelRatio);
    this.renderer.setClearColor(new THREE.Color(this.palette.backgroundHex), 1);

    const width = Math.max(1, container.clientWidth);
    const height = Math.max(1, container.clientHeight);
    this.renderer.setSize(width, height);
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(this.palette.backgroundHex);
    this.scene.fog = new THREE.FogExp2(this.palette.backgroundHex, 0.0085);

    // Procedural studio environment map (RoomEnvironment) for realistic velvet sheen, dewy clearcoat & gold reflections
    const pmremGenerator = new THREE.PMREMGenerator(this.renderer);
    this.envRenderTarget = pmremGenerator.fromScene(new RoomEnvironment(), 0.04);
    this.scene.environment = this.envRenderTarget.texture;
    this.scene.environmentIntensity = 0.22;
    pmremGenerator.dispose();

    // High-contrast warm/cool 3-point studio lighting rig + soft shadow mapping
    this.hemiLight = new THREE.HemisphereLight(
      new THREE.Color('#9cb4ee'),
      new THREE.Color(this.palette.roses.hero.velvet),
      0.26,
    );
    this.scene.add(this.hemiLight);

    this.keyLight = new THREE.DirectionalLight('#fff2e2', 2.05);
    this.keyLight.position.set(5.4, 7.2, 6.2);
    this.keyLight.castShadow = !this.isSoftwareGl;
    this.keyLight.shadow.mapSize.width = 2048;
    this.keyLight.shadow.mapSize.height = 2048;
    this.keyLight.shadow.camera.near = 1.0;
    this.keyLight.shadow.camera.far = 24.0;
    const d = 4.8;
    this.keyLight.shadow.camera.left = -d;
    this.keyLight.shadow.camera.right = d;
    this.keyLight.shadow.camera.top = d;
    this.keyLight.shadow.camera.bottom = -d;
    this.keyLight.shadow.bias = -0.0004;
    this.keyLight.shadow.normalBias = 0.025;
    this.keyLight.shadow.radius = 4.5;
    this.scene.add(this.keyLight);

    this.rimLight = new THREE.DirectionalLight('#b9d4ff', 0.72);
    this.rimLight.position.set(-5.2, 4.6, -6.5);
    this.scene.add(this.rimLight);

    this.camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 120);
    this.camera.position.set(0.0, 0.85, 5.1);

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = !this.isSoftwareGl;
    this.controls.dampingFactor = 0.06;
    this.controls.enablePan = false;
    this.controls.minDistance = 1.15;
    this.controls.maxDistance = 36.0;
    this.controls.maxPolarAngle = Math.PI * 0.72;
    this.controls.minPolarAngle = Math.PI * 0.18;
    this.controls.target.set(0, 0.55, 0.3);
    this.controls.update();

    this.controls.addEventListener('start', () => {
      this.userHasOrbited = true;
    });

    // Assemble the entire 3D particle bouquet centered on its vertical stem axis (z = 0 in world)
    this.bouquetRoot = new THREE.Group();
    this.bouquetRoot.position.z = 0.45;
    this.scene.add(this.bouquetRoot);

    // Warm emissive bounce light inside the crystal heart illuminating the lower petals & stems
    this.heartLight = new THREE.PointLight(new THREE.Color(this.palette.heart.glow), 1.4, 8.0, 2.0);
    this.heartLight.position.set(0, RIBBON_WAIST_Y + 0.12, 0.42);
    this.bouquetRoot.add(this.heartLight);

    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    this.petalTextTexture = getPetalTextTexture(maxAniso);
    this.pbrTextures = getBotanicalPbrTextures(maxAniso);

    this.rebuildFlowers();

    this.ribbonSystem = buildRibbonAndHeart(this.palette, this.pixelRatio);
    this.bouquetRoot.add(this.ribbonSystem.group);

    this.accentFlowers = buildAccentFlowers(this.palette, this.pixelRatio);
    this.bouquetRoot.add(this.accentFlowers.group);

    this.butterflies = buildButterflies(this.palette, this.pixelRatio);
    this.bouquetRoot.add(this.butterflies.group);

    this.loveText = buildLoveTextLayer(this.palette);
    this.bouquetRoot.add(this.loveText.group);

    this.galaxy = buildGalaxyBackdrop(this.palette, this.pixelRatio);
    this.scene.add(this.galaxy.group);

    this.atmosphere = buildAtmosphere(this.palette, this.pixelRatio);
    this.scene.add(this.atmosphere.group);

    // Soft volumetric radial backlight aura behind the bouquet for cinema depth
    this.auraTexture = createBacklightTexture();
    this.auraMaterial = new THREE.SpriteMaterial({
      map: this.auraTexture,
      color: new THREE.Color(this.palette.roses.hero.mid),
      transparent: true,
      opacity: 0.18,
      depthWrite: false,
      depthTest: true,
      blending: THREE.AdditiveBlending,
    });
    this.auraSprite = new THREE.Sprite(this.auraMaterial);
    this.auraSprite.position.set(0, -0.1, 0);
    this.auraSprite.scale.set(15.0, 15.0, 1);
    this.auraSprite.renderOrder = -1;
    this.scene.add(this.auraSprite);

    // Post-processing pipeline (GPU only): optical Depth of Field (BokehPass) + subtle emissive bloom + ACES output
    if (!this.isSoftwareGl) {
      this.composer = new EffectComposer(this.renderer);
      this.composer.setPixelRatio(this.pixelRatio);
      this.composer.setSize(width, height);
      this.composer.addPass(new RenderPass(this.scene, this.camera));

      const bokeh = new BokehPass(this.scene, this.camera, {
        focus: 9.0,
        aperture: 0.00028,
        maxblur: 0.0014,
      });
      // Hide non-solid Points & Sprites ONLY during BokehPass depth pre-pass so stars/stipples don't write square depth quads
      const origBokehRender = bokeh.render.bind(bokeh);
      bokeh.render = (renderer, writeBuffer, readBuffer, deltaTime, maskActive) => {
        const hidden: THREE.Object3D[] = [];
        this.scene.traverse((obj) => {
          if (obj.visible && (obj instanceof THREE.Points || obj instanceof THREE.Sprite)) {
            obj.visible = false;
            hidden.push(obj);
          }
        });
        origBokehRender(renderer, writeBuffer, readBuffer, deltaTime, maskActive);
        for (let i = 0; i < hidden.length; i++) {
          hidden[i].visible = true;
        }
      };
      this.bokehPass = bokeh;
      this.composer.addPass(bokeh);

      this.bloomPass = new UnrealBloomPass(
        new THREE.Vector2(width, height),
        0.14,
        0.32,
        0.96,
      );
      this.composer.addPass(this.bloomPass);
      this.composer.addPass(new OutputPass());
    }

    this.snapCameraToTimeline(this.timeline);
    this.updateAllSubsystems(0.016);

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    this.handleResizeBound = this.handleResize.bind(this);
    this.handleContextLostBound = (e: Event) => {
      e.preventDefault();
      this.stopLoop();
    };
    this.handleContextRestoredBound = () => {
      this.startLoop();
    };

    window.addEventListener('resize', this.handleResizeBound);
    window.addEventListener('orientationchange', this.handleResizeBound);
    this.renderer.domElement.addEventListener('webglcontextlost', this.handleContextLostBound);
    this.renderer.domElement.addEventListener('webglcontextrestored', this.handleContextRestoredBound);

    this.startLoop();
  }

  private startLoop() {
    this.lastFrameTs = performance.now();
    this.tick();
  }

  private stopLoop() {
    cancelAnimationFrame(this.frameId);
    window.clearTimeout(this.frameId);
  }

  private afterDraw(cb: () => void) {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    if (!gl || typeof gl.fenceSync !== 'function') {
      this.frameId = window.setTimeout(cb, 80);
      return;
    }
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) {
        if (sync) gl.deleteSync(sync);
        return;
      }
      const state = sync ? gl.getSyncParameter(sync, gl.SYNC_STATUS) : gl.SIGNALED;
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private tick = () => {
    if (this.disposed) return;

    const now = performance.now();
    const rawDelta = Math.min(0.08, Math.max(0.001, (now - this.lastFrameTs) / 1000));
    this.lastFrameTs = now;

    this.elapsed += rawDelta;

    if (this.isPlaying) {
      if (this.timeline < 1.0) {
        this.timeline = Math.min(1.0, this.timeline + (rawDelta * this.playbackSpeed) / FULL_CYCLE_SEC);
      }
    }

    this.updateAllSubsystems(rawDelta);

    // Directed 5-act cinematic camera choreography + continuous gentle 360° turntable
    if (!this.userHasOrbited) {
      const pose = this.computeCameraPose(this.timeline, true);

      if (pose.showcaseBlend > 0.001 && this.isPlaying) {
        this.showcaseAngle += rawDelta * 0.14 * pose.showcaseBlend * this.playbackSpeed;
      }

      const dampK = this.isSoftwareGl ? 1.0 : 1.0 - Math.exp(-3.4 * rawDelta);
      this.camera.position.lerp(this._desiredPos, dampK);
      this.controls.target.lerp(this._desiredTarget, dampK);

      if (Math.abs(pose.fov - this.lastFov) > 0.02) {
        this.lastFov = THREE.MathUtils.lerp(this.lastFov, pose.fov, dampK);
        this.camera.fov = this.lastFov;
        this.camera.updateProjectionMatrix();
      }
    }

    // Subtle breathing pulse on volumetric backlight aura (style-reactive, restrained for rich contrast)
    let auraPulse = 0.14 + 0.05 * Math.sin(this.elapsed * 0.8) + 0.07 * this.timeline;
    if (this.animationStyle === 'heartbeat') {
      const beatPhase = (this.elapsed * 0.92) % 1.0;
      const lub = Math.exp(-Math.pow((beatPhase - 0.12) * 15, 2));
      const dub = Math.exp(-Math.pow((beatPhase - 0.28) * 18, 2)) * 0.65;
      auraPulse = 0.12 + (lub + dub) * 0.18 + 0.06 * this.timeline;
    } else if (this.animationStyle === 'stardust') {
      auraPulse =
        0.16 + 0.06 * Math.sin(this.elapsed * 1.15) + 0.04 * Math.sin(this.elapsed * 2.6) + 0.08 * this.timeline;
    } else if (this.animationStyle === 'spotlight') {
      auraPulse = 0.12 + 0.14 * smoothstep(0.1, 0.85, this.timeline) + 0.04 * Math.sin(this.elapsed * 0.9);
    } else if (this.animationStyle === 'poetry') {
      const textZoomBand = 1.0 - smoothstep(0.56, 0.78, this.timeline);
      auraPulse = THREE.MathUtils.lerp(0.18, 0.08, textZoomBand) + 0.03 * Math.sin(this.elapsed * 0.75);
    }
    this.auraMaterial.opacity = auraPulse;
    const heartReveal = smoothstep(0.68, 0.86, this.timeline);
    this.heartLight.intensity = (0.9 + Math.max(0, Math.sin(this.elapsed * 2.8)) * 0.7) * heartReveal;

    this.controls.update();
    if (this.composer && this.bokehPass) {
      const focusDist = this.camera.position.distanceTo(this.controls.target);
      const bokehUniforms = this.bokehPass.uniforms as Record<string, THREE.IUniform>;
      bokehUniforms.focus.value = focusDist;
      if (this.animationStyle === 'poetry') {
        const textZoomBand = 1.0 - smoothstep(0.56, 0.78, this.timeline);
        // Very subtle optical depth of field so both close petal text and background stars stay crisp
        bokehUniforms.aperture.value = THREE.MathUtils.lerp(0.00024, 0.00032, textZoomBand);
        bokehUniforms.maxblur.value = THREE.MathUtils.lerp(0.0012, 0.0018, textZoomBand);
      } else {
        bokehUniforms.aperture.value = 0.00028;
        bokehUniforms.maxblur.value = 0.0014;
      }
      this.composer.render();
    } else {
      this.renderer.render(this.scene, this.camera);
    }

    // Throttle progress notifications to React UI (~15Hz max)
    const normProgress = this.getTimeline();
    this.reportAccum += rawDelta;
    if (
      this.callbacks.onProgress &&
      this.reportAccum >= 0.065 &&
      Math.abs(normProgress - this.lastReportedProgress) > 0.002
    ) {
      this.reportAccum = 0;
      this.lastReportedProgress = normProgress;
      this.callbacks.onProgress(normProgress);
    }

    if (this.isSoftwareGl) {
      this.afterDraw(this.tick);
    } else {
      this.frameId = requestAnimationFrame(this.tick);
    }
  };

  private updateAllSubsystems(delta: number) {
    // Style-responsive bouquet buoyancy & gentle pulse
    let floatAmp = 0.08;
    let swayAmp = 0.04;
    let tiltZ = 0.0;
    let scalePulse = 1.0;
    if (this.animationStyle === 'heartbeat') {
      const beatPhase = (this.elapsed * 0.92) % 1.0;
      const lub = Math.exp(-Math.pow((beatPhase - 0.12) * 15, 2));
      const dub = Math.exp(-Math.pow((beatPhase - 0.28) * 18, 2)) * 0.6;
      scalePulse = 1.0 + (lub + dub) * 0.036;
      floatAmp = 0.11;
      swayAmp = 0.065;
    } else if (this.animationStyle === 'orbit' || this.animationStyle === 'spiral' || this.animationStyle === 'halo') {
      floatAmp = 0.1;
      swayAmp = 0.025;
    } else if (this.animationStyle === 'waltz') {
      floatAmp = 0.14;
      swayAmp = 0.09;
      tiltZ = Math.sin(this.elapsed * 0.42) * 0.045;
    } else if (this.animationStyle === 'pendulum') {
      floatAmp = 0.075;
      swayAmp = 0.05;
      scalePulse = 1.0 + Math.sin(this.elapsed * 0.52) * 0.014;
    } else if (this.animationStyle === 'spotlight') {
      floatAmp = 0.055;
      swayAmp = 0.02;
    } else if (this.animationStyle === 'stardust') {
      floatAmp = 0.12;
      swayAmp = 0.055;
    } else if (this.animationStyle === 'macro') {
      floatAmp = 0.06;
      swayAmp = 0.055;
    } else if (this.animationStyle === 'poetry') {
      const textZoomBand = 1.0 - smoothstep(0.56, 0.78, this.timeline);
      floatAmp = THREE.MathUtils.lerp(0.09, 0.015, textZoomBand);
      swayAmp = THREE.MathUtils.lerp(0.035, 0.008, textZoomBand);
    }

    this.bouquetRoot.position.y = Math.sin(this.elapsed * 0.72) * floatAmp;
    this.bouquetRoot.rotation.y = Math.sin(this.elapsed * 0.28) * swayAmp;
    this.bouquetRoot.rotation.z = tiltZ;
    this.bouquetRoot.scale.setScalar(scalePulse);

    // Compute smooth rotational wind drag from manual orbiting or auto-camera rotation
    const dx = this.camera.position.x - this.controls.target.x;
    const dy = this.camera.position.y - this.controls.target.y;
    const dz = this.camera.position.z - this.controls.target.z;
    const dist = Math.max(0.1, Math.hypot(dx, dy, dz));
    const azim = Math.atan2(dx, dz);
    const polar = Math.acos(THREE.MathUtils.clamp(dy / dist, -1, 1));

    let azimSpeed = 0;
    let polarSpeed = 0;
    const safeDelta = Math.max(0.008, delta);
    if (this.prevCamAzimuth !== null && this.prevCamPolar !== null) {
      const dAzimRaw = azim - this.prevCamAzimuth;
      const dAzim = Math.atan2(Math.sin(dAzimRaw), Math.cos(dAzimRaw));
      const dPolar = polar - this.prevCamPolar;
      azimSpeed = THREE.MathUtils.clamp(dAzim / safeDelta, -3.2, 3.2);
      polarSpeed = THREE.MathUtils.clamp(dPolar / safeDelta, -2.2, 2.2);
    }
    this.prevCamAzimuth = azim;
    this.prevCamPolar = polar;

    const ambientGust = 0.25 + 0.25 * Math.sin(this.elapsed * 0.28);
    const targetWindX = THREE.MathUtils.clamp(
      azimSpeed * 0.55 + Math.sin(this.elapsed * 0.62) * 0.14,
      -1.35,
      1.35,
    );
    const targetWindZ = THREE.MathUtils.clamp(
      polarSpeed * 0.45 + Math.cos(this.elapsed * 0.48) * 0.11,
      -1.1,
      1.1,
    );
    const speedMag = Math.min(1.0, Math.hypot(azimSpeed, polarSpeed) * 0.42);
    const targetStrength = THREE.MathUtils.clamp(ambientGust * 0.45 + speedMag, 0, 1);

    const windDamp = 1 - Math.exp(-4.2 * Math.max(0.001, delta));
    this.windX += (targetWindX - this.windX) * windDamp;
    this.windZ += (targetWindZ - this.windZ) * windDamp;
    this.windStrength += (targetStrength - this.windStrength) * windDamp;

    for (const rose of this.roses) {
      rose.updateState(this.timeline, this.elapsed, this.windX, this.windZ, this.windStrength);
    }
    this.ribbonSystem.updateState(
      this.timeline,
      this.elapsed,
      this.windX,
      this.windZ,
      this.windStrength,
    );
    this.accentFlowers.updateState(this.timeline, this.elapsed);
    this.butterflies.updateState(this.timeline, this.elapsed, delta);
    this.loveText.updateState(this.timeline, this.elapsed);
    this.galaxy.updateState(this.elapsed, delta);
    this.atmosphere.updateState(this.timeline, this.elapsed, delta);
  }

  public setPlaying(playing: boolean) {
    this.isPlaying = playing;
    if (playing && this.timeline >= 0.999) {
      this.replay();
    }
  }

  public setSpeed(speed: number) {
    this.playbackSpeed = speed;
  }

  private rebuildFlowers() {
    for (const rose of this.roses) {
      this.bouquetRoot.remove(rose.group);
      rose.dispose();
    }
    this.roses = [];

    for (const placement of getPlacementsForFlower(this.flowerStyle)) {
      const built = buildRose(
        placement,
        this.palette,
        this.pixelRatio,
        this.petalTextTexture,
        this.pbrTextures,
        this.flowerStyle,
      );
      built.setTextEnabled(this.loveTextEnabled);
      this.roses.push(built);
      this.bouquetRoot.add(built.group);
    }
  }

  public setFlowerStyle(style: FlowerStyleId) {
    if (this.flowerStyle === style) return;
    this.flowerStyle = style;
    this.rebuildFlowers();
    this.updateAllSubsystems(0.016);
  }

  public setAnimationStyle(style: AnimationStyleId) {
    if (this.animationStyle === style) return;
    this.animationStyle = style;
    this.showcaseAngle = 0.0;
    this.userHasOrbited = false;
    if (style === 'poetry') {
      this.snapCameraToTimeline(this.timeline);
    }
  }

  private computeCameraPose(
    tRaw: number,
    includeMotion: boolean,
  ): { fov: number; showcaseBlend: number } {
    const kf = STYLE_KEYFRAMES[this.animationStyle];
    let a = kf[0];
    let b = kf[kf.length - 1];
    for (let i = 0; i < kf.length - 1; i++) {
      if (tRaw >= kf[i].t && tRaw <= kf[i + 1].t) {
        a = kf[i];
        b = kf[i + 1];
        break;
      }
    }
    const segLen = Math.max(0.0001, b.t - a.t);
    const u = THREE.MathUtils.clamp((tRaw - a.t) / segLen, 0, 1);
    // Ultra-smooth quintic smootherstep easing for zero-jerk steadicam transitions
    const ease = u * u * u * (u * (u * 6 - 15) + 10);

    let yaw = THREE.MathUtils.lerp(a.yaw, b.yaw, ease);
    let elev = THREE.MathUtils.lerp(a.elev, b.elev, ease);
    let distBase = THREE.MathUtils.lerp(a.dist, b.dist, ease);
    let targetY = THREE.MathUtils.lerp(a.targetY, b.targetY, ease);
    const targetZ = THREE.MathUtils.lerp(a.targetZ, b.targetZ, ease);
    const desiredFov = THREE.MathUtils.lerp(a.fov, b.fov, ease);

    const showcaseBlend =
      this.animationStyle === 'orbit' || this.animationStyle === 'halo'
        ? 1.0
        : this.animationStyle === 'heartbeat' ||
            this.animationStyle === 'waltz' ||
            this.animationStyle === 'pendulum'
          ? 0.0
          : smoothstep(0.92, 1.0, tRaw);

    if (includeMotion) {
      if (this.animationStyle === 'heartbeat') {
        const beatPhase = (this.elapsed * 0.92) % 1.0;
        const lub = Math.exp(-Math.pow((beatPhase - 0.12) * 15, 2));
        const dub = Math.exp(-Math.pow((beatPhase - 0.28) * 18, 2)) * 0.55;
        distBase -= (lub + dub) * 0.55;
        yaw += Math.sin(this.elapsed * 0.35) * 0.08;
        elev += Math.sin(this.elapsed * 0.25) * 0.05;
      } else if (this.animationStyle === 'waltz') {
        // Gentle figure-8 ballroom drift layered onto the waltz path
        yaw += Math.sin(this.elapsed * 0.42) * 0.26;
        elev += Math.sin(this.elapsed * 0.84) * 0.1;
        distBase += Math.cos(this.elapsed * 0.42) * 0.32;
      } else if (this.animationStyle === 'pendulum') {
        // Continuous serene side-to-side museum arc
        yaw += Math.sin(this.elapsed * 0.34) * 0.42;
        elev += Math.cos(this.elapsed * 0.68) * 0.04;
      } else if (this.animationStyle === 'halo') {
        yaw += this.showcaseAngle * 0.72 + Math.sin(this.elapsed * 0.24) * 0.05;
        elev += Math.sin(this.elapsed * 0.28) * 0.05;
      } else if (this.animationStyle === 'stardust') {
        yaw += this.showcaseAngle * 0.65 + Math.sin(this.elapsed * 0.24) * 0.06;
        elev += Math.sin(this.elapsed * 0.19) * 0.05;
      } else if (this.animationStyle === 'macro') {
        yaw += this.showcaseAngle + Math.sin(this.elapsed * 0.38) * 0.08;
        elev += Math.sin(this.elapsed * 0.29) * 0.06;
      } else if (this.animationStyle === 'poetry') {
        const textZoomBand = 1.0 - smoothstep(0.56, 0.78, tRaw);
        const breath = THREE.MathUtils.lerp(1.0, 0.25, textZoomBand);
        yaw += this.showcaseAngle * 0.8 + Math.sin(this.elapsed * 0.28) * 0.04 * breath;
        elev += Math.sin(this.elapsed * 0.22) * 0.03 * breath;
      } else {
        yaw += this.showcaseAngle + Math.sin(this.elapsed * 0.28) * 0.04;
        elev += Math.sin(this.elapsed * 0.21) * 0.045;
      }
    }

    // Exact trigonometric fit so both flower edges and crown/ribbon stay in frame
    // across phones (narrow portrait), tablets, square, desktop, and ultrawide screens.
    const aspect = Math.max(0.32, this.camera.aspect);
    const tanV = Math.tan(THREE.MathUtils.degToRad(desiredFov * 0.5));
    const tanH = tanV * aspect;

    let bouquetReveal = smoothstep(0.28, 0.5, tRaw);
    let requiredHalfW = THREE.MathUtils.lerp(2.15, 3.85, bouquetReveal);
    let requiredHalfH = THREE.MathUtils.lerp(1.9, 3.65, bouquetReveal);

    if (
      this.animationStyle === 'orbit' ||
      this.animationStyle === 'heartbeat' ||
      this.animationStyle === 'waltz' ||
      this.animationStyle === 'pendulum' ||
      this.animationStyle === 'halo'
    ) {
      bouquetReveal = 1.0;
      requiredHalfW = 3.85;
      requiredHalfH = 3.65;
    } else if (this.animationStyle === 'spiral' || this.animationStyle === 'spotlight') {
      bouquetReveal = smoothstep(0.15, 0.45, tRaw);
      requiredHalfW = THREE.MathUtils.lerp(2.8, 3.85, bouquetReveal);
      requiredHalfH = THREE.MathUtils.lerp(2.3, 3.65, bouquetReveal);
    } else if (this.animationStyle === 'stardust') {
      bouquetReveal = smoothstep(0.12, 0.42, tRaw);
      requiredHalfW = THREE.MathUtils.lerp(2.05, 4.1, bouquetReveal);
      requiredHalfH = THREE.MathUtils.lerp(1.85, 3.85, bouquetReveal);
    } else if (this.animationStyle === 'macro') {
      bouquetReveal = smoothstep(0.68, 0.9, tRaw);
      requiredHalfW = THREE.MathUtils.lerp(1.95, 3.85, bouquetReveal);
      requiredHalfH = THREE.MathUtils.lerp(1.75, 3.65, bouquetReveal);
    } else if (this.animationStyle === 'poetry') {
      // Zero clamping during the close-up text phase so the camera truly hugs the petals even on portrait phones
      const wideFactor = smoothstep(0.56, 0.84, tRaw);
      bouquetReveal = wideFactor;
      requiredHalfW = THREE.MathUtils.lerp(0.0, 3.9, wideFactor);
      requiredHalfH = THREE.MathUtils.lerp(0.0, 3.7, wideFactor);
    }

    const minFitDist = Math.max(requiredHalfW / tanH, requiredHalfH / tanV);
    const dist = Math.max(distBase, minFitDist);

    // On portrait screens, lift the bouquet slightly to leave open room above the dock
    const portraitLift = aspect < 0.85 ? (0.85 - Math.max(0.42, aspect)) * 0.72 * bouquetReveal : 0;
    targetY -= portraitLift;

    const cosE = Math.cos(elev);
    this._desiredTarget.set(0, targetY, targetZ);
    this._desiredPos.set(
      Math.sin(yaw) * cosE * dist,
      targetY + Math.sin(elev) * dist + 0.18,
      targetZ + Math.cos(yaw) * cosE * dist,
    );

    return { fov: desiredFov, showcaseBlend };
  }

  private snapCameraToTimeline(tRaw: number) {
    const pose = this.computeCameraPose(tRaw, false);
    this.controls.target.copy(this._desiredTarget);
    this.camera.position.copy(this._desiredPos);
    this.lastFov = pose.fov;
    this.camera.fov = pose.fov;
    this.camera.updateProjectionMatrix();
    this.controls.update();
    this.prevCamAzimuth = null;
    this.prevCamPolar = null;
  }

  public setTimeline(value: number) {
    const norm = THREE.MathUtils.clamp(value, 0, 1);
    this.timeline = TIMELINE_START + norm * (1 - TIMELINE_START);
    this.lastReportedProgress = norm;
    this.callbacks.onProgress?.(norm);
  }

  public replay() {
    this.timeline = TIMELINE_START;
    this.showcaseAngle = 0.0;
    this.userHasOrbited = false;
    this.isPlaying = true;
    this.lastReportedProgress = 0;
    this.snapCameraToTimeline(TIMELINE_START);
    this.callbacks.onProgress?.(0);
  }

  public resetCamera() {
    this.userHasOrbited = false;
  }

  public setPalette(paletteId: PaletteId) {
    this.palette = BOUQUET_PALETTES[paletteId];
    const bg = new THREE.Color(this.palette.backgroundHex);
    this.scene.background = bg;
    if (this.scene.fog instanceof THREE.FogExp2) {
      this.scene.fog.color.copy(bg);
    }
    this.renderer.setClearColor(bg, 1);
    for (const rose of this.roses) {
      rose.updatePalette(this.palette);
    }
    this.ribbonSystem.updatePalette(this.palette);
    this.accentFlowers.updatePalette(this.palette);
    this.butterflies.updatePalette(this.palette);
    this.loveText.updatePalette(this.palette);
    this.galaxy.updatePalette(this.palette);
    this.atmosphere.updatePalette(this.palette);
    this.auraMaterial.color.set(this.palette.roses.hero.mid);
    this.hemiLight.groundColor.set(this.palette.roses.hero.velvet);
    this.heartLight.color.set(this.palette.heart.glow);
  }

  public setLoveTextVisible(visible: boolean) {
    this.loveTextEnabled = visible;
    this.loveText.setVisible(visible);
    for (const rose of this.roses) {
      rose.setTextEnabled(visible);
    }
  }

  public getCanvas(): HTMLCanvasElement {
    return this.renderer.domElement;
  }

  public getTimeline(): number {
    return THREE.MathUtils.clamp(
      (this.timeline - TIMELINE_START) / (1 - TIMELINE_START),
      0,
      1,
    );
  }

  private applyPixelRatioToScene(ratio: number) {
    this.scene.traverse((obj) => {
      if (obj instanceof THREE.Points || obj instanceof THREE.Mesh) {
        const mat = obj.material;
        if (mat instanceof THREE.ShaderMaterial && mat.uniforms.uPixelRatio) {
          mat.uniforms.uPixelRatio.value = ratio;
        }
      }
    });
  }

  public setExportResolution(width: number, height: number, pixelScale: number) {
    if (this.disposed) return;
    this.isExportResizing = true;
    this.renderer.setPixelRatio(1);
    this.renderer.setSize(width, height, false);
    this.camera.aspect = width / Math.max(1, height);
    this.camera.updateProjectionMatrix();
    if (this.composer) {
      this.composer.setPixelRatio(1);
      this.composer.setSize(width, height);
    }
    if (this.bloomPass) {
      this.bloomPass.resolution.set(width, height);
    }
    this.applyPixelRatioToScene(pixelScale);
    if (!this.userHasOrbited) {
      this.snapCameraToTimeline(this.timeline);
    }
    if (this.composer && this.bokehPass) {
      (this.bokehPass.uniforms as Record<string, THREE.IUniform>).focus.value =
        this.camera.position.distanceTo(this.controls.target);
      this.composer.render();
    } else {
      this.renderer.render(this.scene, this.camera);
    }
  }

  public restoreDisplayResolution() {
    if (this.disposed) return;
    this.isExportResizing = false;
    this.renderer.setPixelRatio(this.pixelRatio);
    if (this.composer) {
      this.composer.setPixelRatio(this.pixelRatio);
    }
    this.applyPixelRatioToScene(this.pixelRatio);
    this.handleResize();
  }

  private handleResize() {
    if (this.disposed || this.isExportResizing) return;
    const width = Math.max(1, this.container.clientWidth);
    const height = Math.max(1, this.container.clientHeight);
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height);
    if (this.composer) {
      this.composer.setSize(width, height);
    }
    if (this.bloomPass) {
      this.bloomPass.resolution.set(width, height);
    }
    if (!this.userHasOrbited) {
      this.snapCameraToTimeline(this.timeline);
    }
  }

  public dispose() {
    this.disposed = true;
    this.stopLoop();
    window.removeEventListener('resize', this.handleResizeBound);
    window.removeEventListener('orientationchange', this.handleResizeBound);
    this.renderer.domElement.removeEventListener('webglcontextlost', this.handleContextLostBound);
    this.renderer.domElement.removeEventListener('webglcontextrestored', this.handleContextRestoredBound);

    for (const rose of this.roses) rose.dispose();
    this.ribbonSystem.dispose();
    this.accentFlowers.dispose();
    this.butterflies.dispose();
    this.loveText.dispose();
    this.galaxy.dispose();
    this.atmosphere.dispose();
    this.auraTexture.dispose();
    this.auraMaterial.dispose();
    this.envRenderTarget.dispose();
    this.bokehPass?.dispose();
    this.bloomPass?.dispose();
    this.composer?.dispose();
    this.controls.dispose();
    this.renderer.dispose();

    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
