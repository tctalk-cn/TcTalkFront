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
}