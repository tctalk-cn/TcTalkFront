<template>
  <div class="recommend-container">
    <!-- 顶部运营位 -->
    <HeroBanner/>
    <!-- 快捷分类入口 -->
    <QuickEntries @select="selectCategory"/>

    <div v-if="activeCategory" class="filter-bar">
      <span>已筛选：{{ activeCategory }}</span>
      <van-icon name="close" @click="clearCategory"/>
    </div>

    <!-- 最近收听 / 我的订阅 -->
    <RecentlyListen/>
    <!-- 专属推荐 -->
    <PersonalRecommend :albums="feed?.personal"/>
    <!-- 排行榜 -->
    <Ranking/>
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
      <RecommendForU :category="activeCategory" :albums="feed?.guessYouLike as any"/>
    </div>

    <van-back-top/>
  </div>
</template>
<script setup lang="ts">
import {computed, nextTick, onMounted, ref} from "vue";
import {useRoute, useRouter} from "vue-router";
import HeroBanner from "@/views/recommend/HeroBanner.vue";
import QuickEntries from "@/views/recommend/QuickEntries.vue";
import RecentlyListen from "@/views/recommend/RecentlyListen.vue";
import Ranking from "@/views/recommend/Ranking.vue";
import PersonalRecommend from "@/views/recommend/PersonalRecommend.vue";
import SuddenPopularRecommend from "@/views/recommend/SuddenPopularRecommend.vue";
import RecommendForU from "@/views/recommend/RecommendForU.vue";
import Title from "@/components/common/Title.vue";
import AlbumCard from "@/components/common/AlbumCard.vue";
import {useRecallStore} from "@/stores/recall_store.ts";
import type {HomeFeedData} from "@/api/recall/recall_for_album_api.ts";

const route = useRoute();
const router = useRouter();
const activeCategory = computed(() => (route.query.category as string) || "");
const feed = ref<HomeFeedData | null>(null);
const {homeFeed} = useRecallStore();

onMounted(async () => {
  try {
    feed.value = await homeFeed(9);
  } catch (error) {
    // 老版本后端没有 homeFeed 时，各区块自行回退到原来的独立接口。
    console.warn('homeFeed unavailable, fallback to section endpoints', error);
  }
});

const selectCategory = async (category: string) => {
  await router.push({path: '/home/recommend', query: {...route.query, category}});
  await nextTick();
  document.getElementById('feed-section')?.scrollIntoView({behavior: 'smooth', block: 'start'});
};
const clearCategory = () => router.push({path: '/home/recommend', query: {}});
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

  .filter-bar {
    display: flex;
    align-items: center;
    justify-content: space-between;
    background: #fff7e6;
    color: #d46b08;
    border-radius: 0.5rem;
    padding: 0.4rem 0.7rem;
    font-size: 0.75rem;
  }
}
</style>
