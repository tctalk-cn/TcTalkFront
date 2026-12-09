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
    /** 推流协议：webrtc / hls / rtmp */
    protocol?: 'webrtc' | 'hls' | 'rtmp';
    /** HLS 播放列表地址（相对 talk-live） */
    hlsUrl?: string | null;
}

export interface LiveStatus {
    room: string;
    live: boolean;
    publishers: number;
    viewers: number;
    protocol?: 'webrtc' | 'hls' | 'rtmp';
    hlsUrl?: string | null;
    rtmpUrl?: string | null;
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

/** 上传到服务端的视频 */
export interface LiveMedia {
    fileId: string;
    fileName: string;
    size: number;
}

/** 服务端推流任务（ffmpeg 后台推 WHIP） */
export interface LiveTask {
    room: string;
    identity?: string;
    name?: string;
    fileId?: string;
    fileName?: string;
    command?: string;
    pid?: number;
    startedAt?: string;
    stoppedAt?: string;
    status: 'STARTING' | 'RUNNING' | 'WAITING' | 'STOPPED' | 'FINISHED' | 'FAILED' | 'STALLED';
    exitCode?: number;
    alive?: boolean;
    attempt?: number;
    durationSeconds?: number;
    protocol?: 'webrtc' | 'hls' | 'rtmp';
    hlsUrl?: string;
    rtmpUrl?: string | null;
}

/** 统一返回体 */
export interface LiveResp<T> {
    code: number;
    message: string;
    data: T;
}

/** 礼物（服务端目录） */
export interface LiveGift {
    code: string;
    name: string;
    emoji: string;
    price: number;
    color: string;
    rare: boolean;
    sortNo?: number;
}

/** 直播公屏消息 */
export interface LiveChatMessage {
    id: number;
    room: string;
    type: 'chat' | 'join' | 'gift' | 'host' | 'system';
    memberId?: string | null;
    name?: string | null;
    level?: number;
    content?: string | null;
    giftCode?: string | null;
    giftEmoji?: string | null;
    giftCount?: number | null;
    /** 被回复的消息 ID */
    replyId?: number | null;
    /** 被回复人昵称 */
    replyName?: string | null;
    /** 被回复内容摘要（≤120 字） */
    replyContent?: string | null;
    createTime?: string;
}

/** 直播间成员状态 */
export interface LiveRoomMember {
    id: number;
    room: string;
    memberId: string;
    name?: string | null;
    /** 0 观众 / 1 主播 */
    role: number;
    /** 禁言到期时间，null 表示未禁言 */
    mutedUntil?: string | null;
    kicked: number;
    banned: number;
    muteReason?: string | null;
    joinTime?: string;
    activeTime?: string;
    /** 剩余禁言秒数 */
    mutedSeconds?: number;
}

/** 直播间公告 */
export interface LiveRoomNotice {
    room: string;
    content: string;
    operatorId?: string;
    updateTime?: string;
}

/** 自己在直播间里的状态（前端轮询用） */
export interface LiveMemberState {
    room: string;
    memberId: string;
    member?: LiveRoomMember | null;
    muted: boolean;
    kicked: boolean;
    banned: boolean;
    host: boolean;
    notice?: LiveRoomNotice | null;
}

/** 钻石余额 */
export interface LiveAsset {
    memberId: string;
    diamond: number;
    updateTime?: string;
}

/** 送礼记录 */
export interface LiveGiftRecord {
    id: number;
    room: string;
    giftCode: string;
    giftName: string;
    unitPrice: number;
    giftCount: number;
    totalPrice: number;
    senderId: string;
    senderName?: string;
    createTime?: string;
}

/** 送礼结果 */
export interface LiveGiftSendResult {
    diamond: number;
    record: LiveGiftRecord;
    message: LiveChatMessage;
}

/** 贡献榜条目 */
export interface LiveGiftRank {
    senderId: string;
    senderName?: string;
    score: number;
}

/** 连麦麦位 */
export interface LiveSeat {
    id: number;
    room: string;
    seatNo: number;
    memberId?: string | null;
    name?: string | null;
    /** 0 空闲 / 1 排队中 / 2 已上麦 */
    status: number;
    muted: number;
    cameraOn: number;
    applyTime?: string;
    joinTime?: string;
}