import {defineConfig} from 'vite'
import vue from '@vitejs/plugin-vue'
import {fileURLToPath, URL} from 'url'

// https://vite.dev/config/
export default defineConfig({
    plugins: [
        vue(),
    ],
    resolve: {
        alias: {
            '@': fileURLToPath(new URL('./src', import.meta.url)),
        },
        // pnpm 下 echarts 同时存在顶层副本和 .pnpm 里的副本，vue-echarts 又会把 echarts/core 打进自己的预构建产物，
        // 结果是「use() 注册的 CanvasRenderer」和「vue-echarts 里 init 用的那份 echarts」不是同一个模块实例，
        // 运行时报 Renderer 'undefined' is not imported。这里强制只解析成一份。
        dedupe: ['echarts', 'zrender'],
    },
    optimizeDeps: {
        // 不预构建 vue-echarts，让它走 Vite 的正常模块图，
        // 这样它 import 的 echarts/core 和页面里 use() 的是同一个实例
        exclude: ['vue-echarts'],
    },
    css: {
        preprocessorOptions: {
            scss: {
                // 这里只能写合法的 SCSS 语法
                additionalData: `
                                     @use "@/assets/scss/theme.scss" as *;
                                `
            }
        }
    },
    server: {
        port: 3005,
        proxy: {
            // 统一走 8000 网关，网关按前缀再转发到各微服务
            // （recall_api→8895、oms_api→8896、member_api→8888 等）
            '/recommend_api': {
                target: 'http://127.0.0.1:8000',
                changeOrigin: true,
            },
            '/recall_api': {
                target: 'http://127.0.0.1:8000',
                changeOrigin: true,
            },
            '/member_api': {
                target: 'http://127.0.0.1:8000',
                changeOrigin: true,
            },
            '/creation_api': {
                target: 'http://127.0.0.1:8000',
                changeOrigin: true,
            },
            // 服务端 ASR 兜底：Safari/Firefox/WebView 无 Web Speech API 时，录音上传走这条链路
            '/asr_api': {
                target: 'http://127.0.0.1:8000',
                changeOrigin: true,
            },
            // 订单 / 支付：网关转发到 talk-order（8896）
            '/oms_api': {
                target: 'http://127.0.0.1:8000',
                changeOrigin: true,
            },
            // 评论：网关转发到 talk-cms
            '/cms_api': {
                target: 'http://127.0.0.1:8000',
                changeOrigin: true,
            },
            // 类目属性：网关转发到 talk-category
            '/category_api': {
                target: 'http://127.0.0.1:8000',
                changeOrigin: true,
            },
            // 会员端客服会话：网关转发到 talk-customer（8899）
            '/customer_api': {
                target: 'http://127.0.0.1:8000',
                changeOrigin: true,
                ws: true,
            },
            // 招商入驻：网关转发到 talk-recruit（8903）
            '/recruit_api': {
                target: 'http://127.0.0.1:8000',
                changeOrigin: true,
            },
            // 广告位：talk-advertise（8892）直连，去掉 /ads_api 前缀
            '/ads_api': {
                target: 'http://127.0.0.1:8892',
                changeOrigin: true,
                rewrite: (path) => path.replace(new RegExp('^/ads_api'), ''),
            },
            // 游戏中心：talk-game（8900）直连，去掉 /game_api 前缀
            '/game_api': {
                target: 'http://127.0.0.1:8900',
                changeOrigin: true,
                rewrite: (path) => path.replace(new RegExp('^/game_api'), ''),
            },
            // 儿童学习：talk-learn（8901）直连，去掉 /learn_api 前缀
            '/learn_api': {
                target: 'http://127.0.0.1:8901',
                changeOrigin: true,
                rewrite: (path) => path.replace(new RegExp('^/learn_api'), ''),
            },
            // 直播：talk-live（8897）直连，去掉 /live_api 前缀。
            // 媒体面（WHIP/WHEP）走 tc-server:7880，不经过这里。
            '/live_api': {
                target: 'http://127.0.0.1:8897',
                changeOrigin: true,
                rewrite: (path) => path.replace(new RegExp('^/live_api'), ''),
            },
        },
    },
})
