import {ref} from "vue";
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
    /** 媒体类型快照：0=视频（走 soundDetail 作品详情），非0=音频（走 audioDetail 声音详情） */
    mediaType: number;
    /** 作者会员ID快照，详情页查询作品必需 */
    creatorMemberId: string;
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
    mediaType?: number;
    creatorMemberId?: string | number;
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

/**
 * 本次会话内已播放结束（看完/听完）的媒体ID。
 * 播放器结束时把 mediaId 记进来：稍后再看列表据此即时过滤，
 * 详情页据此把「稍后看」按钮回弹，不必等下一次接口刷新。
 */
export const watchLaterConsumedIds = ref<Set<string>>(new Set());

/** 读本地登录态：未登录时不要发删除请求，避免 401 噪音 */
const hasLoginToken = (): boolean => {
    try {
        return !!JSON.parse(localStorage.getItem("userProfile") || "{}")?.token;
    } catch {
        return false;
    }
};

/**
 * 播放到结尾后把作品移出稍后再看。
 *
 * 口径：稍后再看是「待看清单」，看完就不该继续占位，与收听历史（按进度保留）区分开。
 * 幂等：后端 delete 按 memberId+mediaIds 删除，未加入时返回 0 不报错，可放心重复调用。
 * 容错：未登录或接口失败一律静默——这是播放结束后的旁路清理，不能阻断播放器切下一集。
 */
export async function useRemoveWatchLaterAfterFinished(mediaId?: string | number) {
    const id = String(mediaId ?? "");
    // 演示占位 id（album-xxx）与 0 不是真实作品，直接跳过
    if (!/^\d+$/.test(id) || id === "0") return;

    if (!watchLaterConsumedIds.value.has(id)) {
        watchLaterConsumedIds.value = new Set(watchLaterConsumedIds.value).add(id);
    }
    if (!hasLoginToken()) return;
    try {
        await useRemoveWatchLater([id]);
    } catch {
        // 网络失败只影响服务端记录，本地已按「已移除」展示，下次进列表会自然纠正
    }
}
