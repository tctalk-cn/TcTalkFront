/**
 * 会员笔记（创作中心-笔记 Tab）
 */
export interface MemberNote {
    id: number;
    memberId: number;
    memberNickname?: string;
    title: string;
    content?: string;
    coverUrl?: string;
    /** 关联的媒体ID（边听边记） */
    mediaId?: number;
    mediaTitle?: string;
    /** 关联媒体类型，0-视频；1-音频 */
    mediaType?: number;
    albumId?: number;
    albumName?: string;
    /** 笔记对应媒体播放位置（毫秒） */
    noteTimeInMs: number;
    /** 标签，多个以逗号分隔 */
    tags?: string;
    praisedCount: number;
    commentCount: number;
    shareCount: number;
    /** 权限，0-公开；1-仅自己可见 */
    permissions: number;
    /** 状态：0-已删除，1-正常 */
    status: number;
    createTime: string;
    updateTime?: string;
}
