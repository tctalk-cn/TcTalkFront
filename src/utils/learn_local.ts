// 学习偏好的前端缓存：收藏课程与每日目标。
// 数据持久化在 talk-learn 后端（learn_favorite / learn_child_profile.daily_goal_minutes），
// 这里只缓存接口结果，避免每个组件重复请求；同时负责把旧版本 localStorage 数据迁移一次。

import {
    addFavorite,
    fetchFavoriteIds,
    removeFavorite,
    syncFavorites,
    updateDailyGoal,
} from '@/api/learn/learn_api.ts'
import type {ChildProfile} from '@/models/learn.ts'

const LEGACY_FAVORITES_KEY = 'learn:favorites';
const LEGACY_GOAL_KEY = 'learn:daily-goal';
const MIGRATED_KEY = 'learn:preferences-migrated';
const PREFERENCES_CHANGE_EVENT = 'learn:preferences-change';

const favoritesCache = new Map<string, number[]>();
const goalsCache = new Map<string, number>();

function userKey(userId?: number | string | null) {
    return userId == null || userId === '' ? 'guest' : String(userId);
}

function readJson<T>(key: string, fallback: T): T {
    try {
        const raw = localStorage.getItem(key);
        return raw ? (JSON.parse(raw) as T) : fallback;
    } catch (e) {
        return fallback;
    }
}

function notify() {
    window.dispatchEvent(new CustomEvent(PREFERENCES_CHANGE_EVENT));
}

/** 加载后端偏好，并把旧版本本地数据同步到后端（仅一次）。 */
export async function loadLearnPreferences(
    userId: number | string | null,
    children: ChildProfile[] = [],
) {
    let migratedGoals = new Map<string, number>();
    if (userId) {
        migratedGoals = await migrateLegacyPreferences(userId);
        favoritesCache.set(userKey(userId), await fetchFavoriteIds(userId));
    } else {
        favoritesCache.set(userKey(userId), []);
    }

    children.forEach(child => {
        if (!child.id) return;
        const key = String(child.id);
        goalsCache.set(key, child.dailyGoalMinutes ?? migratedGoals.get(key) ?? 30);
    });
    migratedGoals.forEach((minutes, childId) => {
        if (!goalsCache.has(childId)) goalsCache.set(childId, minutes);
    });
    notify();
}

async function migrateLegacyPreferences(userId: number | string) {
    const migratedGoals = new Map<string, number>();
    if (localStorage.getItem(MIGRATED_KEY) === userKey(userId)) {
        return migratedGoals;
    }

    const legacyFavorites = readJson<Record<string, number[]>>(LEGACY_FAVORITES_KEY, {})[userKey(userId)];
    if (Array.isArray(legacyFavorites) && legacyFavorites.length) {
        try {
            await syncFavorites(userId, legacyFavorites.map(Number));
        } catch (e) {
            // 迁移失败不阻断页面，旧数据仍保留在 localStorage，下次可重试
            return migratedGoals;
        }
    }

    const legacyGoals = readJson<Record<string, number>>(LEGACY_GOAL_KEY, {});
    for (const [childId, minutes] of Object.entries(legacyGoals)) {
        const value = Number(minutes);
        if (!Number.isFinite(value) || value < 5 || value > 180) continue;
        try {
            await updateDailyGoal(userId, childId, value);
            migratedGoals.set(childId, value);
        } catch (e) {
            // 非本人档案会失败，跳过即可
        }
    }

    localStorage.setItem(MIGRATED_KEY, userKey(userId));
    localStorage.removeItem(LEGACY_FAVORITES_KEY);
    localStorage.removeItem(LEGACY_GOAL_KEY);
    return migratedGoals;
}

/** 当前用户的收藏课程 ID（来自后端缓存） */
export function getFavoriteIds(userId?: number | string | null): number[] {
    return favoritesCache.get(userKey(userId)) ?? [];
}

export function isFavorite(userId: number | string | null | undefined, curriculumId?: number) {
    if (!curriculumId) return false;
    return getFavoriteIds(userId).includes(Number(curriculumId));
}

/** 切换收藏并写回后端，返回切换后的状态 */
export async function toggleFavorite(
    userId: number | string | null | undefined,
    curriculumId: number,
): Promise<boolean> {
    if (!userId) throw new Error('请先登录');
    const key = userKey(userId);
    const ids = favoritesCache.get(key) ?? await fetchFavoriteIds(userId);
    const existed = ids.includes(Number(curriculumId));

    if (existed) {
        await removeFavorite(userId, curriculumId);
    } else {
        await addFavorite(userId, curriculumId);
    }
    const fresh = await fetchFavoriteIds(userId);
    favoritesCache.set(key, fresh);
    notify();
    return fresh.includes(Number(curriculumId));
}

/** 某个孩子的每日学习目标（分钟，来自后端缓存） */
export function getDailyGoal(childId?: number | string | null): number {
    if (!childId) return 30;
    return goalsCache.get(String(childId)) ?? 30;
}

/** 更新每日目标并写回后端 */
export async function setDailyGoal(
    parentUserId: number | string,
    childId: number | string,
    minutes: number,
): Promise<number> {
    const value = Math.max(5, Math.min(180, Math.round(minutes)));
    await updateDailyGoal(parentUserId, childId, value);
    goalsCache.set(String(childId), value);
    notify();
    return value;
}

export function onFavoritesChange(handler: () => void) {
    window.addEventListener(PREFERENCES_CHANGE_EVENT, handler);
    return () => window.removeEventListener(PREFERENCES_CHANGE_EVENT, handler);
}
