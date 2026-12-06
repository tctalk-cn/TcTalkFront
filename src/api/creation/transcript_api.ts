import http from "@/utils/http.ts";
import type {MediaTranscript} from "@/models/media_transcript.ts";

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