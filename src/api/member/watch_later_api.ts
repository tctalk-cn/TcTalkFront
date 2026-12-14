import http from "@/utils/http.ts";
import {CommonPage} from "@/models/common_page.ts";

/** 稍后再看条目（标题/封面为加入时的快照，列表页无需再回查媒体服务） */
export interface WatchLaterItem {
    /** 列表记录ID，同时作为分页游标 */
    id: string;
    /** 媒体ID，跳转播放用 */
    mediaId: string;
    /** 专辑ID，0 表示无专辑归属 */
    albumId: string;
    mediaTitle: string;
    mediaCoverUrl: string;
    /** 加入时间，后端 Date 序列化为时间戳或 ISO 字符串 */
    createTime: string;
}

interface ApiResult<T> {
    code: string;
    message: string;
    data: T;
}

/** 加入稍后再看：后端按 memberId+mediaId 幂等，重复加入只刷新标题/封面快照 */
export async function useAddWatchLater(payload: {
    mediaId: string | number;
    albumId?: string | number;
    mediaTitle?: string;
    mediaCoverUrl?: string;
}) {
    return await http.post<ApiResult<number>>("/member_api/member/watchLater/add", payload);
}

/**
 * 批量移除稍后再看。
 * 后端签名为 @RequestParam List<Long>，这里按逗号拼接，与收听历史删除保持一致。
 */
export async function useRemoveWatchLater(mediaIds: (string | number)[]) {
    return await http.get<ApiResult<number>>("/member_api/member/watchLater/delete", {
        mediaIds: mediaIds.join(','),
    });
}

/** 游标分页读取稍后再看，toId 传上一页最后一条的 id，首次传 '0' */
export async function useWatchLaterList(toId: string, pageSize: number) {
    return await http.get<ApiResult<CommonPage<WatchLaterItem>>>("/member_api/member/watchLater/list", {
        toId,
        pageSize,
    });
}

/** 查询某作品是否已加入稍后再看，用于详情页按钮回显 */
export async function useWatchLaterCheck(mediaId: string | number) {
    return await http.get<ApiResult<boolean>>("/member_api/member/watchLater/check", {mediaId});
}
