import http from "@/utils/http.ts";

export interface PlaybackBehaviorPayload {
  event: string;
  albumId: string;
  creatorMemberId?: string;
  mediaId?: string;
  positionMs?: number;
  durationMs?: number;
  traceId?: string;
  experimentId?: string;
  bucket?: number;
  scene?: string;
  position?: number;
  keyword?: string;
  /**
   * 付费推广投放记录 ID。只有被付费投放的专辑才带，非推广内容为 undefined。
   * 不带这个字段，后端就算不出「这次投放带来多少点击/多少付费」，推广也没法结算。
   */
  promoId?: string | number;
  /**
   * 付费钩子类型：FREE_FIRST_N / TRIAL_SECONDS / VIP / NONE。
   * 由后端下发（召回响应或收费鉴权接口），前端不要自行推导，否则两端口径会分叉。
   */
  hookType?: string;
  /** 专辑价格（分）。账务侧全部以分为单位，混用元/分会把 RPM 算错一个量级 */
  priceCents?: number;
  /** 支付金额（分），仅支付成功类事件有值 */
  payAmount?: number;
}

/** 听书行为上报：失败不影响播放主流程 */
export async function reportMemberBehavior(payload: PlaybackBehaviorPayload) {
  return await http.post<{code: number; message: string; data: boolean}>(
      "/member_api/member/behavior/report",
      payload,
      // 旁路埋点：401 不跳登录页，否则播放中会反复弹登录
      {skipAuthRedirect: true} as any,
  );
}

/** 曝光事件批量上报，降低列表页请求压力。 */
export async function reportMemberBehaviorBatch(payloads: PlaybackBehaviorPayload[]) {
  return await http.post<{code: number; message: string; data: boolean}>(
      "/member_api/member/behavior/reportBatch",
      payloads,
      {skipAuthRedirect: true} as any,
  );
}
