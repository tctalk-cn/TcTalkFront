import http from "@/utils/http.ts";

/**
 * 语音识别（服务端 ASR）：把录音文件直接传给本地自建 ASR 服务转成文字。
 *
 * 为什么需要它：浏览器原生 Web Speech API 只有 Chromium 内核实现，Safari / Firefox / App 内 WebView
 * 都无法使用；这条服务端链路只依赖 MediaRecorder（各主流浏览器都有），是跨浏览器的兜底识别通道。
 * 命中的是网关的 /asr_api/** 路由，该前缀在网关是放行的（无需登录），网关再转发到本地 ASR 服务。
 */
const ASR_PATH = "/asr_api/v1/audio/transcriptions";

/** ASR 返回体：网关透传 ASR 服务的原始 JSON（不套 CommonResult 外壳） */
export interface VoiceAsrResult {
    /** 转写出的完整文本（搜索场景只取这个字段） */
    text: string;
    language?: string;
    model?: string;
    /** 音频时长（秒），由 ASR 按分段推算 */
    duration?: number;
    segments?: Array<{start: number; end: number; text: string}>;
    cost_ms?: number;
}

/**
 * 上传一段录音并转写为文字。
 * @param file 录好的音频（WAV 优先，兼容 webm/m4a/ogg）
 * @param language 识别语种，中文搜索固定 zh
 * @returns ASR 原始返回，调用方取 text
 */
export async function useVoiceAsr(file: File, language = "zh"): Promise<VoiceAsrResult> {
    const form = new FormData();
    form.append("file", file, file.name);
    // multilingual = SenseVoiceSmall，中英混排也能识别；搜索关键词常夹杂英文/型号
    form.append("model", "multilingual");
    form.append("language", language);
    form.append("response_format", "json");
    return await http.upload<VoiceAsrResult>(ASR_PATH, form);
}
