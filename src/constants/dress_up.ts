/** 个性装扮配置：分类与装扮道具（纯前端展示 + 本地持久化，无需后端接口） */

/** 装扮槽位：一个分类同时只能穿戴一件 */
export type DressSlot = 'frame' | 'bubble' | 'badge' | 'theme';

export interface DressCategory {
  value: DressSlot;
  name: string;
  desc: string;
  /** 分类级别的补充说明，用来告诉用户这类装扮到底"作用在哪"，避免兑换完找不到效果 */
  effect?: string;
}

export const DRESS_CATEGORIES: DressCategory[] = [
  {
    value: 'frame',
    name: '头像框',
    desc: '给头像戴上一圈光环',
    effect: '生效位置：我的页面头像',
  },
  {
    value: 'bubble',
    name: '聊天气泡',
    desc: '发言时带上专属气泡',
    effect: '生效位置：评论区里自己的发言',
  },
  {
    value: 'badge',
    name: '专属铭牌',
    desc: '昵称旁的个性标识',
    effect: '生效位置：我的页面昵称',
  },
  {
    value: 'theme',
    name: '主题皮肤',
    desc: '换个颜色换个心情',
    effect: '生效范围：全站顶栏、底部导航、按钮与高亮渐变',
  },
];

export interface DressItem {
  id: string;
  category: DressSlot;
  name: string;
  emoji: string;
  /** 预览用的主色（渐变起点 / 纯色），主题分类下它就是全站主色 */
  color: string;
  /** 渐变终点，可选 */
  color2?: string;
  /** 所需积分，0 表示免费 */
  points: number;
  /** 是否 VIP 专属 */
  vip?: boolean;
  tag?: string;
  /**
   * 仅主题皮肤使用：顶栏底色。
   * 留空表示顶栏跟主色走（浅色主题），深色主题可单独给深色顶栏，
   * 这样"午夜黑金"这类皮肤才不会把整条顶栏刷成亮金色。
   */
  headerBg?: string;
  /** 仅主题皮肤使用：风格说明，展示在卡片与详情弹层 */
  vibe?: string;
}

export const DRESS_ITEMS: DressItem[] = [
  // 头像框
  {id: 'frame-none', category: 'frame', name: '默认', emoji: '◯', color: '#e5e7eb', points: 0, tag: '原始'},
  {id: 'frame-star', category: 'frame', name: '星光璀璨', emoji: '✨', color: '#7b5cff', color2: '#e0479e', points: 0},
  {id: 'frame-flame', category: 'frame', name: '烈焰红唇', emoji: '🔥', color: '#ff512f', color2: '#f09819', points: 120, tag: '热门'},
  {id: 'frame-ocean', category: 'frame', name: '深海之蓝', emoji: '🌊', color: '#1fa2ff', color2: '#12d8fa', points: 200},
  {id: 'frame-gold', category: 'frame', name: '黄金皇冠', emoji: '👑', color: '#f7971e', color2: '#ffd200', points: 500, vip: true, tag: 'VIP'},
  {id: 'frame-ice', category: 'frame', name: '冰雪奇缘', emoji: '❄️', color: '#83a4d4', color2: '#b6fbff', points: 320},

  // 聊天气泡
  {id: 'bubble-none', category: 'bubble', name: '经典白', emoji: '💬', color: '#ffffff', points: 0, tag: '原始'},
  {id: 'bubble-pink', category: 'bubble', name: '蜜桃粉', emoji: '🌸', color: '#ff9a9e', color2: '#fecfef', points: 80},
  {id: 'bubble-mint', category: 'bubble', name: '薄荷绿', emoji: '🍃', color: '#11998e', color2: '#38ef7d', points: 80},
  {id: 'bubble-sky', category: 'bubble', name: '天空蓝', emoji: '☁️', color: '#4facfe', color2: '#00f2fe', points: 150},
  {id: 'bubble-neon', category: 'bubble', name: '赛博霓虹', emoji: '🌈', color: '#fa709a', color2: '#fee140', points: 360, vip: true, tag: 'VIP'},

  // 专属铭牌
  {id: 'badge-none', category: 'badge', name: '无铭牌', emoji: '—', color: '#e5e7eb', points: 0, tag: '原始'},
  {id: 'badge-new', category: 'badge', name: '新锐主播', emoji: '🌟', color: '#f6d365', color2: '#fda085', points: 100},
  {id: 'badge-heart', category: 'badge', name: '暖心天使', emoji: '💗', color: '#ff758c', color2: '#ff7eb3', points: 180},
  {id: 'badge-crown', category: 'badge', name: '钻石会员', emoji: '💎', color: '#a18cd1', color2: '#fbc2eb', points: 480, vip: true, tag: 'VIP'},

  // 主题皮肤
  {
    id: 'theme-default', category: 'theme', name: '珊瑚橙', emoji: '🍊',
    // 默认皮肤就是全站品牌色，未装扮时视觉与现在完全一致
    color: '#ee5b3f', color2: '#ff7a45', points: 0, tag: '原始',
    vibe: '品牌原色，干净通透',
  },
  {
    id: 'theme-sunset', category: 'theme', name: '落日橙', emoji: '🌇',
    color: '#f2703c', color2: '#feb47b', points: 260,
    vibe: '黄昏暖调，适合夜里听节目',
  },
  {
    id: 'theme-forest', category: 'theme', name: '森林绿', emoji: '🌲',
    color: '#12905a', color2: '#3cba92', points: 260,
    vibe: '安静克制，长时间浏览不刺眼',
  },
  {
    id: 'theme-lagoon', category: 'theme', name: '静谧蓝', emoji: '🌊',
    color: '#1a7fd4', color2: '#12b3d8', points: 320,
    vibe: '清冷海蓝，适合专注场景',
  },
  {
    id: 'theme-midnight', category: 'theme', name: '午夜黑金', emoji: '🌙',
    // 主色取流金，顶栏单独压深，形成"深色顶栏 + 金色点缀"的整体气质；
    // 金色比橙/绿亮，往深里调一档才能保证白色文字的对比度
    color: '#b0862f', color2: '#d9bd72', points: 600, vip: true, tag: 'VIP',
    headerBg: '#232526',
    vibe: '深色顶栏配流金高亮',
  },
];

/** 主题分类下"恢复默认"用的皮肤 ID */
export const DEFAULT_THEME_ID = 'theme-default';

/** 未装扮时的槽位默认值（也是"脱下"后回落的道具） */
export const DRESS_DEFAULT_EQUIPPED: Record<DressSlot, string> = {
  frame: 'frame-none',
  bubble: 'bubble-none',
  badge: 'badge-none',
  theme: DEFAULT_THEME_ID,
};

export const DRESS_STORAGE_KEY = 'tc_dress_state';
