/** 会员余额概览（talk-user /member/asset/balance/summary） */
export interface MemberBalanceSummary {
    memberId?: string
    balance: number
    frozenAmount: number
    totalRecharge: number
    totalConsume: number
}

/** 余额流水 */
export interface MemberBalanceFlow {
    id: string
    memberId?: string
    /** 1 入账 2 出账 */
    direction: number
    amount: number
    balanceAfter: number
    bizType: string
    bizNo?: string
    title: string
    remark?: string
    createTime: string
}

/** 会员积分概览（talk-user /member/asset/points/summary） */
export interface MemberPointsSummary {
    memberId?: string
    points: number
    totalEarned: number
    totalSpent: number
    signedToday: boolean
    signReward: number
}

/** 积分流水 */
export interface MemberPointsFlow {
    id: string
    memberId?: string
    /** 1 收入 2 支出 */
    direction: number
    points: number
    pointsAfter: number
    bizType: string
    bizNo?: string
    title: string
    remark?: string
    createTime: string
}