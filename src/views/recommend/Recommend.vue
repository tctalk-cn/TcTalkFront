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
          <AlbumCard v-for="(album, index) in channelAlbums" :key="album.albumId" :album="album"
                     :position="index + 1" :show-views-count="true" :show-subscription-count="true"/>
        </div>
        <van-empty v-else-if="!channelLoading" description="该频道暂无内容"/>
      </van-list>
    </template>

    <!-- 默认首页推荐 -->
    <template v-else>
      <!-- 顶部运营位 -->
      <HeroBanner/>
      <!-- 广告位：首页推荐顶部横幅 -->
      <AdSlot slot-code="home_recommend_banner" layout="banner"/>
      <!-- 快捷分类入口 -->
      <QuickEntries @select="openCategory"/>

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
      <!-- 探索位 -->
      <div v-if="feed?.explore?.length" class="explore-section">
        <Title title="发现更多"/>
        <div class="explore-grid">
          <AlbumCard v-for="(album, index) in feed.explore" :key="album.albumId" :album="album"
                     :position="index + 1" :show-views-count="true" :show-subscription-count="true"/>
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
import RecentlyListen from "@/views/recommend/RecentlyListen.vue";
import Ranking from "@/views/recommend/Ranking.vue";
import StreamerRecommend from "@/views/recommend/StreamerRecommend.vue";
import PersonalRecommend from "@/views/recommend/PersonalRecommend.vue";
import SuddenPopularRecommend from "@/views/recommend/SuddenPopularRecommend.vue";
import RecommendForU from "@/views/recommend/RecommendForU.vue";
import Title from "@/components/common/Title.vue";
import AlbumCard from "@/components/common/AlbumCard.vue";
import AdSlot from "@/components/ad/AdSlot.vue";
import {useRecallStore} from "@/stores/recall_store.ts";
import {useChannelStore} from "@/stores/channel_store.ts";
import {storeToRefs} from "pinia";
import {usePopularRecommendAlbums} from "@/api/recommend/recommend_api.ts";
import type {HomeFeedData} from "@/api/recall/recall_for_album_api.ts";
import {categoryPath, findCategoryByName} from "@/constants/home_categories.ts";

const route = useRoute();
const router = useRouter();
const feed = ref<HomeFeedData | null>(null);
const {homeFeed} = useRecallStore();
const {realChannels} = storeToRefs(useChannelStore());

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
  try {
    feed.value = await homeFeed(9);
  } catch (error) {
    // 老版本后端没有 homeFeed 时，各区块自行回退到原来的独立接口。
    console.warn('homeFeed unavailable, fallback to section endpoints', error);
  }
});

// 快捷分类入口 -> 独立分类页（路由只带英文 code）
const openCategory = (code: string) => router.push(categoryPath(code));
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
    background: linear-gradient(135deg, #4aa3f5 0%, #1f6fd0 100%);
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

  .explore-grid {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 0.4rem;
  }
}
</style>
