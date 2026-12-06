/**
 * 首页演示数据。
 *
 * 仅在开发环境且接口不可用（未登录 / 后端未启动）时启用，
 * 用于保证首页可预览；生产环境永远走真实接口。
 */

/**
 * 演示封面：保留最初的多彩渐变质感（斜向渐变 + 半透明圆 + 白色书名），
 * 只把饱和度从 78%/68% 调到 55%/48%、亮度略微提高，让颜色更柔和但不失层次。
 */
const escapeTitle = (t: string) => t.replace(/[<>&"']/g, '').trim();

const buildGradientCover = (title: string, hue: number) => {
  const safe = escapeTitle(title).slice(0, 7);
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="240" height="240">` +
    `<defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1">` +
    `<stop offset="0" stop-color="hsl(${hue},55%,70%)"/>` +
    `<stop offset="1" stop-color="hsl(${(hue + 34) % 360},48%,50%)"/>` +
    `</linearGradient></defs>` +
    `<rect width="240" height="240" fill="url(#g)"/>` +
    `<circle cx="190" cy="48" r="40" fill="rgba(255,255,255,.18)"/>` +
    `<circle cx="46" cy="196" r="26" fill="rgba(255,255,255,.14)"/>` +
    `<text x="18" y="212" fill="#fff" font-size="25" font-weight="700" ` +
    `font-family="PingFang SC,Microsoft YaHei,sans-serif">${safe}</text></svg>`;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
};

/** 首页各推荐区：按索引生成分散色相的柔和渐变封面 */
const coverSoft = (title: string, index: number) =>
  buildGradientCover(title, (Math.abs(index) * 47) % 360);

/** 兼容旧调用：第二个参数直接作为色相 */
const cover = (title: string, hue: number) => buildGradientCover(title, hue);

const titles = [
  '三体·有声剧', '明朝那些事儿', '声临其境：唐诗', '平凡的世界', '小王子睡前故事',
  '半小时读懂论语', '福尔摩斯探案集', '儿童英语启蒙', '明朝 history', '人间失格',
  '黑洞简史', '山海经异闻录', '小猪佩奇中文版', '屁屁侦探', '财经小课堂',
  '心理学的故事', '西游记少儿版', '银河帝国', '张爱玲精选', '高效学习法',
  '成语故事大全', '世界未解之谜', '春天的电话', '穿越唐诗宋词', '资治通鉴精讲'
];

const categories = ['有声小说', '人文历史', '儿童故事', '经典文学', '知识科普', '相声评书'];
const creators = ['fm心事', '声动星球', '小鹿姐姐', '听书研究所', '有声工厂', '南风讲书'];

// 演示数据只覆盖组件实际使用的字段，使用宽松类型避免与完整接口模型耦合
const buildAlbum = (i: number, prefix = 'demo'): Record<string, any> => {
  const name = titles[i % titles.length];
  const category = categories[i % categories.length];
  return {
    id: `${prefix}-${i + 1}`,
    albumId: `${prefix}-${i + 1}`,
    name,
    albumTitle: name,
    remark: `${category} · 每日更新，陪你度过每一段路上时光`,
    albumDesc: `${category} · 每日更新，陪你度过每一段路上时光`,
    coverUrl: coverSoft(name, i),
    categoryLevel1Name: category,
    creatorMemberId: `creator-${(i % creators.length) + 1}`,
    creatorNickname: creators[i % creators.length],
    paid: i % 4 === 0,
    onSale: true,
    feeType: i % 4 === 0 ? 'VIP' : '免费',
    viewsCount: 120000 - i * 3100 + (i % 5) * 718,
    subscriptionCount: 36000 - i * 720,
    commentCount: 1800 - i * 37,
    playCount: 120000 - i * 3100,
    channelId: '-1',
    createTime: new Date(Date.now() - i * 86400000).toISOString(),
    updateTime: new Date(Date.now() - i * 3600000).toISOString(),
  };
};

export const demoAlbums = (count = 25, prefix = 'demo'): any[] =>
  Array.from({length: count}, (_, i) => buildAlbum(i, prefix));

export const demoRecallAlbums = (count: number, offset = 0): any[] =>
  Array.from({length: count}, (_, i) => {
    const album = buildAlbum(i + offset, 'recall');
    return {
      ...album,
      coverUrl: coverSoft(album.albumTitle, i + offset),
      viewsCount: 88000 - i * 2100,
      subscriptionCount: 20000 - i * 480,
    };
  });

export const demoHistories: any[] = [
  {mediaId: 'track-1', memberId: 'creator-1', mediaTitle: '三体·第 12 集 黑暗森林', mediaCoverUrl: coverSoft('三体', 0), mediaListenTo: 780, mediaTotalDuration: 1500, updateTime: new Date(Date.now() - 1800000).toISOString()},
  {mediaId: 'track-2', memberId: 'creator-2', mediaTitle: '明朝那些事儿·朱元璋', mediaCoverUrl: coverSoft('明朝', 1), mediaListenTo: 320, mediaTotalDuration: 1700, updateTime: new Date(Date.now() - 86400000).toISOString()},
  {mediaId: 'track-3', memberId: 'creator-3', mediaTitle: '小王子·第 3 章', mediaCoverUrl: coverSoft('小王子', 2), mediaListenTo: 600, mediaTotalDuration: 900, updateTime: new Date(Date.now() - 3 * 86400000).toISOString()},
  {mediaId: 'track-4', memberId: 'creator-4', mediaTitle: '半小时读懂论语', mediaCoverUrl: coverSoft('论语', 3), mediaListenTo: 0, mediaTotalDuration: 1800, updateTime: new Date(Date.now() - 9 * 86400000).toISOString()},
];

export const demoSubscriptions: any[] = [
  {id: 'demo-1', subscribedAlbumName: '声临其境：唐诗', subscribedAlbumCoverUrl: cover('唐诗', 210), updateTime: new Date().toISOString()},
  {id: 'demo-3', subscribedAlbumName: '小王子睡前故事', subscribedAlbumCoverUrl: cover('小王子', 280), updateTime: new Date().toISOString()},
];

/** 搜索页演示数据：热搜词 */
export const demoHotSearch = () => [
  {id: 'hot-1', keywords: '三体', searchCount: 128600, channelId: '-1'},
  {id: 'hot-2', keywords: '明朝那些事儿', searchCount: 96400, channelId: '-1'},
  {id: 'hot-3', keywords: '儿童睡前故事', searchCount: 82310, channelId: '-1'},
  {id: 'hot-4', keywords: '平凡的世界', searchCount: 71880, channelId: '-1'},
  {id: 'hot-5', keywords: '福尔摩斯', searchCount: 65200, channelId: '-1'},
  {id: 'hot-6', keywords: '论语', searchCount: 54300, channelId: '-1'},
  {id: 'hot-7', keywords: '西游记', searchCount: 48600, channelId: '-1'},
  {id: 'hot-8', keywords: '财经小课堂', searchCount: 41200, channelId: '-1'},
  {id: 'hot-9', keywords: '山海经', searchCount: 38700, channelId: '-1'},
  {id: 'hot-10', keywords: '高效学习法', searchCount: 33500, channelId: '-1'},
];

/** 搜索页演示数据：推荐搜索词 */
export const demoSuggestWords = () => [
  '三体', '明朝那些事儿', '儿童英语启蒙', '人间失格', '黑洞简史', '成语故事大全'
];

/** 搜索页演示数据：按关键词过滤专辑（无匹配时兜底生成一张） */
export const demoSearchAlbums = (keyword = '', pageNum = 1, pageSize = 10) => {
  const kw = keyword.trim().toLowerCase();
  let matches = demoAlbums(40, 'search').filter((album: any) =>
    !kw || [album.name, album.remark, album.categoryLevel1Name, album.creatorNickname]
      .some(value => String(value || '').toLowerCase().includes(kw))
  );
  if (matches.length === 0) {
    const name = keyword.trim();
    matches = [{
      ...buildAlbum(0, 'search'),
      id: `search-kw-${name}`,
      albumId: `search-kw-${name}`,
      name: `${name}·精选有声书`,
      albumTitle: `${name}·精选有声书`,
      remark: `关于「${name}」的精选专辑，每日更新`,
    }];
  }
  const start = Math.max(0, pageNum - 1) * pageSize;
  return {
    list: matches.slice(start, start + pageSize),
    total: matches.length,
    pageNum,
    pageSize,
  };
};

/** 开发环境判断接口返回是否为空（空列表 / 空分页 / null） */
const isEmptyPayload = (value: any): boolean => {
  if (value === null || value === undefined) return true;
  if (Array.isArray(value)) return value.length === 0;
  if (typeof value === 'object') {
    if ('list' in value) return !Array.isArray(value.list) || value.list.length === 0;
    if ('records' in value) return !Array.isArray(value.records) || value.records.length === 0;
  }
  return false;
};

/**
 * 统一的“接口失败 / 空数据用演示数据”封装，只在 dev 生效。
 * 生产环境永远原样返回或抛出异常。
 */
export function withDemo<T>(loader: () => Promise<T>, fallback: () => T): Promise<T> {
  const useMock = import.meta.env.DEV && import.meta.env.VITE_USE_MOCK !== 'false';
  // 关闭 mock 时完全走真实接口，空结果也不再被演示数据掩盖。
  if (!useMock) {
    return Promise.race([
      loader(),
      new Promise<never>((_, reject) => setTimeout(() => reject(new Error('request timeout')), 20000)),
    ]);
  }
  // 本地预览时接口可能长时间挂起（未启动 / 跨域预检失败），短超时后立刻降级
  const timeoutMs = 2500;
  const request = Promise.race([
    loader(),
    new Promise<never>((_, reject) => setTimeout(() => reject(new Error('request timeout')), timeoutMs)),
  ]);
  return request
    .then((result) => {
      if (import.meta.env.DEV && isEmptyPayload(result)) {
        console.warn('[demo fallback] 接口返回空数据，使用演示数据');
        return fallback();
      }
      return result;
    })
    .catch((error) => {
      if (!import.meta.env.DEV) throw error;
      console.warn('[demo fallback] 接口不可用，使用演示数据', error);
      return fallback();
    });
}
