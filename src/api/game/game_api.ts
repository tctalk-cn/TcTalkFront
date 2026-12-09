import http from "@/utils/http.ts";

/**
 * 游戏中心接口（talk-game，网关 /game_api）
 * 对局逻辑在端上运行，这里只负责游戏注册、战绩上报与排行榜。
 */
export interface GameInfoItem {
    id?: number;
    gameCode: string;
    gameName: string;
    category?: string;
    description?: string;
    cover?: string;
    sort?: number;
    dailyLimit?: number;
    enabled?: number;
}

export interface GameRecordItem {
    id?: number;
    memberId?: number;
    gameCode: string;
    result?: string;
    score?: number;
    duration?: number;
    detail?: string;
    createTime?: string;
}

export interface RankItem {
    memberId: number | string;
    score: number;
    createTime?: string;
}

export interface SubmitResult {
    recordId: number;
    todayCount: number;
    bestScore: number;
    newBest: boolean;
}

/** 上架中的游戏列表 */
export async function fetchGameList(): Promise<GameInfoItem[]> {
    try {
        const res = await http.get<{ code: number; data: GameInfoItem[] }>("/game_api/game/list");
        return res?.data ?? [];
    } catch (e) {
        return [];
    }
}

/** 上报一局战绩 */
export async function submitGameRecord(record: GameRecordItem): Promise<SubmitResult | null> {
    try {
        const res = await http.post<{ code: number; data: SubmitResult }>("/game_api/game/record/submit", record);
        return res?.data ?? null;
    } catch (e) {
        return null;
    }
}

/** 我的最近战绩 */
export async function fetchMyRecords(gameCode: string, limit = 10): Promise<GameRecordItem[]> {
    try {
        const res = await http.get<{ code: number; data: GameRecordItem[] }>("/game_api/game/record/my", {
            gameCode,
            limit,
        });
        return res?.data ?? [];
    } catch (e) {
        return [];
    }
}

/** 排行榜 */
export async function fetchRank(gameCode: string, limit = 10): Promise<RankItem[]> {
    try {
        const res = await http.get<{ code: number; data: RankItem[] }>("/game_api/game/rank", {
            gameCode,
            limit,
        });
        return res?.data ?? [];
    } catch (e) {
        return [];
    }
}

/** 单局详情（棋谱复盘） */
export async function fetchRecordDetail(id: number | string): Promise<GameRecordItem | null> {
    try {
        const res = await http.get<{ code: number; data: GameRecordItem }>(`/game_api/game/record/${id}`);
        return res?.data ?? null;
    } catch (e) {
        return null;
    }
}