import http from "@/utils/http.ts";

/**
 * 会员权益明细（creation-center /album/benefit）。
 *
 * 为什么单独一个接口：套餐权益里长期只有"书籍 60 本"这类手填数字，用户看不到是哪 60 本；
 * 后端按真实的收费配置（fee_type 为 VIP 或 PAID）+ 专辑可播条件算出来，
 * 和播放鉴权同一套口径，保证"列出来的就是真能免费听的"。
 */

/** 一部会员可听的专辑 */
export interface BenefitAlbumItem {
    albumId: string;
    name: string;
    coverUrl?: string;
    creatorMemberId?: string;
    creatorNickname?: string;
    /** 一级分类名 */
    categoryName?: string;
    /** 作品（集数）数 */
    worksCount?: number;
    /** 是否原创/独家 */
    original?: boolean;
    /** VIP=会员专享，PAID=付费专辑（会员同样免费听） */
    feeType?: string;
    /**
     * 该专辑要求的会员分类（如 "SVIP"），为空表示任意会员可听。
     * 前端据此标出「SVIP 专享」，让用户知道买了 VIP 还差一档。
     */
    memberScopes?: string;
}

/** 统计 + 当前页清单 */
export interface BenefitAlbumPage {
    total: number;
    /** 会员可听总数 = vipTotal + paidTotal */
    memberTotal: number;
    vipTotal: number;
    paidTotal: number;
    /** 会员可听范围内的原创/独家数 */
    exclusiveTotal: number;
    scope?: string;
    pageNum: number;
    pageSize: number;
    list: BenefitAlbumItem[];
}

export type BenefitAlbumScope = "all" | "vip" | "paid" | "exclusive";

/**
 * 查询会员可听专辑清单。
 *
 * @param params.scope         筛选范围，缺省为全部
 * @param params.pageNum       页码，从 1 开始
 * @param params.pageSize      每页条数
 * @param params.categoryCodes 用户持有的会员分类（如 "VIP,SVIP"）。
 *                             不传 = "任意会员可听"口径（游客）；传了则把该档位专享内容算进来，
 *                             用户看到的就是"我能听多少部"
 */
export async function useListBenefitAlbums(params: {
    scope?: BenefitAlbumScope;
    pageNum?: number;
    pageSize?: number;
    categoryCodes?: string;
} = {}) {
    return await http.get<{
        code: number | string;
        message: string;
        data: BenefitAlbumPage;
    }>("/creation_api/album/benefit/list", {
        scope: params.scope ?? "all",
        pageNum: params.pageNum ?? 1,
        pageSize: params.pageSize ?? 20,
        categoryCodes: params.categoryCodes || undefined,
    });
}
