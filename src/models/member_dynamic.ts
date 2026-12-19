/**
 * 会员动态（创作中心-动态 Tab）
 */
export interface MemberDynamic {
    id: number;
    memberId: number;
    memberNickname?: string;
    memberAvatarUrl?: string;
    /** 动态文本内容 */
    content: string;
    /** 图片地址，多个以逗号分隔 */
    imageUrls?: string;
    /** 关联的媒体ID（声音/视频） */
    mediaId?: number;
    /** 关联媒体类型，0-视频；1-音频 */
    mediaType?: number;
    mediaTitle?: string;
    mediaCoverUrl?: string;
    albumId?: number;
    albumName?: string;
    location?: string;
    praisedCount: number;
    commentCount: number;
    shareCount: number;
    /** 权限，0-公开；1-仅自己可见；2-仅好友可见 */
    permissions: number;
    /** 状态：0-已删除，1-正常 */
    status: number;
    createTime: string;
    updateTime?: string;
    /** 当前登录用户是否已点赞（后端列表 LEFT JOIN 点赞表带出） */
    praised?: boolean;
}

/**
 * 会员动态评论
 */
export interface MemberDynamicComment {
    id: number;
    dynamicId: number;
    memberId: number;
    memberNickname?: string;
    memberAvatarUrl?: string;
    /** 评论内容 */
    content: string;
    /** 父评论ID，0 表示一级评论 */
    parentId: number;
    /** 被回复会员ID，一级评论为空 */
    replyMemberId?: number;
    /** 被回复人昵称 */
    replyNickname?: string;
    status?: number;
    createTime: string;
    /** 一级评论下的回复列表 */
    replies?: MemberDynamicComment[];
}
