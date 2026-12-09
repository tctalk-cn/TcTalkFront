import http from "@/utils/http.ts";

/** 收益构成项 */
export interface CreatorIncomeComposition {
    /** 收益类型编码：member_share / paid_album / reward / ad */
    type: string;
    /** 收益类型名称 */
    label: string;
    /** 金额 */
    amount: string;
    /** 占比（%） */
    ratio: string;
}

/** 近 N 日走势项 */
export interface CreatorIncomeTrend {
    /** MM-dd */
    date: string;
    amount: string;
}

/** 创作收益概览 */
export interface CreatorIncomeOverview {
    totalAmount: string;
    settledAmount: string;
    pendingAmount: string;
    monthAmount: string;
    lastMonthAmount: string;
    /** 上月为 0 时后端不返回该字段 */
    monthGrowth?: string;
    todayAmount: string;
    withdrawThreshold: string;
    composition: CreatorIncomeComposition[];
    trend: CreatorIncomeTrend[];
}

/** 收益明细 */
export interface CreatorIncomeRecord {
    id: string;
    albumId: string;
    albumName: string;
    incomeType: string;
    amount: string;
    /** 0 待结算，1 已结算 */
    status: number;
    bizNo: string;
    settleDate?: string;
    createTime: string;
}

export interface CreatorIncomePage {
    pageNum: number;
    pageSize: number;
    totalPage: number;
    total: string;
    list: CreatorIncomeRecord[];
}

interface ApiResult<T> {
    code: string;
    message: string;
    data: T;
}

/** 收益概览（累计/已结算/待结算/本月/今日 + 收益构成 + 近 7 日走势） */
export async function useCreatorIncomeOverview() {
    return await http.get<ApiResult<CreatorIncomeOverview>>("/creation_api/creation/income/overview");
}

/** 收益明细分页 */
export async function useCreatorIncomeRecords(incomeType: string, pageNum: number, pageSize: number) {
    const params: Record<string, string | number> = {pageNum, pageSize};
    if (incomeType) {
        params.incomeType = incomeType;
    }
    return await http.get<ApiResult<CreatorIncomePage>>("/creation_api/creation/income/records", params);
}