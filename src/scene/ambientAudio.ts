export const DEFAULT_MUSIC_URL = '/assets/aistudio/Sia_-_Snowman__Official_Video___3__b1d65e3d.mp3';
export const DEFAULT_MUSIC_LABEL = 'Sia — Snowman';

let cachedDefaultRawBuffer: ArrayBuffer | null = null;
let defaultBufferPromise: Promise<ArrayBuffer> | null = null;

let activeCustomRawBuffer: ArrayBuffer | null = null;
let activeCustomUrl: string | null = null;

/**
 * Fetches the bundled default soundtrack once and caches its raw bytes.
 */
async function fetchDefaultArrayBuffer(): Promise<ArrayBuffer> {
  if (cachedDefaultRawBuffer) {
    return cachedDefaultRawBuffer.slice(0);
  }
  if (!defaultBufferPromise) {
    defaultBufferPromise = fetch(DEFAULT_MUSIC_URL)
      .then((res) => {
        if (!res.ok) {
          throw new Error(`Failed to load music track (${res.status})`);
        }
        return res.arrayBuffer();
      })
      .then((buf) => {
        cachedDefaultRawBuffer = buf;
        return buf;
      })
      .catch((err) => {
        defaultBufferPromise = null;
        throw err;
      });
  }
  const buf = await defaultBufferPromise;
  return buf.slice(0);
}

/**
 * Decodes whichever soundtrack is currently active (user-uploaded or default Snowman)
 * into an AudioBuffer bound to the given AudioContext for video export muxing.
 */
export async function loadMusicBuffer(ctx: AudioContext): Promise<AudioBuffer> {
  const copy = activeCustomRawBuffer
    ? activeCustomRawBuffer.slice(0)
    : await fetchDefaultArrayBuffer();
  return ctx.decodeAudioData(copy);
}

/**
 * Streams the active soundtrack (default Sia - Snowman or user-chosen audio file).
 * Starts automatically with the animation; if the browser blocks unmuted autoplay,
 * it cleanly unlocks on the very first interaction anywhere on the page.
 */
export class AmbientAudio {
  private audio: HTMLAudioElement | null = null;
  private isEnabled = false;
  private isAnimationPlaying = true;
  private pausedForExport = false;
  private fadeTimer: number | null = null;
  private unlockListenersBound = false;
  private readonly targetVolume = 0.72;

  private getCurrentUrl(): string {
    return activeCustomUrl ?? DEFAULT_MUSIC_URL;
  }

  private ensureElement(): HTMLAudioElement {
    if (!this.audio) {
      const el = new Audio(this.getCurrentUrl());
      el.loop = true;
      el.preload = 'auto';
      el.volume = 0;
      this.audio = el;
    }
    return this.audio;
  }

  private swapSource(url: string) {
    const el = this.ensureElement();
    this.clearFade();
    el.pause();
    el.src = url;
    el.volume = 0;
    try {
      el.currentTime = 0;
    } catch {
      // Ignore seek before metadata ready
    }
    el.load();
    if (this.isEnabled && this.isAnimationPlaying && !this.pausedForExport) {
      this.startPlayback();
    }
  }

  private clearFade() {
    if (this.fadeTimer !== null) {
      window.clearInterval(this.fadeTimer);
      this.fadeTimer = null;
    }
  }

  private fadeTo(target: number, durationMs: number, onComplete?: () => void) {
    const el = this.audio;
    if (!el) return;
    this.clearFade();

    const startVol = el.volume;
    const delta = target - startVol;
    if (Math.abs(delta) < 0.005 || durationMs <= 0) {
      el.volume = Math.max(0, Math.min(1, target));
      onComplete?.();
      return;
    }

    const startTime = performance.now();
    this.fadeTimer = window.setInterval(() => {
      const t = Math.min(1, (performance.now() - startTime) / durationMs);
      const eased = 1 - Math.pow(1 - t, 2);
      el.volume = Math.max(0, Math.min(1, startVol + delta * eased));
      if (t >= 1) {
        this.clearFade();
        onComplete?.();
      }
    }, 30);
  }

  private handleUnlockGesture = (e: Event) => {
    const target = e.target;
    if (target instanceof Element && target.closest('[data-audio-toggle]')) {
      return;
    }
    if (!this.isEnabled || !this.isAnimationPlaying || this.pausedForExport) {
      return;
    }
    if (this.audio && !this.audio.paused) {
      this.removeUnlockListeners();
      return;
    }
    // Keep listeners attached until play() actually resolves so a strict browser
    // rejecting one event type (e.g. pointerup) still unlocks on the click/touchend that follows.
    this.startPlayback();
  };

  private bindUnlockListeners() {
    if (this.unlockListenersBound || typeof window === 'undefined') return;
    this.unlockListenersBound = true;
    window.addEventListener('click', this.handleUnlockGesture, { capture: true, passive: true });
    window.addEventListener('pointerup', this.handleUnlockGesture, { capture: true, passive: true });
    window.addEventListener('touchend', this.handleUnlockGesture, { capture: true, passive: true });
    window.addEventListener('mousedown', this.handleUnlockGesture, { capture: true, passive: true });
    window.addEventListener('keydown', this.handleUnlockGesture, { capture: true });
  }

  private removeUnlockListeners() {
    if (!this.unlockListenersBound || typeof window === 'undefined') return;
    this.unlockListenersBound = false;
    window.removeEventListener('click', this.handleUnlockGesture, { capture: true });
    window.removeEventListener('pointerup', this.handleUnlockGesture, { capture: true });
    window.removeEventListener('touchend', this.handleUnlockGesture, { capture: true });
    window.removeEventListener('mousedown', this.handleUnlockGesture, { capture: true });
    window.removeEventListener('keydown', this.handleUnlockGesture, { capture: true });
  }

  private startPlayback() {
    const el = this.ensureElement();
    el.muted = false;
    if (el.volume <= 0.01) {
      el.volume = 0.08;
    }
    const playPromise = el.play();
    if (playPromise) {
      playPromise
        .then(() => {
          this.removeUnlockListeners();
          this.fadeTo(this.targetVolume, 350);
        })
        .catch(() => {
          // Browser blocked unmuted autoplay; keep capture-phase unlock listeners armed
          this.bindUnlockListeners();
        });
    } else {
      this.removeUnlockListeners();
      this.fadeTo(this.targetVolume, 350);
    }
  }

  /**
   * Switches both live playback and future video exports to a user-selected audio file.
   * Validates the file by attempting a quick AudioContext decode check when available.
   */
  public async setCustomFile(file: File): Promise<string> {
    const buffer = await file.arrayBuffer();

    // Quick validation that the browser can actually decode this audio for export
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (AudioCtx) {
      const probe = new AudioCtx();
      try {
        await probe.decodeAudioData(buffer.slice(0));
      } finally {
        void probe.close().catch(() => {});
      }
    }

    const nextUrl = URL.createObjectURL(file);
    if (activeCustomUrl) {
      URL.revokeObjectURL(activeCustomUrl);
    }
    activeCustomRawBuffer = buffer;
    activeCustomUrl = nextUrl;

    // Enable sound when user intentionally picks a new song
    this.isEnabled = true;
    this.swapSource(nextUrl);

    return file.name.replace(/\.[^/.]+$/, '');
  }

  /** Restores the default Snowman track for both live playback and export. */
  public resetToDefault() {
    if (activeCustomUrl) {
      URL.revokeObjectURL(activeCustomUrl);
      activeCustomUrl = null;
    }
    activeCustomRawBuffer = null;
    this.swapSource(DEFAULT_MUSIC_URL);
  }

  public isPlaying(): boolean {
    return Boolean(this.audio && !this.audio.paused);
  }

  public toggle(enable: boolean) {
    this.isEnabled = enable;
    if (enable) {
      if (this.pausedForExport || !this.isAnimationPlaying) return;
      this.startPlayback();
    } else {
      this.removeUnlockListeners();
      const el = this.audio;
      if (!el) return;
      this.fadeTo(0, 280, () => {
        if (!this.isEnabled) {
          el.pause();
        }
      });
    }
  }

  /** Keeps music play/pause synced with the animation timeline */
  public setAnimationPlaying(playing: boolean) {
    this.isAnimationPlaying = playing;
    if (!this.isEnabled || this.pausedForExport) return;
    if (playing) {
      this.startPlayback();
    } else if (this.audio) {
      this.fadeTo(0, 200, () => {
        if (!this.isAnimationPlaying && this.audio) {
          this.audio.pause();
        }
      });
    }
  }

  /** Restarts the track from 0:00 in sync with Replay */
  public restart() {
    this.isAnimationPlaying = true;
    const el = this.ensureElement();
    try {
      el.currentTime = 0;
    } catch {
      // Ignore seek before metadata ready
    }
    if (this.isEnabled && !this.pausedForExport) {
      this.startPlayback();
    }
  }

  /**
   * Temporarily pauses live playback while recording a video export so the
   * export's synchronized Web Audio track does not double-play.
   */
  public pauseTemporary() {
    this.pausedForExport = true;
    this.removeUnlockListeners();
    this.clearFade();
    if (this.audio && !this.audio.paused) {
      this.audio.pause();
    }
  }

  /**
   * Restores live playback after video export completes if the user had audio on.
   */
  public resumeIfEnabled() {
    this.pausedForExport = false;
    if (!this.isEnabled || !this.isAnimationPlaying) return;
    this.startPlayback();
  }

  public dispose() {
    this.isEnabled = false;
    this.isAnimationPlaying = false;
    this.pausedForExport = false;
    this.removeUnlockListeners();
    this.clearFade();
    if (this.audio) {
      this.audio.pause();
      this.audio.removeAttribute('src');
      this.audio.load();
      this.audio = null;
    }
    if (activeCustomUrl) {
      URL.revokeObjectURL(activeCustomUrl);
      activeCustomUrl = null;
    }
    activeCustomRawBuffer = null;
  }
}
