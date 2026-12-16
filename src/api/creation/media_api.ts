import http from "@/utils/http.ts";
import {MediaData} from "@/models/media.ts";
import {MediaFavorite} from "@/models/media_favorite.ts";

/**
 * 按媒体类型游标加载当前用户的作品（创作中心-声音/视频 Tab）
 *
 * @param mediaType 媒体类型，0-视频；1-音频
 * @param beginMediaId 游标：上一页最后一条的媒体ID，首屏传 0
 * @param pageSize 分页大小
 */
export async function useLoadMediaByType(mediaType: number, beginMediaId: number | string, pageSize: number) {
    return await http.get<{
        code: number,
        message: string,
        data: MediaData[],
    }>("/creation_api/media/creation/loadByType", {
        mediaType: mediaType,
        beginMediaId: beginMediaId,
        pageSize: pageSize,
    });
}

/**
 * 稿件管理-稿件数据（talk-user 会员库，后端按当前登录会员过滤）
 */
export interface MemberManuscript {
    id: number | string
    title: string
    coverUrl: string
    mediaType: number
    durationInMs: number
    playCount: number
    commentCount: number
    praisedCount: number
    albumId?: number | string | null
    albumName?: string | null
    creatorMemberId?: number | string | null
    memberId?: number | string | null
    description?: string | null
    playUrl?: string | null
    fullHlsUrl?: string | null
    createTime: string
}

/**
 * 稿件管理-排序口径：new-最新（默认）；old-最早；play-播放最多；praise-点赞最多
 */
export type ManuscriptSort = 'new' | 'old' | 'play' | 'praise'

/**
 * 按媒体类型分页加载当前登录会员的稿件（我的-稿件管理）
 *
 * 分页口径差异：new/old 用ID游标（beginMediaId），play/praise 没有单调游标，用 offset 翻页；
 * 两者都传时后端按 sort 只认其中一个，前端不必自己判断。
 *
 * @param mediaType 媒体类型，0-视频；1-音频
 * @param beginMediaId 游标：上一页最后一条的稿件ID，首屏传 0
 * @param pageSize 分页大小
 * @param keyword 标题关键词，空串不过滤
 * @param sort 排序口径
 * @param offset 偏移量：仅 play/praise 排序使用，首屏传 0
 */
export async function useLoadMemberManuscript(mediaType: number,
                                              beginMediaId: number | string,
                                              pageSize: number,
                                              keyword = '',
                                              sort: ManuscriptSort = 'new',
                                              offset = 0) {
    return await http.get<{
        code: number,
        message: string,
        data: MemberManuscript[],
    }>("/member_api/member/manuscript/loadByType", {
        mediaType: mediaType,
        beginMediaId: beginMediaId,
        pageSize: pageSize,
        keyword: keyword,
        sort: sort,
        offset: offset,
    });
}

/**
 * 稿件数据概览（总数/音频数/视频数/累计播放/评论/点赞）
 *
 * 后端是 DB 全量聚合，别用列表分页累加，否则没翻到的页会少算。
 * 返回 CommonResult.data = MemberManuscriptStat
 */
export interface MemberManuscriptStat {
    /** 稿件总数（音频 + 视频） */
    totalCount: number
    /** 音频稿件数 */
    audioCount: number
    /** 视频稿件数 */
    videoCount: number
    /** 累计播放量 */
    totalPlay: number
    /** 累计评论数 */
    totalComment: number
    /** 累计点赞数 */
    totalPraised: number
}

export async function useQueryMemberManuscriptStat() {
    return await http.get<{
        code: number,
        message: string,
        data: MemberManuscriptStat,
    }>("/member_api/member/manuscript/stat");
}

/**
 * 修改稿件信息（标题 / 简介），仅本人稿件
 *
 * 走 query 参数而不是请求体：后端是 @RequestParam 绑定，axios 这里发的是 JSON body。
 * description 传 null 表示不改，传空串表示清空。
 */
export async function useUpdateMemberManuscript(mediaId: string,
                                                title: string,
                                                description: string | null) {
    const query = new URLSearchParams({
        mediaId: String(mediaId),
        title: title,
    });
    if (description !== null) {
        query.set('description', description);
    }
    return await http.post<{
        code: number,
        message: string,
        data: boolean,
    }>("/member_api/member/manuscript/update?" + query.toString());
}

/**
 * 批量删除稿件（软删除，仅本人稿件；单次上限 50 条）
 *
 * 返回实际删除条数：他人/已删除的稿件不会被计入，重复调用返回 0。
 */
export async function useBatchDeleteMemberManuscript(mediaIds: Array<string | number>) {
    return await http.post<{
        code: number,
        message: string,
        data: number,
    }>("/member_api/member/manuscript/batchDelete", mediaIds.map((id) => Number(id)));
}

/**
 * 稿件明细（稿件管理-作品详情）
 *
 * @param creatorMemberId 稿件归属会员ID
 * @param mediaId 稿件ID
 */
export async function useQueryMemberManuscript(creatorMemberId: string, mediaId: string) {
    return await http.get<{
        code: number,
        message: string,
        data: MemberManuscript | null,
    }>("/member_api/member/manuscript/getItem", {
        creatorMemberId: creatorMemberId,
        mediaId: mediaId,
    });
}

/**
 * 删除稿件（软删除，仅能删除本人稿件）
 *
 * @param mediaId 稿件ID
 */
export async function useDeleteMemberManuscript(mediaId: string) {
    return await http.post<{
        code: number,
        message: string,
        data: boolean,
    }>("/member_api/member/manuscript/delete?mediaId=" + mediaId);
}

/**
 * 游标加载我的收藏列表
 *
 * @param beginFavoriteId 游标：上一页最后一条收藏记录ID，首屏传 0
 * @param pageSize 分页大小
 */
export async function useListFavorites(beginFavoriteId: number | string, pageSize: number) {
    return await http.get<{
        code: number,
        message: string,
        data: MediaFavorite[],
    }>("/creation_api/video/favorites/list", {
        beginFavoriteId: beginFavoriteId,
        pageSize: pageSize,
    });
}

/**
 * 取消收藏
 *
 * @param mediaId 媒体ID
 */
export async function useCancelFavorite(mediaId: number | string) {
    return await http.post<{
        code: number,
        message: string,
        data: boolean,
    }>("/creation_api/video/favorites/cancel?mediaId=" + mediaId);
}

/**
 * 添加收藏
 *
 * @param mediaId 媒体ID
 */
export async function useAddFavorite(mediaId: number | string) {
    return await http.post<{
        code: number,
        message: string,
        data: boolean,
    }>("/creation_api/video/favorites/add?mediaId=" + mediaId);
}

/**
 * 当前用户是否已收藏该媒体
 *
 * @param mediaId 媒体ID
 */
export async function useIsFavorite(mediaId: number | string) {
    return await http.get<{
        code: number,
        message: string,
        data: boolean,
    }>("/creation_api/video/favorites/isFavorites", {mediaId: mediaId});
}
