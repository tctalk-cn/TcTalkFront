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
    /** 打赏收益专用：打赏人会员ID（后端回填，其它收益类型为空） */
    payerMemberId?: string | number;
    /** 打赏收益专用：打赏人 uid */
    payerUid?: string;
    /** 打赏收益专用：打赏人昵称，用于展示「谁打赏的」 */
    payerNickname?: string;
    /** 打赏收益专用：该笔打赏的订单总额（分账前），用于对比作者到手金额 */
    payerAmount?: string | number;
}

export interface CreatorIncomePage {
    pageNum: number;
    pageSize: number;
    totalPage: number;
    total: string;
    list: CreatorIncomeRecord[];
}

/** 结算规则说明条目 */
export interface CreatorSettleRuleItem {
    /** 条目标题，如「打赏收益」 */
    label: string;
    /** 条目正文（由后端按生效规则生成） */
    text: string;
}

/** 创作者当前生效的结算规则（后台可配置：默认 / 角色 / 作者 / 专辑四档） */
export interface CreatorSettleRule {
    /** 生效规则名称 */
    ruleName: string;
    /** DEFAULT / ROLE / AUTHOR / ALBUM */
    scopeType: string;
    /** 范围中文名，如「入驻主播」 */
    scopeName: string;
    /** 范围值（角色编码 / 会员ID / 专辑ID） */
    scopeValue?: string;
    /** 是否回落到代码内置兜底口径 */
    fallback?: boolean;
    memberAuthorRate: string | number;
    paidAlbumAuthorRate: string | number;
    rewardAuthorRate: string | number;
    adAuthorRate: string | number;
    /** 会员内容分成池比例（%），平台级参数 */
    contentPoolRate?: string | number;
    /** 结算周期 T+N（天） */
    settleDays: number;
    /** 提现起提门槛（元） */
    withdrawThreshold: string | number;
    /** 规则说明，前端直接渲染，不再写死文案 */
    descriptions: CreatorSettleRuleItem[];
}

interface ApiResult<T> {
    /** CommonResult.code，成功为数字 200 */
    code: number;
    message: string;
    data: T;
}

/** 收益概览（累计/已结算/待结算/本月/今日 + 收益构成 + 近 7 日走势） */
export async function useCreatorIncomeOverview() {
    return await http.get<ApiResult<CreatorIncomeOverview>>("/creation_api/creation/income/overview");
}

/** 当前生效结算规则（结算规则弹层 + 提现门槛/T+N 文案的唯一来源） */
export async function useCreatorSettleRule(albumId?: string) {
    const params: Record<string, string> = {};
    if (albumId) {
        params.albumId = albumId;
    }
    return await http.get<ApiResult<CreatorSettleRule>>("/creation_api/creation/income/settleRule", params);
}

/** 收益明细分页 */
export async function useCreatorIncomeRecords(incomeType: string, pageNum: number, pageSize: number) {
    const params: Record<string, string | number> = {pageNum, pageSize};
    if (incomeType) {
        params.incomeType = incomeType;
    }
    return await http.get<ApiResult<CreatorIncomePage>>("/creation_api/creation/income/records", params);
}

/** 创作者资金账户（可提现余额 / 冻结中 / 累计提现 / 是否可提现） */
export interface CreatorAccount {
    memberId: string;
    /** 可提现余额，申请提现后减少 */
    availableAmount: string;
    /** 提现冻结中金额（已申请、未到账） */
    frozenAmount: string;
    /** 累计已结算入账 */
    totalIncome: string;
    /** 累计已成功提现 */
    totalWithdrawn: string;
    /** 生效规则的起提门槛 */
    withdrawThreshold: string;
    /** 生效规则账期 T+N */
    settleDays: number;
    /** 待结算金额（解释"可提现为 0"的原因） */
    pendingAmount?: string;
    /** 最早可结算日期 yyyy-MM-dd */
    earliestSettleDate?: string;
    ruleName: string;
    canWithdraw: boolean;
    /** 不可提现原因，可提现时为空 */
    reason?: string;
    appliedToday: boolean;
    /** 是否已绑定收款账户：未绑定时提现必须先引导去绑定 */
    hasPayoutAccount?: boolean;
    /** 默认打款到的收款账户主键 */
    payoutAccountId?: string | number;
    /** 默认收款方式：ALIPAY / WECHAT / BANK */
    payoutChannel?: string;
    /** 默认收款方式中文名，如「支付宝」 */
    payoutChannelText?: string;
    /** 默认收款账户摘要（脱敏），如「支付宝 138****8888」 */
    payoutAccountInfo?: string;
    /** 待抵扣欠款：退款时作者已提走的分成，会用后续收益按时间先后自动抵扣 */
    debtAmount?: string;
}

/** 提现申请结果 */
export interface CreatorWithdrawResult {
    withdrawNo: string;
    amount: string;
    /** 1 待打款 / 2 打款中 / 3 已到账 / 4 已驳回 / 5 已撤销 */
    status: number;
    statusText: string;
    availableAfter: string;
    frozenAfter: string;
    arriveTip: string;
}

/** 提现记录 */
export interface CreatorWithdrawRecord {
    id: string;
    withdrawNo: string;
    amount: string;
    feeAmount: string;
    actualAmount: string;
    /** 打款渠道：ALIPAY / WECHAT / BANK */
    channel: string;
    /** 打款渠道中文名，由后端下发（如「支付宝」） */
    channelText?: string;
    /** 申请时快照的收款账户（已脱敏），如「支付宝 138****8888」 */
    accountInfo: string;
    /** 1 待审核 / 2 待打款 / 3 已到账 / 4 已驳回 / 5 已撤销 */
    status: number;
    /** 打款到账时间 */
    payTime?: string;
    /** 渠道/银行流水号，到账后可用于对账 */
    payChannelNo?: string;
    failReason?: string;
    createTime: string;
}

export interface CreatorWithdrawPage {
    pageNum: number;
    pageSize: number;
    totalPage: number;
    total: string;
    list: CreatorWithdrawRecord[];
}

/** 资金账户（「可提现」区块数据源：余额会随提现真实减少） */
export async function useCreatorAccount() {
    return await http.get<ApiResult<CreatorAccount>>("/creation_api/creation/income/account");
}

/**
 * 申请提现：只生成提现记录并冻结资金，实际打款由后端定时结算任务推进。
 * @param amount    申请金额（元），不能小于生效规则的起提门槛
 * @param accountId 指定收款账户主键，不传则用默认收款账户（后端解析，未绑定会直接报错）
 */
export async function useCreatorWithdrawApply(amount: string, accountId?: string | number | null) {
    const query = accountId ? `?amount=${encodeURIComponent(amount)}&accountId=${encodeURIComponent(String(accountId))}`
        : `?amount=${encodeURIComponent(amount)}`;
    return await http.post<ApiResult<CreatorWithdrawResult>>(
        "/creation_api/creation/income/withdraw/apply" + query,
        {},
    );
}

/** 提现记录分页（含打款状态与渠道流水号，供作者对账） */
export async function useCreatorWithdrawRecords(pageNum = 1, pageSize = 10) {
    return await http.get<ApiResult<CreatorWithdrawPage>>("/creation_api/creation/income/withdraw/records", {
        pageNum,
        pageSize,
    });
}