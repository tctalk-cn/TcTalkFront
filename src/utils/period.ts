/**
 * 首页时段化分区标题
 *
 * 口径（与产品对齐，六段划分，按本地小时切分）：
 *  05-09 早上好 · 元气满满
 *  09-12 上午
 *  12-14 午后
 *  14-18 下午
 *  18-22 夜晚
 *  22-05 深夜助眠
 *
 * 标题用于首页推荐流顶部大标题，副标题为该时段专属推荐引导语。
 */

export interface PeriodInfo {
  /** 分区大标题，如「上午元气满满」 */
  title: string;
  /** 分区副标题，如「你的早间专属推荐」 */
  subtitle: string;
}

/**
 * 按给定小时（0-23）计算当前时段。
 * 抽成纯函数便于单测；未传 hour 时取本地当前时间。
 */
export function getPeriodInfo(hour?: number): PeriodInfo {
  const h = typeof hour === 'number' ? hour : new Date().getHours();

  if (h >= 5 && h < 9) {
    return {title: '早上好，元气满满', subtitle: '你的早间专属推荐'};
  }
  if (h >= 9 && h < 12) {
    return {title: '上午好，精选内容', subtitle: '为你挑的上午好内容'};
  }
  if (h >= 12 && h < 14) {
    return {title: '午后时光', subtitle: '午休间隙听点好内容'};
  }
  if (h >= 14 && h < 18) {
    return {title: '下午好，好内容继续', subtitle: '下午的专属推荐'};
  }
  if (h >= 18 && h < 22) {
    return {title: '夜晚陪伴', subtitle: '今晚想听点什么'};
  }
  // 22-05 深夜段（含 22、23、0、1、2、3、4）
  return {title: '深夜助眠', subtitle: '伴着声音放松入睡'};
}
