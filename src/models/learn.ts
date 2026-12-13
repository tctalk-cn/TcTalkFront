// 儿童教育域类型定义：与 talk-learn 的 DTO 对齐
export interface ChildProfile {
    id?: number;
    familyId?: number;
    parentUserId?: number;
    nickname: string;
    avatar?: string;
    gender?: number;
    /** yyyy-MM */
    birthMonth?: string;
    ageBand?: string;
    grade?: string;
    levelCode?: string;
    interestTags?: string;
    dailyLimitMinutes?: number;
    /** 每日学习目标（分钟），与收听上限不同 */
    dailyGoalMinutes?: number;
    allowedPeriod?: string;
    status?: number;
}

export interface Curriculum {
    id: number;
    code: string;
    title: string;
    subtitle?: string;
    coverUrl?: string;
    intro?: string;
    ageBand: string;
    levelSystem?: string;
    levelCode?: string;
    productCode?: string;
    freeItemCount: number;
    totalItems: number;
    totalDurationSec: number;
    status: number;
    sort?: number;
}

export interface CurriculumUnit {
    id: number;
    curriculumId: number;
    title: string;
    summary?: string;
    sort: number;
}

export interface LessonItem {
    id: number;
    curriculumId: number;
    unitId: number;
    albumId?: number;
    mediaId?: number;
    /** 内容作者ID，播放页取音频明细需要 */
    creatorMemberId?: number | string;
    title: string;
    /** 1音频 2练习 3绘本 4儿歌 */
    itemType: number;
    durationSec: number;
    freeFlag: number;
    sort: number;
}

export interface CurriculumDetail {
    curriculum: Curriculum;
    units: Array<{ unit: CurriculumUnit; items: LessonItem[] }>;
    finishedItems: number;
}

export interface Progress {
    id: number;
    childId: number;
    curriculumId?: number;
    itemId: number;
    albumId?: number;
    mediaId?: number;
    positionMs: number;
    finished: number;
    listenSec: number;
    playCount: number;
    replayCount: number;
    lastListenTime?: string;
}

export interface WeeklyReport {
    childId: number;
    startDate: string;
    endDate: string;
    totalMinutes: number;
    activeDays: number;
    itemsFinished: number;
    streakDays: number;
    avgMinutes: number;
    days: Array<{ date: string; minutes: number; finished: number }>;
    curriculums: Array<{
        curriculumId: number;
        title: string;
        totalItems: number;
        finishedItems: number;
        percent: number;
    }>;
}

export interface PlayAccess {
    allowed: boolean;
    reason: string;
    productCode?: string;
    entitlementId?: number;
    remainQuota: number;
    resumePositionMs: number;
    nextItemId?: number;
    /** 是否需要会员/购买才能继续 */
    vipRequired?: boolean;
    /** 课程免费试听节数 */
    freeItemCount?: number;
    /** 课程总节数 */
    totalItems?: number;
}

export interface AccessCheck {
    allowed: boolean;
    reason: string;
    entitlementId?: number;
    expireTime?: string;
    remainQuota: number;
}

export interface BizProduct {
    id: number;
    code: string;
    name: string;
    bizType: number;
    description?: string;
    coverUrl?: string;
    targetAgeBand?: string;
    levelCode?: string;
    status: number;
}

export interface BizSku {
    id: number;
    productId: number;
    code: string;
    name: string;
    priceFen: number;
    originalPriceFen: number;
    currency: string;
    periodDays: number;
    quota: number;
    trialDays: number;
    status: number;
}

export interface Entitlement {
    id: number;
    userId: number;
    productId: number;
    skuId: number;
    startTime: string;
    endTime?: string;
    quotaTotal: number;
    quotaUsed: number;
    status: number;
}

/** 后端统一返回体 */
export interface ApiResult<T> {
    code: number;
    message: string;
    data: T;
}

export const AGE_BANDS = [
    {value: '0-3', label: '0-3 岁'},
    {value: '3-6', label: '3-6 岁'},
    {value: '6-9', label: '6-9 岁'},
    {value: '9-12', label: '9-12 岁'},
];