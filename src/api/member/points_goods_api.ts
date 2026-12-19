import http from "@/utils/http.ts";
import type {MemberPointsSummary} from "@/models/member_asset.ts";

/**
 * 积分商城商品（talk-user /member/points/goods）
 *
 * 商品数据已从 constants/points_mall.ts 的静态清单迁到后台表 ums_points_goods，
 * 积分价、库存、上下架都由运营维护，前端只负责展示。
 */
export interface PointsGoodsItem {
    /** 后端 Long 以字符串下发，前端不要当 number 运算 */
    id: string;
    name: string;
    description?: string;
    points: number;
    stock: number;
    /** vip 会员权益 / goods 实物好礼 / coupon 优惠券 */
    category: 'vip' | 'goods' | 'coupon' | string;
    emoji?: string;
    /** 封面主题色：orange/blue/pink/green/gray */
    coverTheme?: string;
    tag?: string | null;
    sort?: number;
    status?: number;
}

/** 兑换记录（数据源是积分支出流水，title 形如「兑换「7 天会员体验卡」」） */
export interface PointsExchangeRecordItem {
    id: string;
    points: number;
    title: string;
    bizNo?: string;
    createTime?: string;
}

/** 上架商品列表；category 为空取全部 */
export async function useListPointsGoods(category?: string) {
    return await http.get<{
        code: number | string;
        message: string;
        data: PointsGoodsItem[];
    }>("/member_api/member/points/goods/list", {category});
}

/** 用积分兑换商品：服务端扣库存 + 扣积分，返回最新积分概览 */
export async function useExchangePointsGoods(goodsId: string | number) {
    return await http.post<{
        code: number | string;
        message: string;
        data: MemberPointsSummary;
    }>(`/member_api/member/points/goods/exchange?goodsId=${encodeURIComponent(String(goodsId))}`, {});
}

/** 我的兑换记录 */
export async function usePointsExchangeRecords() {
    return await http.get<{
        code: number | string;
        message: string;
        data: PointsExchangeRecordItem[];
    }>("/member_api/member/points/goods/records");
}
