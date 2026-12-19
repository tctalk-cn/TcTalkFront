/**
 * 站内消息
 */
export interface MemberMessage {
    id: number | string;
    memberId: number | string;
    type: string;
    title: string;
    content?: string;
    bizId?: string;
    extJson?: string;
    readStatus: number;
    createTime: string;
    readTime?: string;
}

/** 消息类型（与后端 com.tc.talkcommon.constants.MemberMessageType 对齐） */
export const MESSAGE_TYPE = {
    SYSTEM: "SYSTEM",
    TEAM_INVITE: "TEAM_INVITE",
    /** 内容审核结果（专辑/作品审核通过或被驳回） */
    CONTENT_AUDIT: "CONTENT_AUDIT",
} as const;
