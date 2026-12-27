import http from "@/utils/http.ts";

/**
 * 搜索结果里的"作品（单集）"条目。
 *
 * 与专辑搜索结果分开：用户搜一句台词/一期标题时，命中往往在单集上，
 * 只给专辑会让用户以为"没搜到"。
 */
export interface MediaSearchItem {
    /** 作品ID（跳声音详情页的 mediaId） */
    id: number
    title: string
    description?: string
    coverUrl?: string
    /** 所属专辑ID：跳详情页必带 */
    albumId?: number
    albumName?: string
    /** 作者会员ID：详情页按它判断作者身份 */
    creatorMemberId?: number
    creatorNickname?: string
    /** 0-视频；1-音频 */
    mediaType?: number
    /** 时长（毫秒） */
    durationInMs?: number
    playCount?: number
    createTime?: string
}

/** 作品搜索结果分页（只用到 list / total，其余字段后端也给齐了） */
export interface MediaSearchPage {
    list: MediaSearchItem[]
    total: number
    pageNum?: number
    pageSize?: number
    totalPage?: number
}

/**
 * 按关键词搜作品（单集）。
 *
 * 走搜索服务（talk-search）的 ES 索引 index_talk_creation_center_crms_media，
 * 不查业务库：可见性口径（机审通过 + 公开 + 未删除）在服务端统一裁决，
 * 返回里也不含播放地址与字幕等大字段。
 *
 * @param keyword  关键词
 * @param pageNum  页码，从 1 开始
 * @param pageSize 每页条数
 */
export async function useSearchPublishedMedia(keyword: string, pageNum = 1, pageSize = 10) {
    return await http.get<{
        code: number,
        message: string,
        data: MediaSearchPage,
    }>("/recommend_api/search/realSearchMediaByKeyword", {keyword, pageNum, pageSize});
}
