import http from "@/utils/http.ts";

/** 背景音乐曲目 */
export interface BgmTrack {
    id: string;
    name: string;
    mood: string;
    bpm: number;
    durationSec: number;
    /** 音源是否已就绪，false 时只能展示不能选 */
    available: boolean;
    /** 试听直链（公共读桶），可直接给 audio 标签 */
    previewUrl?: string;
    /** 封面渐变色 */
    coverColor: string;
    description: string;
    /** 频道编码：audio/video/live/kids/story */
    channel?: string;
    /** 频道中文名 */
    channelName?: string;
    /** 分类（情绪）：治愈/温暖/清新… */
    category?: string;
}

/** 曲库筛选面板 */
export interface BgmFilters {
    total: number;
    channels: { code: string; name: string; count: number }[];
    categories: { name: string; count: number }[];
}

/** 合成后的成片信息 */
export interface BgmMixResult {
    /** 对象路径（桶名/object key，不含域名）：只用于回传给发布/草稿接口入库 */
    objectKey: string;
    /** 受鉴权的代理播放地址：试听/预览一律用它 */
    playUrl: string;
    /** 历史字段，后端已不再下发（桶已私有），不要再用 */
    videoUrl?: string;
    durationInSec: number;
    sizeInBytes: number;
    width: number;
    height: number;
    mediaType: number;
    bgmId: string;
    bgmName: string;
    bgmVolume: number;
    originVolume: number;
    mode: "mix" | "replace" | string;
    hasOriginalAudio: boolean;
}

/**
 * 后端统一返回 {code, message, data}，http 封装把整包透传上来，
 * 这里统一拆信封并校验成片地址，避免调用方拿到整包去取 objectKey 恒为 undefined
 *
 * @param res      原始响应
 * @param fallback 没有成片地址时的兜底错误文案
 */
const pickMix = (
    res: { code?: number, message?: string, data?: BgmMixResult } | undefined,
    fallback: string,
): BgmMixResult => {
    const data = res?.data;
    if (!data || !data.objectKey) {
        throw new Error(res?.message || fallback);
    }
    return data;
};

/** 曲库列表 */
export async function useListBgm(channel?: string, category?: string) {
    return await http.get<{
        code: number,
        message: string,
        data: BgmTrack[],
    }>("/creation_api/media/creation/bgm/list", {
        // http.get 的第二个参数就是 query 参数本身，不能再包一层 params，
        // 否则会被序列化成 params[channel]=video&params[category]=清新，后端取不到值，筛选永远是全量
        channel: channel || undefined,
        category: category || undefined,
    });
}

/** 曲库筛选面板：频道、分类及数量；传 channel 时分类只统计该频道下的曲目 */
export async function useBgmFilters(channel?: string) {
    return await http.get<{
        code: number,
        message: string,
        data: BgmFilters,
    }>("/creation_api/media/creation/bgm/filters", {
        channel: channel || undefined,
    });
}

/**
 * 只合成试听（不入作品库、不计使用次数），用于选完音乐先听合并效果
 */
export async function usePreviewWithBgm(file: File, bgmId: string, bgmVolume: number, originVolume: number, mode: string) {
    const formData = new FormData();
    formData.append("file", file);
    formData.append("bgmId", bgmId);
    formData.append("bgmVolume", String(bgmVolume));
    formData.append("originVolume", String(originVolume));
    formData.append("mode", mode);
    const res = await http.upload<{
        code: number,
        message: string,
        data: BgmMixResult,
    }>("/creation_api/media/creation/previewWithBgm", formData);
    return pickMix(res, "试听生成失败");
}

/**
 * 基于已上传素材试听：服务端只截一小段、按最低码率合成，几秒就能看到效果
 *
 * @param playUrl        已上传素材地址
 * @param bgmId          曲目ID
 * @param bgmVolume      音乐音量 0-1
 * @param originVolume   原声音量 0-1
 * @param mode           mix-混合原声；replace-只保留音乐
 * @param startSec       从第几秒开始截
 * @param previewSeconds 片段时长（秒）
 */
export async function usePreviewWithBgmFromUrl(
    playUrl: string,
    bgmId: string,
    bgmVolume: number,
    originVolume: number,
    mode: string,
    startSec = 0,
    previewSeconds = 15,
) {
    const query = [
        `playUrl=${encodeURIComponent(playUrl)}`,
        `bgmId=${encodeURIComponent(bgmId)}`,
        `bgmVolume=${bgmVolume}`,
        `originVolume=${originVolume}`,
        `mode=${mode}`,
        `startSec=${Math.round(startSec)}`,
        `previewSeconds=${Math.round(previewSeconds)}`,
    ];
    const res = await http.post<{
        code: number,
        message: string,
        data: BgmMixResult,
    }>(`/creation_api/media/creation/previewWithBgmFromUrl?${query.join("&")}`, {}, {timeout: 180000});
    return pickMix(res, "试听生成失败");
}

/**
 * 基于已上传素材正式合成（服务端直接取源文件，前端不用再传一遍）
 */
export async function useMixFromUrl(
    playUrl: string,
    bgmId: string,
    bgmVolume: number,
    originVolume: number,
    mode: string,
) {
    const query = [
        `playUrl=${encodeURIComponent(playUrl)}`,
        `bgmId=${encodeURIComponent(bgmId)}`,
        `bgmVolume=${bgmVolume}`,
        `originVolume=${originVolume}`,
        `mode=${mode}`,
    ];
    const res = await http.post<{
        code: number,
        message: string,
        data: BgmMixResult,
    }>(`/creation_api/media/creation/mixFromUrl?${query.join("&")}`, {}, {timeout: 600000});
    return pickMix(res, "合成失败");
}

/**
 * 上传素材并与背景音乐合成，服务端只把合成结果入库
 *
 * @param file         音频/视频文件
 * @param bgmId        曲目ID
 * @param bgmVolume    音乐音量 0-1
 * @param originVolume 原声音量 0-1
 * @param mode         mix-与原声混合；replace-只保留音乐
 * @param onProgress   原始文件上传进度（0-100）；合成阶段后端不回流进度，超过 100% 后前端自己提示"服务端合成中"
 */
export async function useUploadWithBgm(file: File, bgmId: string, bgmVolume: number, originVolume: number, mode: string, onProgress?: (percent: number) => void) {
    const formData = new FormData();
    formData.append("file", file);
    formData.append("bgmId", bgmId);
    formData.append("bgmVolume", String(bgmVolume));
    formData.append("originVolume", String(originVolume));
    formData.append("mode", mode);
    return await http.upload<{
        code: number,
        message: string,
        data: BgmMixResult,
    }>("/creation_api/media/creation/uploadWithBgm", formData, {
        onUploadProgress: (event) => {
            if (!onProgress || !event.total) return;
            onProgress(Math.min(100, Math.round((event.loaded / event.total) * 100)));
        },
    });
}