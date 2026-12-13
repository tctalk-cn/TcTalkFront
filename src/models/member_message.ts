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
} as const;
