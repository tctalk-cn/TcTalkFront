/** 个性装扮配置：分类与装扮道具（纯前端展示 + 本地持久化，无需后端接口） */

export interface DressCategory {
  value: string;
  name: string;
  desc: string;
}

export const DRESS_CATEGORIES: DressCategory[] = [
  {value: 'frame', name: '头像框', desc: '给头像戴上一圈光环'},
  {value: 'bubble', name: '聊天气泡', desc: '发言时带上专属气泡'},
  {value: 'badge', name: '专属铭牌', desc: '昵称旁的个性标识'},
  {value: 'theme', name: '主题皮肤', desc: '换个颜色换个心情'},
];

export interface DressItem {
  id: string;
  category: string;
  name: string;
  emoji: string;
  /** 预览用的主色（渐变起点 / 纯色） */
  color: string;
  /** 渐变终点，可选 */
  color2?: string;
  /** 所需积分，0 表示免费 */
  points: number;
  /** 是否 VIP 专属 */
  vip?: boolean;
  tag?: string;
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
  {id: 'theme-default', category: 'theme', name: '清爽蓝', emoji: '☀️', color: '#4a90e2', color2: '#7b5cff', points: 0, tag: '原始'},
  {id: 'theme-sunset', category: 'theme', name: '落日橙', emoji: '🌇', color: '#ff7e5f', color2: '#feb47b', points: 260},
  {id: 'theme-forest', category: 'theme', name: '森林绿', emoji: '🌲', color: '#0ba360', color2: '#3cba92', points: 260},
  {id: 'theme-midnight', category: 'theme', name: '午夜黑金', emoji: '🌙', color: '#232526', color2: '#414345', points: 600, vip: true, tag: 'VIP'},
];

export const DRESS_STORAGE_KEY = 'tc_dress_state';
