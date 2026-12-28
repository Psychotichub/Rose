export const MUSIC_URL = '/assets/aistudio/Sia_-_Snowman__Official_Video___3__b1d65e3d.mp3';

let cachedRawBuffer: ArrayBuffer | null = null;
let rawBufferPromise: Promise<ArrayBuffer> | null = null;

/**
 * Fetches the bundled soundtrack once and returns a fresh ArrayBuffer copy
 * so Web Audio decodeAudioData can safely detach its buffer on each export.
 */
async function fetchMusicArrayBuffer(): Promise<ArrayBuffer> {
  if (cachedRawBuffer) {
    return cachedRawBuffer.slice(0);
  }
  if (!rawBufferPromise) {
    rawBufferPromise = fetch(MUSIC_URL)
      .then((res) => {
        if (!res.ok) {
          throw new Error(`Failed to load music track (${res.status})`);
        }
        return res.arrayBuffer();
      })
      .then((buf) => {
        cachedRawBuffer = buf;
        return buf;
      })
      .catch((err) => {
        rawBufferPromise = null;
        throw err;
      });
  }
  const buf = await rawBufferPromise;
  return buf.slice(0);
}

/**
 * Decodes the soundtrack into an AudioBuffer bound to the given AudioContext
 * for frame-accurate muxing during video export.
 */
export async function loadMusicBuffer(ctx: AudioContext): Promise<AudioBuffer> {
  const copy = await fetchMusicArrayBuffer();
  return ctx.decodeAudioData(copy);
}

/**
 * Streams the attached soundtrack (Sia - Snowman) for live listening.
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

  private ensureElement(): HTMLAudioElement {
    if (!this.audio) {
      const el = new Audio(MUSIC_URL);
      el.loop = true;
      el.preload = 'auto';
      el.volume = 0;
      this.audio = el;
    }
    return this.audio;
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
    this.removeUnlockListeners();
    this.startPlayback();
  };

  private bindUnlockListeners() {
    if (this.unlockListenersBound || typeof window === 'undefined') return;
    this.unlockListenersBound = true;
    window.addEventListener('pointerdown', this.handleUnlockGesture, { passive: true });
    window.addEventListener('touchstart', this.handleUnlockGesture, { passive: true });
    window.addEventListener('keydown', this.handleUnlockGesture);
  }

  private removeUnlockListeners() {
    if (!this.unlockListenersBound || typeof window === 'undefined') return;
    this.unlockListenersBound = false;
    window.removeEventListener('pointerdown', this.handleUnlockGesture);
    window.removeEventListener('touchstart', this.handleUnlockGesture);
    window.removeEventListener('keydown', this.handleUnlockGesture);
  }

  private startPlayback() {
    const el = this.ensureElement();
    const playPromise = el.play();
    if (playPromise) {
      playPromise
        .then(() => {
          this.removeUnlockListeners();
          this.fadeTo(this.targetVolume, 350);
        })
        .catch(() => {
          // Browser blocked unmuted autoplay; arm one-shot gesture unlock
          this.bindUnlockListeners();
        });
    } else {
      this.fadeTo(this.targetVolume, 350);
    }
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
  }
}
