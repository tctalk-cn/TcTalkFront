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
