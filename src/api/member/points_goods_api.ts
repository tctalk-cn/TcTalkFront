import http from "@/utils/http.ts";
import type {MemberPointsSummary} from "@/models/member_asset.ts";
import type {VipGrantInfo} from "@/api/member/newcomer_api.ts";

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
    /**
     * 兑换后发放类型：none 不发（实物/券线下核销）/ vip_days 发放会员天数
     * 与 category 不同：category 只管前端分组，grantType 才决定兑换后真的发什么
     */
    grantType?: 'none' | 'vip_days' | string;
    /** grantType=vip_days 时发放的会员分类 */
    grantVipCategory?: string | null;
    /** grantType=vip_days 时发放的天数 */
    grantDays?: number;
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

/** 兑换结果：最新积分 + 发放详情（会员天数类商品会带发放后的到期时间） */
export interface PointsExchangeResult {
    summary: MemberPointsSummary;
    goodsName?: string;
    grantType?: string;
    vipGrant?: VipGrantInfo;
}

/** 用积分兑换商品：服务端扣库存 + 扣积分 + 按 grantType 发放权益（会员天数会真实延长订阅） */
export async function useExchangePointsGoods(goodsId: string | number) {
    return await http.post<{
        code: number | string;
        message: string;
        data: PointsExchangeResult;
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
