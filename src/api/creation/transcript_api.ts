import http from "@/utils/http.ts";
import type {
    AlbumTranscriptItem,
    MediaTranscript,
    MediaTranscriptSegment
} from "@/models/media_transcript.ts";

const BASE = "/creation_api/media/transcript";

/**
 * 查询音频文字稿
 */
export async function useQueryTranscript(mediaId: string) {
    return await http.get<{
        code: number,
        message: string,
        data: MediaTranscript | null,
    }>(`${BASE}/query`, {mediaId});
}

/**
 * 专辑（课程）级逐字稿列表，含未转写的集（status=-1）
 */
export async function useListAlbumTranscripts(albumId: string, limit?: number) {
    return await http.get<{
        code: number,
        message: string,
        data: AlbumTranscriptItem[],
    }>(`${BASE}/listByAlbum`, {albumId, limit: limit ?? 0});
}

/**
 * 批量转写：为当前用户在某专辑下的音频补跑/触发逐字稿
 */
export async function useBatchSubmitAlbumTranscript(albumId: string) {
    return await http.post<{
        code: number,
        message: string,
        data: number,
    }>(`${BASE}/batchSubmit?albumId=${encodeURIComponent(albumId)}`, {});
}

/**
 * 重新转写（转写失败后由作者触发）
 */
export async function useRetryTranscript(mediaId: string) {
    return await http.post<{
        code: number,
        message: string,
        data: boolean,
    }>(`${BASE}/retry?mediaId=${encodeURIComponent(mediaId)}`, {});
}

/**
 * 手动提交转写（存量作品补跑）
 */
export async function useSubmitTranscript(mediaId: string) {
    return await http.post<{
        code: number,
        message: string,
        data: boolean,
    }>(`${BASE}/submit?mediaId=${encodeURIComponent(mediaId)}`, {});
}

/**
 * 上传页字幕预生成：对刚上传、还没入库的音频同步识别，返回可编辑的分段
 * 识别耗时可能超过默认 20s，单独放宽超时
 */
export async function usePreviewTranscript(playUrl: string, durationInMs?: number) {
    const query = [`playUrl=${encodeURIComponent(playUrl)}`];
    if (durationInMs) {
        query.push(`durationInMs=${Math.round(durationInMs)}`);
    }
    return await http.post<{
        code: number,
        message: string,
        data: TranscriptPreview,
    }>(`${BASE}/preview?${query.join('&')}`, {}, {timeout: 180000});
}

/** 字幕预生成结果，时间为毫秒 */
export interface TranscriptPreview {
    status: number
    fullText?: string
    segments?: MediaTranscriptSegment[]
    language?: string
    model?: string
    audioDurationMs?: number
    costMs?: number
    errorMsg?: string
}