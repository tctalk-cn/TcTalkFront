import type {CapacitorConfig} from '@capacitor/cli';

/**
 * Capacitor 壳配置
 *
 * 说明：
 * - webDir 指向 Vite 构建产物，`npx cap sync` 时会整体拷贝进原生工程
 * - androidScheme 用 https，避免 Cookie / 媒体流被当成不安全来源拦截
 * - 服务器地址通过 VITE_API_BASE 注入，不在此处硬编码
 */
const config: CapacitorConfig = {
  appId: 'cn.tctalk.app',
  appName: 'TcTalk',
  webDir: 'dist',
  android: {
    allowMixedContent: false,
    // targetSdk 35 在 Android 15 上强制 edge-to-edge。force 会给 WebView 整体加 margin，
    // 顶部留一条白边（顶栏颜色铺不上去）；所以关掉，改由原生 SafeArea 插件把 inset 交给前端，
    // 顶栏用负 margin + padding 自己铺到状态栏底下（见 HeaderTop.vue 与 style.css 的 --st-top）。
    adjustMarginsForEdgeToEdge: 'disable',
    webContentsDebuggingEnabled: false,
  },
  ios: {
    contentInset: 'never',
    limitsNavigationsToAppBoundDomains: false,
  },
  server: {
    androidScheme: 'https',
    iosScheme: 'capacitor',
  },
  plugins: {
    // 原生音频插件由本工程自实现，无需额外配置
  },
};

export default config;