/**
 * 首页快捷分类（单一数据源）。
 *
 * 用稳定的英文 code 作为 URL 与路由参数，避免把中文分类名写进地址栏：
 * `/category/kids` 而不是 `?category=儿童故事`。
 *
 * channelName 用于把分类映射到后端真实频道（`/category_api/channel/listAll` 返回的 id），
 * 分类页再按 channelId + categoryId 拉取专辑。
 */

export interface HomeCategory {
    /** 稳定 code：路由末段，如 /category/kids */
    code: string;
    /** 展示名 */
    name: string;
    /** 后端频道名，用于解析 channelId */
    channelName: string;
    /** 分类简介 */
    desc: string;
    /** vant 图标名 */
    icon: string;
    /** 图标底色 */
    bg: string;
    /** 主题色，用于分类页头部的浅色底与文字点缀 */
    accent: string;
    /** 可选：进入分类页时默认选中的子分类关键词（避免与共用同一频道的分类内容重复） */
    chipKeyword?: string;
}

export const HOME_CATEGORIES: HomeCategory[] = [
    {
        code: 'novel',
        name: '有声小说',
        channelName: '小说',
        desc: '都市、悬疑、言情、玄幻，热门小说一网打尽',
        icon: 'bookmark-o',
        bg: 'linear-gradient(135deg,#ff9a44,#fc6076)',
        accent: '#f4693c',
    },
    {
        code: 'kids',
        name: '儿童故事',
        channelName: '儿童',
        desc: '睡前故事、童话寓言、国学启蒙，陪孩子安心入睡',
        icon: 'smile-o',
        bg: 'linear-gradient(135deg,#ffb74d,#ff7043)',
        accent: '#f39237',
    },
    {
        code: 'science',
        name: '知识科普',
        channelName: '科技人文',
        desc: '科学、科技、人文通识，用碎片时间涨知识',
        icon: 'bulb-o',
        bg: 'linear-gradient(135deg,#4facfe,#00c6ff)',
        accent: '#1a9bf5',
    },
    {
        code: 'crosstalk',
        name: '相声评书',
        channelName: '相声评书',
        desc: '单口相声、经典评书，老段子听个够',
        icon: 'music-o',
        bg: 'linear-gradient(135deg,#a18cd1,#fbc2eb)',
        accent: '#9a6bee',
    },
    {
        code: 'literature',
        name: '经典文学',
        channelName: '小说',
        desc: '名著精读与文学赏析，慢下来读一本好书',
        icon: 'fire-o',
        bg: 'linear-gradient(135deg,#f093fb,#f5576c)',
        accent: '#f2557f',
        // 与「有声小说」共用小说频道，默认落到文学类子分类以区分内容
        chipKeyword: '文学',
    },
    {
        code: 'history',
        name: '人文历史',
        channelName: '历史',
        desc: '历史通识、人物传记、文化漫谈',
        icon: 'label-o',
        bg: 'linear-gradient(135deg,#43e97b,#38f9d7)',
        accent: '#20c08b',
    },
];

/** 按 code 查分类 */
export const findCategoryByCode = (code?: string | null): HomeCategory | undefined =>
    HOME_CATEGORIES.find((item) => item.code === code);

/** 兼容旧链接：按中文分类名反查 code */
export const findCategoryByName = (name?: string | null): HomeCategory | undefined =>
    HOME_CATEGORIES.find((item) => item.name === name);

/** 分类页路由 */
export const categoryPath = (code: string) => `/category/${code}`;