import axios from "axios";

/** 一键成片结果 */
export interface ComposeResult {
    /** 对象路径（桶名/object key，不含域名）：只用于回传给发布/草稿接口入库 */
    objectKey: string;
    /** 受鉴权的代理播放地址：预览成片用它 */
    playUrl: string;
    /** 历史字段，后端已不再下发（桶已私有），不要再用 */
    videoUrl?: string;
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
    /** 适用分类ID，逗号分隔；空表示通用 */
    applyCategoryIds?: string;
    /** 适用分类名称，逗号分隔 */
    applyCategoryNames?: string;
    /** 生效开始时间，空表示立即生效 */
    effectiveStart?: string;
    /** 生效结束时间，空表示长期有效 */
    effectiveEnd?: string;
    /** 当前线上版本号 */
    currentVersion?: number;
}

/** 字幕可选字体 */
export interface ComposeFont {
    key: string;
    name: string;
    /** 字体族名，前端拿它做本地预览 */
    family: string;
    desc?: string;
    isDefault?: boolean;
}

/** 单段字幕 */
export interface ComposeSubtitle {
    /** 对应素材下标（从 0 开始），不是渲染后的段落号 */
    index: number;
    text: string;
    fontKey?: string;
    /** 字号倍率（相对画面宽度），后端夹在 0.03–0.09 */
    fontScale?: number;
    color?: string;
    /** 纵向位置，占画面高度比例 */
    yPercent?: number;
    /** 半透明底板 */
    box?: boolean;
    /** 底板颜色，支持 white / black@0.55 */
    boxColor?: string;
    /** 加粗 */
    bold?: boolean;
    /** 描边粗细（相对字号比例），0 表示不描边 */
    outlineScale?: number;
    /** 动效：fade / slideUp / pop / typewriter */
    animation?: string;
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
    /** 按段字幕，每段一条 */
    subtitles?: ComposeSubtitle[];
    /** 全局字体：片头标题与未单独配字体的字幕都用它 */
    fontKey?: string;
}

/** 成片模板列表：内置官方方案 + 后台发布方案；传 categoryId 时只取通用 + 该分类可用的方案 */
export async function fetchComposePresets(limit = 30, categoryId?: number): Promise<ComposePreset[]> {
    const res = await axios.get<{ code: number, message: string, data: ComposePreset[] }>(
        "/creation_api/media/compose/presets",
        {params: {limit, categoryId}},
    );
    if (Number(res.data?.code) !== 200) {
        throw new Error(res.data?.message || "成片模板加载失败");
    }
    return Array.isArray(res.data?.data) ? res.data.data : [];
}

/** 字幕可选字体：默认字体排第一，与后端目录同源 */
export async function fetchComposeFonts(): Promise<ComposeFont[]> {
    const res = await axios.get<{ code: number, message: string, data: ComposeFont[] }>(
        "/creation_api/media/compose/fonts",
    );
    if (Number(res.data?.code) !== 200) {
        throw new Error(res.data?.message || "字体加载失败");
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
    if (params.fontKey) formData.append("fontKey", params.fontKey);
    if (params.subtitles?.length) {
        const list = params.subtitles.filter((item) => item.text?.trim());
        if (list.length) formData.append("subtitles", JSON.stringify(list));
    }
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