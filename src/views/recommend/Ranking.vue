<template>
  <div class="ranking_container">
    <Title title="热门榜单" :show-arrow="true"/>
    <swiper
        :slidesPerView="'auto'"
        :spaceBetween="5"
        class="ranking_swiper"
        :modules="modules"
    >
      <swiper-slide class="swiper-slide">
        <RankingList title="推荐榜" :show-award="true" :show-more="true" board-type="recommend"
                     :ranking-data-list="recommendAlbums"/>
      </swiper-slide>
      <swiper-slide class="swiper-slide">
        <RankingList title="儿童榜" :show-balloon="true" :show-more="true" board-type="children"
                     :ranking-data-list="childrenAlbums"/>
      </swiper-slide>
      <swiper-slide class="swiper-slide">
        <RankingList title="音乐榜" :show-music="true" :show-more="true" board-type="music"
                     :ranking-data-list="musicAlbums"/>
      </swiper-slide>
      <swiper-slide class="swiper-slide">
        <RankingList title="今日人气最高" :show-fire="true" :show-more="true" board-type="popular"
                     :ranking-data-list="popularAlbums"/>
      </swiper-slide>
      <swiper-slide class="swiper-slide">
        <RankingList title="今日最新热品" :show-hot="true" :show-more="true" board-type="latest"
                     :ranking-data-list="latestHotAlbums"/>
      </swiper-slide>
      <swiper-slide class="swiper-slide">
        <RankingList title="今日好评最多" :show-good="true" :show-more="true" board-type="mostPositive"
                     :ranking-data-list="mostPositiveReviewsAlbums"/>
      </swiper-slide>
      <swiper-slide class="swiper-slide">
        <RankingList title="今日最热免费金品" :show-new="true" :show-more="true" board-type="hottestFree"
                     :ranking-data-list="hottestFreeReviewsAlbums"/>
      </swiper-slide>
    </swiper>

  </div>
</template>
<script setup lang="ts">
import {onMounted, ref} from "vue";
import {Swiper, SwiperSlide} from "swiper/vue";
// 引入 Swiper 样式
import 'swiper/css';
import 'swiper/css/navigation';
import 'swiper/css/pagination';
import 'swiper/css/autoplay';

import 'swiper/css/pagination';

// import required modules
import {Pagination} from 'swiper/modules';

const modules = ref([Pagination]);

import RankingList from "@/components/common/RankingList.vue";
import Title from "@/components/common/Title.vue";
import {Album} from "@/models/album.ts";
import {useRecommendStore} from "@/stores/recommend_store.ts";

const {
  personalRecommendAlbums,
  childrenRecommendAlbums,
  musicRecommendAlbums,
  popularRecommendAlbums,
  latestHotRecommendAlbums,
  mostPositiveReviewsRecommendAlbums,
  hottestFreeReviewsRecommendAlbums
} = useRecommendStore();
const recommendAlbums = ref<Album[]>();
const childrenAlbums = ref<Album[]>();
const musicAlbums = ref<Album[]>();
const popularAlbums = ref<Album[]>();
const latestHotAlbums = ref<Album[]>();
const mostPositiveReviewsAlbums = ref<Album[]>();
const hottestFreeReviewsAlbums = ref<Album[]>();

/** 单个榜单加载失败时置空，避免未捕获的 Promise rejection */
const loadRanking = async (loader: () => Promise<any>, target: { value: any[] }) => {
  try {
    target.value = (await loader()) || [];
  } catch (e) {
    console.warn('load ranking failed', e);
    target.value = [];
  }
};

onMounted(() => {
  loadRanking(personalRecommendAlbums, recommendAlbums);
  loadRanking(childrenRecommendAlbums, childrenAlbums);
  loadRanking(musicRecommendAlbums, musicAlbums);
  loadRanking(popularRecommendAlbums, popularAlbums);
  loadRanking(latestHotRecommendAlbums, latestHotAlbums);
  loadRanking(mostPositiveReviewsRecommendAlbums, mostPositiveReviewsAlbums);
  loadRanking(hottestFreeReviewsRecommendAlbums, hottestFreeReviewsAlbums);
})

</script>

<style lang="scss" scoped>
.ranking_container {
  width: 100%; /* 父容器自适应宽度 */
  .ranking_swiper {
    width: 100%;
    height: 100%;
  }
}

.swiper-slide {
  width: 80%;
}
</style>