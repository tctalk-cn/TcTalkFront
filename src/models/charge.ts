/**
 * 单条收费资格规则
 */
export interface ChargeRuleItem {
    /** FREE_WORKS / PRAISE / PARTNER */
    code: string;
    name: string;
    current: number;
    target: number;
    passed: boolean;
}

/**
 * 创作者收费资格
 */
export interface ChargeQualification {
    eligible: boolean;
    partner: boolean;
    accountNormal: boolean;
    reasons: string[];
    rules: ChargeRuleItem[];
    maxTrialEpisodes: number;
    expireTime?: string;
    freeWorks: number;
    praiseCount: number;
}

/**
 * 专辑收费配置
 */
export interface AlbumChargeConfig {
    id?: number;
    albumId: number;
    feeType: string;
    price: number;
    priceUnit: string;
    trialType: string;
    trialEpisodeCount: number;
    trialSeconds: number;
    /** 试听引流策略 JSON：NONE / FIRST_N / RANGE / WEEKLY */
    trialRule?: string;
    status?: number;
    effectiveTime?: string;
    version?: number;
}

/**
 * 播放鉴权结果
 */
export interface AlbumPlayAuth {
    albumId: number;
    mediaId: number;
    /** FULL / TRAIL / DENY */
    authType: string;
    playUrl: string | null;
    reason: string;
    trialEpisodeCount: number;
    episodeIndex: number;
    /** 专辑收费方式：FREE / PAID / VIP，付费墙据此决定引导文案 */
    feeType?: string;
    /** 单张购买价格，仅 PAID 有值 */
    price?: number;
    /**
     * DENY 时是否可以通过开通会员/购买解锁。
     * false 表示不是"要付费"而是内容本身不可播（专辑已删除、转码未完成等），前端不应引导开通。
     */
    payable?: boolean;
}

/**
 * 我的课程（已购专辑）列表项
 */
export interface MyCourse {
    entitlementId: number;
    albumId: number;
    creatorMemberId: number;
    albumName: string;
    coverUrl: string;
    /** PURCHASE / VIP / PARTNER 等 */
    source: string;
    buyTime: string;
    /** 为空表示永久有效 */
    expireTime?: string | null;
}