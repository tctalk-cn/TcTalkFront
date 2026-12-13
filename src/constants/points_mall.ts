/**
 * 积分商城商品配置（前端静态配置）
 *
 * 后端暂未提供积分商品/兑换接口，商品清单先作为常量维护，
 * 页面交互（兑换、扣减积分、兑换记录）走本地状态。
 * 接入后端时把 POINTS_GOODS 换成接口返回、把 onExchange 换成下单接口即可。
 */

export type PointsGoodsCategory = 'vip' | 'goods' | 'coupon';

export interface PointsGoods {
    id: number;
    name: string;
    desc: string;
    /** 所需积分 */
    points: number;
    /** 剩余库存 */
    stock: number;
    category: PointsGoodsCategory;
    /** 商品封面占位：渐变底色 + 图形符号 */
    cover: string;
    emoji: string;
    /** 角标，如「热门」「限时」 */
    tag?: string;
}

export interface PointsExchangeRecord {
    id: string;
    goodsId: number;
    name: string;
    points: number;
    emoji: string;
    /** 兑换时间，yyyy-MM-dd HH:mm:ss */
    createTime: string;
}

export const POINTS_GOODS_CATEGORIES: { name: string; value: 'all' | PointsGoodsCategory }[] = [
    {name: '全部', value: 'all'},
    {name: '会员权益', value: 'vip'},
    {name: '实物好礼', value: 'goods'},
    {name: '优惠券', value: 'coupon'},
];

export const POINTS_GOODS: PointsGoods[] = [
    {
        id: 1,
        name: '7 天会员体验卡',
        desc: '解锁全部会员专辑与免广告权益',
        points: 300,
        stock: 120,
        category: 'vip',
        cover: 'linear-gradient(135deg, #ffb347 0%, #ff8a00 100%)',
        emoji: '👑',
        tag: '热门',
    },
    {
        id: 2,
        name: '30 天畅听会员',
        desc: '连续 30 天畅听会员曲库',
        points: 980,
        stock: 60,
        category: 'vip',
        cover: 'linear-gradient(135deg, #7a9bff 0%, #4a6cf7 100%)',
        emoji: '🎧',
    },
    {
        id: 3,
        name: '会员购 20 元券',
        desc: '满 99 元可用，有效期 30 天',
        points: 600,
        stock: 200,
        category: 'coupon',
        cover: 'linear-gradient(135deg, #ff9a9e 0%, #f6536b 100%)',
        emoji: '🎫',
        tag: '限时',
    },
    {
        id: 4,
        name: '听书 15 元券',
        desc: '全场有声书通用，不可叠加',
        points: 420,
        stock: 150,
        category: 'coupon',
        cover: 'linear-gradient(135deg, #a8e063 0%, #56ab2f 100%)',
        emoji: '🎟️',
    },
    {
        id: 5,
        name: '同辰定制马克杯',
        desc: '陶瓷材质 350ml，随机色',
        points: 1600,
        stock: 32,
        category: 'goods',
        cover: 'linear-gradient(135deg, #b6c6d6 0%, #7d8ea1 100%)',
        emoji: '☕',
    },
    {
        id: 6,
        name: '降噪蓝牙耳机',
        desc: '入耳式主动降噪，续航 24h',
        points: 8800,
        stock: 6,
        category: 'goods',
        cover: 'linear-gradient(135deg, #4b5563 0%, #1f2937 100%)',
        emoji: '🎵',
        tag: '限量',
    },
    {
        id: 7,
        name: '定制帆布包',
        desc: '加厚帆布，通勤两用',
        points: 1200,
        stock: 45,
        category: 'goods',
        cover: 'linear-gradient(135deg, #f6d365 0%, #fda085 100%)',
        emoji: '👜',
    },
    {
        id: 8,
        name: '专辑上新抢先听',
        desc: '新专辑提前 24 小时解锁',
        points: 260,
        stock: 500,
        category: 'vip',
        cover: 'linear-gradient(135deg, #c471f5 0%, #7b2ff7 100%)',
        emoji: '🎼',
    },
    {
        id: 9,
        name: '直播间专属灯牌',
        desc: '直播间 30 天专属身份标识',
        points: 500,
        stock: 88,
        category: 'vip',
        cover: 'linear-gradient(135deg, #f857a6 0%, #ff5858 100%)',
        emoji: '💡',
    },
    {
        id: 10,
        name: '5 元无门槛券',
        desc: '任意付费内容可用',
        points: 180,
        stock: 999,
        category: 'coupon',
        cover: 'linear-gradient(135deg, #89f7fe 0%, #66a6ff 100%)',
        emoji: '🏷️',
    },
    {
        id: 11,
        name: '主播联名明信片',
        desc: '一套 6 张，含签名卡',
        points: 800,
        stock: 25,
        category: 'goods',
        cover: 'linear-gradient(135deg, #fddb92 0%, #d1fdff 100%)',
        emoji: '✉️',
    },
    {
        id: 12,
        name: '运费抵扣券',
        desc: '会员购下单抵扣 10 元运费',
        points: 120,
        stock: 300,
        category: 'coupon',
        cover: 'linear-gradient(135deg, #d4fc79 0%, #96e6a1 100%)',
        emoji: '📮',
    },
];