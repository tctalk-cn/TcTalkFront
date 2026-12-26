import http from "@/utils/http.ts";
import type {OrderDTO} from "@/models/order.ts";

/**
 * 打赏下单参数
 */
export interface CreateRewardOrderParams {
    /** 被打赏的作者会员ID */
    creatorMemberId: string | number;
    /** 专辑ID，可空 */
    albumId?: string | number;
    /** 专辑名称快照（订单/收益明细展示用） */
    albumName?: string;
    /** 声音ID，可空 */
    mediaId?: string | number;
    /** 打赏金额（元），后端限制 1~500 */
    amount: number;
    /** 下单来源 */
    orderSource?: string;
}

/**
 * 创建打赏订单。
 *
 * <p>金额与订单类型都由服务端校验：订单类型固定 CONTENT_REWARD，
 * 支付成功后才由后端按平台抽成比例分账并计入作者创作收益。</p>
 */
export async function useCreateRewardOrder(params: CreateRewardOrderParams) {
    return await http.post<{
        code: string,
        message: string,
        data: OrderDTO
    }>("/oms_api/order/reward/create", params);
}

/** 一条打赏记录（仅作品作者本人可见；后端对非作者不下发任何记录） */
export interface RewardRecord {
    /** 打赏人会员ID */
    memberId?: string | number;
    /** 打赏人昵称 */
    nickname?: string;
    /** 打赏人 UID（跳转主页用） */
    uid?: string;
    /**
     * 打赏金额（元）。仅作者视角返回真实金额；非作者后端不下发记录。
     */
    amount?: string | number | null;
    /** 是否是我打赏的那一笔 */
    mine?: boolean;
    /** 打赏时间，yyyy-MM-dd HH:mm */
    createTime?: string;
}

/**
 * 声音详情页「打赏记录」：按专辑/声音查已支付成功的打赏流水。
 *
 * 可见性：作者私有，仅作品作者本人可见；其他登录用户、游客、打赏人本人均不下发。
 * mediaId 为空时按专辑维度汇总；两者都为空后端返回空列表（不做全站榜单）。
 */
export async function useRewardRecords(params: { albumId?: string | number; mediaId?: string | number; limit?: number }) {
    const query = new URLSearchParams();
    if (params.albumId) query.append("albumId", String(params.albumId));
    if (params.mediaId) query.append("mediaId", String(params.mediaId));
    query.append("limit", String(params.limit || 20));
    return await http.get<{
        code: string,
        message: string,
        data: { records: RewardRecord[]; totalCount: number; totalAmount: string | number | null }
    }>(`/oms_api/oms/reward/list?${query.toString()}`);
}
