import http from "@/utils/http.ts";
import {useProfileStore} from "@/stores/member_store.ts";
import type {
    AccessCheck,
    ApiResult,
    BizProduct,
    BizSku,
    ChildProfile,
    Curriculum,
    CurriculumDetail,
    PlayAccess,
    Progress,
    WeeklyReport
} from "@/models/learn.ts";

/**
 * 儿童教育域接口
 * 统一前缀 /learn_api，网关转发到 talk-learn（8901）
 */

// ------------------------------ 孩子档案 ------------------------------

export async function fetchChildren(parentUserId: number | string): Promise<ChildProfile[]> {
    const res = await http.get<ApiResult<ChildProfile[]>>("/learn_api/learn/child/list", {parentUserId});
    return res?.data ?? [];
}

export async function createChild(parentUserId: number | string, body: ChildProfile) {
    return await http.post<ApiResult<ChildProfile>>(
        `/learn_api/learn/child/create?parentUserId=${parentUserId}`, body);
}

export async function updateChild(parentUserId: number | string, body: ChildProfile) {
    return await http.post<ApiResult<number>>(
        `/learn_api/learn/child/update?parentUserId=${parentUserId}`, body);
}

// ------------------------------ 课程 ------------------------------

export async function fetchCurriculums(params: {
    ageBand?: string;
    status?: number;
    pageNum?: number;
    pageSize?: number;
}): Promise<Curriculum[]> {
    const res = await http.get<ApiResult<Curriculum[]>>("/learn_api/learn/curriculum/list", params);
    return res?.data ?? [];
}

export async function fetchCurriculumDetail(curriculumId: number | string, childId?: number | string)
    : Promise<CurriculumDetail | null> {
    const res = await http.get<ApiResult<CurriculumDetail>>(`/learn_api/learn/curriculum/${curriculumId}`,
        childId ? {childId} : {});
    return res?.data ?? null;
}

export async function fetchNextItem(curriculumId: number | string, childId?: number | string) {
    const res = await http.get<ApiResult<{id: number} | null>>(`/learn_api/learn/curriculum/${curriculumId}/next`,
        childId ? {childId} : {});
    return res?.data ?? null;
}

// ------------------------------ 进度与报告 ------------------------------

export async function reportProgress(body: {
    childId: number;
    curriculumId?: number;
    itemId: number;
    albumId?: number;
    mediaId?: number;
    positionMs?: number;
    listenSec?: number;
    finished?: number;
    replay?: number;
}) {
    const res = await http.post<ApiResult<Progress>>("/learn_api/learn/progress/report", body);
    return res?.data ?? null;
}

export async function fetchResume(childId: number | string, itemId: number | string) {
    const res = await http.get<ApiResult<Progress | null>>("/learn_api/learn/progress/resume", {childId, itemId});
    return res?.data ?? null;
}

export async function fetchRecent(childId: number | string, limit = 10) {
    const res = await http.get<ApiResult<Progress[]>>("/learn_api/learn/progress/recent", {childId, limit});
    return res?.data ?? [];
}

export async function fetchWeeklyReport(childId: number | string, weekStart?: string): Promise<WeeklyReport | null> {
    const res = await http.get<ApiResult<WeeklyReport>>("/learn_api/learn/report/weekly",
        weekStart ? {childId, weekStart} : {childId});
    return res?.data ?? null;
}

// ------------------------------ 播放准入与权益 ------------------------------

export async function fetchPlayAccess(params: {
    userId: number | string;
    itemId: number | string;
    childId?: number | string;
    familyId?: number | string;
}): Promise<PlayAccess | null> {
    const res = await http.get<ApiResult<PlayAccess>>("/learn_api/learn/play/access", params);
    return res?.data ?? null;
}

export async function checkAccess(params: {
    userId: number | string;
    productCode: string;
    familyId?: number | string;
}): Promise<AccessCheck | null> {
    const res = await http.get<ApiResult<AccessCheck>>("/learn_api/learn/commerce/entitlement/check", params);
    return res?.data ?? null;
}

export async function fetchProducts(ageBand?: string): Promise<BizProduct[]> {
    const res = await http.get<ApiResult<BizProduct[]>>("/learn_api/learn/commerce/product/list",
        ageBand ? {ageBand} : {});
    return res?.data ?? [];
}

export async function fetchSkus(productId: number | string): Promise<BizSku[]> {
    const res = await http.get<ApiResult<BizSku[]>>("/learn_api/learn/commerce/sku/list", {productId});
    return res?.data ?? [];
}

export async function fetchEntitlements(userId: number | string, pageNum = 1, pageSize = 20) {
    const res = await http.get<ApiResult<any[]>>("/learn_api/learn/commerce/entitlement/list",
        {userId, pageNum, pageSize});
    return res?.data ?? [];
}

// ------------------------------ 学习偏好：收藏与目标 ------------------------------

export async function fetchFavoriteIds(userId: number | string): Promise<number[]> {
    const res = await http.get<ApiResult<number[]>>("/learn_api/learn/favorite/list", {userId});
    return res?.data ?? [];
}

export async function addFavorite(userId: number | string, curriculumId: number | string) {
    return await http.post<ApiResult<boolean>>(
        `/learn_api/learn/favorite/add?userId=${userId}&curriculumId=${curriculumId}`);
}

export async function removeFavorite(userId: number | string, curriculumId: number | string) {
    return await http.post<ApiResult<boolean>>(
        `/learn_api/learn/favorite/remove?userId=${userId}&curriculumId=${curriculumId}`);
}

export async function syncFavorites(userId: number | string, curriculumIds: number[]) {
    return await http.post<ApiResult<number>>(
        `/learn_api/learn/favorite/sync?userId=${userId}`, curriculumIds);
}

export async function fetchDailyGoal(parentUserId: number | string, childId: number | string): Promise<number> {
    const res = await http.get<ApiResult<number>>(
        `/learn_api/learn/child/${childId}/daily-goal`, {parentUserId});
    return res?.data ?? 30;
}

export async function updateDailyGoal(
    parentUserId: number | string,
    childId: number | string,
    minutes: number,
) {
    return await http.post<ApiResult<number>>(
        `/learn_api/learn/child/${childId}/daily-goal?parentUserId=${parentUserId}&minutes=${minutes}`);
}

/**
 * 当前登录账号 ID：与 AudioDetail 的取值口径保持一致
 */
export function currentUserId(): number | null {
    try {
        // 口径统一走会员 store：持久化里只保留 token，localStorage 已经读不到 memberInfo
        const id = useProfileStore().memberInfo?.id;
        return id != null && String(id) !== "" ? Number(id) : null;
    } catch (e) {
        return null;
    }
}