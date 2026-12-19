<template>
  <div class="recommend-container">
    <!-- 真实频道视图：/home/recommend?channelId=<正数>，按频道筛选 -->
    <template v-if="channelId">
      <div class="channel-header">
        <div class="channel-header__name">{{ channelName || '频道' }}</div>
        <div class="channel-header__sub">该频道下的热门专辑</div>
      </div>

      <!-- 广告位：频道页顶部横幅 -->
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
import {usePopularRecommendAlbums} from "@/api/recommend/recommend_api.ts";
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

const CHANNEL_PAGE_SIZE = 9;
const channelAlbums = ref<any[]>([]);
const channelLoading = ref(false);
const channelFinished = ref(false);
const channelPageNum = ref(1);

// 搜索侧返回 Album（id/name/remark），AlbumCard 需要召回侧结构（albumId/albumTitle/albumDesc）
const toCardShape = (raw: any) => ({
  ...raw,
  albumId: raw.albumId ?? raw.id,
  albumTitle: raw.albumTitle ?? raw.name,
  albumDesc: raw.albumDesc ?? raw.remark,
  categoryLevel1Name: raw.categoryLevel1Name ?? (raw.tagsName ? String(raw.tagsName).split(' ')[0] : ''),
});

const loadChannelAlbums = async () => {
  if (!channelId.value) {
    channelFinished.value = true;
    channelLoading.value = false;
    return;
  }
  try {
    const {data} = await usePopularRecommendAlbums(channelId.value, channelPageNum.value, CHANNEL_PAGE_SIZE);
    const list = data?.list ?? [];
    channelAlbums.value = channelAlbums.value.concat(list.map(toCardShape));
    if (list.length < CHANNEL_PAGE_SIZE) {
      channelFinished.value = true;
    } else {
      channelPageNum.value += 1;
    }
  } catch (e) {
    channelFinished.value = true;
  } finally {
    channelLoading.value = false;
  }
};

// 切换频道时重置并重新拉取
watch(channelId, () => {
  channelAlbums.value = [];
  channelPageNum.value = 1;
  channelFinished.value = false;
  channelLoading.value = false;
  loadChannelAlbums();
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
    padding: 0.7rem 0.8rem;
    border-radius: 0.8rem;
    background: linear-gradient(135deg, #ff7a45 0%, #ee5b3f 100%);
    color: #fff;

    &__name {
      font-size: 1.05rem;
      font-weight: 700;
      line-height: 1.3;
    }

    &__sub {
      margin-top: 0.15rem;
      font-size: 0.68rem;
      opacity: 0.9;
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
