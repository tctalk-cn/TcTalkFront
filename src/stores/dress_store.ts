import {defineStore} from 'pinia';
import {
    DEFAULT_THEME_ID,
    DRESS_DEFAULT_EQUIPPED,
    DRESS_ITEMS,
    DRESS_STORAGE_KEY,
    type DressItem,
    type DressSlot,
} from '@/constants/dress_up.ts';

/**
 * 装扮状态 + 主题落地。
 *
 * 为什么单独抽成 store：
 * 1) 主题皮肤要"全站生效"——需要有人把当前皮肤翻译成 :root 上的 CSS 变量，
 *    并且要在任何页面打开前就写好（main.ts 里 init），不能依赖 /dress 页面挂载。
 * 2) 头像框/气泡/铭牌后续要给 Profile、评论区共用，状态必须只有一份。
 */

type Rgb = [number, number, number];

/** #rgb / #rrggbb → [r,g,b]，其它格式一律回退到品牌橙，避免脏数据把整站刷黑 */
function hexToRgb(hex: string): Rgb {
    let h = (hex || '').trim().replace('#', '');
    if (h.length === 3) h = h.split('').map(c => c + c).join('');
    if (!/^[0-9a-fA-F]{6}$/.test(h)) return [238, 91, 63];
    return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];
}

const toHex = (rgb: Rgb): string =>
    '#' + rgb.map(v => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, '0')).join('');

/** 与白色按比例混合（ratio 越大越浅）——用于派生 50~400 档浅色 */
const tint = (hex: string, ratio: number): string => {
    const [r, g, b] = hexToRgb(hex);
    return toHex([r + (255 - r) * ratio, g + (255 - g) * ratio, b + (255 - b) * ratio]);
};

/** 与黑色按比例混合（ratio 越大越深）——用于派生 550~700 档深色 */
const shade = (hex: string, ratio: number): string => {
    const [r, g, b] = hexToRgb(hex);
    return toHex([r * (1 - ratio), g * (1 - ratio), b * (1 - ratio)]);
};

/**
 * 把主题主色派生成一整套色阶。
 * 只改一个色号会让"浅底 + 深字 + 渐变"三处对不上（比如主色换了但浅色底还是橙的），
 * 所以这里按同一主色算全套，页面里继续用 $brand-* 就能整体换肤。
 */
export function buildThemeVars(primary: string, primary2?: string, headerBg?: string): Record<string, string> {
    const main = primary || '#ee5b3f';
    const second = primary2 || main;
    const [r500, g500, b500] = hexToRgb(main);
    return {
        '--dress-primary': main,
        '--dress-primary-2': second,
        '--dress-header-bg': headerBg || main,
        // 色阶：500 主色，400/300 偏浅用于渐变高光与边框，50~200 用于浅底，
        // 550/600/700 偏深用于按下态与深色文字
        '--dress-brand-50': tint(main, 0.96),
        '--dress-brand-100': tint(main, 0.9),
        '--dress-brand-200': tint(main, 0.72),
        '--dress-brand-300': tint(main, 0.45),
        '--dress-brand-400': tint(main, 0.22),
        '--dress-brand-500': main,
        '--dress-brand-550': shade(main, 0.05),
        '--dress-brand-600': shade(main, 0.12),
        '--dress-brand-700': shade(main, 0.24),
        // rgba() 不能接十六进制变量，需要单独的 rgb 三元组（页面里做半透明阴影/描边时用）
        '--dress-brand-400-rgb': `${hexToRgb(tint(main, 0.22)).join(', ')}`,
        '--dress-brand-500-rgb': `${r500}, ${g500}, ${b500}`,
        '--dress-brand-600-rgb': `${hexToRgb(shade(main, 0.12)).join(', ')}`,
    };
}

const root = document.documentElement;

export const useDressStore = defineStore('dress', {
    state: () => ({
        /** 各槽位当前穿戴的道具 ID */
        equipped: {...DRESS_DEFAULT_EQUIPPED} as Record<DressSlot, string>,
        /** 已解锁的道具 ID（免费道具不记录，视为默认拥有）。用数组是因为要直接写 localStorage */
        ownedIds: [] as string[],
    }),

    getters: {
        /** 当前穿戴的头像框 */
        frameItem: (state): DressItem | undefined => findItem(state.equipped.frame),
        /** 当前穿戴的聊天气泡 */
        bubbleItem: (state): DressItem | undefined => findItem(state.equipped.bubble),
        /** 当前穿戴的铭牌 */
        badgeItem: (state): DressItem | undefined => findItem(state.equipped.badge),
        /** 当前主题皮肤（找不到时回落到默认皮肤，保证 CSS 变量一定有人写） */
        themeItem: (state): DressItem =>
            findItem(state.equipped.theme) || findItem(DEFAULT_THEME_ID) as DressItem,
        /** 已穿戴的非原始道具件数（原始/默认装扮不计），用于页面"已穿戴 N 件" */
        equippedCount(state): number {
            return (Object.keys(state.equipped) as DressSlot[])
                .filter(slot => state.equipped[slot] !== DRESS_DEFAULT_EQUIPPED[slot])
                .map(slot => findItem(state.equipped[slot]))
                .filter((i): i is DressItem => !!i)
                .length;
        },
    },

    actions: {
        /** 应用启动时调用：读本地装扮并立刻写主题变量，避免进页面才变色（首屏会闪一下品牌橙） */
        init() {
            this.load();
            this.applyTheme();
        },

        /**
         * 读 localStorage。
         * 兼容旧版本写过的数据结构 {equipped, owned}，脏字段逐一回落默认值。
         */
        load() {
            try {
                const raw = localStorage.getItem(DRESS_STORAGE_KEY);
                if (!raw) return;
                const parsed = JSON.parse(raw);
                if (parsed && parsed.equipped) {
                    (Object.keys(DRESS_DEFAULT_EQUIPPED) as DressSlot[]).forEach(slot => {
                        const id = parsed.equipped[slot];
                        // 只接受存在且属于该槽位的道具，防止历史数据换了道具表后串槽
                        const item = typeof id === 'string' ? findItem(id) : undefined;
                        if (item && item.category === slot) this.equipped[slot] = item.id;
                    });
                }
                if (Array.isArray(parsed?.owned)) {
                    this.ownedIds = parsed.owned.filter((id: unknown): id is string => typeof id === 'string');
                }
            } catch (e) {
                console.warn('读取装扮状态失败', e);
            }
        },

        /** 持久化装扮（本地生效，不落后端） */
        persist() {
            try {
                localStorage.setItem(DRESS_STORAGE_KEY, JSON.stringify({
                    equipped: {...this.equipped},
                    owned: [...this.ownedIds],
                }));
            } catch (e) {
                console.warn('保存装扮状态失败', e);
            }
        },

        /**
         * 把当前主题写成 :root 的 CSS 变量。
         * 这些变量被 theme.scss 的 $brand-* 和 brand-tokens.css 的 --van-* 引用，
         * 所以写完这一处，顶栏/底部导航/按钮/tabs/渐变卡片会一起换色。
         */
        applyTheme() {
            const theme = this.themeItem;
            const vars = buildThemeVars(theme.color, theme.color2, theme.headerBg);
            Object.entries(vars).forEach(([key, value]) => root.style.setProperty(key, value));
            // Android 状态栏那条填色层（#status-scrim）由 HeaderTop 挂载时写入 --st-bg，
            // 换主题时要跟着刷一次，否则原生壳里会残留上一套的顶栏颜色。
            if (root.style.getPropertyValue('--st-bg')) {
                root.style.setProperty('--st-bg', vars['--dress-header-bg']);
            }
        },

        /** 是否正在穿戴某件道具 */
        isEquipped(item: DressItem): boolean {
            return this.equipped[item.category] === item.id;
        },

        /** 是否已拥有：免费道具默认拥有 */
        isOwned(item: DressItem): boolean {
            return item.points === 0 || this.ownedIds.includes(item.id);
        },

        /**
         * 兑换 + 穿戴。积分扣减目前是前端演示口径（无后端账户），
         * 后续接积分接口时，把 ownedIds 的写入换成接口回调即可。
         */
        equip(item: DressItem): { ok: boolean; message: string } {
            const firstTime = !this.isOwned(item);
            if (firstTime) this.ownedIds = [...this.ownedIds, item.id];
            this.equipped[item.category] = item.id;
            this.persist();
            if (item.category === 'theme') this.applyTheme();
            return {
                ok: true,
                message: firstTime ? `已用 ${item.points} 积分兑换 ${item.name}` : `已穿戴 ${item.name}`,
            };
        },

        /** 脱下某槽位：回落到该槽位的原始道具（主题回到默认皮肤） */
        unequip(slot: DressSlot): DressItem | undefined {
            this.equipped[slot] = DRESS_DEFAULT_EQUIPPED[slot];
            this.persist();
            if (slot === 'theme') this.applyTheme();
            return findItem(this.equipped[slot]);
        },
    },
});

/** 按 ID 取道具（常量表很小，线性查足够，不必建索引） */
function findItem(id: string): DressItem | undefined {
    return DRESS_ITEMS.find(i => i.id === id);
}
