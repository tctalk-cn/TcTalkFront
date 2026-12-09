/** 必火推广：推广计划与模拟数据（纯前端 + 本地持久化） */

export interface PromotionPlan {
  id: string;
  name: string;
  emoji: string;
  color: string;
  color2?: string;
  /** 推广天数 */
  days: number;
  /** 预计曝光 */
  exposure: string;
  /** 价格（元） */
  price: number;
  originalPrice?: number;
  desc: string;
  tag?: string;
  recommended?: boolean;
}

export const PROMOTION_PLANS: PromotionPlan[] = [
  {
    id: 'plan-trial', name: '尝鲜推广', emoji: '🚀', color: '#4facfe', color2: '#00f2fe',
    days: 1, exposure: '1万+', price: 9.9, originalPrice: 19.9,
    desc: '适合新作品冷启动，快速拿到第一批曝光', tag: '试用',
  },
  {
    id: 'plan-heat', name: '热度加热', emoji: '🔥', color: '#ff512f', color2: '#f09819',
    days: 3, exposure: '5万+', price: 39.9, originalPrice: 68,
    desc: '持续三天投放，适合已有一定播放的作品',
  },
  {
    id: 'plan-hot', name: '必火推广', emoji: '💥', color: '#fa709a', color2: '#fee140',
    days: 7, exposure: '20万+', price: 99, originalPrice: 168,
    desc: '一周稳定放量，冲榜首选', tag: '爆款', recommended: true,
  },
  {
    id: 'plan-king', name: '爆款打造', emoji: '👑', color: '#7b5cff', color2: '#e0479e',
    days: 15, exposure: '80万+', price: 299, originalPrice: 499,
    desc: '全周期强推，打造平台热门作品', tag: '尊享',
  },
];

export interface PromotionWork {
  id: string;
  title: string;
  cover: string;
  emoji: string;
  plays: string;
}

export const PROMOTION_WORKS: PromotionWork[] = [
  {id: 'w1', title: '夜听｜那些藏在心事里的温柔', cover: 'linear-gradient(135deg,#7b5cff,#e0479e)', emoji: '🌙', plays: '2.3万'},
  {id: 'w2', title: '三分钟读懂一部经典', cover: 'linear-gradient(135deg,#11998e,#38ef7d)', emoji: '📚', plays: '8,120'},
  {id: 'w3', title: '城市夜话：写给独行的你', cover: 'linear-gradient(135deg,#f7971e,#ffd200)', emoji: '🌆', plays: '1.1万'},
  {id: 'w4', title: '儿童睡前故事合集', cover: 'linear-gradient(135deg,#ff9a9e,#fecfef)', emoji: '🧸', plays: '5.6万'},
];

export interface PromotionRecord {
  id: string;
  workId: string;
  workTitle: string;
  planId: string;
  planName: string;
  price: number;
  createTime: string;
  status: 'running' | 'done';
}

export const PROMOTION_STORAGE_KEY = 'tc_promotion_records';
