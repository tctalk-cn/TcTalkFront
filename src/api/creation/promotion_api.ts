import http from "@/utils/http.ts";

/**
 * 统一收敛响应体。
 *
 * 后端 CommonResult 的 code 序列化后是字符串（`"code":"200"`），而页面里普遍按
 * `res.code === 200` 判断，直接用会全部落空——推广套餐、可选作品、推广记录、
 * 在投快照都拿不到数据，表现为「页面空白但不报错」。这里一次性转成数字，
 * 调用方不必再各自写 Number()，也避免有人漏写。
 */
function normalize<T>(body: any) {
    return {
        code: Number(body?.code),
        message: (body?.message ?? '') as string,
        data: body?.data as T,
    };
}

/** 推广套餐 */
export interface PromotionPlan {
    id: string;
    name: string;
    emoji: string;
    color: string;
    color2?: string;
    /** 推广天数 */
    days: number;
    /** 预计曝光 */
    exposure: string;
    /** 价格（元） */
    price: number;
    originalPrice?: number;
    description?: string;
    tag?: string;
    recommended?: boolean;
    sortOrder?: number;
}

/** 可推广的作品（来自当前会员自己的专辑） */
export interface PromotionWork {
    id: string;
    title: string;
    cover: string;
    emoji: string;
    plays: string;
}

/** 推广记录 */
export interface PromotionRecord {
    id: string;
    albumId: string;
    albumName: string;
    planId: string;
    planName: string;
    price: number;
    days?: number;
    /** 投放权重快照（0~100），决定精排上浮幅度 */
    weight?: number;
    /** 目标曝光量；0 表示只按天数到期 */
    targetExposure?: number;
    /** 已消耗曝光量 */
    usedExposure?: number;
    startTime?: string;
    endTime?: string;
    /** 结束原因：expired-到期，exposure_reached-曝光达标 */
    stopReason?: string;
    createTime: string;
    status: 'running' | 'done';
}

/** 在投专辑（albumId -> 投放权重） */
export interface ActivePromotion {
    albumId: string;
    promotionWeight: number;
}

/** 推广效果：漏斗指标 + 基线增量（与后端 PromotionEffectResp 对齐） */
export interface PromotionEffectResp {
    recordId: number;
    albumId: number;
    albumName: string;
    planName: string;
    /** running-投放中，done-已结束 */
    status: string;
    startTime: string;
    endTime: string;
    targetExposure: number;
    usedExposure: number;
    /** 引流播放次数 */
    playCount: number;
    /** 完播次数 */
    finishPlayCount: number;
    /** 累计触达（按日去重口径） */
    uniqueUsers: number;
    /** 完播率（%，保留 1 位） */
    finishRate: string;
    /** 新增订阅 */
    incSubscription: number;
    /** 新增粉丝 */
    incFans: number;
    /** 订阅转化率（%，新增订阅 / 累计触达） */
    subscribeRate: string;
    /** 投放前等长窗口日均播放（基线） */
    baselinePlay: number;
    /** 投放前等长窗口日均新增订阅（基线） */
    baselineSubscription: number;
    /** 推广增量播放 */
    playDelta: number;
    /** 推广增量订阅 */
    subscriptionDelta: number;
}

/** 获取推广套餐列表 */
export async function useListPromotionPlans() {
    return normalize<PromotionPlan[]>(await http.get('/creation_api/promotion/plans'));
}

/** 获取我的专辑（可作为推广作品） */
export async function useListMyPromotionAlbums() {
    return normalize<Array<{
        id: string;
        name: string;
        coverUrl: string;
        viewsCount: number;
    }>>(await http.get('/creation_api/promotion/albums'));
}

/** 获取我的推广记录 */
export async function useListPromotionRecords() {
    return normalize<PromotionRecord[]>(await http.get('/creation_api/promotion/records'));
}

/** 提交推广下单 */
export async function useCreatePromotionOrder(albumId: string, planId: string) {
    return normalize<string>(await http.post('/creation_api/promotion/order', {albumId, planId}));
}

/** 当前在投的专辑（用于「推广中」角标，也用于召回侧精排加权） */
export async function useListActivePromotions() {
    return normalize<ActivePromotion[]>(await http.get('/creation_api/promotion/active'));
}

/**
 * 曝光上报：卡片进入视口时批量上报。
 * 后端只对「在投推广」的专辑计数，非推广专辑直接忽略，所以前端不需要先判断谁在投放。
 */
export async function useReportPromotionExposure(traceId: string, albumIds: string[]) {
    return normalize<number>(await http.post('/creation_api/promotion/exposure', {traceId, albumIds}));
}

/** 某专辑最新一条推广记录的效果（引流播放/触达/完播/订阅 + 基线增量）；无记录返回 data=null */
export async function usePromotionEffect(albumId: string) {
    return normalize<PromotionEffectResp>(await http.get('/creation_api/promotion/effect', {albumId}));
}

