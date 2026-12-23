<template>
  <div class="recently_listen_container">
    <Title title="继续收听" :show-arrow="true"/>

    <div v-if="!cards.length" class="section-empty">
      <van-icon name="audio" size="1.4rem"/>
      <span>还没有收听记录，先听一集吧</span>
    </div>

    <div v-else class="listen-row">
      <article
          v-for="item in cards"
          :key="item.key"
          class="listen-card"
          @click="open(item)"
      >
        <div class="listen-card__cover" :style="{ '--cover-hue': coverHue(item) }">
          <!-- 封面用原生 img：外链封面（如种子数据的 picsum）拉不到时由 @error 切到渐变兜底 -->
          <img
              v-if="hasCover(item)"
              class="listen-card__img"
              :src="item.cover"
              :alt="displayTitle(item)"
              loading="lazy"
              decoding="async"
              referrerpolicy="no-referrer"
              @error="markCoverFailed(item.key)"
          />
          <span v-else class="listen-card__fallback">
            <van-icon name="music-o" size="1.4rem"/>
          </span>

          <button
              class="listen-card__play"
              :aria-label="`播放 ${displayTitle(item)}`"
              @click.stop="play(item)"
          >
            <van-icon :name="isPlaying(item) ? 'pause' : 'play'" size="0.7rem"/>
          </button>

          <!-- 角标只有一种样式：订阅来源 / 剩余时长共用同色同高的胶囊，
               避免金底和深底两个色系摆在同一排互相抢视觉 -->
          <span v-if="badgeText(item)" class="listen-card__badge">{{ badgeText(item) }}</span>

          <!-- 进度条只属于"听到哪了"，订阅没有进度，不画空条 -->
          <div v-if="item.kind === 'history' && item.percent > 0" class="listen-card__bar">
            <i class="listen-card__bar-fill" :style="{ width: `${item.percent}%` }"/>
          </div>
        </div>

        <p class="listen-card__title">{{ displayTitle(item) }}</p>
        <p class="listen-card__sub">{{ displaySub(item) }}</p>
      </article>
    </div>
  </div>
</template>

<script setup lang="ts">
import Title from "@/components/common/Title.vue";
import {useRouter} from "vue-router";
import {useRecommendStore} from "@/stores/recommend_store.ts";
import {useAudioPlayerStore} from "@/stores/audio_player_store.ts";
import {useQueryAlbumsByIds} from "@/api/creation/album_api.ts";
import {onMounted, reactive, ref} from "vue";
import {MemberListenHistory} from "@/models/member_listen_history.ts";
import {AlbumSubscription} from "@/models/album_subscription.ts";
import {normalizeListenDuration} from "@/utils/listen_duration.ts";

const router = useRouter();
const player = useAudioPlayerStore();
const {listListenHistory, listAlbumSubscriptions} = useRecommendStore();

/**
 * 卡片视图模型：收听历史与订阅专辑统一成一种卡片，模板只关心展示字段。
 * kind 只用于区分角标/进度条/点击目标。
 */
interface ListenCard {
  key: string;
  kind: 'history' | 'sub';
  albumId?: string;
  mediaId?: string;
  creatorMemberId?: string;
  /** 作品类型快照：0=视频，其他=音频；缺省按视频兜底（历史行为） */
  mediaType?: number;
  /** 兜底标题：历史取集名，订阅取专辑名 */
  title: string;
  /** 专辑名（异步补齐），有值时卡片主标题用它 */
  albumName?: string;
  /** 副标题：集数（专辑名会有值时去掉重复前缀）/ 我的订阅 */
  subtitle: string;
  cover: string;
  /** 单集总时长（秒），用于播放器初始时长与进度展示；订阅卡片无 */
  duration?: number;
  /** 收听进度百分比 0-100（订阅卡片恒为 0） */
  percent: number;
  /** 封面上的剩余时长角标 */
  remainText: string;
}

const memberListenHistories = ref<MemberListenHistory[]>([]);
const memberAlbumSubscriptions = ref<AlbumSubscription[]>([]);
const cards = ref<ListenCard[]>([]);

// 拉取条数要比最终展示条数多：同一专辑可能连续产生多条历史，去重后数量会明显变少
const HISTORY_FETCH_SIZE = 20;
const MAX_CARDS = 8;
// 后端 /album/queryByIds 单次最多 50 个ID，批量补封面时按这个粒度切分
const ALBUM_META_BATCH = 50;

/** 加载失败的封面，按卡片 key 记录，模板据此切到渐变兜底 */
const failedCovers = reactive(new Set<string>());

const timeOf = (v?: string | number | null) => {
  if (!v) return 0;
  const t = new Date(v as any).getTime();
  return Number.isFinite(t) ? t : 0;
};

// 剩余时长文案：短到能压在封面上
const formatRemaining = (sec: number) => {
  if (sec <= 0) return '已听完';
  if (sec < 60) return `剩${Math.ceil(sec)}秒`;
  if (sec < 3600) return `剩${Math.ceil(sec / 60)}分`;
  // 只表达"这次还能听多久"。超过 12 小时不再给数字：长音频（课程/有声书）剩余几十小时
  // 只能取整成"剩2天/剩3天"，对用户没有决策价值，还容易被当成有效期或推广剩余天数
  const hours = sec / 3600;
  if (hours >= 12) return '';
  return `剩${hours >= 10 ? Math.round(hours) : hours.toFixed(1).replace(/\.0$/, '')}时`;
};

const percentOf = (listenTo?: number, total?: number) => {
  if (!total || total <= 0) return 0;
  const p = ((listenTo || 0) / total) * 100;
  return Math.min(100, Math.max(0, Math.round(p)));
};

/**
 * 集数标记：第1集 / 第 12 章 / 第 3 回 / 第 5 讲 / 第 2 期。
 * 历史表的 media_title 形如"小熊维尼的睡前故事 第1集"，专辑名和集数拼在一起，
 * 拆开后主标题放专辑名、副标题放集数。
 */
const EPISODE_RE = /(第\s*[0-9一二三四五六七八九十百千零]+\s*[集章回讲课期节篇])(.*)$/;

/**
 * 没有"第 N 集"时，按首个分隔符把「专辑·单集」切开。
 * 只认间隔号和冒号这类语义分隔符：英文文件名里的连字符（xxx-father-and-son）不能切，
 * 否则会把 "006_23687_father-and-son" 切成 "006_23687_father" + "and-son"。
 */
const SEPARATOR_RE = /^(.*?)[·・：:|]\s*(.+)$/;

/**
 * 从单集标题里拆出（专辑名, 集数）。
 * 拆不出来时整段作为专辑名，副标题留空——宁可少一行，也不要瞎猜。
 */
const parseTitle = (raw?: string) => {
  const text = (raw || '').trim();
  if (!text) return {album: '', episode: ''};
  const matched = text.match(EPISODE_RE);
  if (matched && matched.index && matched.index > 0) {
    const album = text.slice(0, matched.index).replace(/[\s·・:：、,，\-—_|]+$/, '').trim();
    const episode = `${matched[1]}${matched[2] || ''}`.trim();
    if (album) return {album, episode};
  }
  const separated = text.match(SEPARATOR_RE);
  if (separated) {
    const album = separated[1].trim();
    const episode = separated[2].trim();
    if (album && episode) return {album, episode};
  }
  return {album: text, episode: ''};
};

/**
 * 专辑元信息缓存：albumId -> 专辑名/封面。
 *
 * 收听历史表里 media_cover_url 是空的（写入时没带），专辑封面只存在 crms_album 上，
 * 而历史里又没有创建者ID、走不了 /album/query，所以统一用 /album/queryByIds 批量补。
 */
const albumMetaCache = new Map<string, { name?: string; coverUrl?: string }>();

/**
 * 批量补齐历史卡片对应的专辑名与封面。
 * 只查缓存里没有的 albumId，一次请求搞定；查不到也写空对象，避免反复打接口。
 */
const hydrateAlbumMeta = async (histories: MemberListenHistory[]) => {
  const ids = Array.from(
      new Set(
          (histories || [])
              .map((h) => (h?.albumId ? String(h.albumId) : ''))
              .filter((id) => !!id && !albumMetaCache.has(id)),
      ),
  );
  if (!ids.length) return;
  try {
    // 后端单次最多 50 个ID，超出按批切分（当前最多 20 条历史，正常一次就够）
    for (let i = 0; i < ids.length; i += ALBUM_META_BATCH) {
      const batch = ids.slice(i, i + ALBUM_META_BATCH);
      const {data} = await useQueryAlbumsByIds(batch);
      (data || []).forEach((album) => {
        albumMetaCache.set(String(album.id), {name: album.name, coverUrl: album.coverUrl});
      });
      batch.forEach((id) => {
        if (!albumMetaCache.has(id)) albumMetaCache.set(id, {});
      });
    }
  } catch (e) {
    console.warn('hydrate album meta failed', e);
  }
};

const buildCards = () => {
  const seen = new Set<string>();
  const list: ListenCard[] = [];

  // 1. 收听历史：按专辑去重，只保留最近一条。
  //    后端是"一集一条"的历史流，同一个专辑连听多集会重复出现，这里收敛成专辑维度。
  memberListenHistories.value
      .slice()
      .sort((a, b) => timeOf(b?.updateTime || b?.createTime) - timeOf(a?.updateTime || a?.createTime))
      .forEach((h) => {
        // 老数据可能没有 albumId，退化成按 mediaId 去重，至少不会把同一集重复展示
        const albumKey = h?.albumId ? `album-${h.albumId}` : (h?.mediaId ? `media-${h.mediaId}` : '');
        if (!albumKey || seen.has(albumKey)) return;
        seen.add(albumKey);
        // 总时长可能被后端按毫秒落库，统一换算成秒再算进度和剩余时长（见 utils/listen_duration.ts）
        const {total, listened} = normalizeListenDuration(h?.mediaTotalDuration, h?.mediaListenTo);
        // 专辑名/封面来源优先级：历史行自带字段 > 专辑接口补的 > 从集标题拆出来的
        const parsed = parseTitle(h?.mediaTitle);
        const meta = h?.albumId ? albumMetaCache.get(String(h.albumId)) : undefined;
        const albumName = ((h as any)?.albumName || '') as string;
        list.push({
          key: albumKey,
          kind: 'history',
          albumId: h?.albumId,
          mediaId: h?.mediaId,
          // memberId 是「收听人」自己，作者ID只认历史行里的 creatorMemberId 快照
          creatorMemberId: h?.creatorMemberId ? String(h.creatorMemberId) : undefined,
          // 类型快照决定点卡片进哪个详情页；老数据缺这个字段时按视频兜底
          mediaType: h?.mediaType == null ? undefined : Number(h.mediaType),
          title: albumName || meta?.name || parsed.album || h?.mediaTitle || '',
          // 副标题放集数；标题已经是专辑名但集标题拆不出集数时（如"第五回　乱蟠桃…"），整条集标题就是这一集的标识
          subtitle: parsed.episode || (meta?.name ? (h?.mediaTitle || '') : ''),
          // 历史行的 media_cover_url 基本为空，用专辑封面顶上，避免整排都是渐变占位
          cover: h?.mediaCoverUrl || meta?.coverUrl || '',
          duration: total > 0 ? total : undefined,
          percent: percentOf(listened, total),
          remainText: total > 0 ? formatRemaining(total - listened) : '',
        });
      });

  // 2. 订阅专辑：已经出现在收听历史里的专辑不再重复占位（同一专辑只留最新一条）
  memberAlbumSubscriptions.value.forEach((s) => {
    const albumKey = s?.subscribedAlbumId ? `album-${s.subscribedAlbumId}` : `sub-${s?.id}`;
    if (seen.has(albumKey)) return;
    seen.add(albumKey);
    list.push({
      key: albumKey,
      kind: 'sub',
      albumId: s?.subscribedAlbumId,
      title: s?.subscribedAlbumName || '',
      subtitle: '我的订阅',
      cover: s?.subscribedAlbumCoverUrl || '',
      percent: 0,
      remainText: '',
    });
  });

  cards.value = list.slice(0, MAX_CARDS);
};

onMounted(async () => {
  try {
    const [histories, subscriptions] = await Promise.all([
      listListenHistory('0', HISTORY_FETCH_SIZE),
      listAlbumSubscriptions('0', 8),
    ]);
    memberListenHistories.value = histories || [];
    memberAlbumSubscriptions.value = subscriptions || [];
  } catch (e) {
    console.warn('load recently listen failed', e);
    memberListenHistories.value = [];
    memberAlbumSubscriptions.value = [];
  }
  // 先补专辑封面/专辑名再建卡片，避免先渲染一排渐变占位再"闪"成图片
  await hydrateAlbumMeta(memberListenHistories.value);
  buildCards();
});

const displayTitle = (item: ListenCard) => item.albumName || item.title;
const displaySub = (item: ListenCard) => item.subtitle;

/** 封面角标文案：订阅卡片标来源，历史卡片标剩余时长；都走同一个样式，不再区分两套 */
const badgeText = (item: ListenCard) => (item.kind === 'sub' ? '订阅' : item.remainText);

const hasCover = (item: ListenCard) => !!item.cover && !failedCovers.has(item.key);
const markCoverFailed = (key: string) => failedCovers.add(key);

// 兜底封面按标题散列色相，保证同一专辑每次颜色一致
const coverHue = (item: ListenCard) => {
  const text = displayTitle(item);
  let hash = 0;
  for (let i = 0; i < text.length; i += 1) {
    hash = (hash * 31 + text.charCodeAt(i)) % 360;
  }
  return hash;
};

const isPlaying = (item: ListenCard) =>
    item.kind === 'history' && !!item.mediaId && player.track?.mediaId === item.mediaId && player.playing;

// 点卡片进详情：历史按作品类型分流，订阅进专辑详情
const open = (item: ListenCard) => {
  if (item.kind === 'history' && item.mediaId) {
    // 0=视频走作品详情，音频走声音详情：以前一律当视频，音频点进去是黑屏详情页
    const isVideo = item.mediaType == null || Number(item.mediaType) === 0;
    router.push({
      path: isVideo ? '/sound/soundDetail' : '/sound/audioDetail',
      query: {
        mediaId: item.mediaId,
        albumId: item.albumId ? String(item.albumId) : '',
        creatorMemberId: item.creatorMemberId ? String(item.creatorMemberId) : '',
      },
    });
    return;
  }
  if (item.albumId) {
    router.push({path: '/album/albumDetail', query: {albumId: item.albumId}});
  }
};

// 播放按钮与点击卡片互不干扰（按钮已 stop 冒泡）
const play = (item: ListenCard) => {
  if (item.kind === 'history' && item.mediaId) {
    // 视频条目不能塞进音频播放器「续听」（会当成音源播、且没有画面），直接进详情页播
    if (item.mediaType == null || Number(item.mediaType) === 0) {
      open(item);
      return;
    }
    // 播放队列只放音频条目：视频混进音频播放器会在「下一集」时播错东西
    const audioHistories = memberListenHistories.value.filter(
        (h) => h.mediaType != null && Number(h.mediaType) !== 0,
    );
    player.setPlaylist(audioHistories.map((h) => ({
      id: h.mediaId,
      albumId: h.albumId,
      mediaId: h.mediaId,
      // 同上：用历史行的作者快照，别把收听人ID当作者传给播放器
      creatorMemberId: h.creatorMemberId ? String(h.creatorMemberId) : undefined,
      title: h.mediaTitle,
      cover: h.mediaCoverUrl,
      // 播放器只认秒，历史行里的总时长可能是毫秒，这里先归一化
      duration: normalizeListenDuration(h.mediaTotalDuration, h.mediaListenTo).total || undefined,
    })));
    player.playTrack({
      id: item.mediaId,
      albumId: item.albumId,
      mediaId: item.mediaId,
      creatorMemberId: item.creatorMemberId,
      title: item.title,
      cover: item.cover,
      duration: item.duration,
    });
    return;
  }
  if (item.albumId) {
    void player.playAlbum({albumId: item.albumId, title: item.title, cover: item.cover});
  }
};
</script>

<style lang="scss">
.recently_listen_container {
  width: 100%;

  .section-empty {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 0.5rem;
    height: 6rem;
    background: #fff;
    border-radius: 0.8rem;
    color: #9aa4b2;
    font-size: 0.78rem;
  }

  /* 横滑行：用原生滚动 + 吸附，比 swiper 更轻，也不会出现半张卡被裁切 */
  .listen-row {
    display: flex;
    gap: 0.62rem;
    padding: 0.1rem 0.25rem 0.4rem;
    overflow-x: auto;
    scroll-snap-type: x proximity;
    -webkit-overflow-scrolling: touch;

    &::-webkit-scrollbar {
      display: none;
    }
  }

  .listen-card {
    flex: none;
    width: 5.8rem;
    scroll-snap-align: start;
    cursor: pointer;

    &:active .listen-card__cover {
      transform: scale(0.97);
    }
  }

  .listen-card__cover {
    position: relative;
    width: 5.8rem;
    height: 5.8rem;
    border-radius: 0.55rem;
    overflow: hidden;
    /* 兜底色：外链封面不可用时也能是一张"有设计感"的图（色相由标题散列而来） */
    background: linear-gradient(135deg,
        hsl(var(--cover-hue), 55%, 72%),
        hsl(calc(var(--cover-hue) + 34), 48%, 52%));
    box-shadow: 0 0.08rem 0.32rem rgba(23, 28, 38, 0.08);
    transition: transform 0.18s ease;
  }

  .listen-card__img {
    width: 100%;
    height: 100%;
    display: block;
    object-fit: cover;
  }

  /* 无封面时的兜底：渐变底 + 音符图标，比灰底占位图更像个封面 */
  .listen-card__fallback {
    position: absolute;
    inset: 0;
    display: flex;
    align-items: center;
    justify-content: center;
    color: rgba(255, 255, 255, 0.9);
  }

  .listen-card__play {
    position: absolute;
    right: 0.22rem;
    bottom: 0.22rem;
    width: 1.3rem;
    height: 1.3rem;
    padding: 0;
    border: 0;
    border-radius: 50%;
    display: flex;
    align-items: center;
    justify-content: center;
    background: rgba(23, 28, 38, 0.55);
    color: #fff;
    backdrop-filter: blur(2px);
  }

  /* 封面角标：订阅来源与剩余时长共用一套「半透明深底 + 白字」样式，
     位置统一压在左下角，和右下角播放键形成对称，不再一金一黑互相打架 */
  .listen-card__badge {
    position: absolute;
    left: 0.22rem;
    bottom: 0.24rem;
    padding: 0.02rem 0.26rem;
    border-radius: 0.28rem;
    font-size: 0.54rem;
    line-height: 1.5;
    color: #fff;
    background: rgba(23, 28, 38, 0.5);
    backdrop-filter: blur(2px);
  }

  .listen-card__bar {
    position: absolute;
    left: 0;
    right: 0;
    bottom: 0;
    height: 0.13rem;
    background: rgba(255, 255, 255, 0.4);

    &-fill {
      display: block;
      height: 100%;
      background: $brand-gradient;
    }
  }

  .listen-card__title {
    margin-top: 0.36rem;
    /* 固定两行高度：专辑名一行/两行时下面的集数仍然对齐 */
    min-height: 1.85rem;
    font-size: 0.7rem;
    font-weight: 600;
    line-height: 1.32;
    color: #1f2b3d;
    display: -webkit-box;
    -webkit-line-clamp: 2;
    -webkit-box-orient: vertical;
    overflow: hidden;
  }

  .listen-card__sub {
    margin-top: 0.12rem;
    /* 集数可能拆不出来，留最小高度保证各卡片底部对齐 */
    min-height: 0.78rem;
    font-size: 0.58rem;
    line-height: 1.3;
    color: #9aa4b2;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
}
</style>
