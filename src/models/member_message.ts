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
    /** 客服评价问卷（会话结束后推送，点击进入评价页；bizId=sessionId） */
    CS_EVAL: "CS_EVAL",
    /** 会员自动续费提醒（到期前 3 天推送，点击进入「我的订阅」可关闭自动续费；bizId=订阅ID） */
    VIP_RENEW: "VIP_RENEW",
    /** 招商入驻进度（初审通过 / 面谈试播 / 入驻成功 / 未通过，点击回到入驻页继续；bizId=入驻申请ID） */
    RECRUIT_AUDIT: "RECRUIT_AUDIT",
} as const;
