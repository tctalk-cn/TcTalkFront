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