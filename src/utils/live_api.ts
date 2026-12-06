import http from "@/utils/http";
import type {
    LiveAsset,
    LiveChatMessage,
    LiveGift,
    LiveGiftRank,
    LiveGiftSendResult,
    LiveResp,
    LiveRoomSummary,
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

/* ------------------------------------------------------------ 互动数据 */

/** 拉取公屏消息：afterId=0 取最近 N 条，>0 取增量 */
export async function fetchLiveMessages(room: string, afterId = 0, limit = 50): Promise<LiveChatMessage[]> {
    const res = await http.get<LiveResp<LiveChatMessage[]>>(`${PREFIX}/messages`, {room, afterId, limit});
    if (res.code !== 200) {
        throw new Error(res.message || "获取公屏消息失败");
    }
    return res.data || [];
}

/** 发送公屏消息（chat / join / system） */
export async function postLiveMessage(params: {
    room: string;
    memberId: string;
    name?: string;
    type?: "chat" | "join" | "system";
    content?: string;
    level?: number;
}): Promise<LiveChatMessage> {
    const res = await http.post<LiveResp<LiveChatMessage>>(`${PREFIX}/messages`, params);
    if (res.code !== 200) {
        throw new Error(res.message || "发送消息失败");
    }
    return res.data;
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