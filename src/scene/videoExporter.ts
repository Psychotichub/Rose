import { VISIBLE_DURATION_SEC } from './RoseBouquetEngine';
import { SHADER_CODE_LINES } from './shaderCode';
import { BouquetPalette } from './types';

export type VideoFormat = 'landscape' | 'portrait';
export type VideoQuality = '4k60' | '1080p60' | '720p30';
export const MIN_EXPORT_DURATION_SEC = 30;

export interface VideoQualitySpec {
  id: VideoQuality;
  label: string;
  shortSide: number;
  fps: number;
  videoBitsPerSecond: number;
  audioBitsPerSecond: number;
}

export const VIDEO_QUALITY_PRESETS: Record<VideoQuality, VideoQualitySpec> = {
  '4k60': {
    id: '4k60',
    label: '4K 60fps',
    shortSide: 2160,
    fps: 60,
    videoBitsPerSecond: 38_000_000,
    audioBitsPerSecond: 256_000,
  },
  '1080p60': {
    id: '1080p60',
    label: '1080p 60fps',
    shortSide: 1080,
    fps: 60,
    videoBitsPerSecond: 16_000_000,
    audioBitsPerSecond: 192_000,
  },
  '720p30': {
    id: '720p30',
    label: '720p 30fps',
    shortSide: 720,
    fps: 30,
    videoBitsPerSecond: 6_500_000,
    audioBitsPerSecond: 192_000,
  },
};

export interface ExportDimensions {
  width: number;
  height: number;
  sceneH: number;
  codeBandH: number;
  fps: number;
  videoBitsPerSecond: number;
  audioBitsPerSecond: number;
  uiScale: number;
}

export function getExportDimensions(
  format: VideoFormat,
  quality: VideoQuality,
  includeCode: boolean,
): ExportDimensions {
  const spec = VIDEO_QUALITY_PRESETS[quality];
  const longSide = Math.round((spec.shortSide * 16) / 9);
  const width = format === 'portrait' ? spec.shortSide : longSide;
  const height = format === 'portrait' ? longSide : spec.shortSide;
  const codeBandH = includeCode
    ? format === 'portrait'
      ? Math.round(height * 0.27)
      : Math.round(height * 0.24)
    : 0;
  const sceneH = height - codeBandH;
  const uiScale = spec.shortSide / 720;
  return {
    width,
    height,
    sceneH,
    codeBandH,
    fps: spec.fps,
    videoBitsPerSecond: spec.videoBitsPerSecond,
    audioBitsPerSecond: spec.audioBitsPerSecond,
    uiScale,
  };
}

export interface VideoExportOptions {
  sourceCanvas: HTMLCanvasElement;
  palette: BouquetPalette;
  includeCode: boolean;
  format: VideoFormat;
  quality?: VideoQuality;
  minDurationSec?: number;
  getProgress: () => number;
  dedicationPrefix?: string;
  dedicationName?: string;
  signaturePrefix?: string;
  signatureName?: string;
  audioCtx?: AudioContext | null;
  audioBuffer?: AudioBuffer | null;
  previewAudio?: boolean;
  musicStartOffsetSec?: number;
  onStop?: () => void;
  onError?: (message: string) => void;
}

export interface VideoRecorderHandle {
  stop: () => void;
}

function pickSupportedMimeType(
  hasAudio: boolean,
  highRes = true,
): { mimeType: string; ext: string } | null {
  if (typeof MediaRecorder === 'undefined') return null;
  const candidates = hasAudio
    ? highRes
      ? [
          // Always prefer MP4 (H.264 + AAC) first so iPhone/Safari/Photos/WhatsApp work natively
          { mimeType: 'video/mp4;codecs=avc1.640034,mp4a.40.2', ext: 'mp4' },
          { mimeType: 'video/mp4;codecs=avc1.640033,mp4a.40.2', ext: 'mp4' },
          { mimeType: 'video/mp4;codecs=avc1.4d0032,mp4a.40.2', ext: 'mp4' },
          { mimeType: 'video/mp4;codecs=avc1.42E01E,mp4a.40.2', ext: 'mp4' },
          { mimeType: 'video/mp4;codecs=avc1,mp4a.40.2', ext: 'mp4' },
          { mimeType: 'video/mp4', ext: 'mp4' },
          { mimeType: 'video/webm;codecs=vp9,opus', ext: 'webm' },
          { mimeType: 'video/webm;codecs=vp8,opus', ext: 'webm' },
          { mimeType: 'video/webm;codecs=vp9', ext: 'webm' },
          { mimeType: 'video/webm;codecs=vp8', ext: 'webm' },
          { mimeType: 'video/webm', ext: 'webm' },
        ]
      : [
          { mimeType: 'video/mp4;codecs=avc1.42E01E,mp4a.40.2', ext: 'mp4' },
          { mimeType: 'video/mp4;codecs=avc1,mp4a.40.2', ext: 'mp4' },
          { mimeType: 'video/mp4', ext: 'mp4' },
          { mimeType: 'video/webm;codecs=vp9,opus', ext: 'webm' },
          { mimeType: 'video/webm;codecs=vp8,opus', ext: 'webm' },
          { mimeType: 'video/webm;codecs=vp9', ext: 'webm' },
          { mimeType: 'video/webm;codecs=vp8', ext: 'webm' },
          { mimeType: 'video/webm', ext: 'webm' },
        ]
    : highRes
      ? [
          { mimeType: 'video/mp4;codecs=avc1.640034', ext: 'mp4' },
          { mimeType: 'video/mp4;codecs=avc1.640033', ext: 'mp4' },
          { mimeType: 'video/mp4;codecs=avc1.4d0032', ext: 'mp4' },
          { mimeType: 'video/mp4;codecs=avc1.42E01E', ext: 'mp4' },
          { mimeType: 'video/mp4', ext: 'mp4' },
          { mimeType: 'video/webm;codecs=vp9', ext: 'webm' },
          { mimeType: 'video/webm;codecs=vp8', ext: 'webm' },
          { mimeType: 'video/webm', ext: 'webm' },
        ]
      : [
          { mimeType: 'video/mp4;codecs=avc1.42E01E', ext: 'mp4' },
          { mimeType: 'video/mp4', ext: 'mp4' },
          { mimeType: 'video/webm;codecs=vp9', ext: 'webm' },
          { mimeType: 'video/webm;codecs=vp8', ext: 'webm' },
          { mimeType: 'video/webm', ext: 'webm' },
        ];
  for (const c of candidates) {
    if (MediaRecorder.isTypeSupported(c.mimeType)) {
      return c;
    }
  }
  return null;
}

function getToneColor(tone: string): string {
  switch (tone) {
    case 'comment':
      return 'rgba(110, 231, 183, 0.56)';
    case 'keyword':
      return 'rgba(253, 164, 175, 0.78)';
    case 'fn':
      return 'rgba(253, 230, 138, 0.82)';
    case 'num':
      return 'rgba(186, 230, 253, 0.72)';
    default:
      return 'rgba(255, 255, 255, 0.56)';
  }
}

/**
 * Draw sourceCanvas into the target region using aspect-preserving cover fit.
 */
function drawCover(
  ctx: CanvasRenderingContext2D,
  source: HTMLCanvasElement,
  dx: number,
  dy: number,
  dw: number,
  dh: number,
): void {
  const sw = source.width;
  const sh = source.height;
  if (sw === 0 || sh === 0) return;

  const srcAspect = sw / sh;
  const dstAspect = dw / dh;
  let sx = 0;
  let sy = 0;
  let sWidth = sw;
  let sHeight = sh;

  if (srcAspect > dstAspect) {
    sWidth = sh * dstAspect;
    sx = (sw - sWidth) * 0.5;
  } else {
    sHeight = sw / dstAspect;
    sy = (sh - sHeight) * 0.5;
  }
  ctx.drawImage(source, sx, sy, sWidth, sHeight, dx, dy, dw, dh);
}

export function canExportVideo(): boolean {
  if (typeof document === 'undefined' || typeof MediaRecorder === 'undefined') {
    return false;
  }
  const probe = document.createElement('canvas');
  return typeof probe.captureStream === 'function' && pickSupportedMimeType(false) !== null;
}

/**
 * Record the live 3D bouquet animation onto a composited video canvas
 * (up to native 4K 60fps, with or without scrolling GLSL shader code),
 * muxing the attached soundtrack into the recorded MediaStream, and
 * automatically downloading the finished video.
 */
export function startVideoExport(options: VideoExportOptions): VideoRecorderHandle | null {
  const quality: VideoQuality = options.quality ?? '4k60';
  const highRes = quality !== '720p30';
  const dims = getExportDimensions(options.format, quality, options.includeCode);
  const { width: W, height: H, uiScale } = dims;

  const outCanvas = document.createElement('canvas');
  outCanvas.width = W;
  outCanvas.height = H;
  const ctx = outCanvas.getContext('2d');
  if (!ctx) {
    options.onError?.('Unable to initialize export canvas.');
    return null;
  }

  let videoStream: MediaStream;
  try {
    videoStream = outCanvas.captureStream(dims.fps);
  } catch {
    options.onError?.('Unable to capture video stream in this browser.');
    return null;
  }

  // Optional synchronized Web Audio soundtrack muxed into the exported stream
  let audioSource: AudioBufferSourceNode | null = null;
  let audioGain: GainNode | null = null;
  let audioDest: MediaStreamAudioDestinationNode | null = null;
  let audioTracks: MediaStreamTrack[] = [];

  if (options.audioCtx && options.audioBuffer) {
    try {
      const aCtx = options.audioCtx;
      audioDest = aCtx.createMediaStreamDestination();
      audioSource = aCtx.createBufferSource();
      audioSource.buffer = options.audioBuffer;
      audioSource.loop = true;

      audioGain = aCtx.createGain();
      const now = aCtx.currentTime;
      audioGain.gain.setValueAtTime(0.0001, now);
      audioGain.gain.linearRampToValueAtTime(0.88, now + 0.35);

      audioSource.connect(audioGain);
      audioGain.connect(audioDest);
      if (options.previewAudio !== false) {
        audioGain.connect(aCtx.destination);
      }

      audioTracks = audioDest.stream.getAudioTracks();
    } catch {
      audioSource = null;
      audioGain = null;
      audioDest = null;
      audioTracks = [];
    }
  }

  const hasAudio = audioTracks.length > 0;
  const supported =
    pickSupportedMimeType(hasAudio, highRes) ?? pickSupportedMimeType(false, highRes);
  if (!supported) {
    videoStream.getTracks().forEach((t) => t.stop());
    audioTracks.forEach((t) => t.stop());
    options.onError?.('Video export is not supported in this browser.');
    return null;
  }

  const combinedTracks = [...videoStream.getVideoTracks(), ...audioTracks];
  const stream = new MediaStream(combinedTracks);

  let recorder: MediaRecorder;
  try {
    recorder = new MediaRecorder(stream, {
      mimeType: supported.mimeType,
      videoBitsPerSecond: dims.videoBitsPerSecond,
      ...(hasAudio ? { audioBitsPerSecond: dims.audioBitsPerSecond } : {}),
    });
  } catch {
    // Graceful retry with capped bitrate or video-only stream if browser rejects 4K/audio combo
    try {
      const fallbackCodec = pickSupportedMimeType(hasAudio, false) ?? pickSupportedMimeType(false, false);
      if (!fallbackCodec) throw new Error('no video codec');
      const useFallbackAudio =
        hasAudio &&
        (fallbackCodec.mimeType.includes('opus') || fallbackCodec.mimeType.includes('mp4a'));
      if (!useFallbackAudio) {
        audioTracks.forEach((t) => t.stop());
        audioTracks = [];
      }
      recorder = new MediaRecorder(useFallbackAudio ? stream : videoStream, {
        mimeType: fallbackCodec.mimeType,
        videoBitsPerSecond: Math.min(dims.videoBitsPerSecond, 18_000_000),
      });
    } catch {
      stream.getTracks().forEach((t) => t.stop());
      options.onError?.('Unable to start video recorder at this quality. Try 1080p 60fps.');
      return null;
    }
  }

  const chosenMime = recorder.mimeType || supported.mimeType;
  const chosenExt = chosenMime.includes('mp4') ? 'mp4' : 'webm';

  const chunks: Blob[] = [];
  let active = true;
  let rafId = 0;
  let fadeOutTriggered = false;
  const startTime = performance.now();

  const cleanupAudio = () => {
    if (audioSource) {
      try {
        audioSource.stop();
      } catch {
        // Already stopped
      }
      try {
        audioSource.disconnect();
      } catch {
        // Ignore disconnect errors
      }
      audioSource = null;
    }
    if (audioGain) {
      try {
        audioGain.disconnect();
      } catch {
        // Ignore disconnect errors
      }
      audioGain = null;
    }
    audioTracks.forEach((t) => t.stop());
    audioTracks = [];
    audioDest = null;
  };

  recorder.ondataavailable = (e: BlobEvent) => {
    if (e.data && e.data.size > 0) chunks.push(e.data);
  };

  recorder.onstop = () => {
    cleanupAudio();
    videoStream.getTracks().forEach((t) => t.stop());
    stream.getTracks().forEach((t) => t.stop());
    if (chunks.length > 0) {
      const blob = new Blob(chunks, { type: chosenMime });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      const suffix = options.includeCode ? 'with-code' : 'clean';
      const slugBase = [options.dedicationPrefix, options.dedicationName]
        .filter((s) => s && s.trim().length > 0)
        .join(' ')
        .trim()
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '') || 'for-mi-vida';
      a.href = url;
      a.download = `${slugBase}-${suffix}-${options.format}-${quality}.${chosenExt}`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      window.setTimeout(() => URL.revokeObjectURL(url), 4000);
    }
    options.onStop?.();
  };

  const renderFrame = () => {
    if (!active) return;

    const elapsedSec = (performance.now() - startTime) / 1000;
    const progress = options.getProgress();
    const { codeBandH, sceneH } = dims;

    // 1. Background fill
    ctx.fillStyle = options.palette.backgroundHex;
    ctx.fillRect(0, 0, W, H);

    // 2. Live 3D bouquet canvas (cover-fitted into upper scene area)
    drawCover(ctx, options.sourceCanvas, 0, 0, W, sceneH);

    // 3. Soft radial screening-room vignette
    const vig = ctx.createRadialGradient(
      W * 0.5,
      sceneH * 0.48,
      Math.min(W, sceneH) * 0.22,
      W * 0.5,
      sceneH * 0.5,
      Math.max(W, sceneH) * 0.72,
    );
    vig.addColorStop(0, 'rgba(0,0,0,0)');
    vig.addColorStop(1, 'rgba(2,0,4,0.52)');
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, W, sceneH);

    // 4. Luminous customizable top-left dedication + hairline underline (scaled for 4K/1080p/720p)
    const dPrefix = (options.dedicationPrefix ?? 'For').trim();
    const dName = (options.dedicationName ?? 'Mi Vida').trim();
    if (dPrefix || dName) {
      const padX = (options.format === 'portrait' ? 38 : 48) * uiScale;
      const padY = (options.format === 'portrait' ? 56 : 46) * uiScale;
      ctx.save();
      ctx.textBaseline = 'alphabetic';
      ctx.textAlign = 'left';
      ctx.shadowColor = options.palette.accentHex;
      ctx.shadowBlur = 20 * uiScale;

      const forSize = (options.format === 'portrait' ? 24 : 22) * uiScale;
      const titleSize = (options.format === 'portrait' ? 46 : 44) * uiScale;
      let cursorXTop = padX;

      if (dPrefix) {
        ctx.font = `italic 500 ${forSize}px "Cormorant Garamond", Georgia, serif`;
        ctx.fillStyle = 'rgba(255, 220, 168, 0.88)';
        ctx.fillText(dPrefix, cursorXTop, padY);
        cursorXTop += ctx.measureText(dPrefix).width + (dName ? 11 * uiScale : 0);
      }

      if (dName) {
        ctx.font = `italic 600 ${titleSize}px "Cormorant Garamond", Georgia, serif`;
        ctx.fillStyle = '#fff6fa';
        ctx.fillText(dName, cursorXTop, padY);
        cursorXTop += ctx.measureText(dName).width;
      }

      const lineW = Math.max(120 * uiScale, Math.min(W - padX * 2, cursorXTop - padX + 18 * uiScale));
      const lineGrad = ctx.createLinearGradient(padX, padY + 11 * uiScale, padX + lineW, padY + 11 * uiScale);
      lineGrad.addColorStop(0, `${options.palette.accentHex}cc`);
      lineGrad.addColorStop(0.55, 'rgba(255, 220, 168, 0.65)');
      lineGrad.addColorStop(1, 'rgba(255, 242, 246, 0)');
      ctx.shadowBlur = 0;
      ctx.fillStyle = lineGrad;
      ctx.fillRect(padX, padY + 10 * uiScale, lineW, Math.max(1, 1.5 * uiScale));
      ctx.restore();
    }

    // 5. Optional scrolling GLSL shader code band along the bottom
    if (options.includeCode && codeBandH > 0) {
      ctx.save();
      ctx.fillStyle = 'rgba(4, 2, 6, 0.92)';
      ctx.fillRect(0, sceneH, W, codeBandH);

      ctx.beginPath();
      ctx.rect(0, sceneH, W, codeBandH);
      ctx.clip();

      const lineH = (options.format === 'portrait' ? 20 : 18) * uiScale;
      const fontSize = (options.format === 'portrait' ? 13 : 12) * uiScale;
      ctx.font = `400 ${fontSize}px "JetBrains Mono", ui-monospace, monospace`;
      ctx.textBaseline = 'top';
      ctx.textAlign = 'left';

      const totalBlockH = SHADER_CODE_LINES.length * lineH;
      const scrollPx = (elapsedSec * 28 * uiScale) % totalBlockH;
      const codeX = (options.format === 'portrait' ? 26 : 56) * uiScale;

      for (let copy = 0; copy < 3; copy++) {
        for (let i = 0; i < SHADER_CODE_LINES.length; i++) {
          const y = sceneH + 14 * uiScale + copy * totalBlockH + i * lineH - scrollPx;
          if (y < sceneH - lineH || y > H) continue;
          const line = SHADER_CODE_LINES[i];
          ctx.fillStyle = getToneColor(line.tone);
          ctx.fillText(line.text, codeX, y);
        }
      }

      const seamH = 34 * uiScale;
      const seam = ctx.createLinearGradient(0, sceneH, 0, sceneH + seamH);
      seam.addColorStop(0, 'rgba(4, 2, 6, 0.98)');
      seam.addColorStop(1, 'rgba(4, 2, 6, 0)');
      ctx.fillStyle = seam;
      ctx.fillRect(0, sceneH, W, seamH);

      ctx.strokeStyle = 'rgba(255, 255, 255, 0.14)';
      ctx.lineWidth = Math.max(1, uiScale);
      ctx.beginPath();
      ctx.moveTo(0, sceneH + 0.5 * uiScale);
      ctx.lineTo(W, sceneH + 0.5 * uiScale);
      ctx.stroke();
      ctx.restore();
    }

    // 6. Stylish customizable signature above bottom edge / code band
    const leftTxt = (options.signaturePrefix ?? 'Your person').trim();
    const rightTxt = (options.signatureName ?? '卩sч匚hoti匚').trim();
    if (leftTxt || rightTxt) {
      const sigY = sceneH - (options.format === 'portrait' ? 34 : 30) * uiScale;
      ctx.save();
      ctx.textBaseline = 'middle';
      ctx.textAlign = 'center';
      ctx.shadowColor = options.palette.accentHex;
      ctx.shadowBlur = 16 * uiScale;

      const pFont = (options.format === 'portrait' ? 21 : 20) * uiScale;
      const nFont = (options.format === 'portrait' ? 18 : 17) * uiScale;
      const dashTxt = leftTxt && rightTxt ? '  —  ' : '';

      ctx.font = `italic 500 ${pFont}px "Cormorant Garamond", Georgia, serif`;
      const wLeft = leftTxt ? ctx.measureText(leftTxt).width : 0;
      ctx.font = `500 ${nFont}px "DM Sans", system-ui, sans-serif`;
      const wDash = dashTxt ? ctx.measureText(dashTxt).width : 0;
      const wRight = rightTxt ? ctx.measureText(rightTxt).width : 0;
      const totalW = wLeft + wDash + wRight;
      let cursorX = W * 0.5 - totalW * 0.5;

      ctx.textAlign = 'left';
      if (leftTxt) {
        ctx.font = `italic 500 ${pFont}px "Cormorant Garamond", Georgia, serif`;
        ctx.fillStyle = 'rgba(255, 233, 242, 0.9)';
        ctx.fillText(leftTxt, cursorX, sigY);
        cursorX += wLeft;
      }

      if (dashTxt) {
        ctx.font = `400 ${nFont}px "DM Sans", system-ui, sans-serif`;
        ctx.fillStyle = 'rgba(255, 220, 168, 0.72)';
        ctx.fillText(dashTxt, cursorX, sigY);
        cursorX += wDash;
      }

      if (rightTxt) {
        ctx.font = `500 ${nFont}px "DM Sans", system-ui, sans-serif`;
        ctx.fillStyle = '#fff6f9';
        ctx.fillText(rightTxt, cursorX, sigY);
      }

      ctx.shadowBlur = 0;
      const ruleW = (options.format === 'portrait' ? 46 : 64) * uiScale;
      const ruleGap = 16 * uiScale;
      const ruleH = Math.max(1, uiScale);
      const lStart = W * 0.5 - totalW * 0.5 - ruleGap - ruleW;
      const lGrad = ctx.createLinearGradient(lStart, sigY, lStart + ruleW, sigY);
      lGrad.addColorStop(0, 'rgba(255,242,246,0)');
      lGrad.addColorStop(1, 'rgba(255,226,236,0.55)');
      ctx.fillStyle = lGrad;
      ctx.fillRect(lStart, sigY, ruleW, ruleH);

      const rStart = W * 0.5 + totalW * 0.5 + ruleGap;
      const rGrad = ctx.createLinearGradient(rStart, sigY, rStart + ruleW, sigY);
      rGrad.addColorStop(0, 'rgba(255,226,236,0.55)');
      rGrad.addColorStop(1, 'rgba(255,242,246,0)');
      ctx.fillStyle = rGrad;
      ctx.fillRect(rStart, sigY, ruleW, ruleH);
      ctx.restore();
    }

    // Ensure exports record at least 30s (full bloom + lush 360° showcase hold)
    const targetDurationSec = Math.max(
      MIN_EXPORT_DURATION_SEC,
      options.minDurationSec ?? MIN_EXPORT_DURATION_SEC,
      VISIBLE_DURATION_SEC + 0.8,
    );

    // Smoothly fade out the soundtrack near the end of the exported video
    if (
      !fadeOutTriggered &&
      audioGain &&
      options.audioCtx &&
      progress >= 0.99 &&
      elapsedSec >= targetDurationSec - 1.6
    ) {
      fadeOutTriggered = true;
      const now = options.audioCtx.currentTime;
      audioGain.gain.cancelScheduledValues(now);
      audioGain.gain.setValueAtTime(audioGain.gain.value, now);
      audioGain.gain.linearRampToValueAtTime(0.0001, now + 1.5);
    }

    // Auto-finish gracefully once both the full bloom AND minimum 30s duration complete
    if (progress >= 0.999 && elapsedSec >= targetDurationSec) {
      stop();
      return;
    }

    rafId = requestAnimationFrame(renderFrame);
  };

  const stop = () => {
    if (!active) return;
    active = false;
    cancelAnimationFrame(rafId);
    if (audioGain && options.audioCtx) {
      try {
        const now = options.audioCtx.currentTime;
        audioGain.gain.cancelScheduledValues(now);
        audioGain.gain.setValueAtTime(audioGain.gain.value, now);
        audioGain.gain.linearRampToValueAtTime(0.0001, now + 0.08);
      } catch {
        // Ignore fade-out error during teardown
      }
    }
    if (recorder.state !== 'inactive') {
      recorder.stop();
    } else {
      cleanupAudio();
      videoStream.getTracks().forEach((t) => t.stop());
      stream.getTracks().forEach((t) => t.stop());
    }
  };

  recorder.start(250);
  if (audioSource && options.audioCtx && options.audioBuffer) {
    try {
      const offset = options.musicStartOffsetSec ?? 0;
      const safeOffset = Math.max(0, Math.min(offset, Math.max(0, options.audioBuffer.duration - 0.5)));
      audioSource.start(0, safeOffset);
    } catch {
      // Ignore start failure; video export continues cleanly
    }
  }
  renderFrame();

  return { stop };
}
