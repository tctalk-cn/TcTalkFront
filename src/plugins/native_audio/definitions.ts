import type {PluginListenerHandle} from '@capacitor/core';

/**
 * 原生音频播放状态
 */
export interface NativeAudioState {
  playing: boolean;
  /** 当前播放位置，毫秒 */
  positionMs: number;
  /** 总时长，毫秒 */
  durationMs: number;
  /** 是否处于缓冲 */
  buffering: boolean;
  /** 当前音频地址 */
  src?: string;
  /** 播放速率 */
  rate?: number;
  /** 音量 0~1 */
  volume?: number;
}

export interface PlayOptions {
  /** 音频地址，支持 m3u8 / mp3 / aac */
  src: string;
  /** 标题，用于锁屏与通知栏 */
  title?: string;
  /** 副标题，通常是作者/主播 */
  artist?: string;
  /** 封面地址，用于锁屏与通知栏 */
  artwork?: string;
  /** 起始位置，毫秒 */
  positionMs?: number;
  /** 是否自动播放 */
  autoPlay?: boolean;
}

export interface SeekOptions {
  positionMs: number;
}

export interface RateOptions {
  /** 倍速，0.5 ~ 3.0 */
  rate: number;
}

export interface VolumeOptions {
  /** 0 ~ 1 */
  volume: number;
}

export interface NativeAudioPlugin {
  /** 加载并播放，切歌时调用 */
  play(options: PlayOptions): Promise<NativeAudioState>;

  /** 暂停 */
  pause(): Promise<NativeAudioState>;

  /** 继续播放 */
  resume(): Promise<NativeAudioState>;

  /** 跳转 */
  seek(options: SeekOptions): Promise<NativeAudioState>;

  /** 设置倍速 */
  setRate(options: RateOptions): Promise<NativeAudioState>;

  /** 设置音量 */
  setVolume(options: VolumeOptions): Promise<NativeAudioState>;

  /** 停止并释放 */
  stop(): Promise<void>;

  /** 主动查询状态，用于 App 从后台恢复时对齐 UI */
  getState(): Promise<NativeAudioState>;

  /** 进度回调，原生侧每 500ms 推送一次 */
  addListener(
    eventName: 'progress',
    listener: (state: NativeAudioState) => void,
  ): Promise<PluginListenerHandle>;

  /** 播放状态变化（播放/暂停/缓冲/结束） */
  addListener(
    eventName: 'stateChange',
    listener: (state: NativeAudioState) => void,
  ): Promise<PluginListenerHandle>;

  /** 锁屏/通知栏/耳机线控触发的操作 */
  addListener(
    eventName: 'remoteCommand',
    listener: (command: {action: 'play' | 'pause' | 'next' | 'prev' | 'seek', positionMs?: number}) => void,
  ): Promise<PluginListenerHandle>;

  removeAllListeners(): Promise<void>;
}