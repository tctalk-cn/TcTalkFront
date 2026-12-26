import http from "@/utils/http.ts";
import {UmsMember} from "@/models/member.ts";
import {CommonPage} from "@/models/common_page.ts";
import {MemberFans, MemberFollowed} from "@/models/member_followed.ts";
import {MemberStatisticsInfo,MemberTransactionStatistics} from "@/models/member_statistics_info.ts";
import {MemberTag} from "@/models/member_tag.ts";
import {MemberVipCurrent} from "@/models/member_vip.ts";

export async function useMemberInfo() {
    return await http.get<{
        code: number,
        message: string,
        data: UmsMember,
    }>("/member_api/member/info");
}

/**
 * 当前会员状态（"我的会员"卡片数据源）。
 * memberId 由网关从 token 注入，前端无需传参；未登录时后端返回 vip=false。
 */
export async function useMemberVipCurrent() {
    return await http.get<{
        code: number,
        message: string,
        data: MemberVipCurrent | null,
    }>("/member_api/member/subscription/current");
}

/**
 * 当前全部生效中的会员订阅（VIP / SVIP / 儿童…可叠加，按到期时间倒序）。
 * 判断"某类型是否已开通"、展示"我买了哪些会员"必须用这份列表，
 * 单条接口 /current 只代表到期最晚的那一个身份。
 */
export async function useMemberVipList() {
    return await http.get<{
        code: number,
        message: string,
        data: MemberVipCurrent[] | null,
    }>("/member_api/member/subscription/list-current");
}

/** 首月优惠 / 免费试用资格 */
export interface MemberOfferEligibility {
    /** 是否付费首单（true 才能用首月价） */
    firstVipOrder: boolean;
    /** 是否用过免费试用 */
    trialUsed: boolean;
    /** 当前能否发起免费试用 */
    trialAvailable: boolean;
    /** 是否有生效中的会员 */
    hasActiveVip: boolean;
    /** 兜底首月价（元） */
    firstMonthPrice?: number | string | null;
    /** 兜底试用天数 */
    trialDays?: number | null;
    /** 承接种用的方案ID */
    trialPlanId?: number | string | null;
    /** 上次试用到期日 */
    trialEndTime?: string | null;
}

/**
 * 查询首月优惠/免费试用资格（会员页、收银台）。
 * 未登录时后端返回全 false，不报错，游客也能正常浏览套餐。
 */
export async function useOfferEligibility() {
    return await http.get<{
        code: number,
        message: string,
        data: MemberOfferEligibility | null,
    }>("/member_api/member/offer/eligibility");
}

/**
 * 开通免费试用（0 元、不绑卡、到期不自动扣费）。
 * 一人一次由服务端判重，重复调用返回 code!=200 且 message 带原因，前端直接 toast。
 */
export async function useStartTrial(planId?: number | string | null) {
    return await http.post<{
        code: number,
        message: string,
        data: {
            categoryCode?: string;
            days?: number;
            planId?: number | string;
            planName?: string;
            startTime?: string;
            endTime?: string;
            remainingDays?: number;
        } | null,
    }>("/member_api/member/offer/trial", null, {params: {planId}});
}


/**
 * 我的订阅（含已过期/已取消的历史记录），供「我的订阅」页。
 * 与 useMemberVipList 的区别：那份只返回生效中的，用户看不到"买过什么/哪天到期/哪条退款了"。
 */
export async function useMySubscriptions(limit = 50) {
    return await http.get<{
        code: number,
        message: string,
        data: MemberVipCurrent[] | null,
    }>("/member_api/member/subscription/my-list", {limit});
}

/**
 * 开启/关闭某条订阅的自动续费。
 * 关闭只影响下一周期是否扣款，当前已付周期的权益不受影响。
 */
export async function useSetAutoRenew(subscriptionId: number | string, enabled: boolean) {
    return await http.post<{
        code: number,
        message: string,
        data: boolean,
    }>("/member_api/member/subscription/auto-renew", null, {
        params: {subscriptionId, enabled},
    });
}

/**
 * 注销账号。
 * 后端会做二次闸门校验（仍有生效中的会员时拒绝），失败信息通过 message 返回，前端直接展示。
 */
export async function useCancelAccount(reason?: string) {
    return await http.post<{
        code: number,
        message: string,
        data: boolean,
    }>("/member_api/member/account/cancel", null, {
        params: {reason: reason || undefined, source: "H5"},
    });
}

export async function useMemberStatisticsInfo() {    return await http.get<{
        code: number,
        message: string,
        data: MemberStatisticsInfo,
    }>("/member_api/member/getMemberStatistics");
}

export async function useQueryTransactionStatistics() {
    return await http.get<{
        code: string,
        message: string,
        data: MemberTransactionStatistics,
    }>("/member_api/member/statistics/queryTransactionStatistics");
}

export async function useUploadAvatar(formData: FormData) {
    return await http.upload<{
        data: string,
    }>("/member_api/member/uploadAvatar", formData);
}

/**
 * 上传会话图片（客服聊天举证、申诉截图等），返回可公网访问的 URL。
 * 与 useUploadAvatar 的区别：只上传文件，不会把会员头像改掉。
 */
export async function useUploadChatImage(formData: FormData) {
    return await http.upload<{
        code: string,
        message: string,
        data: string,
    }>("/member_api/member/uploadImage", formData);
}

export async function useResetUsername(newUsername: string) {
    return await http.post<{
        code: string,
        message: string,
        data: boolean,
    }>("/member_api/member/resetUsername", {username: newUsername});
}

export async function useResetNickname(newNickname: string) {
    return await http.post<{
        code: string,
        message: string,
        data: boolean,
    }>("/member_api/member/resetNickname", {nickName: newNickname});
}

export async function useResetBirthday(birthday: string) {
    return await http.post<{
        code: string,
        message: string,
        data: boolean,
    }>("/member_api/member/resetBirthday", {birthday: birthday});
}

export async function useResetSignature(newSignature: string) {
    return await http.post<{
        code: string,
        message: string,
        data: boolean,
    }>("/member_api/member/resetPersonalizedSignature", {personalizedSignature: newSignature});
}

export async function useResetSchool(school: string) {
    return await http.post<{
        code: string,
        message: string,
        data: boolean,
    }>("/member_api/member/resetSchool", {school: school});
}

export async function useResetCity(city: string) {
    return await http.post<{
        code: string,
        message: string,
        data: boolean,
    }>("/member_api/member/resetCity", {city: city});
}

export async function useResetJob(job: string) {
    return await http.post<{
        code: string,
        message: string,
        data: boolean,
    }>("/member_api/member/resetJob", {job: job});
}

/**
 * 个人资料页可选项字典（学校/职业），由后台配置下发；所选不在清单内时仍可手动录入保存。
 *
 * @param dictType school-学校，job-职业
 */
export async function useProfileDictList(dictType: string) {
    return await http.get<{
        code: number,
        message: string,
        data: string[],
    }>("/member_api/member/profileDict", {dictType});
}

/**
 * 重置当前会员手机号
 */
export async function useResetPhone(phone: string) {
    return await http.post<{
        code: string,
        message: string,
        data: boolean,
    }>("/member_api/member/resetPhone", {phone: phone});
}

export async function useMemberTags() {
    return await http.get<{
        code: number,
        message: string,
        data: MemberTag[],
    }>("/member_api/member/tags/getTags");
}

export async function useResetPwd(username: string, oldPwd: string, newPwd: string, confirmPwd: string, captchaCode: string) {
    return await http.post<{
        code: number,
        message: string,
        data: boolean,
    }>("/member_api/member/resetPwd", {
        username: username,
        oldPwd: oldPwd,
        newPwd: newPwd,
        confirmPwd: confirmPwd,
        captchaCode: captchaCode
    });
}

export async function useResetGender(gender: number) {
    return await http.post<{
        code: string,
        message: string,
        data: boolean,
    }>("/member_api/member/resetGender", {
        gender: gender,
    });
}

/**
 * 按会员ID查询会员信息。
 *
 * @param memberId 会员ID
 * @param options.skipAuthRedirect 未登录/登录过期时不跳登录页（名片页等公开落地页用，
 *                                 否则扫码打开会被直接甩到登录墙，名片等于不可用）
 */
export async function useMemberById(memberId: string, options?: {skipAuthRedirect?: boolean}) {
    return await http.get<{
        code: number,
        message: string,
        data: UmsMember,
    }>("/member_api/member/queryMemberById", {memberId: memberId}, {
        skipAuthRedirect: options?.skipAuthRedirect,
    } as any);
}

/**
 * 按会员 UID 查询会员（创作团队添加成员用）。
 * 后端返回 BasicResult({code,message,result})，与 CommonResult(data) 字段名不同，这里统一成 UmsMember。
 */
export async function useMemberByUid(uid: string): Promise<UmsMember | null> {
    const body = await http.get<{
        code: number,
        message: string,
        result?: UmsMember,
        data?: UmsMember,
    }>(`/member_api/member/queryMemberByUid/${encodeURIComponent(uid)}`);
    return (body?.result ?? body?.data ?? null) as UmsMember | null;
}

export async function useMemberStatisticsInfoById(memberId: string) {
    return await http.get<{
        code: number,
        message: string,
        data: MemberStatisticsInfo,
    }>("/member_api/member/statistics/getMemberStatisticsById", {memberId: memberId});
}

export async function useGenerateQrCode() {
    return await http.post<{
        code: string,
        message: string,
        data: string,
    }>("/member_api/member/generateQrCode");
}

/**---------------------------------------会员关注信息---------------------------------------------------------**/

/**
 * 判断登陆用户是否关注了此会员
 * @param followedMemberId 被关注的会员ID
 */
export async function useIsMemberFollowed(followedMemberId: string) {
    return await http.get<{
        code: number,
        message: string,
        data: Boolean,
    }>("/member_api/member/followed/isFollowed", {followedMemberId: followedMemberId});
}

/**
 * 添加关注的会员
 * @param followedMemberId 被关注的会员ID
 */
export async function useAddMemberFollowed(followedMemberId: string) {
    return await http.post<{
        code: number,
        message: string,
        data: number,
    }>("/member_api/member/followed/add", {followedMemberId: followedMemberId});
}

/**
 * 取消关注
 * @param followedMemberId 被关注的会员ID
 */
export async function useDeleteMemberFollowed(followedMemberId: string) {
    return await http.get<{
        code: number,
        message: string,
        data: number,
    }>("/member_api/member/followed/delete", {followedMemberId: followedMemberId});
}

/**
 * 我关注的会员列表
 * @param pageNum 页码（从 0 开始）
 * @param pageSize 每页数量
 */
export async function useListMemberFollowed(pageNum: number, pageSize: number) {
    return await http.get<{
        code: number,
        message: string,
        data: CommonPage<MemberFollowed>,
    }>("/member_api/member/followed/list", {pageNum: pageNum, pageSize: pageSize});
}

/**
 * 我的粉丝列表
 * @param pageNum 页码（从 0 开始）
 * @param pageSize 每页数量
 */
export async function useListMemberFans(pageNum: number, pageSize: number) {
    return await http.get<{
        code: number,
        message: string,
        data: CommonPage<MemberFans>,
    }>("/member_api/member/followed/fansList", {pageNum: pageNum, pageSize: pageSize});
}