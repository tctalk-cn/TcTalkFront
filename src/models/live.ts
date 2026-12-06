/**
 * 直播相关类型，字段与 talk-live 的返回体一一对应。
 */

export interface LiveToken {
    token: string;
    room: string;
    identity: string;
    expiresAt?: string;
    /** 观众凭证为空 */
    publishUrl: string | null;
    playUrl: string;
}

export interface LiveRoomSummary {
    room: string;
    live: boolean;
    hostIdentity?: string;
    hostName?: string;
    publishers?: number;
    viewers?: number;
    startedAt?: string;
    packets?: number;
}

export interface LiveStatus {
    room: string;
    live: boolean;
    publishers: number;
    viewers: number;
    tracks: Array<{
        sid: string;
        kind: string;
        mimeType: string;
        publisher: string;
        subscribers: number;
        packets: number;
        bytes: number;
    }>;
}

/** 统一返回体 */
export interface LiveResp<T> {
    code: number;
    message: string;
    data: T;
}