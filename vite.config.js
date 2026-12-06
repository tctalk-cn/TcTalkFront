import { defineConfig } from 'vite';
import vue from '@vitejs/plugin-vue';
import { fileURLToPath, URL } from 'url';
// https://vite.dev/config/
export default defineConfig({
    plugins: [
        vue(),
    ],
    resolve: {
        alias: {
            '@': fileURLToPath(new URL('./src', import.meta.url)),
        }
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
        },
    },
});
