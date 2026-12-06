<template>
  <div class="personal-recommend-container">
    <Title title="你的专属推荐" :show-arrow="true"/>
    <swiper
        ref="swiperRef"
        :slidesPerView="1"
        :spaceBetween="5"
        :autoHeight="true"
        :modules="modules"
        @slide-change="onSlideChange">
      <!-- 专属推荐专辑列表 -->
      <swiper-slide
          v-for="(group, groupIndex) in groupedAlbums"
          :key="groupIndex"
          class="swiper-slide">

        <div class="album-card-group">
          <AlbumCard
              v-for="(item, itemIndex) in group"
              :key="item.albumId"
              :album="item"
              :position="groupIndex * 3 + itemIndex + 1"
              :showViewsCount="true"
              :showSubscriptionCount="true"
              @play="playAlbum"
          />
        </div>
      </swiper-slide>
    </swiper>
    <div v-if="!isLastSlide" class="more-listen-next-button" @click="slideNext">
      <van-icon name="arrow" size="12"/>
    </div>
  </div>
</template>
<script setup lang="ts">
import Title from "@/components/common/Title.vue";
import {computed, onMounted, ref, watch} from "vue";
import {Swiper, SwiperSlide} from 'swiper/vue';
import 'swiper/css';
import {useRecallStore} from "@/stores/recall_store.ts";
import {useAudioPlayerStore} from "@/stores/audio_player_store.ts";
import {AlbumForRecallResp} from "@/models/album.ts";
import AlbumCard from "@/components/common/AlbumCard.vue";

const modules: any[] = [];
const props = defineProps<{albums?: AlbumForRecallResp[]}>();

const {recommendForUserTopK} = useRecallStore();
const player = useAudioPlayerStore();
const swiperRef = ref<any>(null);
const recommendAlbums = ref<AlbumForRecallResp[]>([]);
const isLastSlide = ref(false);

// 每页显示 3 个
const groupedAlbums = computed(() => {
  const result: AlbumForRecallResp[][] = [];
  for (let i = 0; i < recommendAlbums.value.length; i += 3) {
    result.push(recommendAlbums.value.slice(i, i + 3));
  }
  return result;
});
watch(() => props.albums, (albums) => {
  if (albums) recommendAlbums.value = albums;
}, {immediate: true});
onMounted(async () => {
  if (!props.albums) recommendAlbums.value = await recommendForUserTopK(9);
});

// 当 slide 发生变化时，更新 isLastSlide 状态
const onSlideChange = (swiper: any) => {
  isLastSlide.value = swiper.activeIndex >= swiper.slides.length - 1;
};
const slideNext = () => swiperRef.value?.swiper?.slideNext();
const playAlbum = (album: AlbumForRecallResp) => {
  player.setPlaylist(recommendAlbums.value.map(a => ({
    id: a.albumId,
    title: a.albumTitle,
    cover: a.coverUrl,
    creator: a.categoryLevel1Name,
  })));
  player.playAlbum({
    albumId: album.albumId,
    creatorMemberId: album.creatorMemberId,
    title: album.albumTitle,
    cover: album.coverUrl,
    creator: album.categoryLevel1Name,
  });
};

</script>

<style lang="scss">
.personal-recommend-container {
  position: relative;
  background-color: #fff;
  overflow-y: auto;
  border-radius: 0.8rem;
  box-shadow: 0 0.2rem 0.4rem rgba(0, 0, 0, 0.1);
  scrollbar-width: thin; /* 对 Firefox 设置窄滚动条 */
  scrollbar-color: rgba(0, 0, 0, 0.2) transparent; /* 滚动条颜色 */

  // 专属推荐统一走低饱和视觉：封面在 mock 中已处理，这里收敛卡片上的强调色
  .album-card {
    background: #fff !important;
    border: 1px solid #f1efeb;
    box-shadow: 0 0.1rem 0.3rem rgba(0, 0, 0, 0.03) !important;
  }

  // 即使接了真实封面，也统一降饱和，避免个别图片过艳
  .album-card__cover img {
    filter: saturate(1) contrast(1);
  }

  .album-card__play {
    background: rgba(79, 79, 74, 0.86) !important;
  }

  .album-card__tag .van-tag {
    background: #f6f5f2 !important;
    color: #7d766c !important;
  }

  .album-card__stats p {
    background: #f7f6f3;
    color: #8b857d;
  }

  .album-card__stats p .van-icon {
    color: #8a8a84 !important;
  }

  .album-card__stats p svg {
    fill: #8a8a84 !important;
  }

  .album-card__stats p span {
    color: #8a8a84;
  }

  .swiper-slide {
    display: flex;
    align-items: stretch;
  }

  .album-card-column {
    display: flex;
    flex-direction: column; /* 垂直排列 */
    gap: 0.5rem;           /* 卡片间距 */
  }

  .album-card-column AlbumCard {
    width: 100%; /* 卡片宽度撑满父容器 */
  }

  .more-listen-next-button {
    position: absolute;
    right: 0;
    top: 50%;
    transform: translateY(-50%);
    z-index: 3;
    width: 1.2rem;
    height: 1.2rem;
    border-radius: 50%;
    display: flex;
    align-items: center;
    justify-content: center;
    background: rgba(0, 0, 0, 0.45);
    color: #fff;
    cursor: pointer;
  }
}
</style>