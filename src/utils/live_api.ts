import http from "@/utils/http";
import type {LiveResp, LiveRoomSummary, LiveStatus, LiveToken} from "@/models/live";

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

/** 媒体服务地址（tc-server），WHIP/WHEP 直连 */
export const MEDIA_BASE = "http://127.0.0.1:7880";