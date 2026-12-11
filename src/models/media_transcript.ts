/**
 * 媒体文字稿（音频转写）模型
 */

/**
 * 单句，时间为毫秒
 */
export interface MediaTranscriptSegment {
    start: number
    end: number
    text: string
}

/**
 * 文字稿记录，与后端 crms_media_transcript 对应
 */
export interface MediaTranscript {
    mediaId: number | string
    status: number
    language?: string
    model?: string
    fullText?: string
    /** 后端以 JSON 字符串返回，需要前端解析 */
    segments?: string | MediaTranscriptSegment[]
    charCount?: number
    audioDurationMs?: number
    costMs?: number
    errorMsg?: string
    createTime?: string
    updateTime?: string
}

/** 转写状态：0待处理 1处理中 2成功 3失败 4跳过 */
export const TRANSCRIPT_STATUS = {
    PENDING: 0,
    PROCESSING: 1,
    SUCCESS: 2,
    FAILED: 3,
    SKIPPED: 4,
} as const

/**
 * 把后端返回的 segments 统一解析成数组
 */
export function parseTranscriptSegments(transcript?: MediaTranscript | null): MediaTranscriptSegment[] {
    if (!transcript?.segments) {
        return []
    }
    if (Array.isArray(transcript.segments)) {
        return transcript.segments.filter(item => item && item.text)
    }
    try {
        const parsed = JSON.parse(transcript.segments)
        return Array.isArray(parsed) ? parsed.filter(item => item && item.text) : []
    } catch (e) {
        return []
    }
}

/**
 * 专辑（课程）级逐字稿列表项。
 * status：-1未转写 0待处理 1处理中 2成功 3失败 4跳过
 */
export interface AlbumTranscriptItem {
    mediaId: number | string
    creatorMemberId: number | string
    mediaTitle?: string
    mediaType?: number
    durationInMs?: number
    status: number
    language?: string
    charCount?: number
    audioDurationMs?: number
    costMs?: number
    retryCount?: number
    errorMsg?: string
    fullText?: string
    segments?: string | MediaTranscriptSegment[]
}