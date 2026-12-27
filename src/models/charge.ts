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
 * 专辑收费概览：详情页展示付费标识、价格、试听说明与解锁状态
 */
export interface AlbumAccess {
    albumId: number;
    /** FREE / PAID / VIP */
    feeType: string;
    /** 单张购买价格，FREE / VIP 为 0 */
    price: number;
    /** ALBUM=整张，EPISODE=单集 */
    priceUnit: string;
    /** NONE / EPISODE / TIME */
    trialType: string;
    /** 试听策略覆盖的最大集数 */
    trialEpisodeCount: number;
    /** 单集试听秒数 */
    trialSeconds: number;
    /** 试听策略原始 JSON */
    trialRule?: string;
    /** 后端生成好的试听说明，如“前 3 集免费试听”，无试听为空 */
    trialHint?: string | null;
    /** 当前用户是否已可完整收听 */
    entitled: boolean;
    /** 已解锁原因：创作者本人 / 免费专辑 / 会员权益 / 已购买 */
    entitledReason?: string | null;
    /** 未解锁时是否值得引导购买或开通 */
    payable: boolean;
    /**
     * 付费钩子类型：FREE_FIRST_N / TRIAL_SECONDS / VIP / NONE。
     * 后端统一口径下发，前端只透传给埋点，不自行按试听配置推导。
     */
    hookType?: string;
    /** 单张购买价格（分）。埋点与商业指标统一用分 */
    priceCents?: number;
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
    /** 试听方式：NONE / EPISODE / TIME，取自专辑收费配置 */
    trialType?: string;
    /** TIME 方式下的单集试听秒数；0/缺省表示不按时长试听 */
    trialSeconds?: number;
    /** 专辑收费方式：FREE / PAID / VIP，付费墙据此决定引导文案 */
    feeType?: string;
    /** 单张购买价格，仅 PAID 有值 */
    price?: number;
    /**
     * DENY 时是否可以通过开通会员/购买解锁。
     * false 表示不是"要付费"而是内容本身不可播（专辑已删除、转码未完成等），前端不应引导开通。
     */
    payable?: boolean;
    /** 付费钩子类型：FREE_FIRST_N / TRIAL_SECONDS / VIP / NONE，与详情页同一口径 */
    hookType?: string;
    /** 单张购买价格（分）。埋点统一用分，避免元/分混用 */
    priceCents?: number;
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