import {WebPlugin} from '@capacitor/core';
import type {
  NativeAudioPlugin,
  NativeAudioState,
  PlayOptions,
  RateOptions,
  SeekOptions,
  VolumeOptions,
} from './definitions';

/**
 * 浏览器兜底实现
 *
 * 用 HTMLAudioElement 模拟原生播放器的接口，保证同一套业务代码
 * 在浏览器和 App 里行为一致；m3u8 通过 hls.js 动态加载。
 */
export class NativeAudioWeb extends WebPlugin implements NativeAudioPlugin {

  private audio: HTMLAudioElement | null = null;
  private hls: any = null;
  private progressTimer: number | undefined;
  private meta = {title: '', artist: '', artwork: ''};

  private ensureAudio(): HTMLAudioElement {
    if (this.audio) return this.audio;
    const audio = new Audio();
    audio.preload = 'auto';
    audio.addEventListener('timeupdate', () => this.emitProgress());
    audio.addEventListener('durationchange', () => this.emitProgress());
    audio.addEventListener('play', () => this.emitState(true));
    audio.addEventListener('pause', () => this.emitState(false));
    audio.addEventListener('ended', () => {
      this.emitState(false);
      this.notifyListeners('remoteCommand', {action: 'pause'});
    });
    audio.addEventListener('error', () => this.emitState(false));
    this.audio = audio;
    return audio;
  }

  async play(options: PlayOptions): Promise<NativeAudioState> {
    const audio = this.ensureAudio();
    this.meta = {
      title: options.title || '',
      artist: options.artist || '',
      artwork: options.artwork || '',
    };
    this.destroyHls();
    if (options.src.includes('.m3u8') && !audio.canPlayType('application/vnd.apple.mpegurl')) {
      const Hls = (await import('hls.js')).default;
      if (Hls.isSupported()) {
        this.hls = new Hls();
        this.hls.loadSource(options.src);
        this.hls.attachMedia(audio);
      } else {
        audio.src = options.src;
      }
    } else {
      audio.src = options.src;
    }
    if (options.positionMs && options.positionMs > 0) {
      audio.currentTime = options.positionMs / 1000;
    }
    if (options.autoPlay !== false) {
      await audio.play().catch(() => undefined);
    }
    this.startTimer();
    return this.snapshot();
  }

  async pause(): Promise<NativeAudioState> {
    this.audio?.pause();
    return this.snapshot();
  }

  async resume(): Promise<NativeAudioState> {
    await this.audio?.play().catch(() => undefined);
    return this.snapshot();
  }

  async seek(options: SeekOptions): Promise<NativeAudioState> {
    if (this.audio) this.audio.currentTime = Math.max(0, options.positionMs) / 1000;
    return this.snapshot();
  }

  async setRate(options: RateOptions): Promise<NativeAudioState> {
    if (this.audio) this.audio.playbackRate = options.rate;
    return this.snapshot();
  }

  async setVolume(options: VolumeOptions): Promise<NativeAudioState> {
    if (this.audio) this.audio.volume = Math.max(0, Math.min(1, options.volume));
    return this.snapshot();
  }

  async stop(): Promise<void> {
    this.stopTimer();
    this.destroyHls();
    if (this.audio) {
      this.audio.pause();
      this.audio.removeAttribute('src');
      this.audio.load();
    }
  }

  async getState(): Promise<NativeAudioState> {
    return this.snapshot();
  }

  private snapshot(): NativeAudioState {
    const audio = this.audio;
    return {
      playing: !!audio && !audio.paused,
      positionMs: Math.round((audio?.currentTime || 0) * 1000),
      durationMs: Math.round((audio?.duration || 0) * 1000),
      buffering: !!audio && audio.readyState < 3,
      src: audio?.src,
      rate: audio?.playbackRate || 1,
      volume: audio?.volume ?? 1,
    };
  }

  private emitProgress() {
    this.notifyListeners('progress', this.snapshot());
  }

  private emitState(playing: boolean) {
    this.notifyListeners('stateChange', {...this.snapshot(), playing});
  }

  private startTimer() {
    this.stopTimer();
    this.progressTimer = window.setInterval(() => this.emitProgress(), 500);
  }

  private stopTimer() {
    if (this.progressTimer) window.clearInterval(this.progressTimer);
    this.progressTimer = undefined;
  }

  private destroyHls() {
    this.hls?.destroy();
    this.hls = null;
  }
}