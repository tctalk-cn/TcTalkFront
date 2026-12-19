import http from "@/utils/http.ts";

/**
 * 会员中心三大运营板块：能力加油站 / 同辰公益 / 社区中心
 *
 * 数据全部来自 talk-user 真实表（doc/sql/member_community_zone.sql + member_zone_member_actions.sql），
 * 后端返回统一是 {code, message, data}：code=200 成功，失败时 message 直接可展示给用户。
 */

/** 通用返回体 */
export interface ZoneResult<T> {
    code: number | string;
    message: string;
    data: T;
}

/** 分页返回体 */
export interface ZonePage<T> {
    total: number;
    items: T[];
}

// ==================== 能力加油站 ====================

/** 课程（后台维护，会员端只能看到上架课程） */
export interface ZoneCourse {
    /** 后端 Long 以字符串下发，前端不做数值运算 */
    id: string;
    title: string;
    category: string;
    coverTheme?: string;
    lecturer?: string;
    intro?: string;
    lessonCount?: number;
    durationMin?: number;
    pointsReward?: number;
    enrollLimit?: number;
    enrollCount?: number;
    learnCount?: number;
}

/** 能力任务 + 本周期完成态 */
export interface ZoneTask {
    id: string;
    title: string;
    description?: string;
    /** 1签到 2学习 3分享 4公益 */
    taskType: number;
    points: number;
    /** 1一次性 2每日 3每周 */
    cycle: number;
    cycleKey: string;
    done: boolean;
}

/** 学习记录 */
export interface ZoneLearnRecord {
    id: string;
    courseId: string;
    courseTitle?: string;
    progress: number;
    learnSeconds: number;
    finished: number;
    lastLearnTime?: string;
}

/** 我的能力加油站概览 */
export interface ZoneCapabilitySummary {
    courseCount: number;
    finishedCount: number;
    learnMinutes: number;
    taskDoneCount: number;
    points: number;
}

export interface ZoneCapabilityHome {
    summary: ZoneCapabilitySummary;
    courses: ZoneCourse[];
    tasks: ZoneTask[];
}

/** 能力加油站首页：概览 + 课程 + 任务 */
export async function zoneCapabilityHome(category?: string) {
    return await http.get<ZoneResult<ZoneCapabilityHome>>("/member_api/member/capability/home", {category});
}

/** 上报课程学习进度：首次上报即报名，进度到 100 发完课积分 */
export async function zoneCapabilityLearn(courseId: string | number, progress: number, seconds: number) {
    return await http.post<ZoneResult<{
        awardedPoints: number;
        finished: number;
        record: ZoneLearnRecord;
        summary: ZoneCapabilitySummary;
    }>>(`/member_api/member/capability/learn?courseId=${courseId}&progress=${progress}&seconds=${seconds}`, {});
}

/** 完成一次能力任务（同一周期只能领一次） */
export async function zoneCapabilityCompleteTask(taskId: string | number) {
    return await http.post<ZoneResult<{
        awardedPoints: number;
        cycleKey: string;
        tasks: ZoneTask[];
        summary: ZoneCapabilitySummary;
    }>>(`/member_api/member/capability/task/complete?taskId=${taskId}`, {});
}

/** 我的学习记录 */
export async function zoneCapabilityRecords(page = 1, pageSize = 20) {
    return await http.get<ZoneResult<ZonePage<ZoneLearnRecord>>>("/member_api/member/capability/records", {page, pageSize});
}

// ==================== 同辰公益 ====================

export interface ZoneWelfareProject {
    id: string;
    name: string;
    category: string;
    coverTheme?: string;
    intro?: string;
    /** 金额单位：元 */
    goalAmount: number;
    raisedAmount: number;
    donorCount: number;
    startDate?: string;
    endDate?: string;
}

export interface ZoneWelfareActivity {
    id: string;
    projectId?: string;
    projectName?: string;
    title: string;
    address?: string;
    startTime?: string;
    endTime?: string;
    quota: number;
    joinedCount: number;
    /** 单次志愿时长，单位小时 */
    volunteerHours?: number;
    pointsReward?: number;
    contact?: string;
}

/** 报名记录：auditStatus 0待审核 1已通过 2已拒绝；checkinStatus 0未签到 1已签到 */
export interface ZoneWelfareSignup {
    id: string;
    activityId: string;
    activityTitle?: string;
    auditStatus: number;
    checkinStatus: number;
    volunteerHours?: number;
    remark?: string;
    createTime?: string;
}

export interface ZoneWelfareSummary {
    joinCount: number;
    /** 累计志愿时长，单位小时 */
    volunteerHours: number;
    donatePoints: number;
    /** 助力折算金额，单位元 */
    donateAmount: number;
    points: number;
}

export interface ZoneWelfareHome {
    summary: ZoneWelfareSummary;
    projects: ZoneWelfareProject[];
    activities: ZoneWelfareActivity[];
    mySignups: ZoneWelfareSignup[];
}

/** 同辰公益首页 */
export async function zoneWelfareHome() {
    return await http.get<ZoneResult<ZoneWelfareHome>>("/member_api/member/welfare/home");
}

/** 报名公益活动（进待审核） */
export async function zoneWelfareSignup(activityId: string | number, phone?: string, remark?: string) {
    const query = [`activityId=${activityId}`];
    if (phone) query.push(`phone=${encodeURIComponent(phone)}`);
    if (remark) query.push(`remark=${encodeURIComponent(remark)}`);
    return await http.post<ZoneResult<{ signup: ZoneWelfareSignup; summary: ZoneWelfareSummary }>>(
        `/member_api/member/welfare/signup?${query.join("&")}`, {});
}

/** 取消报名（仅限待审核） */
export async function zoneWelfareCancelSignup(activityId: string | number) {
    return await http.post<ZoneResult<{ summary: ZoneWelfareSummary }>>(
        `/member_api/member/welfare/signup/cancel?activityId=${activityId}`, {});
}

/** 积分助力公益项目：100 积分 = 1 元 */
export async function zoneWelfareDonate(projectId: string | number, points: number) {
    return await http.post<ZoneResult<{ project: ZoneWelfareProject; summary: ZoneWelfareSummary }>>(
        `/member_api/member/welfare/donate?projectId=${projectId}&points=${points}`, {});
}

/** 我的公益报名 */
export async function zoneWelfareMySignups(page = 1, pageSize = 20) {
    return await http.get<ZoneResult<ZonePage<ZoneWelfareSignup>>>("/member_api/member/welfare/my/signups", {page, pageSize});
}

// ==================== 社区中心 ====================

export interface ZoneCenter {
    id: string;
    name: string;
    coverTheme?: string;
    city?: string;
    district?: string;
    address?: string;
    phone?: string;
    manager?: string;
    openTime?: string;
    capacity?: number;
}

export interface ZoneCommunityActivity {
    id: string;
    centerId: string;
    centerName?: string;
    title: string;
    category: string;
    startTime?: string;
    endTime?: string;
    quota: number;
    joinedCount: number;
    lecturer?: string;
}

export interface ZoneCommunityPost {
    id: string;
    centerId?: string;
    centerName?: string;
    memberId: string;
    memberName?: string;
    content: string;
    likeCount: number;
    commentCount: number;
    createTime?: string;
}

export interface ZoneCommunityHome {
    centers: ZoneCenter[];
    activities: ZoneCommunityActivity[];
    /** 帖子 + 我是否点过赞 */
    posts: { post: ZoneCommunityPost; liked: boolean }[];
    /** 我已报名的活动ID */
    joinedActivityIds: (string | number)[];
}

/** 社区中心首页 */
export async function zoneCommunityHome(centerId?: string | number) {
    return await http.get<ZoneResult<ZoneCommunityHome>>("/member_api/member/community/home", {centerId});
}

/** 报名中心活动 */
export async function zoneCommunityJoin(activityId: string | number) {
    return await http.post<ZoneResult<{ activity: ZoneCommunityActivity; joined: boolean }>>(
        `/member_api/member/community/activity/join?activityId=${activityId}`, {});
}

/** 取消中心活动报名 */
export async function zoneCommunityCancelJoin(activityId: string | number) {
    return await http.post<ZoneResult<{ activity: ZoneCommunityActivity; joined: boolean }>>(
        `/member_api/member/community/activity/cancel?activityId=${activityId}`, {});
}

/** 发布社区动态（进审核队列） */
export async function zoneCommunityPublishPost(content: string, centerId?: string | number) {
    const query = [`content=${encodeURIComponent(content)}`];
    if (centerId) query.push(`centerId=${centerId}`);
    return await http.post<ZoneResult<{ postId: string; auditTip: string }>>(
        `/member_api/member/community/post?${query.join("&")}`, {});
}

/** 点赞 / 取消点赞 */
export async function zoneCommunityLike(postId: string | number, like = true) {
    return await http.post<ZoneResult<{ postId: string; liked: boolean; likeCount: number }>>(
        `/member_api/member/community/post/like?postId=${postId}&like=${like}`, {});
}

/** 我发布的帖子（含待审核） */
export async function zoneCommunityMyPosts(page = 1, pageSize = 20) {
    return await http.get<ZoneResult<ZonePage<ZoneCommunityPost>>>("/member_api/member/community/my/posts", {page, pageSize});
}
