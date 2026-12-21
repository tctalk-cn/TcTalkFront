import http from "@/utils/http.ts";
import type {MemberPointsSummary} from "@/models/member_asset.ts";

/**
 * 新人福利（talk-user /member/newcomer）
 *
 * 与「积分商城」的区别：新人礼包是注册窗口内的一次性权益（没有积分也能领），
 * 商城是用积分换东西，两者语义不同，所以接口分开。
 */

/** 会员卡发放结果：积分兑换会员体验、新人礼包送会员都会回这个结构 */
export interface VipGrantInfo {
    categoryCode?: string;
    days?: number;
    planId?: string;
    planName?: string;
    startTime?: string;
    endTime?: string;
    remainingDays?: number;
    /** true=叠加在原有效期之后，false=新开体验订阅 */
    extended?: boolean;
}

/** 新人礼包（含可领状态，服务端已算好） */
export interface NewcomerGiftItem {
    giftId: string;
    giftCode: string;
    name: string;
    description?: string;
    giftPoints?: number;
    vipCategory?: string;
    vipDays?: number;
    validDays?: number;
    emoji?: string;
    claimed?: boolean;
    canClaim?: boolean;
    /** 不可领原因，如「已领取」「仅注册后 7 天内可领」 */
    lockReason?: string;
    claimTime?: string;
}

/** 新人福利总览 */
export interface NewcomerOverview {
    newcomer?: boolean;
    registerTime?: string;
    registerDays?: number;
    gifts?: NewcomerGiftItem[];
    points?: MemberPointsSummary;
    claimedCount?: number;
}

/** 领取结果 */
export interface NewcomerClaimResult {
    giftName?: string;
    giftPoints?: number;
    points?: MemberPointsSummary;
    vipGrant?: VipGrantInfo;
    claimTime?: string;
}

/** 新人福利总览：是否新人 + 礼包可领状态 + 当前积分 */
export async function useNewcomerOverview() {
    return await http.get<{
        code: number | string;
        message: string;
        data: NewcomerOverview;
    }>("/member_api/member/newcomer/overview");
}

/** 领取新人礼包（同一礼包只能领一次，重复领取返回业务失败） */
export async function useClaimNewcomerGift(giftId: string | number) {
    return await http.post<{
        code: number | string;
        message: string;
        data: NewcomerClaimResult;
    }>(`/member_api/member/newcomer/claim?giftId=${encodeURIComponent(String(giftId))}`, {});
}
