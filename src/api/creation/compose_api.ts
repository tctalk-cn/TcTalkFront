import axios from "axios";

/** 一键成片结果 */
export interface ComposeResult {
    videoUrl: string;
    coverUrl: string;
    durationInSec: number;
    width: number;
    height: number;
    sizeInBytes: number;
    clipCount: number;
    ratio: string;
    transition: string;
    look: string;
    bgmId?: string;
    bgmName?: string;
}

/** 一键成片模板（成片方案） */
export interface ComposePreset {
    /** builtin:beat 内置方案 / tpl:12 后台发布方案 */
    id: string;
    templateId?: number;
    name: string;
    intro?: string;
    /** 运营配的封面图，为空时用 coverColor 渐变兜底 */
    coverUrl?: string;
    coverColor?: string;
    /** 角标：热门 / 新 / 推荐 */
    badge?: string;
    tags?: string[];
    ratio: string;
    transition: string;
    transitionMs?: number;
    look: string;
    /** 单段时长（秒） */
    segmentSeconds: number;
    /** 镜头运动序列，按素材顺序循环取用 */
    motions?: string[];
    titleAnimation?: string;
    titleYPercent?: number;
    titleFontScale?: number;
    titleBox?: boolean;
    /** 推荐背景音乐情绪：律动 / 温暖 / 清新 */
    bgmCategory?: string;
    bgmVolume?: number;
    hot?: boolean;
    sort?: number;
    /** builtin 内置 / custom 后台发布 */
    source?: string;
}

/** 一键成片入参 */
export interface ComposeParams {
    files: File[];
    ratio: string;
    transition: string;
    look: string;
    segmentSeconds: number;
    bgmId?: string;
    bgmVolume?: number;
    title?: string;
    /** 选中的成片模板ID，后端据此补齐镜头运动、标题动效、默认音乐 */
    presetId?: string;
}

/** 成片模板列表：内置官方方案 + 后台发布方案 */
export async function fetchComposePresets(limit = 30): Promise<ComposePreset[]> {
    const res = await axios.get<{ code: number, message: string, data: ComposePreset[] }>(
        "/creation_api/media/compose/presets",
        {params: {limit}},
    );
    if (Number(res.data?.code) !== 200) {
        throw new Error(res.data?.message || "成片模板加载失败");
    }
    return Array.isArray(res.data?.data) ? res.data.data : [];
}

/**
 * 多素材一键成片
 * <p>
 * 成片是服务端 ffmpeg 现场渲染的，几十秒很正常，这里单独把超时放宽到 5 分钟，
 * 不跟着全局 20s 走，否则素材稍多必然超时。
 */
export async function useQuickCompose(params: ComposeParams) {
    const formData = new FormData();
    params.files.forEach((file) => formData.append("files", file));
    formData.append("ratio", params.ratio);
    formData.append("transition", params.transition);
    formData.append("look", params.look);
    formData.append("segmentSeconds", String(params.segmentSeconds));
    if (params.bgmId) formData.append("bgmId", params.bgmId);
    if (params.bgmVolume != null) formData.append("bgmVolume", String(params.bgmVolume));
    if (params.title) formData.append("title", params.title);
    if (params.presetId) formData.append("presetId", params.presetId);
    const res = await axios.post<{
        code: number,
        message: string,
        data: ComposeResult,
    }>("/creation_api/media/compose/quick", formData, {
        headers: {"Content-Type": "multipart/form-data"},
        timeout: 300 * 1000,
    });
    return res.data;
}