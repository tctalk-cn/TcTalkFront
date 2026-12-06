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
}