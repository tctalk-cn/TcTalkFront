import {reportMemberBehavior, reportMemberBehaviorBatch, type PlaybackBehaviorPayload} from "@/api/member/behavior_api.ts";
import {useReportPromotionExposure} from "@/api/creation/promotion_api.ts";

export interface BehaviorAttribution {
  traceId?: string;
  experimentId?: string;
  bucket?: number;
  scene?: string;
  keyword?: string;
}

let attribution: BehaviorAttribution = {};
let exposureQueue: PlaybackBehaviorPayload[] = [];
let flushTimer: ReturnType<typeof setTimeout> | null = null;

export function createTraceId() {
  return globalThis.crypto?.randomUUID?.() || `${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

/** 保存当前推荐/搜索请求的归因上下文，供曝光、点击和播放事件复用。 */
export function setBehaviorAttribution(context: BehaviorAttribution) {
  attribution = {...context};
}

export function getBehaviorAttribution(): BehaviorAttribution {
  return {...attribution};
}

function enrich(payload: PlaybackBehaviorPayload): PlaybackBehaviorPayload {
  return {
    ...attribution,
    ...payload,
    traceId: payload.traceId || attribution.traceId || createTraceId(),
    experimentId: payload.experimentId ?? attribution.experimentId,
    bucket: payload.bucket ?? attribution.bucket,
    scene: payload.scene || attribution.scene,
    keyword: payload.keyword ?? attribution.keyword,
  };
}

async function flushExposure() {
  flushTimer = null;
  if (!exposureQueue.length) return;
  const batch = exposureQueue;
  exposureQueue = [];
  try {
    await reportMemberBehaviorBatch(batch);
  } catch {
    // 埋点是旁路，失败时直接丢弃，不能影响页面交互。
  }
}

/** 卡片曝光：按 500ms 窗口批量上报。 */
export function trackExposure(payload: PlaybackBehaviorPayload) {
  exposureQueue.push(enrich(payload));
  // 曝光同时作为推广结算依据：付费投放按「有效曝光」扣量，埋点这一处是唯一入口，
  // 所以在这里顺手报给推广接口，避免每个列表页各写一遍漏报。
  trackPromotionExposure(String(payload.albumId || ""), payload.traceId);
  if (exposureQueue.length >= 20) {
    void flushExposure();
  } else if (!flushTimer) {
    flushTimer = setTimeout(() => void flushExposure(), 500);
  }
}

// ---------- 推广曝光结算 ----------

/** 按 traceId 聚合待上报的专辑，一次渲染一个请求，避免每张卡片一次 HTTP */
let promotionQueue = new Map<string, Set<string>>();
let promotionTimer: ReturnType<typeof setTimeout> | null = null;

/** 前端侧去重：同一渲染内同一专辑只排一次，减少无意义请求 */
const promotionSeen = new Set<string>();

async function flushPromotionExposure() {
  promotionTimer = null;
  if (!promotionQueue.size) return;
  const batch = promotionQueue;
  promotionQueue = new Map();
  for (const [traceId, albumIds] of batch) {
    try {
      await useReportPromotionExposure(traceId, Array.from(albumIds));
    } catch {
      // 结算接口是旁路：失败只是这次曝光不计费，绝不能影响浏览
    }
  }
}

/**
 * 上报一次推广曝光。
 *
 * @param albumId 专辑 ID
 * @param traceId 本次渲染的链路 ID；后端据此做幂等，缺省时用当前归因上下文补
 */
export function trackPromotionExposure(albumId: string, traceId?: string) {
  if (!albumId) return;
  const id = traceId || attribution.traceId || createTraceId();
  const key = `${id}:${albumId}`;
  if (promotionSeen.has(key)) return;
  promotionSeen.add(key);
  const group = promotionQueue.get(id);
  if (group) {
    group.add(albumId);
  } else {
    promotionQueue.set(id, new Set([albumId]));
  }
  if (!promotionTimer) {
    promotionTimer = setTimeout(() => void flushPromotionExposure(), 800);
  }
}


/** 卡片点击立即上报。 */
export function trackClick(payload: PlaybackBehaviorPayload) {
  void reportMemberBehavior(enrich(payload)).catch(() => undefined);
}

/**
 * 上报「不感兴趣」：显式强负反馈，召回侧按长窗口硬过滤。
 * 与播放中途跳过（MEMBER_PLAY_SKIP_EVENT）区分开——那个是隐式短窗口降权，这个是用户主动表态。
 * 埋点是旁路，失败只影响这次表态能否被记住，不能阻塞列表交互。
 */
export function trackDislike(payload: {
  albumId: string | number;
  creatorMemberId?: string | number;
  scene?: string;
  position?: number;
}) {
  const albumId = String(payload.albumId ?? "");
  if (!albumId) return;
  // 后端校验：非曝光/点击事件必须带 creatorMemberId，缺了会被判「行为参数不完整」直接丢弃
  if (!payload.creatorMemberId) {
    console.warn("trackDislike 缺少 creatorMemberId，后端会拒收这条负反馈", albumId);
    return;
  }
  void reportMemberBehavior(enrich({
    event: "MEMBER_DISLIKE_EVENT",
    albumId,
    creatorMemberId: String(payload.creatorMemberId),
    scene: payload.scene,
    position: payload.position,
  })).catch(() => undefined);
}

/**
 * 付费墙曝光上报。
 *
 * <p>为什么单独一个函数：付费墙 PV 是商业指标的分母——「每千次付费墙曝光带来多少元」
 * 才是能指导排版/钩子策略的数；只有点击没有付费墙曝光，算出来的是「点击后转化率」，
 * 会系统性高估免费爆款的价值。</p>
 *
 * <p>去重口径：同一次页面停留内同专辑只报一次（sessionStorage + albumId），
 * 避免用户反复开关弹层把 payWallPv 刷成假的。</p>
 */
export function trackPayWall(payload: {
  albumId: string | number;
  creatorMemberId?: string | number;
  promoId?: string | number;
  hookType?: string;
  priceCents?: number;
  scene?: string;
  position?: number;
  keyword?: string;
}) {
  const albumId = String(payload.albumId ?? "");
  if (!albumId) return;
  const dedupeKey = `paywall_reported_${albumId}`;
  try {
    if (sessionStorage.getItem(dedupeKey)) return;
    sessionStorage.setItem(dedupeKey, "1");
  } catch {
    // 隐私模式下 sessionStorage 不可用：宁愿多报一条，也不要漏掉整个分母
  }
  // 后端校验：非曝光/点击类事件必须带 creatorMemberId，缺了会被判「行为参数不完整」丢弃
  if (!payload.creatorMemberId) return;
  void reportMemberBehavior(enrich({
    event: "MEMBER_PAY_WALL_EVENT",
    albumId,
    creatorMemberId: String(payload.creatorMemberId),
    promoId: payload.promoId,
    hookType: payload.hookType,
    priceCents: payload.priceCents,
    scene: payload.scene || "album_detail",
    position: payload.position,
    keyword: payload.keyword,
  })).catch(() => undefined);
}

/** 元素进入视口一次后上报曝光，并返回清理函数。 */export function observeExposure(
    element: HTMLElement,
    albumId: string,
    scene: string,
    position: number,
    keyword?: string,
    creatorMemberId?: string,
    /** 商业维度：推广投放 ID / 付费钩子 / 价格（分）。列表卡片逐条透传，不传就只是普通曝光 */
    commerce?: { promoId?: string | number; hookType?: string; priceCents?: number },
) {
  if (!albumId || typeof IntersectionObserver === "undefined") return () => undefined;
  let stopped = false;
  const observer = new IntersectionObserver((entries) => {
    if (!entries.some(entry => entry.isIntersecting) || stopped) return;
    stopped = true;
    observer.disconnect();
    trackExposure({
      event: "MEMBER_EXPOSURE_EVENT",
      albumId: String(albumId),
      creatorMemberId: creatorMemberId ? String(creatorMemberId) : undefined,
      scene,
      position,
      keyword,
      promoId: commerce?.promoId,
      hookType: commerce?.hookType,
      priceCents: commerce?.priceCents,
    });
  }, {threshold: 0.35});
  observer.observe(element);
  return () => {
    stopped = true;
    observer.disconnect();
  };
}
