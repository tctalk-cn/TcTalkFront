import {Album} from "@/models/album.ts";

/** 主播卡片（由专辑聚合出来的轻量视图对象） */
export interface StreamerSummary {
    /** 主播的会员 id（专辑 creatorMemberId） */
    memberId: string;
    nickname: string;
    /** 头像，聚合时先用专辑封面兜底，拿到会员资料后会被真实头像覆盖 */
    coverUrl: string;
    albumCount: number;
    viewsCount: number;
    categoryLevel1Id: string;
    categoryLevel1Name: string;
    albums: Album[];
}

/**
 * 把专辑列表按 creatorMemberId 聚合为主播列表
 * @param albums 专辑（通常来自 /album/loadForEs）
 * @param limit 最多返回多少个主播
 */
export function aggregateStreamers(albums: Album[], limit = 12): StreamerSummary[] {
    const map = new Map<string, StreamerSummary>();

    for (const album of albums || []) {
        const memberId = album?.creatorMemberId ? String(album.creatorMemberId) : "";
        if (!memberId) continue;

        let item = map.get(memberId);
        if (!item) {
            item = {
                memberId,
                nickname: album.creatorNickname || `听友${memberId}`,
                coverUrl: album.coverUrl || "",
                albumCount: 0,
                viewsCount: 0,
                categoryLevel1Id: album.categoryLevel1Id || "",
                categoryLevel1Name: album.categoryLevel1Name || "",
                albums: [],
            };
            map.set(memberId, item);
        }

        item.albumCount += 1;
        item.viewsCount += Number(album.viewsCount ?? 0);
        item.albums.push(album);
        if (!item.coverUrl && album.coverUrl) {
            item.coverUrl = album.coverUrl;
        }
        if (!item.categoryLevel1Id && album.categoryLevel1Id) {
            item.categoryLevel1Id = album.categoryLevel1Id;
            item.categoryLevel1Name = album.categoryLevel1Name || "";
        }
    }

    return Array.from(map.values())
        .sort((a, b) => b.albumCount - a.albumCount || b.viewsCount - a.viewsCount)
        .slice(0, limit);
}

/**
 * 为主播列表补上真实头像（会员中心的 avatarUrl），失败时保留专辑封面兜底
 * @param streamers 主播列表
 * @param fetcher 按会员 id 取资料的函数
 */
export async function fillStreamerAvatars(
    streamers: StreamerSummary[],
    fetcher: (memberId: string) => Promise<any>,
): Promise<StreamerSummary[]> {
    const result = await Promise.allSettled(
        streamers.map((item) => fetcher(item.memberId)),
    );
    return streamers.map((item, index) => {
        const settled = result[index];
        const profile = settled?.status === "fulfilled" ? settled.value : null;
        const avatarUrl = profile?.avatarUrl || profile?.icon;
        return {
            ...item,
            nickname: profile?.nickname || item.nickname,
            coverUrl: avatarUrl || item.coverUrl,
        };
    });
}

/**
 * 挑出「主播的伙伴」：优先同分类的主播，不足时用其他主播补齐，始终排除自己
 * @param all 全部主播
 * @param current 当前主播
 * @param limit 数量
 */
export function pickStreamerPartners(
    all: StreamerSummary[],
    current: StreamerSummary | null,
    limit = 8,
): StreamerSummary[] {
    if (!current) return [];
    const others = (all || []).filter((item) => item.memberId !== current.memberId);
    const sameCategory = others.filter(
        (item) => current.categoryLevel1Id && item.categoryLevel1Id === current.categoryLevel1Id,
    );
    const rest = others.filter((item) => !sameCategory.includes(item));
    return [...sameCategory, ...rest].slice(0, limit);
}

/** 播放量展示：过万显示 x.x万 */
export function formatViews(value: number | string): string {
    const num = Number(value || 0);
    if (num >= 100000000) return `${(num / 100000000).toFixed(1)}亿`;
    if (num >= 10000) return `${(num / 10000).toFixed(1)}万`;
    return String(num);
}