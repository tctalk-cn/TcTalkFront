import {registerPlugin} from '@capacitor/core';

export interface SafeAreaInsets {
    /** 状态栏高度，单位 dp，等值于 WebView 的 CSS px */
    top: number;
    /** 手势条/导航栏高度 */
    bottom: number;
}

interface SafeAreaPlugin {
    getInsets(): Promise<SafeAreaInsets>;
}

// 原生侧实现见 android/app/src/main/java/cn/tctalk/app/safearea/SafeAreaPlugin.java
export const SafeArea = registerPlugin<SafeAreaPlugin>('SafeArea');
