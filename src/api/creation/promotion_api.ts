import http from "@/utils/http.ts";

/** 推广套餐 */
export interface PromotionPlan {
    id: string;
    name: string;
    emoji: string;
    color: string;
    color2?: string;
    /** 推广天数 */
    days: number;
    /** 预计曝光 */
    exposure: string;
    /** 价格（元） */
    price: number;
    originalPrice?: number;
    description?: string;
    tag?: string;
    recommended?: boolean;
    sortOrder?: number;
}

/** 可推广的作品（来自当前会员自己的专辑） */
export interface PromotionWork {
    id: string;
    title: string;
    cover: string;
    emoji: string;
    plays: string;
}

/** 推广记录 */
export interface PromotionRecord {
    id: string;
    albumId: string;
    albumName: string;
    planId: string;
    planName: string;
    price: number;
    days?: number;
    createTime: string;
    status: 'running' | 'done';
}

/** 获取推广套餐列表 */
export async function useListPromotionPlans() {
    return await http.get<{
        code: number;
        message: string;
        data: PromotionPlan[];
    }>('/creation_api/promotion/plans');
}

/** 获取我的专辑（可作为推广作品） */
export async function useListMyPromotionAlbums() {
    return await http.get<{
        code: number;
        message: string;
        data: Array<{
            id: string;
            name: string;
            coverUrl: string;
            viewsCount: number;
        }>;
    }>('/creation_api/promotion/albums');
}

/** 获取我的推广记录 */
export async function useListPromotionRecords() {
    return await http.get<{
        code: number;
        message: string;
        data: PromotionRecord[];
    }>('/creation_api/promotion/records');
}

/** 提交推广下单 */
export async function useCreatePromotionOrder(albumId: string, planId: string) {
    return await http.post<{
        code: number;
        message: string;
        data: string;
    }>('/creation_api/promotion/order', {albumId, planId});
}
