import http from "@/utils/http.ts";

/**
 * 招商入驻申请状态口径（与后端 RecruitApplicationServiceImpl 常量一致）
 * 0 待审 / 10 初审通过 / 20 面谈试播 / 30 已入驻 / 40 已拒绝 / 50 黑名单 / 60 已撤回
 */
export const RECRUIT_STATUS = {
    pending: 0,
    firstPass: 10,
    interview: 20,
    signed: 30,
    rejected: 40,
    blacklist: 50,
    withdrawn: 60,
} as const;

/** 入驻申请（后端 RecruitApplication，C 端只用到其中一部分字段） */
export interface RecruitApplication {
    id?: number;
    memberId?: number;
    applicantName?: string;
    applicantType?: string;
    contactName?: string;
    phone?: string;
    wechat?: string;
    platforms?: string;
    fansCount?: number;
    worksCount?: number;
    contentTypeNames?: string;
    intro?: string;
    source?: string;
    applyChannel?: string;
    expectCommissionRate?: number;
    status?: number;
    /** 面谈/试播约定时间（yyyy-MM-dd HH:mm） */
    interviewTime?: string;
    /** 面谈形式：ONLINE 线上视频 / OFFLINE 线下来访 */
    interviewType?: string;
    /** 试播/代表作链接（可多行，一行一个） */
    sampleUrl?: string;
    /** 预约附件 JSON 字符串：[{type:video|image,name,url}] */
    attachments?: string;
    /** 预约备注 */
    interviewNote?: string;
    rejectReason?: string;
    partnerId?: number;
    createTime?: string;
    updateTime?: string;
}

/** 入驻操作轨迹（C 端时间轴） */
export interface RecruitApplicationLog {
    id?: number;
    applicationId?: number;
    action?: string;
    fromStatus?: number;
    toStatus?: number;
    remark?: string;
    createTime?: string;
}

/** 我的入驻权益（后端 CreatorPrivilegeVO） */
export interface CreatorPrivilege {
    partnerId?: number;
    partnerName?: string;
    partnerType?: string;
    partnerLevel?: string;
    contentTypeNames?: string;
    fansCount?: number;
    signStatus?: string;
    status?: number;
    commissionRuleId?: number;
    commissionRuleName?: string;
    /** 作者分成比例 % */
    authorRate?: number;
    /** 平台抽成比例 % */
    platformRate?: number;
    /** 保底金额（分） */
    guaranteedAmount?: number;
}

/**
 * 我的入驻申请（没提交过返回 null）
 */
export async function useMyRecruitApplication() {
    return await http.get<{
        code: number,
        message: string,
        data: RecruitApplication | null,
    }>("/recruit_api/recruit/apply/me");
}

/**
 * 提交入驻申请（幂等：已有流程中的申请时返回原申请ID）
 *
 * @param form 表单内容
 */
export async function useSubmitRecruitApplication(form: RecruitApplication) {
    return await http.post<{
        code: number,
        message: string,
        data: number,
    }>("/recruit_api/recruit/apply/submit", form);
}

/**
 * 修改入驻资料（仅待审 / 初审通过阶段允许）
 *
 * @param form 表单内容，必须带 id
 */
export async function useUpdateRecruitApplication(form: RecruitApplication) {
    return await http.post<{
        code: number,
        message: string,
        data: boolean,
    }>("/recruit_api/recruit/apply/update", form);
}

/**
 * 撤回入驻申请（撤回后可重新提交）
 *
 * @param id 申请ID
 */
export async function useWithdrawRecruitApplication(id: number) {
    return await http.post<{
        code: number,
        message: string,
        data: boolean,
    }>("/recruit_api/recruit/apply/withdraw?id=" + id);
}

/**
 * 预约 / 改约面谈试播（初审通过后自助提交，提交即进入面谈阶段）
 *
 * @param form id + interviewTime（yyyy-MM-dd HH:mm）+ interviewType / sampleUrl / interviewNote
 */
export async function useBookRecruitInterview(form: RecruitApplication) {
    return await http.post<{
        code: number,
        message: string,
        data: boolean,
    }>("/recruit_api/recruit/apply/interview", form);
}

/**
 * 我的申请进度轨迹
 *
 * @param id 申请ID
 */
export async function useRecruitApplicationLogs(id: number) {
    return await http.get<{
        code: number,
        message: string,
        data: RecruitApplicationLog[],
    }>("/recruit_api/recruit/apply/logs", {id});
}

/**
 * 我的入驻权益（未入驻返回 null）
 */
export async function useMyCreatorPrivilege() {
    return await http.get<{
        code: number,
        message: string,
        data: CreatorPrivilege | null,
    }>("/recruit_api/recruit/apply/myPartner");
}
