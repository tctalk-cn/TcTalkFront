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
    videoUrl: string;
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

/** 曲库列表 */
export async function useListBgm(channel?: string, category?: string) {
    return await http.get<{
        code: number,
        message: string,
        data: BgmTrack[],
    }>("/creation_api/media/creation/bgm/list", {
        params: {
            channel: channel || undefined,
            category: category || undefined,
        },
    });
}

/** 曲库筛选面板：频道、分类及数量 */
export async function useBgmFilters() {
    return await http.get<{
        code: number,
        message: string,
        data: BgmFilters,
    }>("/creation_api/media/creation/bgm/filters");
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
    return await http.upload<{
        code: number,
        message: string,
        data: BgmMixResult,
    }>("/creation_api/media/creation/previewWithBgm", formData);
}

/**
 * 上传素材并与背景音乐合成，服务端只把合成结果入库
 *
 * @param file         音频/视频文件
 * @param bgmId        曲目ID
 * @param bgmVolume    音乐音量 0-1
 * @param originVolume 原声音量 0-1
 * @param mode         mix-与原声混合；replace-只保留音乐
 */
export async function useUploadWithBgm(file: File, bgmId: string, bgmVolume: number, originVolume: number, mode: string) {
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
    }>("/creation_api/media/creation/uploadWithBgm", formData);
}