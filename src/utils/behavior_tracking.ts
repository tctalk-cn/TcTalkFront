import {reportMemberBehavior, reportMemberBehaviorBatch, type PlaybackBehaviorPayload} from "@/api/member/behavior_api.ts";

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
  if (exposureQueue.length >= 20) {
    void flushExposure();
  } else if (!flushTimer) {
    flushTimer = setTimeout(() => void flushExposure(), 500);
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
