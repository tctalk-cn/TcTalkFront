import type {App} from "vue";

/**
 * 统一日志出口。
 *
 * 为什么要这一层：项目里散着 100 多个裸 console，Capacitor 打包后 console 只进 logcat，
 * 用户反馈"某个页面白了 / 支付失败了"时线上什么证据都没有；未捕获异常也没有收口，
 * 报错直接停在一个空白页面上。
 *
 * 规则：
 * - dev 全量输出到 console；prod 只留 warn/error（避免刷屏，也避免把调试信息暴露在真机上）
 * - 所有日志进环形缓冲（最近 200 条），用户反馈时可以 dump() 出来贴给开发
 * - 统一脱敏：token / 手机号 / 密码 / 身份证这类字段不进日志
 */
export type LogLevel = 'debug' | 'info' | 'warn' | 'error';

interface LogRecord {
    ts: string;
    level: LogLevel;
    tag: string;
    msg: string;
    extra?: unknown;
}

const MAX_BUFFER = 200;
/** prod 只输出这两档：info/debug 留给本地调试 */
const PROD_LEVELS: LogLevel[] = ['warn', 'error'];
/** 命中这些 key 的值直接打码，避免把登录态写进可导出的日志 */
const SENSITIVE_KEYS = /^(token|authorization|accesstoken|refreshtoken|password|pwd|oldpassword|newpassword|phone|mobile|mobilephone|idcard|idcardno|code|captcha)$/i;
const PHONE_RE = /(?<!\d)(1[3-9]\d)\d{4}(\d{4})(?!\d)/g;

const isDev = import.meta.env.DEV;
const buffer: LogRecord[] = [];

const maskString = (v: string) => v.replace(PHONE_RE, '$1****$2');

/** 递归脱敏：只处理 plain object / 数组，函数、DOM、循环引用不再展开 */
const sanitize = (value: unknown, depth = 0): unknown => {
    if (value == null || depth > 3) return value;
    if (typeof value === 'string') return maskString(value);
    if (typeof value === 'number' || typeof value === 'boolean') return value;
    if (value instanceof Error) {
        return {name: value.name, message: maskString(value.message), stack: value.stack?.slice(0, 1200)};
    }
    if (Array.isArray(value)) return value.slice(0, 20).map((v) => sanitize(v, depth + 1));
    if (typeof value === 'object') {
        const out: Record<string, unknown> = {};
        for (const [k, v] of Object.entries(value as Record<string, unknown>).slice(0, 30)) {
            out[k] = SENSITIVE_KEYS.test(k) ? '***' : sanitize(v, depth + 1);
        }
        return out;
    }
    return String(value);
};

const now = () => new Date().toISOString().replace('T', ' ').slice(0, 23);

const emit = (level: LogLevel, tag: string, msg: string, extra?: unknown) => {
    const record: LogRecord = {ts: now(), level, tag, msg, extra: extra === undefined ? undefined : sanitize(extra)};
    buffer.push(record);
    if (buffer.length > MAX_BUFFER) buffer.shift();

    if (!isDev && !PROD_LEVELS.includes(level)) return;
    const line = `[翻书声][${tag}] ${msg}`;
    const args = record.extra === undefined ? [line] : [line, record.extra];
    if (level === 'error') console.error(...args);
    else if (level === 'warn') console.warn(...args);
    else if (level === 'info') console.info(...args);
    else console.debug(...args);
};

export const logger = {
    debug: (tag: string, msg: string, extra?: unknown) => emit('debug', tag, msg, extra),
    info: (tag: string, msg: string, extra?: unknown) => emit('info', tag, msg, extra),
    warn: (tag: string, msg: string, extra?: unknown) => emit('warn', tag, msg, extra),
    error: (tag: string, msg: string, extra?: unknown) => emit('error', tag, msg, extra),

    /** 导出环形缓冲，供「意见反馈」让用户复制粘贴 */
    dump: () =>
        buffer
            .map((r) => `${r.ts} ${r.level.toUpperCase()} [${r.tag}] ${r.msg}${r.extra === undefined ? '' : ' ' + JSON.stringify(r.extra)}`)
            .join('\n'),

    clear: () => {
        buffer.length = 0;
    },

    /**
     * 收口所有未捕获错误：Vue 组件内异常、Promise 未处理拒绝、资源加载失败。
     * 必须挂在这里而不是各页面 try/catch，否则新写的页面很容易漏。
     */
    installGlobalHandlers(app: App) {
        app.config.errorHandler = (err, _instance, info) => {
            emit('error', 'vue', `组件异常: ${info}`, err);
        };
        window.addEventListener('error', (e) => {
            // 图片/脚本加载失败只给 warn：这类错误量大且多为弱网，不该污染 error 级
            const target = e.target as HTMLElement | null;
            if (target && target !== (window as unknown as HTMLElement) && (target as HTMLImageElement).src) {
                emit('warn', 'resource', `资源加载失败: ${(target as HTMLImageElement).src}`, null);
                return;
            }
            emit('error', 'window', `运行时异常: ${e.message}`, {file: e.filename, line: e.lineno, col: e.colno});
        }, true);
        window.addEventListener('unhandledrejection', (e) => {
            emit('error', 'promise', '未处理的 Promise 拒绝', e.reason);
        });
    },
};

export default logger;
