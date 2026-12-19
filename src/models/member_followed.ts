/** 关注关系（我关注的会员） */
export interface MemberFollowed {
    id: number;
    /** 发起关注的会员ID */
    memberId: number;
    /** 被关注的会员ID */
    followedMemberId: number;
    /** 被关注会员昵称 */
    followedMemberNickname: string;
    /** 被关注会员头像 */
    followedMemberAvatarUrl: string;
    remarks?: string;
    groupName?: string;
    /** 关注时间 */
    createTime?: string;
}

/** 粉丝（关注我的会员） */
export interface MemberFans {
    memberId: number;
    nickname: string;
    avatarUrl: string;
    /** 关注我的时间 */
    followTime?: string;
    /** 我是否已经关注了 TA（用于把按钮显示成"已关注"） */
    followed?: boolean;
}