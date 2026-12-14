/**
 * 语音输入组合式函数：面向搜索框这类「一句话短语音」录入场景，提供两条识别引擎。
 *
 * 引擎选择（上层无需关心，start() 自动决策）：
 * 1) native —— 浏览器原生 Web Speech API。流式返回（先出草稿再收敛），体验最好，
 *    但只有 Chromium 内核（Chrome / Edge）实现，且依赖厂商云服务，国内网络常报 network 错误；
 * 2) server —— MediaRecorder 录音 + 服务端自建 ASR。所有主流浏览器（Safari / Firefox / 内嵌 WebView）
 *    都有 MediaRecorder，识别在服务端完成，不受浏览器厂商云服务影响，是跨浏览器兜底通道。
 *
 * native 遇到 network / service-not-allowed 时会自动切到 server 重录，用户无需手动换浏览器。
 * 两条链路都需要麦克风权限，页面必须是 https 或 localhost。
 */

import {isRecorderSupported, convertToWavBlob, VoiceRecorder} from '@/utils/audio_recorder.ts';
import {useVoiceAsr} from '@/api/search/voice_asr_api.ts';

/** 识别结果里的最小字段，避免为了类型引入 @types/dom-speech-recognition 这个额外依赖 */
interface SpeechAlternativeLike {
    transcript: string;
}

interface SpeechResultLike {
    readonly isFinal: boolean;
    readonly length: number;
    readonly [index: number]: SpeechAlternativeLike;
}

interface SpeechResultListLike {
    readonly length: number;
    readonly [index: number]: SpeechResultLike;
}

interface SpeechResultEventLike {
    readonly resultIndex: number;
    readonly results: SpeechResultListLike;
}

interface SpeechErrorEventLike {
    /** 标准错误码：not-allowed / service-not-allowed / network / no-speech / audio-capture / aborted */
    readonly error: string;
    readonly message?: string;
}

interface SpeechRecognitionLike {
    lang: string;
    continuous: boolean;
    interimResults: boolean;
    maxAlternatives: number;
    start(): void;
    stop(): void;
    abort(): void;
    onstart: (() => void) | null;
    onresult: ((event: SpeechResultEventLike) => void) | null;
    onerror: ((event: SpeechErrorEventLike) => void) | null;
    onend: (() => void) | null;
}

type SpeechRecognitionCtor = new () => SpeechRecognitionLike;

/** 识别状态：listening 收音中；transcribing 服务端转写中；done 已结束；error 出错 */
export type VoiceInputStatus = 'idle' | 'listening' | 'transcribing' | 'done' | 'error';
/** 当前使用的识别引擎，供 UI 给出差异化提示 */
export type VoiceEngine = 'native' | 'server';

/** 归一化后的错误，调用方只需关心 code 与可直接展示的 message */
export interface VoiceInputErrorInfo {
    code: string;
    message: string;
}

export interface UseVoiceInputOptions {
    /** 识别语种，搜索场景固定普通话 */
    lang?: string;
    /** 单次识别最长时长，防止用户忘记关闭麦克风一直占用录音通道 */
    maxDurationMs?: number;
    /** 中间结果（边说边出的草稿文本），native 引擎特有 */
    onInterim?: (text: string) => void;
    /** 最终结果（一句话说完后的收敛文本，可能被多次触发） */
    onFinal?: (text: string) => void;
    onError?: (error: VoiceInputErrorInfo) => void;
    /** 状态变化回调（含"服务端转写中"），供 UI 切换提示文案 */
    onStatus?: (status: VoiceInputStatus) => void;
    /** 强制走服务端 ASR（原生识别失败后的兜底场景） */
    preferServer?: boolean;
}

/** 浏览器是否实现了原生语音识别（Chrome / Edge 有，Safari / Firefox 没有） */
export const isNativeVoiceSupported = (): boolean => !!resolveRecognitionCtor();

/** 是否可用服务端识别：需要 MediaRecorder（各主流浏览器普遍支持） */
export const isServerVoiceSupported = (): boolean => isRecorderSupported();

/** 两条引擎任一可用，就能发起语音输入 */
export const isVoiceInputSupported = (): boolean =>
    isNativeVoiceSupported() || isServerVoiceSupported();

const resolveRecognitionCtor = (): SpeechRecognitionCtor | null => {
    if (typeof window === 'undefined') return null;
    const host = window as unknown as {
        SpeechRecognition?: SpeechRecognitionCtor;
        webkitSpeechRecognition?: SpeechRecognitionCtor;
    };
    return host.SpeechRecognition || host.webkitSpeechRecognition || null;
};

/**
 * 错误码转用户可读文案。
 * 这些文案要能指导用户下一步动作（去开权限 / 直接用键盘输入），而不是只说"失败"。
 */
const toFriendlyError = (code: string, rawMessage?: string): VoiceInputErrorInfo => {
    switch (code) {
        case 'not-allowed':
        case 'service-not-allowed':
            return {code, message: '麦克风权限被拒绝，请在浏览器地址栏的权限设置里允许麦克风后重试'};
        case 'network':
            return {code, message: '语音识别服务连接失败，请检查网络后重试，或直接键盘输入'};
        case 'audio-capture':
            return {code, message: '没有检测到可用的麦克风，请检查设备后重试'};
        case 'no-speech':
            return {code, message: '没有听到声音，请靠近麦克风再说一次'};
        case 'aborted':
            return {code, message: '识别已取消'};
        case 'start-failed':
            return {code, message: '无法启动录音，请确认已允许麦克风权限'};
        case 'asr-failed':
            // 后端已把底层异常翻成可操作文案，这里优先透传；无文案时给统一兜底
            return {code, message: rawMessage ? rawMessage : '语音识别失败，请稍后重试或直接键盘输入'};
        case 'unsupported':
            return {code, message: '当前环境不支持语音输入，请允许麦克风权限或用键盘输入'};
        default:
            return {code, message: rawMessage ? `语音识别失败：${rawMessage}` : '语音识别失败，请重试'};
    }
};

/**
 * 语音输入控制器。
 * 使用方式：组件打开时 start()，关闭/卸载时 cancel()，文本通过回调抛出，控制器本身不持有 UI。
 */
export function useVoiceInput(options: UseVoiceInputOptions = {}) {
    const {
        lang = 'zh-CN',
        maxDurationMs = 30 * 1000,
        onInterim,
        onFinal,
        onError,
        onStatus,
        preferServer = false,
    } = options;

    const nativeCtor = resolveRecognitionCtor();
    const nativeSupported = !!nativeCtor;
    const serverSupported = isRecorderSupported();
    const supported = nativeSupported || serverSupported;

    let activeEngine: VoiceEngine | null = null;
    let status: VoiceInputStatus = 'idle';
    let recognition: SpeechRecognitionLike | null = null;
    let recorder: VoiceRecorder | null = null;
    // 已确认的文本（跨多个 final 片段累加）与当前草稿
    let finalText = '';
    let interimText = '';
    let maxTimer: ReturnType<typeof setTimeout> | null = null;
    // 主动结束（stop/cancel）时不再把 onend 当成"用户说完"，避免误触发重试或错误提示
    let manualStop = false;
    // native 失败切 server 时只兜底一次，避免 server 再失败来回震荡
    let fallbackUsed = false;

    const setStatus = (next: VoiceInputStatus) => {
        status = next;
        onStatus?.(next);
    };

    const clearMaxTimer = () => {
        if (maxTimer) {
            clearTimeout(maxTimer);
            maxTimer = null;
        }
    };

    /** 只释放 native 引擎资源，server 的 recorder 由 cancel/stopServer 各自清理 */
    const releaseNative = () => {
        clearMaxTimer();
        if (recognition) {
            // 先摘掉回调再中止，防止 abort 后仍收到 onerror/onend 干扰下一轮
            recognition.onresult = null;
            recognition.onerror = null;
            recognition.onend = null;
            recognition.onstart = null;
            try {
                recognition.abort();
            } catch {
                // 未启动时 abort 会抛错，忽略即可
            }
            recognition = null;
        }
    };

    /** 服务端 ASR：停止录音 → 转 WAV → 上传识别 → 回调最终结果 */
    const stopServer = async (): Promise<string | null> => {
        clearMaxTimer();
        if (!recorder) return null;
        manualStop = true;
        setStatus('transcribing');
        const current = recorder;
        recorder = null;

        let blob: Blob;
        try {
            const result = await current.stop();
            blob = result.blob;
        } catch (e: any) {
            setStatus('error');
            onError?.(toFriendlyError('start-failed', e?.message));
            return null;
        }

        try {
            // 统一转 WAV：ASR 服务端用 ffmpeg/funasr 解码，wav 兼容性最好；
            // 转换失败（个别 WebView 的 AudioContext 不支持）仍上传原始格式，由服务端兜底。
            try {
                blob = await convertToWavBlob(blob);
            } catch {
                // 忽略：保留 MediaRecorder 原始格式
            }
            const ext = blob.type.includes('wav') ? 'wav'
                : blob.type.includes('mp4') ? 'm4a'
                    : blob.type.includes('ogg') ? 'ogg' : 'webm';
            const file = new File([blob], `voice-search-${Date.now()}.${ext}`, {
                type: blob.type || 'audio/webm',
            });
            const res = await useVoiceAsr(file);
            const text = String(res?.text || '').trim();
            finalText = text;
            interimText = '';
            if (text) {
                onInterim?.(text);
                onFinal?.(text);
            } else {
                // 服务端识别到静音，与 native 的 no-speech 保持一致的提示
                onError?.(toFriendlyError('no-speech'));
            }
            setStatus('done');
            return text || null;
        } catch (e: any) {
            // http.upload 的错误对象带后端 detail / message，透传给 toFriendlyError
            const detail = e?.detail || e?.message || e?.response?.detail;
            setStatus('error');
            onError?.(toFriendlyError('asr-failed', detail));
            return null;
        }
    };

    /** 启动 native 引擎 */
    const startNative = (): boolean => {
        const ctor = nativeCtor as SpeechRecognitionCtor;
        const instance = new ctor();
        // continuous=false：一句话说完由浏览器自己收尾，最贴合"说个关键词就搜"的预期
        instance.lang = lang;
        instance.continuous = false;
        instance.interimResults = true;
        instance.maxAlternatives = 1;

        instance.onresult = (event) => {
            let finalized = '';
            let draft = '';
            // resultIndex 之前的结果已处理过，只增量读取，避免文本重复拼接
            for (let i = event.resultIndex; i < event.results.length; i += 1) {
                const result = event.results[i];
                if (!result || !result.length) continue;
                const text = result[0]?.transcript ?? '';
                if (result.isFinal) {
                    finalized += text;
                } else {
                    draft += text;
                }
            }
            if (finalized) {
                finalText = `${finalText}${finalized}`.trim();
            }
            interimText = draft.trim();
            const merged = `${finalText}${interimText}`.trim();
            if (merged) onInterim?.(merged);
            if (finalText) onFinal?.(finalText);
        };

        instance.onerror = (event) => {
            const code = event?.error || 'unknown';
            // 主动取消不算错误，静默处理
            if (code === 'aborted') return;
            // 原生识别依赖浏览器厂商云服务：国内网络 / 服务被禁时自动切服务端 ASR，
            // 这与"Safari/Firefox 不支持"共同构成 server 引擎的两大启用场景。
            const canFallback = (code === 'network' || code === 'service-not-allowed')
                && serverSupported && !fallbackUsed;
            if (canFallback) {
                fallbackUsed = true;
                onInterim?.('');
                releaseNative();
                activeEngine = 'server';
                void startServer();
                return;
            }
            setStatus('error');
            onError?.(toFriendlyError(code, event?.message));
            releaseNative();
        };

        instance.onend = () => {
            setStatus('done');
            clearMaxTimer();
            // 浏览器在静音后会自己结束；若只有草稿没有 final，用草稿兜底，别让用户白说一遍
            if (!finalText && interimText) {
                finalText = interimText;
                onFinal?.(finalText);
            }
            if (!finalText && !manualStop) {
                onError?.(toFriendlyError('no-speech'));
            }
        };

        recognition = instance;
        try {
            instance.start();
        } catch (e: any) {
            // 连续快速点击时浏览器会抛 InvalidStateError，这里按"无法启动"处理
            setStatus('error');
            onError?.(toFriendlyError('start-failed', e?.message));
            releaseNative();
            return false;
        }
        return true;
    };

    /** 启动 server 引擎：先拿麦克风授权，拿到流后即视为收音中 */
    const startServer = async (): Promise<boolean> => {
        recorder = new VoiceRecorder();
        try {
            await recorder.start();
        } catch (e: any) {
            recorder = null;
            setStatus('error');
            onError?.(toFriendlyError('audio-capture', e?.message));
            return false;
        }
        setStatus('listening');
        // 超时按正常结束处理：把录到的内容交给 ASR，而不是丢弃
        maxTimer = setTimeout(() => {
            void stop();
        }, maxDurationMs);
        return true;
    };

    const start = async (): Promise<boolean> => {
        if (!supported) {
            setStatus('error');
            onError?.(toFriendlyError('unsupported'));
            return false;
        }
        if (status === 'listening' || status === 'transcribing') return true;

        releaseNative();
        if (recorder) {
            recorder.cancel();
            recorder = null;
        }
        clearMaxTimer();
        finalText = '';
        interimText = '';
        manualStop = false;
        fallbackUsed = false;

        // 优先 native（流式体验更好）；强制 server 或浏览器不支持 native 时走服务端识别
        activeEngine = (preferServer || !nativeSupported) && serverSupported
            ? 'server'
            : nativeSupported ? 'native' : 'server';

        if (activeEngine === 'native') {
            setStatus('listening');
            if (!startNative()) return false;
        } else {
            const ok = await startServer();
            if (!ok) return false;
        }
        return true;
    };

    /** 结束收音并等待结果；native 结果由 onFinal 回调，server 结果由本方法 await 返回 */
    const stop = async (): Promise<string | null> => {
        if (activeEngine === 'server') {
            return stopServer();
        }
        if (!recognition || status !== 'listening') return null;
        manualStop = true;
        clearMaxTimer();
        try {
            recognition.stop();
        } catch {
            releaseNative();
        }
        return null;
    };

    /** 放弃本次识别（关闭面板、页面卸载时调用） */
    const cancel = () => {
        manualStop = true;
        setStatus('idle');
        releaseNative();
        if (recorder) {
            recorder.cancel();
            recorder = null;
        }
        activeEngine = null;
    };

    return {
        supported,
        nativeSupported,
        serverSupported,
        /** 当前引擎，start() 之后才有值 */
        getEngine: () => activeEngine,
        start,
        stop,
        cancel,
        getStatus: () => status,
        /** 当前已识别到的文本，供上层在 native stop 后兜底使用 */
        getText: () => `${finalText}${interimText}`.trim(),
    };
}
