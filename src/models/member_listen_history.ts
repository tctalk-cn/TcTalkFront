export interface MemberListenHistory {
    id: string;
    /**
     * 会员ID
     */
    memberId: string;
    /**
     * 专辑ID
     */
    albumId: string;
    /**
     * 收听的媒体ID
     */
    mediaId: string;
    /**
     * 作品作者会员ID快照。
     * 注意与 memberId 区分：memberId 是收听人自己，作者ID只在这里（缺了详情页只能靠后端按作品ID兜底）。
     */
    creatorMemberId?: string;
    /**
     * 媒体类型快照：0=视频，非0=音频（与稍后再看同口径）。
     * 「继续收听 / 收听历史」据此决定进作品详情还是声音详情，否则音频会被当视频打开。
     */
    mediaType?: number;
    /**
     * 收听的媒体名称
     */
    mediaTitle: string;
    /**
     * 收听的媒体URL
     */
    mediaCoverUrl: string;
    /**
     * 收听到的位置
     */
    mediaListenTo: number;

    /**
     * 媒体总时长
     */
    mediaTotalDuration: number;

    /**
     * 创建时间
     */
    createTime: string;

    /**
     * 更新时间
     */
    updateTime: string;
}

// 收听历史的创建对象
export class MemberListenHistoryCreator {
    /**
     * 专辑ID
     */
    albumId: string;
    /**
     * 收听的媒体ID
     */
    mediaId: string;
    /**
     * 作品作者会员ID：不传的话历史行没有作者快照，从历史进详情页只能靠后端兜底查
     */
    creatorMemberId?: string;
    /**
     * 媒体类型：0=视频，非0=音频；不传的话历史行没有类型快照，列表只能按视频兜底
     */
    mediaType?: number;
    /**
     * 收听的媒体名称
     */
    mediaTitle: string;
    /**
     * 收听的媒体URL
     */
    mediaCoverUrl: string;
    /**
     * 收听到的位置
     */
    mediaListenTo: number;

    /**
     * 媒体总时长
     */
    mediaTotalDuration: number;
}

// 更新历史的创建对象
export class MemberListenHistoryUpdate {
    /**
     * 收听的媒体ID
     */
    mediaId: string;
    /**
     * 收听到的位置
     */
    mediaListenTo: number;
}