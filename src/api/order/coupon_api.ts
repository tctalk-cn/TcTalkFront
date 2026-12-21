import http from "@/utils/http.ts";

interface Result<T> {
    code: number | string;
    message: string;
    data: T;
}

/**
 * 可领券（平台券）卡片。
 *
 * 金额字段后端以 BigDecimal 下发，序列化后是字符串，前端只做展示，不要当 number 参与运算。
 */
export interface ClaimableCoupon {
    /** 模板ID（领取时用它换券，不是券码） */
    id: string;
    templateNo?: string;
    name: string;
    /** 1 满减券 / 2 无门槛立减券 */
    type?: number;
    /** NEWCOMER 新人 / GENERAL 通用 / CATEGORY 品类 / ACTIVITY 活动 */
    couponKind?: string;
    discountAmount: string | number;
    minAmount?: string | number;
    /** 0 全场 / 1 指定商品类型 / 2 指定商品ID */
    scopeType?: number;
    scopeValue?: string | null;
    /** 1 固定有效期 / 2 领取后 N 天 */
    validType?: number;
    validStart?: string | null;
    validEnd?: string | null;
    validDays?: number | null;
    totalStock?: number;
    issuedCount?: number;
    /** 剩余张数，-1 表示不限量 */
    remainCount?: number;
    /** 每人限领张数 */
    perUserLimit?: number;
    /** 我已持有张数 */
    myCount?: number;
    /** 我是否已达限领（已领过） */
    claimed?: boolean;
    /** 固定有效期但还没开始，按钮显示「未开始」 */
    notStarted?: boolean;
}

/** 领券成功返回的券实例信息 */
export interface ClaimedCoupon {
    couponCode: string;
    couponName: string;
    couponKind?: string;
    discountAmount?: string | number;
    minAmount?: string | number;
    validType?: number;
    validStart?: string | null;
    validEnd?: string | null;
}

/**
 * 领券墙列表（talk-order：/coupon/center/claimable）。
 * 登录态由网关注入 memberId，未登录时 claimed 恒为 false。
 */
export async function useClaimableCoupons() {
    return await http.get<Result<ClaimableCoupon[]>>("/oms_api/coupon/center/claimable");
}

/**
 * 自助领取一张平台券。
 * 幂等/风控都在服务端：库存原子扣减、每人限领按已持有张数判断，
 * 前端只需把 error message 原样提示给用户（"已领过/已抢完"都是后端给的可读文案）。
 */
export async function useClaimCoupon(templateId: string | number) {
    return await http.post<Result<ClaimedCoupon>>(`/oms_api/coupon/center/claim?templateId=${templateId}`, {});
}
