export type SfxKey =
  | 'click'
  | 'blip'
  | 'switch'
  | 'wire'
  | 'error'
  | 'hum'
  | 'powerup'
  | 'badge'
  | 'blackout'
  | 'spark'
  | 'rub'
  | 'flutter';

const SFX_FILES: Record<SfxKey, string> = {
  click: 'assets/audio/sfx_click.wav',
  blip: 'assets/audio/sfx_blip.wav',
  switch: 'assets/audio/sfx_switch.wav',
  wire: 'assets/audio/sfx_wire.wav',
  error: 'assets/audio/sfx_error.wav',
  hum: 'assets/audio/sfx_hum.wav',
  powerup: 'assets/audio/sfx_powerup.wav',
  badge: 'assets/audio/sfx_badge.wav',
  blackout: 'assets/audio/sfx_blackout.wav',
  spark: 'assets/audio/sfx_spark.wav',
  rub: 'assets/audio/sfx_rub.wav',
  flutter: 'assets/audio/sfx_flutter.wav',
};

export class AudioManager {
  private bgm: HTMLAudioElement | null = null;
  private sfxPool: Partial<Record<SfxKey, HTMLAudioElement>> = {};
  private audioEnabled = true;
  private captionsEnabled = true;
  private unlocked = false;
  private captionTimer: number | null = null;
  private captionEl: HTMLElement | null = null;

  constructor() {
    this.captionEl = document.getElementById('caption-bar');
  }

  public initAudioAssets(): void {
    if (!this.bgm) {
      this.bgm = new Audio('assets/audio/bgm_nexus.mp3');
      this.bgm.loop = true;
      this.bgm.volume = 0.28;
      this.bgm.preload = 'auto';
    }
    (Object.keys(SFX_FILES) as SfxKey[]).forEach((key) => {
      if (!this.sfxPool[key]) {
        const el = new Audio(SFX_FILES[key]);
        el.preload = 'auto';
        el.volume = key === 'blip' ? 0.35 : 0.6;
        this.sfxPool[key] = el;
      }
    });
  }

  public unlockAndStartBgm(): void {
    this.initAudioAssets();
    this.unlocked = true;
    if (this.audioEnabled && this.bgm && this.bgm.paused) {
      this.bgm.play().catch(() => {
        // Ignore autoplay rejection until next user gesture
      });
    }
  }

  public setAudioEnabled(enabled: boolean): void {
    this.audioEnabled = enabled;
    if (!this.bgm) return;
    if (enabled && this.unlocked) {
      this.bgm.play().catch(() => {});
    } else {
      this.bgm.pause();
    }
  }

  public isAudioEnabled(): boolean {
    return this.audioEnabled;
  }

  public setCaptionsEnabled(enabled: boolean): void {
    this.captionsEnabled = enabled;
    if (!enabled && this.captionEl) {
      this.captionEl.classList.remove('visible');
    }
  }

  public isCaptionsEnabled(): boolean {
    return this.captionsEnabled;
  }

  public playSfx(key: SfxKey, caption?: string): void {
    if (caption && this.captionsEnabled) {
      this.showCaption(caption);
    }
    if (!this.audioEnabled || !this.unlocked) return;
    const base = this.sfxPool[key];
    if (!base) return;
    try {
      const clone = base.cloneNode(true) as HTMLAudioElement;
      clone.volume = base.volume;
      clone.play().catch(() => {});
    } catch {
      // ignore playback error
    }
  }

  public showCaption(text: string): void {
    if (!this.captionsEnabled || !this.captionEl) return;
    this.captionEl.textContent = `♪ ${text}`;
    this.captionEl.classList.add('visible');
    if (this.captionTimer !== null) {
      window.clearTimeout(this.captionTimer);
    }
    this.captionTimer = window.setTimeout(() => {
      this.captionEl?.classList.remove('visible');
    }, 2800);
  }
}
