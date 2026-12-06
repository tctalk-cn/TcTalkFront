/**
 * 媒体收藏（创作中心-收藏 Tab）
 */
export interface MediaFavorite {
    /** 收藏记录ID */
    id: number;
    mediaId: number;
    title?: string;
    description?: string;
    coverUrl?: string;
    playUrl?: string;
    /** 媒体类型，0-视频；1-音频；2-ppt；3-文本 */
    mediaType?: number;
    /** 时长（毫秒） */
    durationInMs?: number;
    playCount?: number;
    praisedCount?: number;
    commentCount?: number;
    albumId?: number;
    albumName?: string;
    creatorMemberId?: number;
    creatorNickname?: string;
    visitorMemberId?: number;
    /** 收藏时间 */
    createTime: string;
}
