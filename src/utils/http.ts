import axios, {type AxiosRequestConfig} from "axios";
import qs from "qs";
import {redirectToLogin} from "@/utils/auth";
import logger from "@/utils/logger";

axios.defaults.timeout = 20 * 1000;
axios.defaults.maxBodyLength = 5 * 1024 * 1024;
axios.defaults.withCredentials = true
// 开发环境通过 Vite 代理同源访问网关；生产环境可由构建环境指定网关地址。
axios.defaults.baseURL = import.meta.env.VITE_API_BASE_URL || "";

/**  关键：全局数组参数序列化 */
axios.defaults.paramsSerializer = (params) => {
    return qs.stringify(params, {
        arrayFormat: "repeat",
        skipNulls: true
    });
};

axios.interceptors.request.use(
    (config: AxiosRequestConfig | any) => {
        // 添加 CORS 头部信息
        config.headers['Access-Control-Allow-Origin'] = '*';
        // 读取 localStorage 中的 token，无 token 时不发送 Authorization，避免网关收到空的 "Bearer "
        const profileRaw = localStorage.getItem('userProfile');
        let token = '';
        let profile: any = null;
        if (profileRaw) {
            try {
                profile = JSON.parse(profileRaw);
                token = profile.token || '';
            } catch (e) {
                console.warn('Failed to parse profile from localStorage:', e);
            }
        }
        if (token) {
            config.headers['Authorization'] = 'Bearer ' + token;
        }
        // dev 网关匿名联调时用该头指定会员；生产环境网关会忽略该头。
        // 只在"没有 token"时才发：有 token 时网关以 JWT 里的 memberId 为准，
        // 再带一份本地缓存的 id 只会在换号瞬间把请求打到上一个账号上（资料串号）。
        const memberId = profile?.memberInfo?.id ?? profile?.id;
        if (!token && import.meta.env.DEV && memberId != null && String(memberId) !== '') {
            config.headers['X-Member-Id'] = String(memberId);
        }
        config.params = {
            ...config.params,
            t: Date.now(),
        }
        // 记下发起时间，响应侧算耗时用（挂在 config 上，不污染请求参数）
        config.__startedAt = Date.now();

        return config;
    },
    function (error) {
        return Promise.reject(error);
    }
);

/**
 * 登录态失效统一处理：网关对过期/缺失 token 返回 401，
 * 这里清掉本地登录态并跳登录页，避免页面停在“请求失败但没反应”的状态。
 * 登录接口自身的 401 不处理（由登录页展示错误信息）。
 */
const handleAuthFailure = (error: any) => {
    const status = error?.response?.status;
    const url: string = error?.config?.url || '';
    // 埋点、轮询这类旁路请求 401 时不跳登录，避免反复弹登录页打断播放
    if (error?.config?.skipAuthRedirect) {
        return;
    }
    if (status !== 401 || url.includes('/login')) {
        return;
    }
    console.warn('登录态已失效，跳转登录页:', url);
    redirectToLogin('expired');
};

// 添加响应拦截器
axios.interceptors.response.use(
    (response) => {
        const cfg: any = response.config || {};
        const cost = cfg.__startedAt ? Date.now() - cfg.__startedAt : 0;
        // 超过 3s 单独记一笔：弱网/后端慢是用户体感最差的一类问题，日志里要能一眼看到
        if (cost > 3000) {
            logger.warn('http', `慢接口 ${cost}ms ${cfg.method?.toUpperCase()} ${cfg.url}`, {status: response.status});
        }
        return response;
    },
    function (error) {
        const cfg: any = error?.config || {};
        const cost = cfg.__startedAt ? Date.now() - cfg.__startedAt : 0;
        // 401 交给 handleAuthFailure 走登录跳转，这里只记 warn，避免过期 token 把错误日志刷满
        logger.warn('http', `请求失败 ${cfg.method?.toUpperCase()} ${cfg.url} ${cost}ms`, {
            status: error?.response?.status,
            code: error?.response?.data?.code,
            message: error?.response?.data?.message,
        });
        handleAuthFailure(error);
        return Promise.reject(error);
    }
);

/**
 * 统一错误对象：优先返回后端响应体（附带 HTTP 状态码），
 * 网络层/跨域失败（没有 response）时返回原始 error，避免调用方拿到 undefined。
 */
const normalizeError = (err: any) => {
    const response = err?.response;
    if (!response) {
        return err;
    }
    const body = response.data;
    if (body && typeof body === 'object') {
        return {...body, status: response.status};
    }
    return err;
};

interface Http {
    /**
     * GET 请求
     *
     * @param url    接口地址
     * @param params 查询参数
     * @param config 额外 axios 配置（如 skipAuthRedirect：401 时不跳登录页，
     *               供名片页这类"公开落地页"使用，避免扫码后直接被甩到登录墙）
     */
    get<T>(url: string, params?: unknown, config?: AxiosRequestConfig): Promise<T>;

    post<T>(url: string, params?: unknown, options?: AxiosRequestConfig): Promise<T>;

    /**
     * 文件上传
     *
     * @param url     接口地址
     * @param params  FormData
     * @param options 额外 axios 配置；上传进度通过 onUploadProgress 回调传出（不带就一直只有 loading，用户看不出在动）
     */
    upload<T>(url: string, params: unknown, options?: AxiosRequestConfig): Promise<T>;

    put<T>(url: string, params: unknown): Promise<T>;

    delete<T>(url: string, params: unknown): Promise<T>;

    download(url: string): void;
}

const http: Http = {
    get(url, params, config) {
        return new Promise((resolve, reject) => {
            axios
                .get(url, {...(config || {}), params})
                .then((res) => {
                    resolve(res.data);
                })
                .catch((err) => {
                    reject(normalizeError(err));
                });
        });
    },

    post(url, params, options) {
        return new Promise((resolve, reject) => {
            axios
                .post(url, JSON.stringify(params), {
                        withCredentials: true,
                        timeout: 20 * 1000,
                        ...options,
                        headers: {
                            'Content-Type': 'application/json',
                            ...(options?.headers || {}),
                        }
                    },
                )
                .then((res) => {
                    resolve(res.data);
                })
                .catch((err) => {
                    reject(normalizeError(err));
                });
        });
    },

    put(url, params) {
        return new Promise((resolve, reject) => {
            axios
                .put(url, JSON.stringify(params))
                .then((res) => {
                    resolve(res.data);
                })
                .catch((err) => {
                    reject(normalizeError(err));
                });
        });
    },

    delete(url, params) {
        return new Promise((resolve, reject) => {
            axios
                .delete(url, {params})
                .then((res) => {
                    resolve(res.data);
                })
                .catch((err) => {
                    reject(normalizeError(err));
                });
        });
    },

    upload(url, file, options) {
        return new Promise((resolve, reject) => {
            axios
                .post(url, file, {
                    headers: {"Content-Type": "multipart/form-data"},
                    // 大文件上传走不了默认的 20s 超时，给到 30 分钟
                    timeout: 30 * 60 * 1000,
                    ...(options || {}),
                })
                .then((res) => {
                    resolve(res.data);
                })
                .catch((err) => {
                    reject(normalizeError(err));
                });
        });
    },

    download(url) {
        const iframe = document.createElement("iframe");
        iframe.style.display = "none";
        iframe.src = url;
        iframe.onload = function () {
            document.body.removeChild(iframe);
        };

        document.body.appendChild(iframe);
    },
};

export default http;

