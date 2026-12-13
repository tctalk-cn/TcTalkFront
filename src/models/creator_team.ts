/**
 * 创作团队
 */
export interface CreatorTeam {
    id: number | string;
    teamName: string;
    ownerMemberId: number | string;
    avatarUrl?: string;
    intro?: string;
    createTime?: string;
    memberCount?: number;
}

/**
 * 团队成员/邀请。status: PENDING(邀请中) / ACCEPTED(已加入) / REJECTED(已拒绝)
 */
export interface CreatorTeamMember {
    id: number | string;
    teamId: number | string;
    memberId: number | string;
    role: string;      // OWNER / MEMBER
    status: string;    // PENDING / ACCEPTED / REJECTED
    invitedBy?: number | string;
    createTime?: string;
    updateTime?: string;
    teamName?: string;
    /** 团队简介 */
    teamIntro?: string;
    /** 邀请来源专辑 */
    albumId?: number | string;
    /** 发起邀请时的专辑名快照 */
    albumTitle?: string;
    /** 邀请备注 / 事由 */
    inviteRemark?: string;
}
