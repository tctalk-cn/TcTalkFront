<template>
  <!-- 召回服务不可用/召回为空时整块隐藏：只留标题和「换一批」的空壳比不展示更糟，
       与 LocalRecommend、发现更多区块保持同一口径（有数据才出现） -->
  <div v-if="recommendAlbums.length" class="personal-recommend-container">
    <Title title="你的专属推荐" :show-arrow="true"/>
    <swiper
        :slidesPerView="1"
        :spaceBetween="5"
        :autoHeight="true"
        :modules="modules"
        @swiper="onSwiper">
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
    <!-- 始终可点：本地还有未翻的组就先翻页，翻完再向后端要新一批，只有后端确认没货才隐藏 -->
    <div v-if="!noMore" class="more-listen-next-button" @click="handleNextBatch">
      {{ loadingMore ? '加载中' : '换一批' }}<van-icon name="arrow" size="10"/>
    </div>
  </div>
</template>
<script setup lang="ts">
import Title from "@/components/common/Title.vue";
import {computed, nextTick, onMounted, ref, watch} from "vue";
import {Swiper, SwiperSlide} from 'swiper/vue';
import 'swiper/css';
import {showToast} from "vant";
import {useRecallStore} from "@/stores/recall_store.ts";
import {useAudioPlayerStore} from "@/stores/audio_player_store.ts";
import {AlbumForRecallResp} from "@/models/album.ts";
import AlbumCard from "@/components/common/AlbumCard.vue";

const modules: any[] = [];
const props = defineProps<{albums?: AlbumForRecallResp[]}>();

/** 每次向后端要一批的条数：3 条一组，一次补 9 条（3 组），减少请求次数 */
const BATCH_SIZE = 9;

const {recommendForUserTopK} = useRecallStore();
const player = useAudioPlayerStore();
/**
 * Swiper 11 的 Vue 组件没有 expose 实例，模板 ref 上拿不到 .swiper，
 * 必须通过 @swiper 事件拿到真实实例，否则 slideNext/slideTo 全是空操作。
 */
const swiperInstance = ref<any>(null);
const onSwiper = (s: any) => {
  swiperInstance.value = s;
};
const recommendAlbums = ref<AlbumForRecallResp[]>([]);
/** 后端批次号：首屏 0，每换一批 +1 */
const batch = ref(0);
const loadingMore = ref(false);
/** 后端已无新内容（整库都看过了），避免反复请求 */
const noMore = ref(false);

// 每页显示 3 个
const groupedAlbums = computed(() => {
  const result: AlbumForRecallResp[][] = [];
  for (let i = 0; i < recommendAlbums.value.length; i += 3) {
    result.push(recommendAlbums.value.slice(i, i + 3));
  }
  return result;
});
watch(() => props.albums, (albums) => {
  recommendAlbums.value = albums ? [...albums] : [];
  batch.value = 0;
  noMore.value = false;
}, {immediate: true});
onMounted(async () => {
  if (props.albums?.length) return;
  try {
    recommendAlbums.value = (await recommendForUserTopK(9)) || [];
  } catch (e) {
    console.warn('load personal recommend failed', e);
    recommendAlbums.value = [];
  }
});

/**
 * 换一批：
 * 1. 本地还有没翻到的组时先翻页（秒切，不打接口）；
 * 2. 已翻到末尾时带上已展示的 albumId 请求后端下一批，追加后跳到新的一组。
 */
const handleNextBatch = async () => {
  const swiper = swiperInstance.value;
  const lastGroupIndex = groupedAlbums.value.length - 1;
  if (swiper && lastGroupIndex > 0 && swiper.activeIndex < lastGroupIndex) {
    swiper.slideNext();
    return;
  }
  if (loadingMore.value || noMore.value) return;
  loadingMore.value = true;
  try {
    const seenIds = recommendAlbums.value.map(a => a.albumId).filter(Boolean);
    const next = await recommendForUserTopK(BATCH_SIZE, seenIds, batch.value + 1) || [];
    // 后端整库都看过后会回到第一页，这里把重复项挡掉，避免“换一批”出现同样的内容
    const seenSet = new Set(seenIds.map(String));
    const fresh = next.filter((a: AlbumForRecallResp) => a?.albumId != null && !seenSet.has(String(a.albumId)));
    if (!fresh.length) {
      noMore.value = true;
      showToast('暂时没有更多了，稍后再来');
      return;
    }
    batch.value += 1;
    recommendAlbums.value = [...recommendAlbums.value, ...fresh];
    await nextTick();
    // 新增 slide 后必须 update()，否则 slideTo 的目标位置还没进 swiper 的 slide 索引
    const s = swiperInstance.value;
    if (s) {
      s.update();
      s.updateAutoHeight(0);
      s.slideTo(lastGroupIndex + 1, 0);
    }
  } catch (e) {
    console.warn('load next recommend batch failed', e);
    showToast('换一批失败了，请稍后重试');
  } finally {
    loadingMore.value = false;
  }
};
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

  // 专属推荐统一走低饱和视觉：外层已经是白卡，内部不再重复描边+投影
  .album-card {
    background: transparent !important;
    border: none;
    box-shadow: none !important;
    border-radius: 0;
    margin-bottom: 0;
  }

  .album-card-group .album-card + .album-card {
    border-top: 1px solid #f4f6f9;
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
    /* 换一批：放到标题行右侧，避免像原来那样浮在卡片中间盖住简介 */
    position: absolute;
    right: 0.7rem;
    top: 0.55rem;
    z-index: 3;
    display: inline-flex;
    align-items: center;
    gap: 0.1rem;
    padding: 0.12rem 0.4rem;
    border-radius: 999px;
    background: #f6f7f9;
    color: #8d97a6;
    font-size: 0.64rem;
    line-height: 1.3;
    cursor: pointer;

    &:active {
      background: #eef1f6;
    }
  }
}
</style>