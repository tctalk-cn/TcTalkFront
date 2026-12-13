// 用真实库里的收听历史 + 专辑表数据生成「继续收听」预览页，验证标题拆分与封面取数
import {writeFileSync} from 'node:fs';

const rows = [
  {albumId: 182, title: '0005集', listenTo: 0, total: 656852, name: 'travel', cover: 'http://tctalk.org:9999/coverbucket/20261211/12/3cafb1fe-41fb-4fca-9127-99c8a378ac0d-bride-groom-love.jpg'},
  {albumId: 199, title: '三字经·第55节', listenTo: 0, total: 10824, name: '三字经', cover: 'https://picsum.photos/seed/SANZIJING/400/400'},
  {albumId: 210, title: 'Greetings · How are you?', listenTo: 0, total: 3744, name: '英语启蒙·日常听说', cover: 'https://picsum.photos/seed/ENGLISH_KIDS/400/400'},
  {albumId: 204, title: '第五回　乱蟠桃大圣偷丹　反天宫诸神捉怪', listenTo: 0, total: 1409064, name: '西游记', cover: 'https://picsum.photos/seed/XYJ/400/400'},
  {albumId: 106, title: '安徒生童话精选 第2集', listenTo: 0, total: 600000, name: '安徒生童话精选', cover: 'https://picsum.photos/seed/tctalk106/400/400'},
  {albumId: 208, title: '卷一 五帝本纪第一', listenTo: 0, total: 1102296, name: '史记', cover: 'https://picsum.photos/seed/SHIJI/400/400'},
  {albumId: 211, title: '006_23687_father-and-son', listenTo: 5, total: 10200, name: '动物世界', cover: 'http://tctalk.org:9999/coverbucket/20261213/12/40ffc5fc-2967-460b-becb-6cf2e2c84af1-blue-and-white-bird-stands-outdoors-within-lush-trees.jpg'},
];

// 与 RecentlyListen.vue 保持一致的拆分规则
const EPISODE_RE = /(第\s*[0-9一二三四五六七八九十百千零]+\s*[集章回讲课期节篇])(.*)$/;
const SEPARATOR_RE = /^(.*?)[·・：:|]\s*(.+)$/;
function parseTitle(raw) {
  const text = (raw || '').trim();
  if (!text) return {album: '', episode: ''};
  const m = text.match(EPISODE_RE);
  if (m && m.index && m.index > 0) {
    const album = text.slice(0, m.index).replace(/[\s·・:：、,，\-—_|]+$/, '').trim();
    const episode = `${m[1]}${m[2] || ''}`.trim();
    if (album) return {album, episode};
  }
  const s = text.match(SEPARATOR_RE);
  if (s) {
    const album = s[1].trim();
    const episode = s[2].trim();
    if (album && episode) return {album, episode};
  }
  return {album: text, episode: ''};
}

function remainText(listenTo, total) {
  if (!total) return '';
  const left = Math.max(0, total - listenTo);
  if (left <= 0) return '已听完';
  if (left < 60) return `剩${Math.ceil(left)}秒`;
  if (left < 3600) return `剩${Math.ceil(left / 60)}分`;
  if (left < 48 * 3600) {
    const hours = left / 3600;
    return `剩${hours >= 10 ? Math.round(hours) : hours.toFixed(1).replace(/\.0$/, '')}时`;
  }
  return `剩${Math.round(left / 86400)}天`;
}

const items = rows.map((r) => {
  const parsed = parseTitle(r.title);
  return {
    title: r.name || parsed.album || r.title,
    sub: parsed.episode || (r.name ? r.title : ''),
    cover: r.cover,
    remain: remainText(r.listenTo, r.total),
    percent: r.total ? Math.min(100, Math.round((r.listenTo / r.total) * 100)) : 0,
  };
});

writeFileSync(new URL('./items.json', import.meta.url), JSON.stringify(items, null, 2));
console.log(JSON.stringify(items, null, 1));
