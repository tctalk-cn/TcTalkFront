import http from "@/utils/http.ts";
import {CommonPage} from "@/models/common_page.ts";
import {
    MemberBalanceFlow,
    MemberBalanceSummary,
    MemberPointsFlow,
    MemberPointsSummary,
} from "@/models/member_asset.ts";

interface Result<T> {
    code: number | string,
    message: string,
    data: T,
}

/** 余额概览 */
export async function useMemberBalanceSummary() {
    return await http.get<Result<MemberBalanceSummary>>("/member_api/member/asset/balance/summary");
}

/** 余额流水分页（游标：toFlowId=0 表示第一页） */
export async function useMemberBalanceFlow(toFlowId: number | string = 0, pageSize = 20) {
    return await http.get<Result<CommonPage<MemberBalanceFlow>>>("/member_api/member/asset/balance/list", {
        toFlowId,
        pageSize,
    });
}

/** 余额充值 */
export async function useRechargeBalance(amount: number, channel = "alipay") {
    return await http.post<Result<MemberBalanceSummary>>("/member_api/member/asset/balance/recharge", {
        amount,
        channel,
    });
}

/** 积分概览 */
export async function useMemberPointsSummary() {
    return await http.get<Result<MemberPointsSummary>>("/member_api/member/asset/points/summary");
}

/** 积分流水分页（direction：1 收入 2 支出，不传为全部） */
export async function useMemberPointsFlow(direction?: number, toFlowId: number | string = 0, pageSize = 20) {
    return await http.get<Result<CommonPage<MemberPointsFlow>>>("/member_api/member/asset/points/list", {
        direction,
        toFlowId,
        pageSize,
    });
}

/** 每日签到 */
export async function usePointsSignIn() {
    return await http.post<Result<MemberPointsSummary>>("/member_api/member/asset/points/sign", {});
}

/** 积分消费（积分商城兑换） */
export async function useConsumePoints(points: number, title: string, bizNo?: string) {
    return await http.post<Result<MemberPointsSummary>>("/member_api/member/asset/points/consume", {
        points,
        title,
        bizNo,
    });
}