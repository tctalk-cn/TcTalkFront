<template>
  <div class="board-page">
    <!-- 榜单从首页推荐/发现页等入口进入：有来源就 back()，只把首页推荐当深链兜底 -->
    <HeaderTop
        go-back="true"
        variant="light"
        :head-title="board.title"
        :accent="board.accent"
        go-back-fallback="/home/recommend"
    />

    <!-- 榜单头部：浅底 + 主题色点缀，和其它二级页保持同一套视觉 -->
    <section class="board-hero" :style="heroStyle">
      <div class="board-hero__icon" :style="{background: board.bg}">
        <van-icon :name="board.icon" size="1.1rem" color="#fff"/>
      </div>
      <div class="board-hero__text">
        <h2>{{ board.title }}</h2>
        <p>{{ board.desc }}</p>
      </div>
      <span v-if="total" class="board-hero__pill">{{ numberFormat(total) }} 张</span>
    </section>

    <van-pull-refresh v-model="refreshing" @refresh="onRefresh">
      <van-list
          v-model:loading="loading"
          :finished="finished"
          finished-text="没有更多了"
          :immediate-check="false"
          @load="load()"
      >
        <div v-if="albums.length" class="album-grid">
          <article v-for="item in albums" :key="item.id" class="album-item" @click="goDetail(item)">
            <div class="album-item__cover">
              <van-image :src="item.coverUrl" :alt="item.name" fit="cover"/>
              <span class="album-item__rank" :class="{'is-top': item.rank <= 3}">{{ item.rank }}</span>
              <span class="album-item__plays">
                <van-icon name="play" size="10"/>
                {{ numberFormat(item.viewsCount) }}
              </span>
            </div>
            <h3 class="album-item__title">{{ item.name || '未命名专辑' }}</h3>
            <p class="album-item__anchor">
              <van-icon name="user-o" size="10"/>
              <span>{{ item.creatorNickname || '同辰主播' }}</span>
            </p>
          </article>
        </div>

        <van-empty v-else-if="!loading" description="该榜单暂无内容"/>
      </van-list>
    </van-pull-refresh>
  </div>
</template>

<script setup lang="ts">
import {computed, ref, watch} from "vue";
import {useRoute, useRouter} from "vue-router";
import HeaderTop from "@/components/layout/header/HeaderTop.vue";
import {
  useChildrenRecommendAlbums,
  useHottestFreeReviewsRecommendAlbums,
  useLatestHotRecommendAlbums,
  useMostPositiveReviewsRecommendAlbums,
  useMusicRecommendAlbums,
  usePersonalRecommendAlbums,
  usePopularRecommendAlbums,
} from "@/api/recommend/recommend_api.ts";
import {useNumberFormat} from "@/utils/number.ts";

interface AlbumItem {
  id: string;
  name: string;
  coverUrl: string;
  creatorNickname: string;
  creatorMemberId: string;
  viewsCount: number;
  rank: number;
}

interface BoardConfig {
  title: string;
  desc: string;
  icon: string;
  bg: string;
  accent: string;
  /** 榜单分页接口；channelId 不传表示全站榜单 */
  load: (pageNum: number, pageSize: number) => Promise<any>;
}

/** 榜单 key 与首页 Ranking.vue 里传给 RankingList 的 board-type 一一对应 */
const BOARDS: Record<string, BoardConfig> = {
  recommend: {
    title: '推荐榜', desc: '按你的收听与订阅偏好排出的优质专辑', icon: 'award-o',
    bg: 'linear-gradient(135deg,#ffb26b,#ff7a45)', accent: '#ff7a45',
    load: (pageNum, pageSize) => usePersonalRecommendAlbums(pageNum, pageSize),
  },
  children: {
    title: '儿童榜', desc: '家长和孩子都在听的儿童内容', icon: 'gift-o',
    bg: 'linear-gradient(135deg,#7ecbff,#2b8ef0)', accent: '#2b8ef0',
    load: (pageNum, pageSize) => useChildrenRecommendAlbums(pageNum, pageSize),
  },
  music: {
    title: '音乐榜', desc: '热度最高的音乐专辑与歌单', icon: 'music-o',
    bg: 'linear-gradient(135deg,#b39dff,#7a5cf0)', accent: '#7a5cf0',
    load: (pageNum, pageSize) => useMusicRecommendAlbums(pageNum, pageSize),
  },
  popular: {
    title: '今日人气最高', desc: '今天播放与订阅增长最快的内容', icon: 'fire-o',
    bg: 'linear-gradient(135deg,#ff8f8f,#f2453d)', accent: '#f2453d',
    // 榜单为全站榜，不限定频道
    load: (pageNum, pageSize) => usePopularRecommendAlbums(null as unknown as string, pageNum, pageSize),
  },
  latest: {
    title: '今日最新热品', desc: '最近上架且正在起量的新专辑', icon: 'hot-o',
    bg: 'linear-gradient(135deg,#7ee0b8,#22a976)', accent: '#22a976',
    load: (pageNum, pageSize) => useLatestHotRecommendAlbums(null as unknown as string, pageNum, pageSize),
  },
  mostPositive: {
    title: '今日好评最多', desc: '听众口碑最好的专辑', icon: 'good-job-o',
    bg: 'linear-gradient(135deg,#ffd479,#f0a52a)', accent: '#f0a52a',
    load: (pageNum, pageSize) => useMostPositiveReviewsRecommendAlbums(pageNum, pageSize),
  },
  hottestFree: {
    title: '今日最热免费金品', desc: '免费可听的高热内容', icon: 'new-o',
    bg: 'linear-gradient(135deg,#69d6d0,#1aa9a2)', accent: '#1aa9a2',
    load: (pageNum, pageSize) => useHottestFreeReviewsRecommendAlbums(pageNum, pageSize),
  },
};

const PAGE_SIZE = 12;

const route = useRoute();
const router = useRouter();
const numberFormat = useNumberFormat;

const type = computed(() => String(route.params.type || 'recommend'));
const board = computed<BoardConfig>(() => BOARDS[type.value] || BOARDS.recommend);

// 头部主题色转浅色底，避免整块高饱和渐变
const hexToRgba = (hex: string, alpha: number) => {
  const value = (hex || '').replace('#', '');
  const r = parseInt(value.slice(0, 2), 16) || 0;
  const g = parseInt(value.slice(2, 4), 16) || 0;
  const b = parseInt(value.slice(4, 6), 16) || 0;
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
};
const heroStyle = computed(() => ({
  '--accent': board.value.accent,
  '--accent-soft': hexToRgba(board.value.accent, 0.12),
  '--accent-line': hexToRgba(board.value.accent, 0.2),
}));

const albums = ref<AlbumItem[]>([]);
const total = ref(0);
const pageNum = ref(1);
const loading = ref(false);
const finished = ref(false);
const refreshing = ref(false);

// 切榜单/快速翻页时丢弃过期响应，避免上一榜的数据串到当前榜
let requestSeq = 0;

/**
 * 榜单接口返回的是 Album（id/name），统一成列表卡片需要的结构，
 * rank 用「已加载条数 + 序号」保证翻页后名次连续。
 */
const normalize = (raw: any, rank: number): AlbumItem => ({
  id: String(raw?.id ?? raw?.albumId ?? ''),
  name: raw?.name ?? raw?.albumTitle ?? '',
  coverUrl: raw?.coverUrl ?? '',
  creatorNickname: raw?.creatorNickname ?? raw?.creatorName ?? '',
  creatorMemberId: String(raw?.creatorMemberId ?? ''),
  viewsCount: Number(raw?.viewsCount ?? 0) || 0,
  rank,
});

/**
 * 加载一页榜单。
 * @param reset true=下拉刷新或切换榜单，从第一页重来
 */
const load = async (reset = false) => {
  const seq = ++requestSeq;
  if (reset) {
    albums.value = [];
    total.value = 0;
    pageNum.value = 1;
    finished.value = false;
  }
  if (finished.value) {
    loading.value = false;
    refreshing.value = false;
    return;
  }
  try {
    const {data} = await board.value.load(pageNum.value, PAGE_SIZE);
    if (seq !== requestSeq) return;
    const list: any[] = data?.list ?? [];
    total.value = Number(data?.total ?? 0);
    const startRank = albums.value.length + 1;
    list.forEach((raw, index) => albums.value.push(normalize(raw, startRank + index)));
    const reachedEnd = !list.length || list.length < PAGE_SIZE
        || (total.value > 0 && albums.value.length >= total.value);
    if (reachedEnd) {
      finished.value = true;
    } else {
      pageNum.value += 1;
    }
  } catch (e) {
    console.warn('load ranking board failed', e);
    // 失败就停止继续加载，避免底部反复重试
    finished.value = true;
  } finally {
    if (seq === requestSeq) {
      loading.value = false;
      refreshing.value = false;
    }
  }
};

const onRefresh = () => {
  refreshing.value = true;
  load(true);
};

const goDetail = (item: AlbumItem) => {
  router.push({
    path: '/album/albumDetail',
    query: {albumId: item.id, albumCreatorMemberId: item.creatorMemberId},
  });
};

// 同一路由内切换榜单类型时重新拉取
watch(type, () => {
  load(true);
}, {immediate: true});
</script>

<style lang="scss" scoped>
.board-page {
  padding: 0 0.5rem 0.8rem;
}

.board-hero {
  margin: 0.6rem 0;
  padding: 0.7rem 0.8rem;
  display: flex;
  align-items: center;
  gap: 0.6rem;
  border-radius: 0.8rem;
  background: var(--accent-soft, rgba(26, 155, 245, 0.12));
  border: 1px solid var(--accent-line, rgba(26, 155, 245, 0.2));

  &__icon {
    flex-shrink: 0;
    width: 2.1rem;
    height: 2.1rem;
    border-radius: 0.7rem;
    display: flex;
    align-items: center;
    justify-content: center;
    box-shadow: 0 0.15rem 0.3rem rgba(0, 0, 0, 0.12);
  }

  &__text {
    flex: 1;
    min-width: 0;

    h2 {
      font-size: 0.95rem;
      font-weight: 700;
      color: #222;
      line-height: 1.25;
      margin: 0;
    }

    p {
      margin: 0.12rem 0 0;
      font-size: 0.68rem;
      color: #8a8a84;
      line-height: 1.3;
    }
  }

  &__pill {
    flex-shrink: 0;
    padding: 0.1rem 0.4rem;
    border-radius: 999px;
    background: #fff;
    color: var(--accent, #1a9bf5);
    font-size: 0.62rem;
    line-height: 1.4;
  }
}

.album-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 0.5rem;
}

.album-item {
  background: #fff;
  border-radius: 0.7rem;
  padding: 0.36rem;
  box-shadow: 0 0.1rem 0.28rem rgba(0, 0, 0, 0.06);

  &__cover {
    position: relative;
    width: 100%;
    aspect-ratio: 1 / 1;
    border-radius: 0.55rem;
    overflow: hidden;
    background: #f2f2f2;

    :deep(.van-image) {
      width: 100%;
      height: 100%;
      display: block;
    }
  }

  &__rank {
    position: absolute;
    left: 0.2rem;
    top: 0.2rem;
    min-width: 0.95rem;
    height: 0.95rem;
    padding: 0 0.16rem;
    border-radius: 0.28rem;
    background: rgba(33, 33, 33, 0.68);
    color: #fff;
    font-size: 0.6rem;
    line-height: 0.95rem;
    text-align: center;

    &.is-top {
      background: linear-gradient(135deg, #ffb26b, #ff7a45);
    }
  }

  &__plays {
    position: absolute;
    right: 0.2rem;
    bottom: 0.2rem;
    display: inline-flex;
    align-items: center;
    gap: 0.08rem;
    padding: 0 0.24rem;
    border-radius: 999px;
    background: rgba(0, 0, 0, 0.42);
    color: #fff;
    font-size: 0.58rem;
    line-height: 1.1rem;
  }

  &__title {
    margin: 0.3rem 0 0;
    font-size: 0.72rem;
    font-weight: 500;
    color: #212121;
    line-height: 1.25;
    display: -webkit-box;
    -webkit-line-clamp: 2;
    -webkit-box-orient: vertical;
    overflow: hidden;
  }

  &__anchor {
    margin: 0.16rem 0 0;
    display: flex;
    align-items: center;
    gap: 0.1rem;
    font-size: 0.6rem;
    color: #9a9a94;
    overflow: hidden;

    span {
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
  }
}
</style>
