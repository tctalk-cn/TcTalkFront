import http from "@/utils/http.ts";

/**
 * C 端广告位接口
 * 广告位编码见运营后台「广告管理 - 广告位管理」
 */
export interface AdItem {
    id: string | number;
    name: string;
    slotCode?: string;
    content?: string;
    contentExt?: string;
    style?: string;
    clickUrl?: string;
    targetWindow?: string;
    width?: number;
    height?: number;
}

export interface AdResponse {
    code: number;
    message: string;
    data: AdItem[];
}

/**
 * 按广告位拉取当前可投放的广告（后端已按投放时间 / 每日时段 / 权重过滤）
 * limit 默认 3：同一个广告位可以挂多条广告，前端按权重轮播展示
 * memberType 1=会员 / 2=非会员 / 0=不限，配合后端会员定向字段过滤
 */
export async function fetchAdsBySlot(slotCode: string, limit = 3, memberType = 0): Promise<AdItem[]> {
    try {
        const res = await http.get<AdResponse>("/ads_api/ads/ad/display", {slotCode, limit, memberType});
        return res?.data ?? [];
    } catch (e) {
        // 广告服务不可用时静默降级，不影响页面主流程
        return [];
    }
}

/**
 * 广告点击上报（用于 CPC / CPM 佣金结算）
 */
export function reportAdClick(adId: string | number, slotCode: string) {
    http.post(`/ads_api/ads/ad/click/${adId}?slotCode=${encodeURIComponent(slotCode)}`, {}).catch(() => {
        // 上报失败忽略
    });
}