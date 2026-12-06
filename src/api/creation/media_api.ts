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
 * 按媒体类型游标加载当前登录会员的稿件（我的-稿件管理）
 *
 * @param mediaType 媒体类型，0-视频；1-音频
 * @param beginMediaId 游标：上一页最后一条的稿件ID，首屏传 0
 * @param pageSize 分页大小
 */
export async function useLoadMemberManuscript(mediaType: number, beginMediaId: number | string, pageSize: number) {
    return await http.get<{
        code: number,
        message: string,
        data: MemberManuscript[],
    }>("/member_api/member/manuscript/loadByType", {
        mediaType: mediaType,
        beginMediaId: beginMediaId,
        pageSize: pageSize,
    });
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
