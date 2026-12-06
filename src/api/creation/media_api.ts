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
