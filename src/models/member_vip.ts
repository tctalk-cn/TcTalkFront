/**
 * 当前会员状态（对应后端 MemberVipCurrentResponse）
 * 说明：startTime/endTime/nextRenewTime 由后端序列化，可能是 ISO 字符串或时间戳(number)，前端做兼容处理。
 */
export interface MemberVipCurrent {
    /** 是否有效会员 */
    vip: boolean;
    /** 会员分类编码，如 VIP/SVIP/KIDS */
    categoryCode?: string | null;
    /** 当前生效的订阅ID */
    subscriptionId?: number | null;
    /** 套餐ID */
    planId?: number | null;
    /** 套餐名称 */
    planName?: string | null;
    /** 生效时间 */
    startTime?: string | number | null;
    /** 到期时间 */
    endTime?: string | number | null;
    /** 剩余天数（向下取整，已过期为0） */
    remainDays: number;
    /** 是否开启自动续费 */
    autoRenew: boolean;
    /** 下次续费时间 */
    nextRenewTime?: string | number | null;
    /** 订阅状态码：0未激活 1有效 2已取消 3已过期 4冻结 */
    validStatus?: number | null;
    /** 权益JSON快照 */
    benefitsJson?: string | null;
}
