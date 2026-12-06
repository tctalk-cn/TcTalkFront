import {registerPlugin} from '@capacitor/core';
import type {NativeAudioPlugin} from './definitions';

/**
 * 原生音频插件
 *
 * 浏览器 / H5 场景自动回退到 web 实现（HTMLAudioElement），
 * 打包进 App 后自动使用原生播放器（iOS AVPlayer / Android ExoPlayer）。
 */
export const NativeAudio = registerPlugin<NativeAudioPlugin>('NativeAudio', {
  web: () => import('./web').then(m => new m.NativeAudioWeb()),
});

/**
 * 是否运行在原生壳内（App）而不是浏览器
 */
export const isNativeShell = (): boolean =>
  typeof (window as any)?.Capacitor?.isNativePlatform === 'function'
  && (window as any).Capacitor.isNativePlatform();