import http from "@/utils/http";
import type {
    LiveAsset,
    LiveChatMessage,
    LiveGift,
    LiveGiftRank,
    LiveGiftSendResult,
    LiveResp,
    LiveRoomSummary,
    LiveRoomMember,
    LiveRoomNotice,
    LiveMemberState,
    LiveSeat,
    LiveStatus,
    LiveToken,
    LiveMedia,
    LiveTask
} from "@/models/live";

const PREFIX = "/live_api/live";

/** 正在直播的房间列表 */
export async function fetchLiveRooms(): Promise<LiveRoomSummary[]> {
    const res = await http.get<LiveResp<LiveRoomSummary[]>>(`${PREFIX}/streams`);
    if (res.code !== 200) {
        throw new Error(res.message || "获取直播列表失败");
    }
    return res.data || [];
}

/** 开播：拿推流地址 */
export async function fetchPublishUrl(params: {
    room: string;
    identity: string;
    name?: string;
    ttlSeconds?: number;
}): Promise<LiveToken> {
    const res = await http.post<LiveResp<LiveToken>>(`${PREFIX}/publish-url`, params);
    if (res.code !== 200) {
        throw new Error(res.message || "开播失败");
    }
    return res.data;
}

/** 观众：拿只读播放地址 */
export async function fetchPlayUrl(params: {
    room: string;
    identity: string;
    name?: string;
}): Promise<LiveToken> {
    const res = await http.get<LiveResp<LiveToken>>(`${PREFIX}/play-url`, params);
    if (res.code !== 200) {
        throw new Error(res.message || "获取播放地址失败");
    }
    return res.data;
}

/** 停播 */
export async function stopLive(room: string): Promise<void> {
    const res = await http.post<LiveResp<{ room: string; stopped: boolean }>>(
        `${PREFIX}/stop?room=${encodeURIComponent(room)}`, {}
    );
    if (res.code !== 200) {
        throw new Error(res.message || "停播失败");
    }
}

/** 单房间状态 */
export async function fetchLiveStatus(room: string): Promise<LiveStatus> {
    const res = await http.get<LiveResp<LiveStatus>>(`${PREFIX}/status`, {room});
    if (res.code !== 200) {
        throw new Error(res.message || "获取直播状态失败");
    }
    return res.data;
}

/** 上传视频到直播存储，返回 fileId（服务端推流用） */
export async function uploadLiveVideo(file: File): Promise<LiveMedia> {
    const form = new FormData();
    form.append("file", file);
    const res = await http.upload<LiveResp<LiveMedia>>(`${PREFIX}/upload`, form);
    if (res.code !== 200) {
        throw new Error(res.message || "视频上传失败");
    }
    return res.data;
}

/** 服务端开播：ffmpeg 后台把视频推到 WHIP / HLS / RTMP，页面关掉也继续播 */
export async function startServerPublish(params: {
    room: string;
    identity: string;
    name?: string;
    fileId?: string;
    protocol?: 'webrtc' | 'hls' | 'rtmp';
    loop?: boolean;
}): Promise<LiveTask> {
    const res = await http.post<LiveResp<LiveTask>>(`${PREFIX}/server-publish`, params);
    if (res.code !== 200) {
        throw new Error(res.message || "服务端开播失败");
    }
    return res.data;
}

/**
 * HLS 播放列表地址。走 Vite / 网关的 /live_api 前缀，和页面同源，不会被 CORS 挡。
 */
export function hlsPlayUrl(room: string): string {
    return `/live_api/live/hls/${encodeURIComponent(room)}/index.m3u8`;
}

/** 服务端推流任务列表 */
export async function fetchLiveTasks(): Promise<LiveTask[]> {
    const res = await http.get<LiveResp<LiveTask[]>>(`${PREFIX}/tasks`);
    if (res.code !== 200) {
        throw new Error(res.message || "获取推流任务失败");
    }
    return res.data || [];
}

/** 媒体服务地址（tc-server），WHIP/WHEP 直连 */
export const MEDIA_BASE = "http://127.0.0.1:7880";

/* ------------------------------------------------------------ 美颜策略 */

export interface LiveBeautyPolicy {
    name?: string;
    enabled?: boolean;
    smooth?: number;
    whiten?: number;
    rosy?: number;
    bigEye?: number;
    thinFace?: number;
    filter?: string;
    background?: string;
    backgroundPreset?: string;
    sticker?: string;
    isDefault?: boolean;
    remark?: string;
}

/**
 * 管理端下发的默认美颜档位。失败不抛错：开播不该因为拉不到策略而中断，
 * 上层拿到 null 就用端上内置默认值。
 */
export async function fetchDefaultBeauty(): Promise<LiveBeautyPolicy | null> {
    try {
        const res = await http.get<LiveResp<LiveBeautyPolicy>>(`${PREFIX}/beauty/default`);
        if (res.code !== 200) {
            return null;
        }
        return res.data || null;
    } catch {
        return null;
    }
}

/* ------------------------------------------------------------ 特效模板 */

export interface LiveEffectTemplate {
    code: string;
    name: string;
    emoji?: string;
    type?: string;
    config?: Record<string, any>;
    sortNo?: number;
}

export interface LiveEffectTemplates {
    particles: LiveEffectTemplate[];
    stickers: LiveEffectTemplate[];
}

/**
 * 运营在管理端配的直播特效 / 贴纸模板。失败返回 null，上层用端上内置模板兜底。
 */
export async function fetchEffectTemplates(): Promise<LiveEffectTemplates | null> {
    try {
        const res = await http.get<LiveResp<LiveEffectTemplates>>(`${PREFIX}/effects/templates`);
        if (res.code !== 200 || !res.data) {
            return null;
        }
        const particles = res.data.particles || [];
        const stickers = res.data.stickers || [];
        if (!particles.length && !stickers.length) {
            return null;
        }
        return {particles, stickers};
    } catch {
        return null;
    }
}

/* ------------------------------------------------------------ 互动数据 */

/** 拉取公屏消息：afterId=0 取最近 N 条，>0 取增量 */
export async function fetchLiveMessages(room: string, afterId = 0, limit = 50): Promise<LiveChatMessage[]> {
    const res = await http.get<LiveResp<LiveChatMessage[]>>(`${PREFIX}/messages`, {room, afterId, limit});
    if (res.code !== 200) {
        throw new Error(res.message || "获取公屏消息失败");
    }
    return res.data || [];
}

/** 发送公屏消息（chat / join / system），replyId 用于引用回复 */
export async function postLiveMessage(params: {
    room: string;
    memberId: string;
    name?: string;
    type?: "chat" | "join" | "system";
    content?: string;
    level?: number;
    replyId?: number;
}): Promise<LiveChatMessage> {
    const res = await http.post<LiveResp<LiveChatMessage>>(`${PREFIX}/messages`, params);
    if (res.code !== 200) {
        throw new Error(res.message || "发送消息失败");
    }
    return res.data;
}

/** 清空房间公屏（重新开播/清屏时用） */
export async function clearLiveMessages(room: string): Promise<number> {
    const res = await http.delete<LiveResp<{ deleted: number }>>(
        `${PREFIX}/messages?room=${encodeURIComponent(room)}`, {}
    );
    if (res.code !== 200) {
        throw new Error(res.message || "清屏失败");
    }
    return res.data?.deleted || 0;
}

/** 礼物目录 */
export async function fetchLiveGifts(): Promise<LiveGift[]> {
    const res = await http.get<LiveResp<LiveGift[]>>(`${PREFIX}/gifts`);
    if (res.code !== 200) {
        throw new Error(res.message || "获取礼物失败");
    }
    return res.data || [];
}

/** 房间贡献榜 */
export async function fetchGiftRank(room: string, limit = 3): Promise<LiveGiftRank[]> {
    const res = await http.get<LiveResp<LiveGiftRank[]>>(`${PREFIX}/gifts/rank`, {room, limit});
    if (res.code !== 200) {
        throw new Error(res.message || "获取贡献榜失败");
    }
    return res.data || [];
}

/** 钻石余额，首次访问由服务端开户 */
export async function fetchLiveAsset(memberId: string): Promise<LiveAsset> {
    const res = await http.get<LiveResp<LiveAsset>>(`${PREFIX}/asset`, {memberId});
    if (res.code !== 200) {
        throw new Error(res.message || "获取钻石余额失败");
    }
    return res.data;
}

/** 送礼：扣钻 + 落记录 + 写公屏 */
export async function sendLiveGift(params: {
    room: string;
    memberId: string;
    name?: string;
    giftCode: string;
    count: number;
    hostName?: string;
    level?: number;
}): Promise<LiveGiftSendResult> {
    const res = await http.post<LiveResp<LiveGiftSendResult>>(`${PREFIX}/gifts/send`, params);
    if (res.code !== 200) {
        throw new Error(res.message || "送礼失败");
    }
    return res.data;
}

/** 麦位列表 */
export async function fetchLiveSeats(room: string): Promise<LiveSeat[]> {
    const res = await http.get<LiveResp<LiveSeat[]>>(`${PREFIX}/cohost/seats`, {room});
    if (res.code !== 200) {
        throw new Error(res.message || "获取麦位失败");
    }
    return res.data || [];
}

/** 申请连麦 */
export async function applyLiveCohost(params: { room: string; memberId: string; name?: string }): Promise<LiveSeat> {
    const res = await http.post<LiveResp<LiveSeat>>(`${PREFIX}/cohost/apply`, params);
    if (res.code !== 200) {
        throw new Error(res.message || "连麦申请失败");
    }
    return res.data;
}

/** 正式上麦 */
export async function joinLiveCohost(params: { room: string; memberId: string; name?: string }): Promise<LiveSeat> {
    const res = await http.post<LiveResp<LiveSeat>>(`${PREFIX}/cohost/join`, params);
    if (res.code !== 200) {
        throw new Error(res.message || "上麦失败");
    }
    return res.data;
}

/** 取消申请 / 下麦 */
export async function leaveLiveCohost(params: { room: string; memberId: string; name?: string }): Promise<void> {
    const res = await http.post<LiveResp<{ left: boolean }>>(`${PREFIX}/cohost/leave`, params);
    if (res.code !== 200) {
        throw new Error(res.message || "下麦失败");
    }
}

/** 更新静音 / 摄像头 */
export async function updateCohostState(params: {
    room: string;
    memberId: string;
    name?: string;
    muted?: boolean;
    cameraOn?: boolean;
}): Promise<LiveSeat> {
    const res = await http.post<LiveResp<LiveSeat>>(`${PREFIX}/cohost/state`, params);
    if (res.code !== 200) {
        throw new Error(res.message || "更新连麦状态失败");
    }
    return res.data;
}

/* ------------------------------------------------------------ 直播间管理 */

/** 进房建档；host=true 用于主播本人认领房间 */
export async function enterLiveRoom(params: {
    room: string;
    memberId: string;
    name?: string;
    host?: boolean;
}): Promise<LiveRoomMember> {
    const query = `room=${encodeURIComponent(params.room)}&memberId=${encodeURIComponent(params.memberId)}`
        + `&name=${encodeURIComponent(params.name || "")}&host=${params.host ? "true" : "false"}`;
    const res = await http.post<LiveResp<LiveRoomMember>>(`${PREFIX}/enter?${query}`, {});
    if (res.code !== 200) {
        throw new Error(res.message || "进入直播间失败");
    }
    return res.data;
}

/** 自己的状态：是否被禁言 / 被踢 / 被拉黑 + 公告 */
export async function fetchLiveMemberState(room: string, memberId: string): Promise<LiveMemberState> {
    const res = await http.get<LiveResp<LiveMemberState>>(`${PREFIX}/member/state`, {room, memberId});
    if (res.code !== 200) {
        throw new Error(res.message || "获取直播间状态失败");
    }
    return res.data;
}

/** 被踢后重新进房：清掉踢出标记（拉黑的清不掉） */
export async function reviveLiveMember(room: string, memberId: string): Promise<LiveMemberState> {
    const res = await http.post<LiveResp<LiveMemberState>>(
        `${PREFIX}/member/revive?room=${encodeURIComponent(room)}&memberId=${encodeURIComponent(memberId)}`, {}
    );
    if (res.code !== 200) {
        throw new Error(res.message || "重新进入直播间失败");
    }
    return res.data;
}

/** 成员列表（主播） */
export async function fetchLiveMembers(room: string, operatorId: string): Promise<LiveRoomMember[]> {
    const res = await http.get<LiveResp<LiveRoomMember[]>>(`${PREFIX}/admin/members`, {room, operatorId});
    if (res.code !== 200) {
        throw new Error(res.message || "获取成员列表失败");
    }
    return res.data || [];
}

/** 禁言，minutes=0 表示本场永久 */
export async function muteLiveMember(params: {
    room: string;
    operatorId: string;
    targetId: string;
    targetName?: string;
    minutes: number;
    reason?: string;
}): Promise<LiveRoomMember> {
    const res = await http.post<LiveResp<LiveRoomMember>>(`${PREFIX}/admin/mute`, params);
    if (res.code !== 200) {
        throw new Error(res.message || "禁言失败");
    }
    return res.data;
}

/** 解除禁言 */
export async function unmuteLiveMember(params: {
    room: string;
    operatorId: string;
    targetId: string;
}): Promise<LiveRoomMember> {
    const res = await http.post<LiveResp<LiveRoomMember>>(`${PREFIX}/admin/unmute`, params);
    if (res.code !== 200) {
        throw new Error(res.message || "解除禁言失败");
    }
    return res.data;
}

/** 踢出直播间；ban=true 顺手拉黑 */
export async function kickLiveMember(params: {
    room: string;
    operatorId: string;
    targetId: string;
    ban?: boolean;
}): Promise<void> {
    const res = await http.post<LiveResp<{ targetId: string; banned: boolean }>>(
        `${PREFIX}/admin/kick?ban=${params.ban ? "true" : "false"}`, params
    );
    if (res.code !== 200) {
        throw new Error(res.message || "踢出失败");
    }
}

/** 设置 / 清空公告，content 为空即清空 */
export async function setLiveNotice(params: {
    room: string;
    operatorId: string;
    content: string;
}): Promise<LiveRoomNotice | null> {
    const res = await http.post<LiveResp<LiveRoomNotice | null>>(`${PREFIX}/admin/notice`, params);
    if (res.code !== 200) {
        throw new Error(res.message || "设置公告失败");
    }
    return res.data;
}

/** 拉取公告 */
export async function fetchLiveNotice(room: string): Promise<LiveRoomNotice | null> {
    const res = await http.get<LiveResp<LiveRoomNotice | null>>(`${PREFIX}/notice`, {room});
    if (res.code !== 200) {
        throw new Error(res.message || "获取公告失败");
    }
    return res.data;
}