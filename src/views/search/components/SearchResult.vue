<template>
  <div class="search-result-page">
    <!-- ① 最佳匹配 -->
    <section v-if="bestMatchAlbum" class="panel best">
      <div class="panel__head">
        <h2>最佳匹配</h2>
        <span class="panel__sub">与「{{ doRealQuery }}」最相关</span>
      </div>

      <div class="best__body">
        <router-link class="best__cover"
                     :to='{path: "/album/albumDetail", query: {albumId: bestMatchAlbum.id, albumCreatorMemberId: bestMatchAlbum.creatorMemberId}}'
                     @click="reportItemClick(bestMatchAlbum, 1)">
          <van-image :src="bestMatchAlbum.coverUrl" :alt="bestMatchAlbum.name" fit="cover"/>
        </router-link>

        <div class="best__info">
          <h3 class="best__title" @click="goDetail(bestMatchAlbum)">{{ bestMatchAlbum.name }}</h3>
          <p class="best__desc">
            <van-text-ellipsis :content="bestMatchAlbum.remark || '这张专辑还没有简介'"
                               expand-text="展开" collapse-text="收起" rows="2"/>
          </p>
          <div class="best__meta">
            <span class="fee-badge" :class="`fee-badge--${feeOf(bestMatchAlbum).tone}`">
              {{ feeOf(bestMatchAlbum).text }}
            </span>
            <van-tag color="#fff2e8" text-color="#d9660e" round>好评如潮</van-tag>
            <span class="meta-item">
              <van-icon name="play-circle-o"/>{{ formatCount(bestMatchAlbum.viewsCount) }}
            </span>
            <span class="meta-item" v-if="bestMatchAlbum.subscriptionCount != null">
              <van-icon name="star-o"/>{{ formatCount(bestMatchAlbum.subscriptionCount) }}
            </span>
          </div>
        </div>
      </div>

      <div class="best__actions">
        <button type="button" class="btn btn--primary" :disabled="playingId === albumIdOf(bestMatchAlbum)"
                @click="playBest">
          <van-icon name="play" v-if="!resumeText"/>
          <van-icon name="play-circle-o" v-else/>
          <span v-if="playingId === albumIdOf(bestMatchAlbum)">正在打开…</span>
          <span v-else-if="resumeText">续播 · {{ resumeText }}</span>
          <span v-else>播放专辑</span>
        </button>
        <button type="button" class="btn btn--ghost" :class="{'is-on': isSubscribed}" @click="isSubscribed ? unsubscribe() : subscribe()">
          <van-icon :name="isSubscribed ? 'star' : 'star-o'"/>
          <span>{{ isSubscribed ? '已订阅' : '免费订阅' }}</span>
        </button>
      </div>
    </section>

    <!-- ② 同类专辑：横向滑动，避免多列小卡挤在一列里 -->
    <section v-if="relatedAlbums.length" class="panel">
      <div class="panel__head">
        <h2>同类专辑</h2>
        <span class="panel__sub">听过的人也在听</span>
      </div>
      <div class="related-scroll">
        <div v-for="(album, index) in relatedAlbums" :key="album.albumId || album.id || index"
             class="mini-album" @click="goRelated(album)">
          <div class="mini-album__cover">
            <van-image :src="album.coverUrl" fit="cover"/>
          </div>
          <p class="mini-album__name">{{ album.albumTitle || album.name }}</p>
          <p class="mini-album__meta" v-if="album.viewsCount != null">
            {{ formatCount(album.viewsCount) }} 播放
          </p>
        </div>
      </div>
    </section>

    <!-- ③ 专辑列表 -->
    <section class="panel panel--list">
      <div class="panel__head">
        <h2>{{ title || '专辑' }}</h2>
        <span class="panel__sub" v-if="realSearchResult.length">已加载 {{ realSearchResult.length }} 个</span>
      </div>

      <van-pull-refresh v-model="refreshing" @refresh="onRefresh">
        <van-list
            v-model:loading="loading"
            :finished="finished"
            :finished-text="realSearchResult.length ? '没有更多了' : ''"
            @load="loadSearchResultData('load')"
        >
          <div v-for="(item, index) in realSearchResult"
               :key="item.id"
               v-exposure="{album: item, position: index + 1}"
               class="album-row"
               @click="goDetail(item)">
            <span class="album-row__rank" :class="{'is-top': index < 3}">{{ index + 1 }}</span>
            <div class="album-row__cover">
              <van-image :src="item.coverUrl" :alt="item.name" fit="cover"/>
            </div>
            <div class="album-row__info">
              <h3 class="album-row__title">{{ item.name }}</h3>
              <p class="album-row__desc">{{ item.remark || '这张专辑还没有简介' }}</p>
              <div class="album-row__meta">
                <span class="fee-badge" :class="`fee-badge--${feeOf(item).tone}`">{{ feeOf(item).text }}</span>
                <span class="meta-item"><van-icon name="play-circle-o"/>{{ formatCount(item.viewsCount) }}</span>
                <span class="meta-item" v-if="item.subscriptionCount != null">
                  <van-icon name="star-o"/>{{ formatCount(item.subscriptionCount) }}
                </span>
              </div>
            </div>
            <button type="button" class="row-play"
                    :disabled="playingId === albumIdOf(item)"
                    @click.stop="playAlbum(item, index + 1)">
              <van-loading v-if="playingId === albumIdOf(item)" size="0.7rem" color="#fff"/>
              <van-icon v-else name="play"/>
            </button>
          </div>
        </van-list>

        <div v-if="!loading && finished && !realSearchResult.length" class="empty-panel">
          <van-icon name="search"/>
          <p>没有找到相关专辑</p>
          <span>换个关键词，或切到「作品」看看单集命中</span>
        </div>
      </van-pull-refresh>
    </section>
  </div>
</template>

<script setup lang="ts">
import {computed, ref, toRefs, watch} from "vue";
import {useRouter} from "vue-router";
import {showToast} from "vant";
import {Album} from "@/models/album.ts";
import {useRecallStore} from "@/stores/recall_store.ts";
import {useSearchStore} from "@/stores/search_store.ts";
import {useAlbumStore} from "@/stores/album_store.ts";
import {useProfileStore} from "@/stores/member_store.ts";
import {MemberListenHistory} from "@/models/member_listen_history.ts";
import {createTraceId, observeExposure, setBehaviorAttribution, trackClick} from "@/utils/behavior_tracking.ts";

const refreshing = ref(false);
const loading = ref(false);
const finished = ref(false);
const router = useRouter();
const isSubscribed = ref<Boolean>(false);
const albumStore = useAlbumStore();
const {
  addSubscription,
  cancelSubscription,
  isSubscribedByMember,
  lastListenHistory,
} = albumStore;

const props = defineProps<{
  title: string,
  doRealQuery: string,
  /** 可选频道限定：发现页等内容语境下限定频道召回，空串表示全站 */
  channelId?: string,
}>();

/**
 * 命中总数上抛：搜索结果页用它显示"专辑（12）"，并在专辑零命中时把默认 tab 让给作品。
 */
const emit = defineEmits<{ (e: 'total', value: number): void }>();

const {
  realSearchPage,
  bestSearchByKeyword
} = useSearchStore();

const {memberInfo} = toRefs(useProfileStore());
const {loadMemberInfo} = useProfileStore();
const {similarRecommend} = useRecallStore();
const bestMatchAlbum = ref<Album>(null);
const realSearchResult = ref<Album[]>([]);
const searchParam = {pageNum: 0, pageSize: 10,};
const latestListenHistory = ref<MemberListenHistory>(null);
const relatedAlbums = ref<any[]>([]);
/** 正在打开播放页的专辑 id，用于按钮 loading，避免重复点击 */
const playingId = ref('');

// 加载专辑数据
const loadSearchResultData = async (type = 'refresh') => {
  if (type === 'refresh') {
    // 重置分页和状态
    searchParam.pageNum = 1;
    finished.value = false; // 确保可以重新加载更多数据
  } else {
    searchParam.pageNum++; // 加载下一页
  }
  // 开始加载数据
  loading.value = true;
  try {
    const page: any = await realSearchPage(props.doRealQuery, props.channelId || "", searchParam.pageNum, searchParam.pageSize);
    const albums: Album[] = page?.list || [];
    if (type === 'refresh') {
      realSearchResult.value = albums;
      // 只有刷新（新关键词）时才回传总数，翻页时总数不变，避免重复通知
      emit('total', Number(page?.total || 0));
    } else {
      realSearchResult.value = realSearchResult.value.concat(albums);
    }

    // 判断是否还有更多数据
    if (!albums || albums.length < searchParam.pageSize) {
      finished.value = true; // 数据已全部加载完毕
    }
  } catch (error) {
    console.error("加载数据失败：", error);
    if (type !== 'refresh') {
      searchParam.pageNum--; // 回滚页码，避免跳过页
    }
    // 专辑侧挂了也要让结果页知道"这维度没有结果"，否则不会把默认 tab 让给作品
    if (type === 'refresh') {
      emit('total', 0);
    }
    finished.value = true;
  } finally {
    loading.value = false;
    if (type === 'refresh') {
      refreshing.value = false; // 停止下拉刷新状态
    }
  }
};

const albumIdOf = (album: any) => String(album?.id || album?.albumId || '');
const creatorOf = (album: any) => String(album?.creatorMemberId || '');
const formatCount = (value: any): string => {
  const count = Number(value) || 0;
  if (count >= 100000000) return `${(count / 100000000).toFixed(1).replace(/\.0$/, '')}亿`;
  if (count >= 10000) return `${(count / 10000).toFixed(1).replace(/\.0$/, '')}万`;
  return String(count);
};
const resumeText = computed(() => latestListenHistory.value?.mediaTitle || '');

/**
 * 费用标签：搜索接口（EsAlbum）只保证返回 paid，feeType/price 属于后加字段，
 * 老索引文档可能是空串或 undefined，所以按 feeType → paid 的优先级降级，
 * 保证任何一条结果都有"免费/付费"结论，不会出现空白。
 */
const feeOf = (album: any): { text: string, tone: 'free' | 'paid' | 'vip' } => {
  const feeType = String(album?.feeType || '').toUpperCase();
  if (feeType.includes('VIP')) return {text: '会员专享', tone: 'vip'};
  if (feeType === 'FREE') return {text: '免费', tone: 'free'};
  if (feeType === 'PAID' || album?.paid) {
    const price = Number(album?.price);
    if (price > 0) {
      // 单集计价要带上"集"，否则用户会误以为是整张专辑的价格
      const unit = String(album?.priceUnit || '').toUpperCase() === 'EPISODE' ? '/集' : '';
      return {text: `付费 ¥${formatPrice(price)}${unit}`, tone: 'paid'};
    }
    return {text: '付费', tone: 'paid'};
  }
  return {text: '免费', tone: 'free'};
};

/** 价格去掉无意义的小数位：12.00 → 12，12.50 → 12.5 */
const formatPrice = (price: number): string => {
  return String(Math.round(price * 100) / 100);
};

const goDetail = (album: any) => {
  const albumId = albumIdOf(album);
  if (!albumId) return;
  router.push({
    path: "/album/albumDetail",
    query: {albumId, albumCreatorMemberId: creatorOf(album)},
  });
};

const goRelated = (album: any) => {
  const albumId = String(album?.albumId || album?.id || '');
  if (!albumId) return;
  router.push({
    path: "/album/albumDetail",
    query: {albumId, albumCreatorMemberId: String(album?.creatorMemberId || '')},
  });
};

const reportItemClick = (album: any, position: number) => trackClick({
  event: "MEMBER_CLICK_EVENT",
  albumId: albumIdOf(album),
  creatorMemberId: album?.creatorMemberId,
  scene: "search",
  position,
  keyword: props.doRealQuery,
});

const exposureStops = new WeakMap<HTMLElement, () => void>();
const vExposure = {
  mounted(el: HTMLElement, binding: any) {
    const album = binding.value.album;
    const stop = observeExposure(
        el,
        albumIdOf(album),
        "search",
        binding.value.position || 1,
        props.doRealQuery,
        album?.creatorMemberId,
    );
    exposureStops.set(el, stop);
  },
  unmounted(el: HTMLElement) {
    exposureStops.get(el)?.();
    exposureStops.delete(el);
  },
};

/**
 * 播放：和专辑详情页的「直接播放」走同一条路径——
 * 取该专辑第一条音频，跳转声音详情页播放，而不是弹出全局播放器。
 */
const playAlbum = async (album: any, position = 1) => {
  const albumId = albumIdOf(album);
  if (!albumId || playingId.value) return;
  reportItemClick(album, position);
  playingId.value = albumId;
  try {
    const data: any = await albumStore.listMediaByAlbum(albumId, '0', 20, -1);
    const list: any[] = data?.list || [];
    // 专辑里可能混排视频，优先第一条音频（mediaType 0 为视频）
    const first = list.find((m: any) => Number(m.mediaType) !== 0) || list[0];
    if (!first?.id) {
      showToast('该专辑暂无可播放内容');
      return;
    }
    await router.push({
      path: '/sound/audioDetail',
      query: {
        albumId,
        mediaId: String(first.id),
        creatorMemberId: String(first.creatorMemberId || creatorOf(album)),
      },
    });
  } catch (e) {
    showToast('打开播放页失败，请稍后重试');
  } finally {
    playingId.value = '';
  }
};
const playBest = () => bestMatchAlbum.value && playAlbum(bestMatchAlbum.value);

const subscribe = async () => {
  if (!bestMatchAlbum.value) return;
  const album = bestMatchAlbum.value;
  try {
    await addSubscription(album.creatorMemberId, album.id);
  } catch { /* 后端未连接时仅更新本地状态 */ }
  isSubscribed.value = true;
};
const unsubscribe = async () => {
  if (!bestMatchAlbum.value) return;
  const album = bestMatchAlbum.value;
  try {
    await cancelSubscription(album.creatorMemberId, album.id);
  } catch { /* 后端未连接时仅更新本地状态 */ }
  isSubscribed.value = false;
};

// 监听 props.doRealQuery 的变化
watch(
    () => props.doRealQuery,
    async (newVal, oldVal) => {
      if (!newVal) return;
      setBehaviorAttribution({
        traceId: createTraceId(),
        scene: "search",
        keyword: newVal,
      });
      // 关键词变了必须重拉列表：van-list 只在挂载/滚动时触发 load，
      // 之前这里只刷新了最佳匹配，列表会一直停在上一个关键词的作品上
      if (oldVal !== undefined && newVal !== oldVal) {
        realSearchResult.value = [];
        relatedAlbums.value = [];
        bestMatchAlbum.value = null;
        finished.value = false;
        loading.value = false;
        loadSearchResultData('refresh');
      }
      // 最佳匹配优先展示，不等待会员信息接口（后端不可用时可能长时间挂起）
      try {
        bestMatchAlbum.value = await bestSearchByKeyword(newVal, props.channelId || "");
      } catch {
        bestMatchAlbum.value = null;
      }
      loadMemberInfo().catch(() => { /* 未登录时忽略 */ });
      const albumId = bestMatchAlbum.value ? albumIdOf(bestMatchAlbum.value) : '';
      if (albumId) {
        try {
          relatedAlbums.value = await similarRecommend(creatorOf(bestMatchAlbum.value), albumId, 1, 6);
        } catch { relatedAlbums.value = []; }
        try { latestListenHistory.value = await lastListenHistory(albumId); } catch { latestListenHistory.value = null; }
        try { isSubscribed.value = await isSubscribedByMember(String(memberInfo.value?.id || ''), albumId); } catch { isSubscribed.value = false; }
      } else {
        relatedAlbums.value = [];
      }
    },
    {immediate: true} // 可选，首次挂载时是否执行
);

// 刷新
const onRefresh = () => {
  // 清空数据
  finished.value = false;
  // 重新加载
  loading.value = false;
  // 刷新
  refreshing.value = true;
  loadSearchResultData();
}
</script>

<style lang="scss" scoped>
.search-result-page {
  display: flex;
  flex-direction: column;
  gap: 0.6rem;
  padding: 0.2rem 0 0.6rem;
}

/* 通用白色面板 */
.panel {
  padding: 0.75rem 0.8rem 0.85rem;
  border-radius: 1rem;
  background: #fff;
  box-shadow: 0 2px 10px rgba(23, 28, 38, 0.04);

  &--list {
    padding-bottom: 0.4rem;
  }

  &__head {
    display: flex;
    align-items: baseline;
    justify-content: space-between;
    margin-bottom: 0.6rem;

    h2 {
      margin: 0;
      font-size: 0.86rem;
      font-weight: 700;
      color: #1f2b3d;
    }
  }

  &__sub {
    font-size: 0.64rem;
    color: #9aa4b2;
  }
}

/* 通用 meta */
.meta-item {
  display: inline-flex;
  align-items: center;
  gap: 0.14rem;
  font-size: 0.64rem;
  color: #9aa4b2;

  .van-icon {
    font-size: 0.72rem;
    color: #b6bfcc;
  }
}

/* 费用标签：三档颜色区分，浅底细边，扫描列表时能一眼分出免费/付费/会员 */
.fee-badge {
  flex: none;
  display: inline-flex;
  align-items: center;
  height: 0.98rem;
  padding: 0 0.28rem;
  border: 1px solid transparent;
  border-radius: 0.3rem;
  font-size: 0.58rem;
  font-weight: 600;
  line-height: 1;
  letter-spacing: 0.01rem;
  white-space: nowrap;

  &--free {
    border-color: #d8efe2;
    background: #eef9f2;
    color: #1a9c5b;
  }

  &--paid {
    border-color: #ffe1c9;
    background: #fff4ea;
    color: #d9660e;
  }

  &--vip {
    border-color: #f0e2c4;
    background: #fbf5e8;
    color: #a97c2f;
  }
}

/* ① 最佳匹配 */
.best {
  background: linear-gradient(160deg, #fff8f2 0%, #ffffff 55%);

  &__body {
    display: flex;
    gap: 0.7rem;
  }

  &__cover {
    flex: none;
    display: block;
    width: 5.2rem;
    height: 5.2rem;
    border-radius: 0.8rem;
    overflow: hidden;
    background: #eef1f6;

    :deep(.van-image) {
      width: 100%;
      height: 100%;
      display: block;
    }
  }

  &__info {
    flex: 1;
    min-width: 0;
    display: flex;
    flex-direction: column;
    justify-content: space-between;
  }

  &__title {
    margin: 0;
    font-size: 0.95rem;
    font-weight: 700;
    line-height: 1.35;
    color: #1f2b3d;
    display: -webkit-box;
    -webkit-line-clamp: 2;
    -webkit-box-orient: vertical;
    overflow: hidden;
  }

  &__desc {
    margin: 0.3rem 0 0.4rem;
    font-size: 0.7rem;
    line-height: 1.55;
    color: #8d97a6;
  }

  &__meta {
    display: flex;
    align-items: center;
    gap: 0.55rem;
  }

  &__actions {
    display: flex;
    gap: 0.5rem;
    margin-top: 0.75rem;
  }
}

/* 按钮 */
.btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 0.25rem;
  height: 2.1rem;
  padding: 0 0.9rem;
  border: none;
  border-radius: 999px;
  font-size: 0.76rem;
  font-weight: 600;

  &--primary {
    flex: 1;
    background: linear-gradient(135deg, #ffb27a 0%, #ff7a1a 100%);
    color: #fff;
    box-shadow: 0 0.16rem 0.4rem rgba(255, 122, 26, 0.28);

    &:disabled {
      opacity: 0.7;
      box-shadow: none;
    }
  }

  &--ghost {
    flex: none;
    min-width: 5.4rem;
    border: 1px solid #ffe0ec;
    background: #fff6fa;
    color: #ff4d88;

    &.is-on {
      border-color: #ff4d88;
      background: #ff4d88;
      color: #fff;
    }
  }
}

/* ② 同类专辑：横向滑动 */
.related-scroll {
  display: flex;
  gap: 0.6rem;
  overflow-x: auto;
  padding-bottom: 0.1rem;
  scrollbar-width: none;

  &::-webkit-scrollbar {
    display: none;
  }
}

.mini-album {
  flex: 0 0 auto;
  width: 4.6rem;

  &__cover {
    width: 4.6rem;
    height: 4.6rem;
    border-radius: 0.6rem;
    overflow: hidden;
    background: #eef1f6;

    :deep(.van-image) {
      width: 100%;
      height: 100%;
      display: block;
    }
  }

  &__name {
    margin: 0.32rem 0 0;
    font-size: 0.7rem;
    line-height: 1.35;
    color: #2f3a4b;
    display: -webkit-box;
    -webkit-line-clamp: 2;
    -webkit-box-orient: vertical;
    overflow: hidden;
  }

  &__meta {
    margin: 0.16rem 0 0;
    font-size: 0.6rem;
    color: #9aa4b2;
  }
}

/* ③ 专辑列表 */
.album-row {
  display: flex;
  align-items: center;
  gap: 0.6rem;
  padding: 0.65rem 0.05rem;
  border-bottom: 1px solid #f4f6f9;

  &:last-child {
    border-bottom: none;
  }

  &__rank {
    flex: none;
    width: 1rem;
    text-align: center;
    font-size: 0.72rem;
    font-weight: 700;
    color: #c3cad6;
    font-variant-numeric: tabular-nums;

    &.is-top {
      color: #ff7a1a;
    }
  }

  &__cover {
    flex: none;
    width: 4.2rem;
    height: 4.2rem;
    border-radius: 0.6rem;
    overflow: hidden;
    background: #eef1f6;

    :deep(.van-image) {
      width: 100%;
      height: 100%;
      display: block;
    }
  }

  &__info {
    flex: 1;
    min-width: 0;
  }

  &__title {
    margin: 0;
    font-size: 0.82rem;
    font-weight: 600;
    line-height: 1.35;
    color: #1f2b3d;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  &__desc {
    margin: 0.22rem 0 0.3rem;
    font-size: 0.68rem;
    line-height: 1.5;
    color: #9aa4b2;
    display: -webkit-box;
    -webkit-line-clamp: 2;
    -webkit-box-orient: vertical;
    overflow: hidden;
  }

  &__meta {
    display: flex;
    gap: 0.55rem;
  }
}

.row-play {
  flex: none;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 1.9rem;
  height: 1.9rem;
  border: none;
  border-radius: 50%;
  background: linear-gradient(135deg, #ffb27a 0%, #ff7a1a 100%);
  color: #fff;
  box-shadow: 0 0.14rem 0.34rem rgba(255, 122, 26, 0.26);

  .van-icon {
    font-size: 0.78rem;
    margin-left: 0.06rem;
  }

  &:disabled {
    opacity: 0.7;
  }
}

/* 空态 */
.empty-panel {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.2rem;
  padding: 2rem 0 1.6rem;
  color: #9aa4b2;

  .van-icon {
    font-size: 1.6rem;
    color: #dfe4ec;
  }

  p {
    margin: 0.2rem 0 0;
    font-size: 0.8rem;
    color: #5d6a7e;
  }

  span {
    font-size: 0.66rem;
  }
}
</style>