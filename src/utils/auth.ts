/**
 * 登录态工具：JWT 过期判断、清理本地登录态、跳登录页。
 *
 * token 保存在 localStorage 的 userProfile 里（pinia persist），
 * 所以这里不依赖 pinia / router 实例，避免在 axios 拦截器里出现循环引用。
 */

/** JWT 载荷中的常用字段 */
export interface JwtPayload {
    exp?: number;
    iat?: number;
    sub?: string;
    [key: string]: unknown;
}

/** 登录态持久化的 localStorage key，需与 member_store 的 persist.key 保持一致 */
const PROFILE_STORAGE_KEY = 'userProfile';

/** 距离过期多少秒就提前判定为过期，避免请求发出时刚好失效 */
const EXPIRE_SKEW_SECONDS = 5;

/** 同一时刻多个请求 401 时，只跳转一次 */
let redirecting = false;

/** base64url 解码（补齐 padding，兼容中文） */
const decodeBase64Url = (input: string): string => {
    let str = input.replace(/-/g, '+').replace(/_/g, '/');
    const pad = str.length % 4;
    if (pad) {
        str += '='.repeat(4 - pad);
    }
    const binary = atob(str);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
        bytes[i] = binary.charCodeAt(i);
    }
    return new TextDecoder('utf-8').decode(bytes);
};

/** 解析 JWT 载荷；token 非法时返回 null */
export const parseJwtPayload = (token?: string | null): JwtPayload | null => {
    if (!token) {
        return null;
    }
    const parts = token.split('.');
    if (parts.length < 2) {
        return null;
    }
    try {
        return JSON.parse(decodeBase64Url(parts[1])) as JwtPayload;
    } catch (e) {
        console.warn('解析 token 失败:', e);
        return null;
    }
};

/**
 * token 是否已过期。
 * 载荷里没有 exp 时按“未过期”处理，交给后端 401 兜底。
 */
export const isTokenExpired = (token?: string | null, skewSeconds = EXPIRE_SKEW_SECONDS): boolean => {
    if (!token) {
        return true;
    }
    const payload = parseJwtPayload(token);
    if (!payload || typeof payload.exp !== 'number') {
        return false;
    }
    const nowSeconds = Math.floor(Date.now() / 1000);
    return payload.exp - skewSeconds <= nowSeconds;
};

/** 读取本地登录态里的 token */
export const readStoredToken = (): string => {
    const raw = localStorage.getItem(PROFILE_STORAGE_KEY);
    if (!raw) {
        return '';
    }
    try {
        return JSON.parse(raw)?.token || '';
    } catch (e) {
        return '';
    }
};

/** 清空本地登录态（token、会员信息、统计信息） */
export const clearAuthStorage = (): void => {
    localStorage.removeItem(PROFILE_STORAGE_KEY);
};

/** 当前 hash 路由，形如 /creative/quickUpload?type=audio */
const currentRoutePath = (): string => {
    const hash = window.location.hash || '';
    return hash.startsWith('#') ? hash.slice(1) : hash;
};

/**
 * 跳转登录页，并把当前地址带在 redirect 上，登录后可回到原页面。
 * 已经在登录页时不重复跳转。
 */
export const redirectToLogin = (reason?: string): void => {
    const current = currentRoutePath();
    if (current.startsWith('/login')) {
        return;
    }
    if (redirecting) {
        return;
    }
    redirecting = true;
    clearAuthStorage();
    const query = new URLSearchParams();
    if (current) {
        query.set('redirect', current);
    }
    if (reason) {
        query.set('reason', reason);
    }
    const suffix = query.toString();
    window.location.hash = `#/login${suffix ? '?' + suffix : ''}`;
    // 重新加载应用，确保 pinia 里缓存的登录态一起清掉
    window.location.reload();
};