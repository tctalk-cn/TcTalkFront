<template>
  <div class="recommend-container">
    <!-- 真实频道视图：/home/recommend?channelId=<正数>，按频道筛选 -->
    <template v-if="channelId">
      <div class="channel-header">
        <div class="channel-header__name">{{ channelName || '频道' }}</div>
      </div>

      <!-- 二级分类宫格：首屏只取前两排题材，末位「全部」进入分类全量页（含三级分类） -->
      <section v-if="categories.length" class="channel-cats">
        <button type="button" class="channel-cats__item" @click="goRanking">
          <span>排行榜</span>
        </button>
        <button
            v-for="cat in visibleCategories"
            :key="cat.id"
            type="button"
            class="channel-cats__item"
            @click="goCategory(cat)"
        >
          <span>{{ cat.name }}</span>
        </button>
        <button type="button" class="channel-cats__item channel-cats__item--more" @click="goAllCategory">
          <span>全部</span>
          <van-icon name="arrow" size="0.6rem"/>
        </button>
      </section>

      <!-- 正在爆火：本频道热度飙升内容，横向滑动 -->
      <section v-if="hotList.length" class="channel-hot">
        <div class="channel-hot__head">
          <span class="channel-hot__title">正在爆火</span>
          <span class="channel-hot__sub">本频道热度飙升</span>
        </div>
        <div class="channel-hot__scroll">
          <ExploreAlbumCard
              v-for="(album, index) in hotList"
              :key="album.albumId"
              :album="album"
              :position="index + 1"
              scene="channel_hot"
              class="channel-hot__item"
          />
        </div>
      </section>

      <!-- 排序切换：频道整体推荐口径 -->
      <div class="channel-sort">
        <button
            v-for="opt in sortOptions"
            :key="opt.key"
            type="button"
            class="channel-sort__item"
            :class="{'is-active': sortKey === opt.key}"
            @click="pickSort(opt.key)"
        >{{ opt.name }}</button>
      </div>

      <!-- 广告位：频道页横幅 -->
      <AdSlot slot-code="home_recommend_channel" layout="banner"/>

      <van-list
          v-model:loading="channelLoading"
          :finished="channelFinished"
          finished-text="没有更多了"
          :immediate-check="false"
          @load="loadChannelAlbums"
      >
        <div v-if="channelAlbums.length" class="explore-grid">
          <ExploreAlbumCard v-for="(album, index) in channelAlbums" :key="album.albumId" :album="album"
                            :position="index + 1" scene="home_channel"/>
        </div>
        <van-empty v-else-if="!channelLoading" description="该频道暂无内容"/>
      </van-list>
    </template>

    <!-- 默认首页推荐 -->
    <template v-else>
      <!-- 所在位置：静默解析会员资料/收货地址/GPS，用户可随时切换 -->
      <LocationBar/>
      <!-- 顶部运营位 -->
      <HeroBanner/>
      <!-- 广告位：首页推荐顶部横幅 -->
      <AdSlot slot-code="home_recommend_banner" layout="banner"/>
      <!-- 快捷分类入口 -->
      <QuickEntries @select="openCategory"/>

      <!-- 同城热门：按定位/会员资料/收货地址解析出的城市召回本地创作者内容 -->
      <LocalRecommend :albums="feed?.local" :city="location.shortName" :source="feed?.localSource"/>

      <!-- 最近收听 / 我的订阅 -->
      <RecentlyListen/>
      <!-- 专属推荐 -->
      <PersonalRecommend :albums="feed?.personal"/>
      <!-- 排行榜 -->
      <Ranking/>
      <!-- 人气主播 -->
      <StreamerRecommend/>
      <!-- 突然爆火 -->
      <SuddenPopularRecommend :albums="feed?.suddenPopular"/>
      <!-- 探索位：原生横向滚动，触控板/鼠标/手指都能滑；「更多」展开成网格看全部 -->
      <div v-if="feed?.explore?.length" class="explore-section">
        <div class="explore-header">
          <span class="explore-header__title">发现更多</span>
          <button class="explore-header__more" type="button" @click="exploreExpanded = !exploreExpanded">
            {{ exploreExpanded ? '收起' : '更多' }}
            <van-icon :name="exploreExpanded ? 'arrow-up' : 'arrow'" size="0.7rem"/>
          </button>
        </div>
        <div class="explore-scroller" :class="{'is-expanded': exploreExpanded}">
          <ExploreAlbumCard v-for="(album, index) in feed.explore" :key="album.albumId" :album="album"
                            :position="index + 1" scene="home_explore" class="explore-item"/>
        </div>
      </div>
      <!-- 信息流 -->
      <div id="feed-section">
        <!-- 广告位：信息流内嵌 -->
        <AdSlot slot-code="home_recommend_feed" layout="feed" :limit="1"/>
        <RecommendForU :albums="feed?.guessYouLike as any"/>
      </div>
    </template>

    <van-back-top/>
  </div>
</template>
<script setup lang="ts">
import {computed, onMounted, ref, watch} from "vue";
import {useRoute, useRouter} from "vue-router";
import HeroBanner from "@/views/recommend/HeroBanner.vue";
import QuickEntries from "@/views/recommend/QuickEntries.vue";
import LocationBar from "@/views/recommend/LocationBar.vue";
import LocalRecommend from "@/views/recommend/LocalRecommend.vue";
import RecentlyListen from "@/views/recommend/RecentlyListen.vue";
import Ranking from "@/views/recommend/Ranking.vue";
import StreamerRecommend from "@/views/recommend/StreamerRecommend.vue";
import PersonalRecommend from "@/views/recommend/PersonalRecommend.vue";
import SuddenPopularRecommend from "@/views/recommend/SuddenPopularRecommend.vue";
import RecommendForU from "@/views/recommend/RecommendForU.vue";
import Title from "@/components/common/Title.vue";
import ExploreAlbumCard from "@/components/common/ExploreAlbumCard.vue";
import AdSlot from "@/components/ad/AdSlot.vue";
import {useRecallStore} from "@/stores/recall_store.ts";
import {useChannelStore} from "@/stores/channel_store.ts";
import {useLocationStore} from "@/stores/location_store.ts";
import {storeToRefs} from "pinia";
import {
  useLatestHotRecommendAlbums,
  useMostPositiveReviewsWithChannelRecommendAlbums,
  usePopularRecommendAlbums,
} from "@/api/recommend/recommend_api.ts";
import {useGetAllChildrenCategoryByChannel} from "@/api/category/category_api.ts";
import type {Category} from "@/models/category.ts";
import type {HomeFeedData} from "@/api/recall/recall_for_album_api.ts";
import {categoryPath, findCategoryByName} from "@/constants/home_categories.ts";

const route = useRoute();
const router = useRouter();
const feed = ref<HomeFeedData | null>(null);
const {homeFeed} = useRecallStore();
const {realChannels} = storeToRefs(useChannelStore());
// 位置由 LocationBar 解析后写入 store；首页据此带上 city 拿「同城热门」
const location = useLocationStore();

// ---- 真实频道筛选：channelId 必须是后端真实频道 id（正数）----
// 负数/零是历史遗留的 magic id，后端不认（实测 total=0），这里一律视为无效。
const rawChannelId = computed(() => (route.query.channelId as string) || "");
const channelId = computed(() => (/^[1-9]\d*$/.test(rawChannelId.value) ? rawChannelId.value : ""));
const channelName = computed(() => {
  const matched = realChannels.value.find((c: any) => String(c.id) === channelId.value);
  return matched?.name ?? "";
});

// 首屏宫格两排：排行榜 + 6 个题材 + 末位「全部」，剩余分类在全量页浏览
const visibleCategories = computed(() => categories.value.slice(0, 6));

const CHANNEL_PAGE_SIZE = 9;
const HOT_PAGE_SIZE = 8;
const channelAlbums = ref<any[]>([]);
const channelLoading = ref(false);
const channelFinished = ref(false);
const channelPageNum = ref(1);
// 二级分类宫格：与 category 页同一口径，只取一级子分类；接口失败时为空数组并隐藏宫格
const categories = ref<Category[]>([]);
// 「正在爆火」分区：频道内热门，独立于下方分页列表
const hotList = ref<any[]>([]);
// 全部分类下的排序口径
const sortKey = ref<'recommend' | 'latest' | 'positive'>('recommend');
const sortOptions = [
  {key: 'recommend' as const, name: '推荐'},
  {key: 'latest' as const, name: '最新'},
  {key: 'positive' as const, name: '好评'},
];
// 分页竞态序号：快速切换分类/排序时丢弃过期响应，避免旧数据回填
let requestSeq = 0;

// 搜索侧返回 Album（id/name/remark），AlbumCard 需要召回侧结构（albumId/albumTitle/albumDesc）
const toCardShape = (raw: any) => ({
  ...raw,
  albumId: raw.albumId ?? raw.id,
  albumTitle: raw.albumTitle ?? raw.name,
  albumDesc: raw.albumDesc ?? raw.remark,
  categoryLevel1Name: raw.categoryLevel1Name ?? (raw.tagsName ? String(raw.tagsName).split(' ')[0] : ''),
});

/**
 * 拉取频道分类并建树，宫格取「二级题材」：根(虚拟分类) → 一级(男频/女频) → 二级(玄幻/言情…)。
 * 后端接口平铺返回全量层级，前端按 parentCategoryId 归位；二级为空时回退一级。
 * 接口未就绪/鉴权失败时静默留空，不抛白屏。
 */
const loadCategories = async () => {
  if (!channelId.value) return;
  try {
    const {data} = await useGetAllChildrenCategoryByChannel(channelId.value);
    const list = data ?? [];
    const byId = new Map<string, Category>();
    list.forEach((item) => byId.set(String(item.id ?? ''), item));
    // 接口可能不返回频道根行：父级为空/0/-1，或父级 id 不在列表内，都按根处理
    const isRoot = (item: Category) => {
      const parent = item.parentCategoryId;
      if (!parent || String(parent) === '0' || String(parent) === '-1') return true;
      return !byId.has(String(parent));
    };
    const roots = list.filter(isRoot);
    const level1 = roots.flatMap((root) => list.filter((c) => String(c.parentCategoryId ?? '') === String(root.id ?? '')));
    const level2 = level1.flatMap((p) => list.filter((c) => String(c.parentCategoryId ?? '') === String(p.id ?? '')));
    // 宫格取频道下的题材标签（roots 直接孩子）；更细的三级分类作为兜底，避免整屏空白
    const source = level1.length ? level1 : (level2.length ? level2 : list);
    const seen = new Set<string>();
    categories.value = source.filter((item) => {
      const id = String(item.id ?? '');
      if (!id || seen.has(id)) return false;
      seen.add(id);
      return true;
    });
  } catch (e) {
    categories.value = [];
  }
};

/** 拉取「正在爆火」分区：取频道内热门前若干条，失败不影响主列表 */
const loadHot = async () => {
  if (!channelId.value) return;
  try {
    const {data} = await usePopularRecommendAlbums(channelId.value, 1, HOT_PAGE_SIZE);
    hotList.value = (data?.list ?? []).map(toCardShape);
  } catch (e) {
    hotList.value = [];
  }
};

/** 按当前分类/排序口径取一页；选中子分类走类目推荐接口，其余按排序选择对应接口 */
const fetchChannelPage = async (page: number) => {
  const cid = channelId.value;
  if (!cid) return {list: [] as any[], total: 0};
  const api = sortKey.value === 'latest'
      ? useLatestHotRecommendAlbums
      : sortKey.value === 'positive'
          ? useMostPositiveReviewsWithChannelRecommendAlbums
          : usePopularRecommendAlbums;
  const {data} = await api(cid, page, CHANNEL_PAGE_SIZE);
  return {list: data?.list ?? [], total: data?.total ?? 0};
};

const loadChannelAlbums = async () => {
  if (!channelId.value) {
    channelFinished.value = true;
    channelLoading.value = false;
    return;
  }
  if (channelFinished.value) {
    channelLoading.value = false;
    return;
  }
  const current = ++requestSeq;
  channelLoading.value = true;
  try {
    const {list, total} = await fetchChannelPage(channelPageNum.value);
    if (current !== requestSeq) return;
    const rows = (list ?? []).map(toCardShape);
    channelAlbums.value = channelAlbums.value.concat(rows);
    const noMore = rows.length < CHANNEL_PAGE_SIZE || channelAlbums.value.length >= (total || channelAlbums.value.length);
    if (noMore) {
      channelFinished.value = true;
    } else {
      channelPageNum.value += 1;
    }
  } catch (e) {
    if (current === requestSeq) channelFinished.value = true;
  } finally {
    if (current === requestSeq) channelLoading.value = false;
  }
};

/** 重置主列表并重新拉取（分类/排序切换后调用） */
const reloadChannelAlbums = () => {
  requestSeq++;
  channelAlbums.value = [];
  channelPageNum.value = 1;
  channelFinished.value = false;
  channelLoading.value = false;
  loadChannelAlbums();
};

/** 点击宫格题材：进入独立的频道题材落地页，URL 只带 channelId+categoryId，标题由落地页反查 */
const goCategory = (cat: Category) => {
  router.push({
    path: '/category-channel',
    query: {channelId: channelId.value, categoryId: String(cat.id)},
  });
};

/** 切换排序口径（频道整体推荐） */
const pickSort = (key: typeof sortKey.value) => {
  sortKey.value = key;
  reloadChannelAlbums();
};

/** 宫格「排行榜」入口：跳频道对应的全站人气榜 */
const goRanking = () => router.push({path: '/ranking/popular'});

/** 宫格「全部」入口：进入分类全量页（左侧树 + 右侧题材，含三级分类） */
const goAllCategory = () => router.push({path: `/category-all/${channelId.value}`});

// 切换频道时重置排序、爆火与主列表后重新拉取
watch(channelId, () => {
  sortKey.value = 'recommend';
  hotList.value = [];
  loadCategories();
  loadHot();
  reloadChannelAlbums();
}, {immediate: true});

onMounted(async () => {
  // 旧链接兜底：?category=儿童故事 这类中文参数统一跳到独立的分类页
  const legacy = findCategoryByName(route.query.category as string);
  if (legacy) {
    router.replace({path: categoryPath(legacy.code)});
    return;
  }
  // 频道视图不需要首页聚合流
  if (channelId.value) return;
  await loadFeed();
});

/**
 * 拉首页聚合流，并把当前城市透传给后端。
 * 城市解析是异步的（可能要走 GPS），所以调用点有两个：挂载时 + cityName 变化时。
 */
const loadFeed = async () => {
  try {
    feed.value = await homeFeed(9, location.cityName || undefined);
  } catch (error) {
    // 老版本后端没有 homeFeed 时，各区块自行回退到原来的独立接口。
    console.warn('homeFeed unavailable, fallback to section endpoints', error);
  }
};

// 城市从「未解析/兜底北京」变成真实定位时，重新拉一次，让同城热门落到正确城市
watch(() => location.cityName, (city, prev) => {
  if (!city || city === prev || channelId.value) return;
  loadFeed();
});

// 快捷分类入口 -> 独立分类页（路由只带英文 code）
const openCategory = (code: string) => router.push(categoryPath(code));

/**
 * 探索位是否展开成网格：默认横向滚动，“更多”展开后能一次看到全部条目。
 */
const exploreExpanded = ref(false);
</script>

<style lang="scss">
.recommend-container {
  padding: 0 0.5rem;

  > * {
    margin-bottom: 0.6rem;
  }

  > *:last-child {
    margin-bottom: 0;
  }

  .channel-header {
    padding: 0.5rem 0.75rem;
    border-radius: 0.7rem;
    background: linear-gradient(135deg, #ff7a45 0%, #ee5b3f 100%);
    color: #fff;

    &__name {
      font-size: 0.92rem;
      font-weight: 700;
      line-height: 1.3;
    }
  }

  /* 二级分类宫格：白底四列方块，首屏只取两排，紧凑排布 */
  .channel-cats {
    display: grid;
    grid-template-columns: repeat(4, minmax(0, 1fr));
    gap: 0.4rem;
    padding: 0.5rem;
    background: #fff;
    border-radius: 0.7rem;

    &__item {
      display: flex;
      flex-direction: row;
      align-items: center;
      justify-content: center;
      gap: 0.12rem;
      min-height: 1.9rem;
      padding: 0.3rem 0.2rem;
      border: 1px solid #f0f1f4;
      border-radius: 0.6rem;
      background: #fafbfc;
      color: #4a5563;
      font-size: 0.66rem;
      line-height: 1.2;
      white-space: nowrap;
      cursor: pointer;

      &.is-active {
        border-color: #ff7a45;
        background: #fff3ee;
        color: #ff7a45;
        font-weight: 600;
      }

      &:active {
        background: #f2f4f7;
      }

      &--more {
        color: #ff7a45;
        font-weight: 600;
      }
    }
  }

  /* 正在爆火：白卡 + 横滑三列卡片 */
  .channel-hot {
    padding: 0.6rem 0.4rem 0.4rem;
    background: #fff;
    border-radius: 0.8rem;

    &__head {
      display: flex;
      align-items: baseline;
      gap: 0.4rem;
      padding: 0 0.2rem 0.4rem;
    }

    &__title {
      font-size: 1rem;
      font-weight: 700;
      color: #212121;
    }

    &__sub {
      font-size: 0.64rem;
      color: #8d97a6;
    }

    &__scroll {
      display: flex;
      gap: 0.4rem;
      overflow-x: auto;
      overflow-y: hidden;
      scroll-snap-type: x mandatory;
      -webkit-overflow-scrolling: touch;
      overscroll-behavior-x: contain;
      padding-bottom: 0.1rem;
      scrollbar-width: none;

      &::-webkit-scrollbar {
        display: none;
      }
    }

    &__item {
      flex: 0 0 calc((100% - 0.8rem) / 3);
      scroll-snap-align: start;
    }
  }

  /* 排序切换：胶囊横排，仅全部分类时显示 */
  .channel-sort {
    display: flex;
    gap: 0.4rem;
    padding: 0.1rem 0.2rem;

    &__item {
      padding: 0.18rem 0.7rem;
      border: 0;
      border-radius: 999px;
      background: #fff;
      color: #6b7684;
      font-size: 0.68rem;
      line-height: 1.4;
      cursor: pointer;

      &.is-active {
        background: linear-gradient(135deg, #ff7a45, #ee5b3f);
        color: #fff;
        font-weight: 600;
      }
    }
  }

  .explore-section {
    padding: 0.4rem;
    background: #fff;
    border-radius: 0.8rem;

    .explore-grid {
      display: grid;
      grid-template-columns: repeat(3, minmax(0, 1fr));
      gap: 0.4rem;
    }
  }

  .explore-header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 0.1rem 0.1rem 0.4rem;

    &__title {
      font-size: 1rem;
      font-weight: 700;
      color: #212121;
    }

    &__more {
      display: inline-flex;
      align-items: center;
      gap: 0.08rem;
      padding: 0.12rem 0.45rem;
      border: 0;
      border-radius: 999px;
      background: #f6f7f9;
      color: #8d97a6;
      font-size: 0.64rem;
      line-height: 1.4;
      cursor: pointer;

      &:active {
        background: #eef1f6;
      }
    }
  }

  /* 原生横向滚动：触控板、鼠标滚轮、手指滑动都能用，不依赖 Swiper 初始化 */
  .explore-scroller {
    display: flex;
    gap: 0.4rem;
    overflow-x: auto;
    overflow-y: hidden;
    scroll-snap-type: x mandatory;
    -webkit-overflow-scrolling: touch;
    overscroll-behavior-x: contain;
    padding-bottom: 0.1rem;
    scrollbar-width: none;

    &::-webkit-scrollbar {
      display: none;
    }

    &.is-expanded {
      flex-wrap: wrap;
      overflow-x: visible;
    }
  }

  /* 一屏 3 张：宽度扣掉两个 gap */
  .explore-item {
    flex: 0 0 calc((100% - 0.8rem) / 3);
    scroll-snap-align: start;
  }

  .explore-grid {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 0.4rem;
  }
}
</style>
