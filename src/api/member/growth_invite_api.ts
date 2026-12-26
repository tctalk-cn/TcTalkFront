import http from "@/utils/http.ts";

interface Result<T> {
    code: number | string,
    message: string,
    data: T,
}

/** 成长值流水项 */
export interface GrowthFlow {
    id: number,
    memberId: number,
    changePoint: number,
    balanceGrowth: number,
    bizType: string,
    bizNo?: string,
    title?: string,
    createTime?: string,
}

/** 权益发放流水项 */
export interface BenefitFlow {
    id: number,
    memberId: number,
    benefitType: string,
    amount: number,
    categoryCode?: string,
    bizType: string,
    bizNo?: string,
    remark?: string,
    createTime?: string,
}

/** 邀请记录项 */
export interface InviteRecord {
    inviteeId: number,
    rewardStatus: number,
    rewardPoints: number,
    rewardVipDays: number,
    createTime?: string,
    rewardTime?: string,
}

/** 成长值流水 */
export async function useGrowthFlowList(pageSize = 20) {
    return await http.get<Result<GrowthFlow[]>>("/member_api/member/growth/list", { pageSize });
}

/** 权益发放流水（benefitType 可空：POINTS/VIP_DAYS/COUPON） */
export async function useBenefitFlowList(benefitType?: string, pageSize = 20) {
    return await http.get<Result<BenefitFlow[]>>("/member_api/member/growth/benefit/list", {
        benefitType,
        pageSize,
    });
}

/** 我的邀请码（没有则后端生成并回写） */
export async function useMyInviteCode() {
    return await http.get<Result<{ inviteCode: string }>>("/member_api/member/invite/code");
}

/** 我的邀请记录与奖励概览 */
export async function useInviteSummary() {
    return await http.get<Result<{ totalCount: number, records: InviteRecord[] }>>("/member_api/member/invite/summary");
}

/** 会员资产聚合概览（等级/成长值/余额/积分/会员有效期） */
export async function useAssetAggregate() {
    return await http.get<Result<Record<string, unknown>>>("/member_api/member/asset/aggregate");
}
