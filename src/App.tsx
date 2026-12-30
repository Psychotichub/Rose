/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useEffect, useRef, useState } from 'react';
import {
  Check,
  ChevronDown,
  ChevronUp,
  Code2,
  Download,
  Flower2,
  Heart,
  Music2,
  Pause,
  Pencil,
  Play,
  RotateCcw,
  Sparkles,
  Square,
  Upload,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { AmbientAudio, DEFAULT_MUSIC_LABEL, loadMusicBuffer } from './scene/ambientAudio';
import { BOUQUET_PALETTES } from './scene/palettes';
import {
  ANIMATION_STYLES,
  FLOWER_STYLES,
  RoseBouquetEngine,
} from './scene/RoseBouquetEngine';
import { SHADER_CODE_LINES } from './scene/shaderCode';
import { AnimationStyleId, FlowerStyleId, PaletteId } from './scene/types';
import {
  canExportVideo,
  getExportDimensions,
  startVideoExport,
  VIDEO_QUALITY_PRESETS,
  VideoFormat,
  VideoQuality,
  VideoRecorderHandle,
} from './scene/videoExporter';

const PALETTE_LIST: PaletteId[] = ['crimson', 'sapphire', 'champagne', 'autumn'];
const SPEED_OPTIONS = [0.5, 1, 1.5] as const;
const CUSTOM_TEXT_STORAGE_KEY = 'rosea_custom_text_v1';
const ANIMATION_STYLE_STORAGE_KEY = 'rosea_animation_style_v1';
const FLOWER_STYLE_STORAGE_KEY = 'rosea_flower_style_v1';

function loadAnimationStyle(): AnimationStyleId {
  try {
    const raw = window.localStorage.getItem(ANIMATION_STYLE_STORAGE_KEY);
    if (raw && ANIMATION_STYLES.some((s) => s.id === raw)) {
      return raw as AnimationStyleId;
    }
  } catch {
    // Ignore storage read errors
  }
  return 'cinema';
}

function loadFlowerStyle(): FlowerStyleId {
  try {
    const raw = window.localStorage.getItem(FLOWER_STYLE_STORAGE_KEY);
    if (raw && FLOWER_STYLES.some((f) => f.id === raw)) {
      return raw as FlowerStyleId;
    }
  } catch {
    // Ignore storage read errors
  }
  return 'rose';
}

const DEFAULT_CUSTOM_TEXT = {
  dedicationPrefix: 'For',
  dedicationName: 'Mi Vida',
  signaturePrefix: 'Your person',
  signatureName: '卩sч匚hoti匚',
};

type CustomText = typeof DEFAULT_CUSTOM_TEXT;

function loadCustomText(): CustomText {
  try {
    const raw = window.localStorage.getItem(CUSTOM_TEXT_STORAGE_KEY);
    if (!raw) return DEFAULT_CUSTOM_TEXT;
    const parsed = JSON.parse(raw) as Partial<CustomText>;
    return {
      dedicationPrefix:
        typeof parsed.dedicationPrefix === 'string'
          ? parsed.dedicationPrefix
          : DEFAULT_CUSTOM_TEXT.dedicationPrefix,
      dedicationName:
        typeof parsed.dedicationName === 'string'
          ? parsed.dedicationName
          : DEFAULT_CUSTOM_TEXT.dedicationName,
      signaturePrefix:
        typeof parsed.signaturePrefix === 'string'
          ? parsed.signaturePrefix
          : DEFAULT_CUSTOM_TEXT.signaturePrefix,
      signatureName:
        typeof parsed.signatureName === 'string'
          ? parsed.signatureName
          : DEFAULT_CUSTOM_TEXT.signatureName,
    };
  } catch {
    return DEFAULT_CUSTOM_TEXT;
  }
}

export default function App() {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<RoseBouquetEngine | null>(null);
  const audioRef = useRef<AmbientAudio | null>(null);

  const [paletteId, setPaletteId] = useState<PaletteId>('crimson');
  const [isPlaying, setIsPlaying] = useState(true);
  const [progress, setProgress] = useState(0);
  const [speedIndex, setSpeedIndex] = useState(1);
  const [dockOpen, setDockOpen] = useState(true);
  const [showCode, setShowCode] = useState(false);
  const [showLoveText, setShowLoveText] = useState(true);
  const [audioOn, setAudioOn] = useState(true);
  const [webglError, setWebglError] = useState(false);

  const [exportOpen, setExportOpen] = useState(false);
  const [textOpen, setTextOpen] = useState(false);
  const [styleOpen, setStyleOpen] = useState(false);
  const [flowerOpen, setFlowerOpen] = useState(false);
  const [animationStyle, setAnimationStyle] = useState<AnimationStyleId>(() => loadAnimationStyle());
  const [flowerStyle, setFlowerStyle] = useState<FlowerStyleId>(() => loadFlowerStyle());
  const [customText, setCustomText] = useState<CustomText>(() => loadCustomText());
  const [trackLabel, setTrackLabel] = useState(DEFAULT_MUSIC_LABEL);
  const [isCustomTrack, setIsCustomTrack] = useState(false);
  const [isLoadingTrack, setIsLoadingTrack] = useState(false);
  const [trackError, setTrackError] = useState<string | null>(null);
  const [exportWithCode, setExportWithCode] = useState(true);
  const [exportFormat, setExportFormat] = useState<VideoFormat>('portrait');
  const [exportQuality, setExportQuality] = useState<VideoQuality>('4k60');
  const [isPreparingExport, setIsPreparingExport] = useState(false);
  const [isRecording, setIsRecording] = useState(false);
  const [exportError, setExportError] = useState<string | null>(null);
  const recorderRef = useRef<VideoRecorderHandle | null>(null);
  const exportAudioCtxRef = useRef<AudioContext | null>(null);
  const musicInputRef = useRef<HTMLInputElement | null>(null);
  const isMountedRef = useRef(true);
  const exportSupported = canExportVideo();

  useEffect(() => {
    try {
      window.localStorage.setItem(CUSTOM_TEXT_STORAGE_KEY, JSON.stringify(customText));
    } catch {
      // Ignore storage quota or privacy-mode errors
    }
  }, [customText]);

  useEffect(() => {
    try {
      window.localStorage.setItem(ANIMATION_STYLE_STORAGE_KEY, animationStyle);
    } catch {
      // Ignore storage quota or privacy-mode errors
    }
  }, [animationStyle]);

  useEffect(() => {
    try {
      window.localStorage.setItem(FLOWER_STYLE_STORAGE_KEY, flowerStyle);
    } catch {
      // Ignore storage quota or privacy-mode errors
    }
  }, [flowerStyle]);

  const activePalette = BOUQUET_PALETTES[paletteId];
  const currentSpeed = SPEED_OPTIONS[speedIndex];

  useEffect(() => {
    const mount = mountRef.current;
    if (!mount) return;

    const audio = new AmbientAudio();
    audioRef.current = audio;
    audio.toggle(true);

    let engine: RoseBouquetEngine | null = null;
    try {
      engine = new RoseBouquetEngine(
        mount,
        'crimson',
        {
          onProgress: (val) => setProgress(val),
          onWebglError: () => setWebglError(true),
        },
        loadFlowerStyle(),
      );
      engine.setAnimationStyle(loadAnimationStyle());
      engineRef.current = engine;
    } catch {
      setWebglError(true);
    }

    isMountedRef.current = true;

    return () => {
      isMountedRef.current = false;
      recorderRef.current?.stop();
      recorderRef.current = null;
      if (exportAudioCtxRef.current) {
        void exportAudioCtxRef.current.close();
        exportAudioCtxRef.current = null;
      }
      audio.dispose();
      audioRef.current = null;
      engine?.dispose();
      engineRef.current = null;
    };
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) {
        return;
      }
      if (e.code === 'Space') {
        e.preventDefault();
        setIsPlaying((prev) => {
          const next = !prev;
          engineRef.current?.setPlaying(next);
          audioRef.current?.setAnimationPlaying(next);
          return next;
        });
      } else if (e.key === 'r' || e.key === 'R') {
        setIsPlaying(true);
        setProgress(0);
        engineRef.current?.replay();
        audioRef.current?.restart();
      } else if (e.key === 'h' || e.key === 'H') {
        setDockOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const handleTogglePlay = () => {
    const next = !isPlaying;
    if (next && progress >= 0.999) {
      setProgress(0);
      audioRef.current?.restart();
    } else {
      audioRef.current?.setAnimationPlaying(next);
    }
    setIsPlaying(next);
    engineRef.current?.setPlaying(next);
  };

  const handleReplay = () => {
    setIsPlaying(true);
    setProgress(0);
    engineRef.current?.replay();
    audioRef.current?.restart();
  };

  const handleScrub = (val: number) => {
    setProgress(val);
    engineRef.current?.setTimeline(val);
  };

  const handlePaletteSelect = (id: PaletteId) => {
    setPaletteId(id);
    engineRef.current?.setPalette(id);
  };

  const handleCycleSpeed = () => {
    const nextIdx = (speedIndex + 1) % SPEED_OPTIONS.length;
    setSpeedIndex(nextIdx);
    engineRef.current?.setSpeed(SPEED_OPTIONS[nextIdx]);
  };

  const handleToggleAudio = () => {
    const audio = audioRef.current;
    if (audioOn && audio && !audio.isPlaying()) {
      audio.toggle(true);
      return;
    }
    const next = !audioOn;
    setAudioOn(next);
    audio?.toggle(next);
  };

  const handleResetView = () => {
    engineRef.current?.resetCamera();
  };

  const handleToggleLoveText = () => {
    const next = !showLoveText;
    setShowLoveText(next);
    engineRef.current?.setLoveTextVisible(next);
  };

  const handleMusicFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !audioRef.current) return;

    setTrackError(null);
    setIsLoadingTrack(true);
    try {
      const cleanName = await audioRef.current.setCustomFile(file);
      if (isMountedRef.current) {
        setTrackLabel(cleanName || 'Custom audio');
        setIsCustomTrack(true);
        setAudioOn(true);
      }
    } catch {
      if (isMountedRef.current) {
        setTrackError('Could not load this audio file. Try MP3, WAV, or M4A.');
      }
    } finally {
      if (isMountedRef.current) {
        setIsLoadingTrack(false);
      }
    }
  };

  const handleResetMusic = () => {
    setTrackError(null);
    audioRef.current?.resetToDefault();
    setTrackLabel(DEFAULT_MUSIC_LABEL);
    setIsCustomTrack(false);
  };

  const closeExportAudioCtx = () => {
    const ctx = exportAudioCtxRef.current;
    if (ctx) {
      exportAudioCtxRef.current = null;
      void ctx.close().catch(() => {});
    }
  };

  const handleStartExport = async (withCodeOverride?: boolean) => {
    const engine = engineRef.current;
    if (!engine || isRecording || isPreparingExport) return;

    const withCode = withCodeOverride ?? exportWithCode;
    setExportWithCode(withCode);
    setExportError(null);
    setIsPreparingExport(true);

    // Synchronously create & resume an AudioContext inside the click gesture
    // so browsers permit muxing the Snowman MP3 track into the exported video.
    closeExportAudioCtx();
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    let exportAudioCtx: AudioContext | null = null;
    if (AudioCtx) {
      try {
        exportAudioCtx = new AudioCtx();
        exportAudioCtxRef.current = exportAudioCtx;
        if (exportAudioCtx.state === 'suspended') {
          await exportAudioCtx.resume().catch(() => {});
        }
      } catch {
        exportAudioCtx = null;
        closeExportAudioCtx();
      }
    }

    let musicBuffer: AudioBuffer | null = null;
    if (exportAudioCtx) {
      try {
        musicBuffer = await loadMusicBuffer(exportAudioCtx);
      } catch {
        musicBuffer = null;
        closeExportAudioCtx();
        exportAudioCtx = null;
      }
    }

    if (!isMountedRef.current || !engineRef.current) {
      closeExportAudioCtx();
      return;
    }

    setIsPreparingExport(false);
    setShowCode(withCode);
    setIsPlaying(true);
    setProgress(0);
    // Pause live background player so the export's synced soundtrack does not double-play
    audioRef.current?.pauseTemporary();
    // Replay the full cinematic bloom from 0% and switch WebGL buffer to native export resolution (e.g. true 4K)
    const dims = getExportDimensions(exportFormat, exportQuality, withCode);
    engineRef.current.replay();
    engineRef.current.setExportResolution(dims.width, dims.sceneH, dims.uiScale);

    const handle = startVideoExport({
      sourceCanvas: engineRef.current.getCanvas(),
      palette: BOUQUET_PALETTES[paletteId],
      includeCode: withCode,
      format: exportFormat,
      quality: exportQuality,
      getProgress: () => engineRef.current?.getTimeline() ?? 1,
      dedicationPrefix: customText.dedicationPrefix,
      dedicationName: customText.dedicationName,
      signaturePrefix: customText.signaturePrefix,
      signatureName: customText.signatureName,
      audioCtx: exportAudioCtx,
      audioBuffer: musicBuffer,
      previewAudio: true,
      onStop: () => {
        recorderRef.current = null;
        closeExportAudioCtx();
        engineRef.current?.restoreDisplayResolution();
        audioRef.current?.resumeIfEnabled();
        if (isMountedRef.current) {
          setIsRecording(false);
        }
      },
      onError: (msg) => {
        recorderRef.current = null;
        closeExportAudioCtx();
        engineRef.current?.restoreDisplayResolution();
        audioRef.current?.resumeIfEnabled();
        if (isMountedRef.current) {
          setIsRecording(false);
          setExportError(msg);
        }
      },
    });

    if (handle) {
      recorderRef.current = handle;
      setIsRecording(true);
      setExportOpen(false);
    } else {
      closeExportAudioCtx();
      engineRef.current?.restoreDisplayResolution();
      audioRef.current?.resumeIfEnabled();
    }
  };

  const handleStopExport = () => {
    recorderRef.current?.stop();
  };

  return (
    <div
      className="relative w-full h-full overflow-hidden select-none"
      style={{ backgroundColor: activePalette.backgroundHex }}
    >
      {/* Dedicated WebGL Canvas Mount (no React children) */}
      <div
        ref={mountRef}
        onDoubleClick={handleResetView}
        className="absolute inset-0 cursor-grab active:cursor-grabbing"
        aria-label="Interactive 3D particle rose bouquet canvas. Drag to rotate, scroll to zoom, double-click to reset view."
      />

      {/* Subtle atmospheric screening-room edge vignette */}
      <div
        className="pointer-events-none absolute inset-0 z-[2]"
        style={{
          background:
            'radial-gradient(ellipse at 50% 48%, rgba(0,0,0,0) 46%, rgba(2,0,3,0.52) 100%)',
        }}
        aria-hidden="true"
      />

      {/* Subtle widescreen cinema matte bars slide in gently when controls are hidden */}
      <div
        className="pointer-events-none absolute top-0 left-0 right-0 z-[3] h-[6vh] bg-black transition-transform duration-500"
        style={{
          transform: dockOpen ? 'translateY(-100%)' : 'translateY(0%)',
          transitionTimingFunction: 'cubic-bezier(0.16, 1, 0.3, 1)',
        }}
        aria-hidden="true"
      />
      <div
        className="pointer-events-none absolute bottom-0 left-0 right-0 z-[3] h-[6vh] bg-black transition-transform duration-500"
        style={{
          transform: dockOpen || showCode ? 'translateY(100%)' : 'translateY(0%)',
          transitionTimingFunction: 'cubic-bezier(0.16, 1, 0.3, 1)',
        }}
        aria-hidden="true"
      />

      {/* Graceful fallback if WebGL is unavailable */}
      {webglError && (
        <div className="absolute inset-0 z-20 flex flex-col items-center justify-center px-6 text-center bg-[#060206]">
          <h1
            className="text-4xl font-medium tracking-wide text-[#ffe8f1]"
            style={{ fontFamily: 'var(--font-display)' }}
          >
            Rosea
          </h1>
          <p className="mt-3 max-w-sm text-sm text-white/70">
            WebGL is required to render the interactive 3D particle rose bouquet.
            Please enable hardware acceleration or use a WebGL-compatible browser.
          </p>
        </div>
      )}

      {/* Minimal Luminous Top-Left Dedication */}
      {(customText.dedicationPrefix.trim() || customText.dedicationName.trim()) && (
        <header className="pointer-events-none absolute top-0 left-0 right-0 z-10 flex items-start px-4 py-4 sm:px-8 sm:py-6">
          <div
            className="inline-flex flex-col items-start max-w-[90vw]"
            style={{
              textShadow: `0 0 22px ${activePalette.accentHex}99, 0 0 8px rgba(255,240,246,0.4)`,
            }}
          >
            <h1 className="flex flex-wrap items-baseline gap-x-2.5 gap-y-0.5 leading-none">
              {customText.dedicationPrefix.trim() && (
                <span
                  className="text-base sm:text-[18px] italic font-medium tracking-[0.1em] text-[#ffdca8]/85"
                  style={{ fontFamily: 'var(--font-display)' }}
                >
                  {customText.dedicationPrefix.trim()}
                </span>
              )}
              {customText.dedicationName.trim() && (
                <span
                  className="text-[32px] sm:text-[38px] italic font-semibold tracking-[0.03em] text-[#fff6fa]"
                  style={{ fontFamily: 'var(--font-display)' }}
                >
                  {customText.dedicationName.trim()}
                </span>
              )}
            </h1>
            <span
              aria-hidden="true"
              className="mt-1.5 h-px w-full min-w-[96px] max-w-[260px]"
              style={{
                background: `linear-gradient(to right, ${activePalette.accentHex}cc, rgba(255,220,168,0.65), rgba(255,242,246,0))`,
              }}
            />
          </div>
        </header>
      )}

      {/* Optional Scrolling GLSL Shader Code Strip (matching the reference video's aesthetic) */}
      {showCode && (
        <div
          className="pointer-events-none absolute left-0 right-0 bottom-0 z-[5] h-[22vh] min-h-[120px] max-h-[210px] overflow-hidden border-t border-white/10"
          style={{ backgroundColor: 'rgba(4, 2, 5, 0.82)' }}
          aria-hidden="true"
        >
          <div className="mx-auto max-w-3xl px-6 py-2">
            <div className="code-scroll-track font-mono text-[11px] leading-[1.65] tracking-tight">
              {[...SHADER_CODE_LINES, ...SHADER_CODE_LINES].map((line, idx) => (
                <div
                  key={idx}
                  className={
                    line.tone === 'comment'
                      ? 'text-emerald-300/45 whitespace-pre'
                      : line.tone === 'keyword'
                        ? 'text-rose-300/65 whitespace-pre'
                        : line.tone === 'fn'
                          ? 'text-amber-200/70 whitespace-pre'
                          : line.tone === 'num'
                            ? 'text-sky-200/60 whitespace-pre'
                            : 'text-white/45 whitespace-pre'
                  }
                >
                  {line.text || ' '}
                </div>
              ))}
            </div>
          </div>
          <div
            className="pointer-events-none absolute inset-x-0 top-0 h-8"
            style={{
              background:
                'linear-gradient(to bottom, rgba(4, 2, 5, 0.95), rgba(4, 2, 5, 0))',
            }}
          />
        </div>
      )}

      {/* Collapsible Bottom Control Dock (zero backdrop-filter over WebGL) */}
      <div
        className="pointer-events-none absolute left-1/2 z-20 flex w-[95vw] max-w-[980px] flex-col items-center"
        style={{
          bottom: showCode ? 'calc(min(22vh, 210px) + 12px)' : '16px',
          transform: 'translateX(-50%)',
        }}
      >
        {/* Stylish personal signature floating delicately above controls */}
        {(customText.signaturePrefix.trim() || customText.signatureName.trim()) && (
          <div
            className={`pointer-events-none grid w-full transition-all duration-300 ${
              dockOpen ? 'grid-rows-[1fr] opacity-100 mb-2.5' : 'grid-rows-[0fr] opacity-0 mb-0'
            }`}
            style={{ transitionTimingFunction: 'cubic-bezier(0.16, 1, 0.3, 1)' }}
          >
            <div className="overflow-hidden">
              <div
                className="flex w-full items-center justify-center gap-2 sm:gap-3 px-1"
                style={{
                  textShadow: `0 0 18px ${activePalette.accentHex}88, 0 0 6px rgba(255,240,246,0.35)`,
                }}
              >
                <span
                  aria-hidden="true"
                  className="h-px w-4 sm:w-12 shrink-0"
                  style={{
                    background:
                      'linear-gradient(to right, rgba(255,242,246,0), rgba(255,226,236,0.55))',
                  }}
                />
                <p className="flex flex-wrap items-baseline justify-center gap-x-1.5 sm:gap-x-2 gap-y-0.5 text-center text-[#fff2f6]">
                  {customText.signaturePrefix.trim() && (
                    <span
                      className="text-[15px] sm:text-[18px] italic font-medium tracking-[0.03em] sm:tracking-[0.04em] text-[#ffe9f2]/85"
                      style={{ fontFamily: 'var(--font-display)' }}
                    >
                      {customText.signaturePrefix.trim()}
                    </span>
                  )}
                  {customText.signaturePrefix.trim() && customText.signatureName.trim() && (
                    <span aria-hidden="true" className="text-xs text-[#ffdca8]/70">
                      —
                    </span>
                  )}
                  {customText.signatureName.trim() && (
                    <span className="text-[13px] sm:text-[15px] font-medium tracking-[0.06em] sm:tracking-[0.14em] text-[#fff6f9] break-words">
                      {customText.signatureName.trim()}
                    </span>
                  )}
                </p>
                <span
                  aria-hidden="true"
                  className="h-px w-4 sm:w-12 shrink-0"
                  style={{
                    background:
                      'linear-gradient(to left, rgba(255,242,246,0), rgba(255,226,236,0.55))',
                  }}
                />
              </div>
            </div>
          </div>
        )}

        <button
          type="button"
          onClick={() =>
            setDockOpen((prev) => {
              const next = !prev;
              if (!next) {
                setTextOpen(false);
                setExportOpen(false);
                setStyleOpen(false);
                setFlowerOpen(false);
              }
              return next;
            })
          }
          className={`pointer-events-auto flex items-center gap-1.5 rounded-full border border-white/12 px-3 py-1 text-[11px] font-medium text-white/75 transition-all duration-300 hover:text-white focus-visible:outline-2 focus-visible:outline-white/70 whitespace-nowrap shrink-0 cursor-pointer ${
            dockOpen ? 'mb-1.5' : 'mb-0'
          }`}
          style={{ backgroundColor: 'rgba(12, 7, 13, 0.86)' }}
          aria-expanded={dockOpen}
          aria-label={dockOpen ? 'Hide controls' : 'Show controls'}
        >
          {dockOpen ? (
            <>
              <ChevronDown className="h-3.5 w-3.5" />
              Hide controls
            </>
          ) : (
            <>
              <ChevronUp className="h-3.5 w-3.5" />
              Controls
            </>
          )}
        </button>

        <div
          className={`grid transition-all duration-300 ${
            dockOpen
              ? 'grid-rows-[1fr] opacity-100 pointer-events-auto'
              : 'grid-rows-[0fr] opacity-0 pointer-events-none'
          }`}
          style={{ transitionTimingFunction: 'cubic-bezier(0.16, 1, 0.3, 1)' }}
          aria-hidden={!dockOpen}
        >
          <div className="overflow-hidden">

        <div
          className="pointer-events-auto flex flex-wrap sm:flex-nowrap items-center justify-center gap-x-2 gap-y-2 sm:gap-3 rounded-2xl border border-white/12 px-2.5 py-2 sm:px-3.5 sm:py-2.5 shadow-2xl"
          style={{
            backgroundColor: 'rgba(12, 7, 13, 0.88)',
            maxWidth: 'min(980px, 95vw)',
          }}
        >
          {/* Playback controls */}
          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={handleTogglePlay}
              className="flex h-9 w-9 items-center justify-center rounded-xl text-white transition-colors hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-white/70 cursor-pointer"
              aria-label={isPlaying ? 'Pause animation' : 'Play animation'}
              title={isPlaying ? 'Pause (Space)' : 'Play (Space)'}
            >
              {isPlaying ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4 translate-x-[1px]" />}
            </button>
            <button
              type="button"
              onClick={handleReplay}
              className="flex h-9 w-9 items-center justify-center rounded-xl text-white/80 transition-colors hover:bg-white/10 hover:text-white focus-visible:outline-2 focus-visible:outline-white/70 cursor-pointer"
              aria-label="Replay bloom"
              title="Replay (R)"
            >
              <RotateCcw className="h-4 w-4" />
            </button>
          </div>

          <span aria-hidden="true" className="hidden sm:block h-5 w-px bg-white/12 shrink-0" />

          {/* Smooth Bloom Timeline Scrubber */}
          <div className="flex items-center gap-2 min-w-[125px] flex-1 sm:flex-none sm:gap-2.5 sm:w-[210px]">
            <input
              type="range"
              min={0}
              max={1}
              step={0.002}
              value={progress}
              onChange={(e) => handleScrub(parseFloat(e.target.value))}
              className="bloom-slider w-full"
              aria-label="Bloom timeline progress"
            />
            <span className="w-9 text-right font-mono text-[11px] tabular-nums text-white/70 shrink-0">
              {Math.round(progress * 100)}%
            </span>
          </div>

          <span aria-hidden="true" className="hidden sm:block h-5 w-px bg-white/12 shrink-0" />

          {/* Palette Swatches */}
          <div className="flex items-center gap-1.5 shrink-0" role="group" aria-label="Color palette">
            {PALETTE_LIST.map((id) => {
              const p = BOUQUET_PALETTES[id];
              const isSelected = id === paletteId;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => handlePaletteSelect(id)}
                  className={`flex h-7 w-7 items-center justify-center rounded-full transition-transform cursor-pointer focus-visible:outline-2 focus-visible:outline-white/70 ${
                    isSelected ? 'ring-2 ring-white/90 ring-offset-1 ring-offset-[#0c070d] scale-105' : 'opacity-75 hover:opacity-100 hover:scale-105'
                  }`}
                  style={{ backgroundColor: p.swatch }}
                  title={p.name}
                  aria-label={`${p.name} palette`}
                  aria-pressed={isSelected}
                />
              );
            })}
          </div>

          <span aria-hidden="true" className="hidden sm:block h-5 w-px bg-white/12 shrink-0" />

          {/* Speed, Shader Code Strip, Audio */}
          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={handleCycleSpeed}
              className="h-9 rounded-xl px-2.5 font-mono text-xs tabular-nums text-white/80 transition-colors hover:bg-white/10 hover:text-white focus-visible:outline-2 focus-visible:outline-white/70 whitespace-nowrap shrink-0 cursor-pointer"
              title="Playback speed"
              aria-label={`Playback speed ${currentSpeed}x`}
            >
              {currentSpeed}×
            </button>
            <button
              type="button"
              onClick={handleToggleLoveText}
              className={`flex h-9 items-center gap-1.5 rounded-xl px-2.5 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-white/70 whitespace-nowrap shrink-0 cursor-pointer ${
                showLoveText
                  ? 'bg-white/15 text-white'
                  : 'text-white/75 hover:bg-white/10 hover:text-white'
              }`}
              title="Toggle love quotes layer"
              aria-pressed={showLoveText}
            >
              <Heart className={`h-4 w-4 ${showLoveText ? 'fill-rose-400 text-rose-400' : ''}`} />
              <span className="hidden md:inline">Quotes</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setExportOpen(false);
                setTextOpen(false);
                setStyleOpen(false);
                setFlowerOpen((prev) => !prev);
              }}
              className={`flex h-9 items-center gap-1.5 rounded-xl px-2.5 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-white/70 whitespace-nowrap shrink-0 cursor-pointer ${
                flowerOpen
                  ? 'bg-white/15 text-white'
                  : 'text-white/75 hover:bg-white/10 hover:text-white'
              }`}
              title="Change flower style"
              aria-expanded={flowerOpen}
              aria-label="Change flower style"
            >
              <Flower2 className="h-4 w-4" />
              <span className="hidden md:inline">Flower</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setExportOpen(false);
                setTextOpen(false);
                setFlowerOpen(false);
                setStyleOpen((prev) => !prev);
              }}
              className={`flex h-9 items-center gap-1.5 rounded-xl px-2.5 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-white/70 whitespace-nowrap shrink-0 cursor-pointer ${
                styleOpen
                  ? 'bg-white/15 text-white'
                  : 'text-white/75 hover:bg-white/10 hover:text-white'
              }`}
              title="Change animation style"
              aria-expanded={styleOpen}
              aria-label="Change animation style"
            >
              <Sparkles className="h-4 w-4" />
              <span className="hidden md:inline">Style</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setExportOpen(false);
                setStyleOpen(false);
                setFlowerOpen(false);
                setTrackError(null);
                setTextOpen((prev) => !prev);
              }}
              className={`flex h-9 items-center gap-1.5 rounded-xl px-2.5 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-white/70 whitespace-nowrap shrink-0 cursor-pointer ${
                textOpen
                  ? 'bg-white/15 text-white'
                  : 'text-white/75 hover:bg-white/10 hover:text-white'
              }`}
              title="Edit text and music"
              aria-expanded={textOpen}
              aria-label="Edit text and music"
            >
              <Pencil className="h-4 w-4" />
              <span className="hidden md:inline">Edit</span>
            </button>
            <button
              type="button"
              onClick={() => setShowCode((prev) => !prev)}
              className={`flex h-9 items-center gap-1.5 rounded-xl px-2.5 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-white/70 whitespace-nowrap shrink-0 cursor-pointer ${
                showCode
                  ? 'bg-white/15 text-white'
                  : 'text-white/75 hover:bg-white/10 hover:text-white'
              }`}
              title="Toggle scrolling shader code"
              aria-pressed={showCode}
            >
              <Code2 className="h-4 w-4" />
              <span className="hidden md:inline">Code</span>
            </button>
            <button
              type="button"
              data-audio-toggle="true"
              onClick={handleToggleAudio}
              className={`flex h-9 w-9 items-center justify-center rounded-xl transition-colors focus-visible:outline-2 focus-visible:outline-white/70 cursor-pointer ${
                audioOn
                  ? 'bg-white/15 text-white'
                  : 'text-white/75 hover:bg-white/10 hover:text-white'
              }`}
              title={audioOn ? `Mute ${trackLabel}` : `Play ${trackLabel}`}
              aria-label={audioOn ? `Mute ${trackLabel}` : `Play ${trackLabel}`}
              aria-pressed={audioOn}
            >
              {audioOn ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4" />}
            </button>
            {isRecording ? (
              <button
                type="button"
                onClick={handleStopExport}
                className="flex h-9 items-center gap-1.5 rounded-xl bg-rose-600 px-3 text-xs font-medium text-white transition-colors hover:bg-rose-500 focus-visible:outline-2 focus-visible:outline-white/70 whitespace-nowrap shrink-0 cursor-pointer"
                title="Stop and save video"
              >
                <Square className="h-3.5 w-3.5 fill-current" />
                <span>Stop &amp; Save ({Math.round(progress * 100)}%)</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setTextOpen(false);
                  setStyleOpen(false);
                  setFlowerOpen(false);
                  setExportError(null);
                  setExportOpen((prev) => !prev);
                }}
                className={`flex h-9 items-center gap-1.5 rounded-xl px-2.5 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-white/70 whitespace-nowrap shrink-0 cursor-pointer ${
                  exportOpen
                    ? 'bg-white/15 text-white'
                    : 'text-white/80 hover:bg-white/10 hover:text-white'
                }`}
                title="Export animation video"
                aria-expanded={exportOpen}
              >
                <Download className="h-4 w-4" />
                <span className="hidden md:inline">Export</span>
              </button>
            )}
          </div>
        </div>
          </div>
        </div>

        {/* Hidden audio file picker for custom soundtrack */}
        <input
          ref={musicInputRef}
          type="file"
          accept="audio/*"
          onChange={(e) => void handleMusicFileChange(e)}
          className="hidden"
          aria-hidden="true"
          tabIndex={-1}
        />

        {/* Clean Flower Style Popover (no backdrop-filter over WebGL) */}
        {dockOpen && flowerOpen && !isRecording && (
          <div
            className="pointer-events-auto absolute bottom-full mb-3 w-[min(92vw,320px)] sm:w-[440px] rounded-2xl border border-white/14 p-3.5 text-left shadow-2xl"
            style={{ backgroundColor: 'rgba(14, 8, 16, 0.96)' }}
            role="dialog"
            aria-label="Flower style"
          >
            <div className="flex items-center justify-between pb-2.5 border-b border-white/10">
              <h2 className="text-sm font-medium text-[#fff4f8]">Flower Style</h2>
              <button
                type="button"
                onClick={() => setFlowerOpen(false)}
                className="flex h-7 w-7 items-center justify-center rounded-lg text-white/60 transition-colors hover:bg-white/10 hover:text-white cursor-pointer"
                aria-label="Close flower menu"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="mt-2.5 grid max-h-[55vh] grid-cols-1 gap-1.5 overflow-y-auto pr-0.5 sm:grid-cols-2">
              {FLOWER_STYLES.map((flower) => {
                const isSelected = flower.id === flowerStyle;
                return (
                  <button
                    key={flower.id}
                    type="button"
                    onClick={() => {
                      setFlowerStyle(flower.id);
                      engineRef.current?.setFlowerStyle(flower.id);
                      setFlowerOpen(false);
                    }}
                    className={`flex items-center justify-between gap-3 rounded-xl px-3 py-2 text-left transition-colors cursor-pointer ${
                      isSelected
                        ? 'bg-white/14 text-white border border-white/16'
                        : 'border border-transparent text-white/75 hover:bg-white/8 hover:text-white'
                    }`}
                    aria-pressed={isSelected}
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-medium leading-tight">{flower.name}</div>
                      <div className="mt-0.5 text-[11px] text-white/50 truncate">
                        {flower.description}
                      </div>
                    </div>
                    {isSelected && <Check className="h-4 w-4 text-rose-300 shrink-0" />}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Clean Animation Style Popover (no backdrop-filter over WebGL) */}
        {dockOpen && styleOpen && !isRecording && (
          <div
            className="pointer-events-auto absolute bottom-full mb-3 w-[min(92vw,320px)] sm:w-[440px] rounded-2xl border border-white/14 p-3.5 text-left shadow-2xl"
            style={{ backgroundColor: 'rgba(14, 8, 16, 0.96)' }}
            role="dialog"
            aria-label="Animation style"
          >
            <div className="flex items-center justify-between pb-2.5 border-b border-white/10">
              <h2 className="text-sm font-medium text-[#fff4f8]">Animation Style</h2>
              <button
                type="button"
                onClick={() => setStyleOpen(false)}
                className="flex h-7 w-7 items-center justify-center rounded-lg text-white/60 transition-colors hover:bg-white/10 hover:text-white cursor-pointer"
                aria-label="Close style menu"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="mt-2.5 grid max-h-[55vh] grid-cols-1 gap-1.5 overflow-y-auto pr-0.5 sm:grid-cols-2">
              {ANIMATION_STYLES.map((style) => {
                const isSelected = style.id === animationStyle;
                return (
                  <button
                    key={style.id}
                    type="button"
                    onClick={() => {
                      setAnimationStyle(style.id);
                      engineRef.current?.setAnimationStyle(style.id);
                      setStyleOpen(false);
                    }}
                    className={`flex items-center justify-between gap-3 rounded-xl px-3 py-2 text-left transition-colors cursor-pointer ${
                      isSelected
                        ? 'bg-white/14 text-white border border-white/16'
                        : 'border border-transparent text-white/75 hover:bg-white/8 hover:text-white'
                    }`}
                    aria-pressed={isSelected}
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-medium leading-tight">{style.name}</div>
                      <div className="mt-0.5 text-[11px] text-white/50 truncate">
                        {style.description}
                      </div>
                    </div>
                    {isSelected && <Check className="h-4 w-4 text-rose-300 shrink-0" />}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Clean Text & Music Customization Popover (no backdrop-filter over WebGL) */}
        {dockOpen && textOpen && !isRecording && (
          <div
            className="pointer-events-auto absolute bottom-full mb-3 w-[min(92vw,316px)] rounded-2xl border border-white/14 p-4 text-left shadow-2xl"
            style={{ backgroundColor: 'rgba(14, 8, 16, 0.96)' }}
            role="dialog"
            aria-label="Edit text and music"
          >
            <div className="flex items-center justify-between pb-3 border-b border-white/10">
              <h2 className="text-sm font-medium text-[#fff4f8]">Customize</h2>
              <button
                type="button"
                onClick={() => setTextOpen(false)}
                className="flex h-7 w-7 items-center justify-center rounded-lg text-white/60 transition-colors hover:bg-white/10 hover:text-white cursor-pointer"
                aria-label="Close customize menu"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-3 space-y-3.5">
              <div>
                <span className="block text-[11px] font-medium text-white/55 mb-1.5">
                  Top dedication
                </span>
                <div className="grid grid-cols-[88px_1fr] gap-2">
                  <input
                    type="text"
                    value={customText.dedicationPrefix}
                    onChange={(e) =>
                      setCustomText((prev) => ({
                        ...prev,
                        dedicationPrefix: e.target.value,
                      }))
                    }
                    placeholder="For"
                    maxLength={20}
                    aria-label="Dedication prefix"
                    className="h-9 rounded-xl border border-white/14 bg-white/6 px-2.5 text-xs text-[#fff4f8] placeholder:text-white/30 focus:border-rose-400/60 focus:outline-none"
                  />
                  <input
                    type="text"
                    value={customText.dedicationName}
                    onChange={(e) =>
                      setCustomText((prev) => ({
                        ...prev,
                        dedicationName: e.target.value,
                      }))
                    }
                    placeholder="Mi Vida"
                    maxLength={32}
                    aria-label="Dedication title"
                    className="h-9 rounded-xl border border-white/14 bg-white/6 px-2.5 text-xs text-[#fff4f8] placeholder:text-white/30 focus:border-rose-400/60 focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <span className="block text-[11px] font-medium text-white/55 mb-1.5">
                  Your person signature
                </span>
                <div className="grid grid-cols-[112px_1fr] gap-2">
                  <input
                    type="text"
                    value={customText.signaturePrefix}
                    onChange={(e) =>
                      setCustomText((prev) => ({
                        ...prev,
                        signaturePrefix: e.target.value,
                      }))
                    }
                    placeholder="Your person"
                    maxLength={24}
                    aria-label="Signature label"
                    className="h-9 rounded-xl border border-white/14 bg-white/6 px-2.5 text-xs text-[#fff4f8] placeholder:text-white/30 focus:border-rose-400/60 focus:outline-none"
                  />
                  <input
                    type="text"
                    value={customText.signatureName}
                    onChange={(e) =>
                      setCustomText((prev) => ({
                        ...prev,
                        signatureName: e.target.value,
                      }))
                    }
                    placeholder="卩sч匚hoti匚"
                    maxLength={32}
                    aria-label="Your person name"
                    className="h-9 rounded-xl border border-white/14 bg-white/6 px-2.5 text-xs text-[#fff4f8] placeholder:text-white/30 focus:border-rose-400/60 focus:outline-none"
                  />
                </div>
              </div>

              <div className="pt-2 border-t border-white/10">
                <div className="flex items-center justify-between mb-1.5">
                  <span className="text-[11px] font-medium text-white/55">
                    Background music
                  </span>
                  {isCustomTrack && (
                    <button
                      type="button"
                      onClick={handleResetMusic}
                      className="text-[11px] text-white/55 transition-colors hover:text-white cursor-pointer"
                    >
                      Use default
                    </button>
                  )}
                </div>
                <div className="flex items-center gap-2 rounded-xl border border-white/12 bg-white/5 px-2.5 py-2">
                  <Music2 className="h-3.5 w-3.5 text-rose-300/80 shrink-0" />
                  <span className="min-w-0 flex-1 truncate text-xs text-white/85" title={trackLabel}>
                    {trackLabel}
                  </span>
                  <button
                    type="button"
                    disabled={isLoadingTrack}
                    onClick={() => musicInputRef.current?.click()}
                    className="flex h-7 items-center gap-1 rounded-lg bg-white/12 px-2.5 text-[11px] font-medium text-white transition-colors hover:bg-white/20 disabled:opacity-60 disabled:cursor-wait shrink-0 cursor-pointer"
                  >
                    <Upload className="h-3 w-3" />
                    {isLoadingTrack ? 'Loading...' : 'Change'}
                  </button>
                </div>
                {trackError && (
                  <p className="mt-1.5 text-[11px] text-rose-300">{trackError}</p>
                )}
              </div>

              <div className="flex items-center justify-between pt-0.5">
                <button
                  type="button"
                  onClick={() => {
                    setCustomText(DEFAULT_CUSTOM_TEXT);
                    if (isCustomTrack) handleResetMusic();
                  }}
                  className="text-[11px] text-white/55 transition-colors hover:text-white cursor-pointer"
                >
                  Reset all
                </button>
                <button
                  type="button"
                  onClick={() => setTextOpen(false)}
                  className="h-8 rounded-xl bg-white/12 px-3.5 text-xs font-medium text-white transition-colors hover:bg-white/20 cursor-pointer"
                >
                  Done
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Clean Video Export Popover (no backdrop-filter over WebGL) */}
        {dockOpen && exportOpen && !isRecording && (
          <div
            className="pointer-events-auto absolute bottom-full mb-3 w-[min(92vw,310px)] rounded-2xl border border-white/14 p-4 text-left shadow-2xl"
            style={{ backgroundColor: 'rgba(14, 8, 16, 0.96)' }}
            role="dialog"
            aria-label="Export video options"
          >
            <div className="flex items-center justify-between pb-3 border-b border-white/10">
              <h2 className="text-sm font-medium text-[#fff4f8]">Export Video</h2>
              <button
                type="button"
                onClick={() => setExportOpen(false)}
                className="flex h-7 w-7 items-center justify-center rounded-lg text-white/60 transition-colors hover:bg-white/10 hover:text-white cursor-pointer"
                aria-label="Close export menu"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {!exportSupported ? (
              <p className="mt-3 text-xs leading-relaxed text-white/70">
                Video recording is not supported in this browser. Try opening in Chrome, Edge, or Safari.
              </p>
            ) : (
              <div className="mt-3 space-y-3.5">
                <div>
                  <span className="block text-[11px] font-medium text-white/55 mb-1.5">
                    Layout format
                  </span>
                  <div className="grid grid-cols-2 gap-1.5 rounded-xl bg-white/6 p-1">
                    <button
                      type="button"
                      onClick={() => setExportFormat('portrait')}
                      className={`rounded-lg py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                        exportFormat === 'portrait'
                          ? 'bg-white/18 text-white'
                          : 'text-white/65 hover:text-white'
                      }`}
                    >
                      Portrait 9:16
                    </button>
                    <button
                      type="button"
                      onClick={() => setExportFormat('landscape')}
                      className={`rounded-lg py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                        exportFormat === 'landscape'
                          ? 'bg-white/18 text-white'
                          : 'text-white/65 hover:text-white'
                      }`}
                    >
                      Landscape 16:9
                    </button>
                  </div>
                </div>

                <div>
                  <span className="block text-[11px] font-medium text-white/55 mb-1.5">
                    Quality
                  </span>
                  <div className="grid grid-cols-3 gap-1 rounded-xl bg-white/6 p-1">
                    {(['4k60', '1080p60', '720p30'] as VideoQuality[]).map((q) => (
                      <button
                        key={q}
                        type="button"
                        onClick={() => setExportQuality(q)}
                        className={`rounded-lg py-1.5 text-[11px] font-medium transition-colors cursor-pointer ${
                          exportQuality === q
                            ? 'bg-white/18 text-white'
                            : 'text-white/65 hover:text-white'
                        }`}
                      >
                        {VIDEO_QUALITY_PRESETS[q].label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="flex items-center gap-2 rounded-xl border border-white/10 bg-white/4 px-2.5 py-2">
                  <Music2 className="h-3.5 w-3.5 text-rose-300/80 shrink-0" />
                  <span className="min-w-0 flex-1 truncate text-[11px] text-white/80" title={trackLabel}>
                    {trackLabel}
                  </span>
                  <button
                    type="button"
                    disabled={isLoadingTrack}
                    onClick={() => musicInputRef.current?.click()}
                    className="text-[11px] font-medium text-rose-200/90 transition-colors hover:text-white disabled:opacity-60 shrink-0 cursor-pointer"
                  >
                    {isLoadingTrack ? 'Loading...' : 'Change'}
                  </button>
                </div>

                {exportError && (
                  <p className="text-xs text-rose-300">{exportError}</p>
                )}

                <div className="flex flex-col gap-2 pt-0.5">
                  <button
                    type="button"
                    disabled={isPreparingExport}
                    onClick={() => void handleStartExport(false)}
                    className="flex h-9 w-full items-center justify-center gap-2 rounded-xl bg-[#d91d5c] px-4 text-xs font-medium text-white transition-colors hover:bg-[#e82f6e] disabled:opacity-60 disabled:cursor-wait cursor-pointer"
                  >
                    <Download className="h-3.5 w-3.5" />
                    {isPreparingExport ? 'Preparing music...' : 'Record Without Code'}
                  </button>
                  <button
                    type="button"
                    disabled={isPreparingExport}
                    onClick={() => void handleStartExport(true)}
                    className="flex h-9 w-full items-center justify-center gap-2 rounded-xl border border-white/16 bg-white/8 px-4 text-xs font-medium text-white transition-colors hover:bg-white/14 disabled:opacity-60 disabled:cursor-wait cursor-pointer"
                  >
                    <Code2 className="h-3.5 w-3.5" />
                    {isPreparingExport ? 'Preparing music...' : 'Record With Code'}
                  </button>
                </div>

                <p className="text-[11px] leading-relaxed text-white/45">
                  Records the full bloom for at least 30s with {trackLabel} attached and automatically downloads your video when finished.
                </p>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
