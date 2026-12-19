/**
 * 首页频道定义（单一数据源）。
 *
 * 频道刻意分成两类，不再用 -3/-2/-1/0 这类后端不认识的 magic id：
 *
 * 1. 导航频道（NAV_CHANNELS）：前端固定的 4 个页面（直播/热点/推荐/会员）。
 *    它们不是后端频道——`/category_api/channel/listAll` 返回的频道 id 全是正数，
 *    用负数/零去调带 channelId 的推荐接口一律返回空（已实测 total=0）。
 *    因此导航频道不携带 channelId，只用稳定的字符串 key 作为 tab name 与路由末段。
 *    后端 ct_channel 表里也没有它们，所以不参与「定制频道」持久化。
 *
 * 2. 真实频道：由 `/category_api/channel/listAll` 返回，id 为正数，是**数据筛选维度**而非页面，
 *    且后端返回的 urlPath 全为空字符串。选中后统一跳推荐页并带 channelId 筛选。
 */

/** 前端固定导航频道 */
export interface NavChannel {
    /** 稳定 key：作为 van-tab 的 name 与路由末段，不再拼接 `urlPath,channelId` */
    key: string;
    /** tab 显示名 */
    label: string;
    /** 完整路由路径 */
    path: string;
}

export const NAV_CHANNELS: NavChannel[] = [
    {key: 'live', label: '直播', path: '/home/live'},
    {key: 'hot', label: '热点', path: '/home/hot'},
    {key: 'recommend', label: '推荐', path: '/home/recommend'},
    {key: 'member', label: '会员', path: '/home/member'},
];

/** 无路由匹配时的默认导航频道 */
export const DEFAULT_NAV_KEY = 'recommend';

/**
 * 可定制的真实频道上限。
 * 顶部 Tab 栏在窄屏上放不下 9 个以上频道（每个不足 3 个汉字宽），
 * 所以既限制数量，又让 Tab 栏在超过 5 个时切换成横向滚动（见 Home.vue）。
 */
export const MAX_REAL_CHANNELS = 6;

/** 顶部 Tab 栏保持「等宽铺满」的最大 Tab 数，超过后改为横向滚动 */
export const FIXED_TAB_LIMIT = 5;

/** 真实频道选中后的落点：推荐页 + channelId 筛选 */
export const REAL_CHANNEL_PATH = '/home/recommend';

/** 真实频道在 tab 上的 name 前缀，避免与导航频道 key 冲突 */
export const REAL_TAB_PREFIX = 'real-';

/** 真实频道 tab name（由 channelId 构造） */
export const realTabName = (channelId: string | number) => `${REAL_TAB_PREFIX}${channelId}`;

/** 从 tab name 解析真实频道 id；不是真实频道则返回 null */
export const parseRealTabName = (name: string): string | null =>
    name.startsWith(REAL_TAB_PREFIX) ? name.slice(REAL_TAB_PREFIX.length) : null;

/** 由导航频道 key 取路由路径 */
export const navPath = (key: string): string | undefined =>
    NAV_CHANNELS.find((c) => c.key === key)?.path;
