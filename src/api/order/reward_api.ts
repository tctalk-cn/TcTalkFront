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
