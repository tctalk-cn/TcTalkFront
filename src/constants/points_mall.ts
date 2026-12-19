/**
 * 积分商城的分类与封面主题配置。
 *
 * 商品本身（名称、积分价、库存、上下架）已迁到后台表 talk_user.ums_points_goods，
 * 通过 /member_api/member/points/goods/list 获取；这里只保留"纯展示"的常量：
 * 分类 tab 文案，以及后台 coverTheme → 渐变底色的映射，避免两处页面各写一套色值。
 */

export type PointsGoodsCategory = 'vip' | 'goods' | 'coupon';

export const POINTS_GOODS_CATEGORIES: { name: string; value: 'all' | PointsGoodsCategory }[] = [
    {name: '全部', value: 'all'},
    {name: '会员权益', value: 'vip'},
    {name: '实物好礼', value: 'goods'},
    {name: '优惠券', value: 'coupon'},
];

/** 后台 coverTheme → 封面渐变 */
export const POINTS_GOODS_THEMES: Record<string, string> = {
    orange: 'linear-gradient(135deg, #ffb347 0%, #ff8a00 100%)',
    blue: 'linear-gradient(135deg, #7a9bff 0%, #4a6cf7 100%)',
    pink: 'linear-gradient(135deg, #ff9a9e 0%, #f6536b 100%)',
    green: 'linear-gradient(135deg, #a8e063 0%, #56ab2f 100%)',
    gray: 'linear-gradient(135deg, #b6c6d6 0%, #7d8ea1 100%)',
};

/**
 * 取封面渐变；后台配了未知主题色时回落到品牌橙，避免封面变成透明空白。
 */
export function pointsGoodsCover(theme?: string | null): string {
    return (theme && POINTS_GOODS_THEMES[theme]) || POINTS_GOODS_THEMES.orange;
}
