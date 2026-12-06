/**
 * 直播间静态配置 / 演示数据。
 * 礼物、公屏话术、字幕、麦位在正式接入后端后由接口下发，这里先给一份可交互的兜底数据。
 */

export interface LiveGift {
    id: string;
    name: string;
    emoji: string;
    /** 单价（钻石） */
    price: number;
    /** 图标底色 */
    color: string;
    /** 高价礼物：送出时触发全屏动效 */
    rare?: boolean;
}

export const LIVE_GIFTS: LiveGift[] = [
    {id: "rose", name: "玫瑰", emoji: "🌹", price: 9, color: "linear-gradient(135deg,#ff9bb3,#f2557d)"},
    {id: "heart", name: "心动", emoji: "💗", price: 19, color: "linear-gradient(135deg,#ffb3d1,#ff4d8d)"},
    {id: "lollipop", name: "棒棒糖", emoji: "🍭", price: 39, color: "linear-gradient(135deg,#ffcf8a,#ff9f43)"},
    {id: "star", name: "幸运星", emoji: "⭐", price: 66, color: "linear-gradient(135deg,#ffe08a,#ffb800)"},
    {id: "mic", name: "金话筒", emoji: "🎤", price: 99, color: "linear-gradient(135deg,#b6a4ff,#7259e8)"},
    {id: "cake", name: "生日蛋糕", emoji: "🎂", price: 199, color: "linear-gradient(135deg,#8fd6f2,#3aa4d6)"},
    {id: "crown", name: "皇冠", emoji: "👑", price: 520, color: "linear-gradient(135deg,#ffd75e,#e0a000)", rare: true},
    {id: "rocket", name: "火箭", emoji: "🚀", price: 1314, color: "linear-gradient(135deg,#ff9a6b,#f2502d)", rare: true},
    {id: "castle", name: "梦幻城堡", emoji: "🏰", price: 3344, color: "linear-gradient(135deg,#c3a8ff,#7c4dff)", rare: true},
];

/** 连送档位 */
export const GIFT_COUNTS = [1, 5, 10, 99];

/** 本周贡献榜（演示） */
export const LIVE_GIFT_RANK = [
    {name: "夜航船", score: "8.6 万", initial: "夜", color: "#ff8a5c"},
    {name: "半糖去冰", score: "5.2 万", initial: "半", color: "#8f7dff"},
    {name: "木木", score: "3.1 万", initial: "木", color: "#4ecdc4"},
];

/** 在线观众（演示） */
export const LIVE_AUDIENCES = [
    "夜航船", "小满", "半糖去冰", "阿柚", "南风知我意", "陈皮糖",
    "听风的鱼", "晚八点", "陆沉", "木木", "清风徐来", "一颗栗子",
];

/** 公屏随机发言 */
export const LIVE_CHAT_LINES = [
    "主播这声音也太适合读小说了",
    "刚进来，今天读哪一本？",
    "已经连续听了三晚了，失眠都被治好了",
    "这一段我要倒回去再听一遍",
    "求背景音乐名字～",
    "关注了关注了，什么时候更新下一章",
    "有回放吗，白天上班听不了",
    "主播今天播到几点呀",
    "这段读得也太有画面感了",
    "手机外放都这么好听，戴耳机简直了",
    "第一次来，怎么加入粉丝团",
    "火箭安排上了，求加更《三体》",
    "有没有一起听的朋友举个手",
    "中间那段停顿绝了，情绪拿捏得死死的",
    "刚下夜班，正好赶上直播",
];

/** 模拟的实时字幕（主播口播） */
export const LIVE_CAPTIONS = [
    "欢迎新进来的朋友，点点关注不迷路～",
    "今天给大家读一段《长安十二时辰》里我最喜欢的片段。",
    "这本有声书我们录了整整三个月，每一集都反复打磨过。",
    "有想听的书可以在评论区告诉我，下期就安排。",
    "哈哈，这位朋友说听着听着就睡着了，说明我声音有催眠效果。",
    "连麦的朋友稍等一下，我一个一个来。",
    "这一段我特意放慢了语速，你听这个节奏。",
    "右下角有本期的书单，感兴趣可以去看看。",
];

export interface CoHostSeat {
    id: number;
    name?: string;
    initial?: string;
    color?: string;
    level?: number;
    /** 麦上正在说话 */
    speaking?: boolean;
    /** 是否自己 */
    isSelf?: boolean;
}

/** 麦位（演示：3 位已经上麦） */
export const COHOST_GUESTS: CoHostSeat[] = [
    {id: 1, name: "青柠", initial: "青", color: "#ff8a5c", level: 12, speaking: true},
    {id: 2, name: "阿柚", initial: "柚", color: "#8f7dff", level: 8},
    {id: 3, name: "清风徐来", initial: "清", color: "#4ecdc4", level: 15},
];

/** 1.2万 这种展示 */
export function formatCount(n: number): string {
    if (!n || n < 0) {
        return "0";
    }
    if (n < 10000) {
        return String(n);
    }
    return `${(n / 10000).toFixed(1)}万`;
}