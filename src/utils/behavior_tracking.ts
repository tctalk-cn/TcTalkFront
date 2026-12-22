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

/** 元素进入视口一次后上报曝光，并返回清理函数。 */
export function observeExposure(
    element: HTMLElement,
    albumId: string,
    scene: string,
    position: number,
    keyword?: string,
    creatorMemberId?: string,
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
    });
  }, {threshold: 0.35});
  observer.observe(element);
  return () => {
    stopped = true;
    observer.disconnect();
  };
}
