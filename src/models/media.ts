/**
 * 媒体数据
 */
export interface MediaData {
    id: string;
    coverUrl: string;
    playUrl: string;
    fullHlsUrl: string;
    height: number;
    width: number;
    title: string;
    durationInMs: number;
    description?: any;
    commentCount: number;
    shareCount: number;
    playCount: number;
    barrageCount: number;
    collectionCount: number;
    createTime: string;
    /**
     * 点赞数量
     */
    praisedCount: number;
    creatorUsername: string;
    creatorMemberId: string;
    creatorNickname: string;
    mediaType: number;
    /** 转码状态：3 表示失败，播放页据此提示 */
    transcodeStatus?: number;
    position: number;
    albumId: string;
    albumName: string;
    permissions: number;
    /** 播放鉴权结果：FULL 完整可播 / TRAIL 试听 / DENY 需付费，用于列表「锁 / 试听」角标 */
    payAuthType?: 'FULL' | 'TRAIL' | 'DENY' | string;
}