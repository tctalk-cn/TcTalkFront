<template>
  <div class="discover">
    <div class="discover__banner">
      <div class="discover__banner-text">
        <h3>发现好声音</h3>
        <p>按你的口味推荐，换个频道听听新专辑</p>
      </div>
      <van-icon name="fire-o" class="discover__banner-icon"/>
    </div>

    <van-pull-refresh v-model="refreshing" @refresh="onRefresh">
      <!-- 广告位：发现页卡片 -->
      <AdSlot slot-code="home_discover_card" layout="card"/>
      <!-- 为你推荐 -->
      <section class="discover__section">
        <Title title="为你推荐"/>
        <div v-if="personal.length" class="discover__grid">
          <AlbumCard v-for="(album, index) in personal" :key="`personal-${album.albumId}`" :album="album"
                     scene="discover" :position="index + 1"
                     :show-views-count="true" :show-subscription-count="true" @play="onPlay"/>
        </div>
        <van-empty v-else-if="!loading" image-size="4rem" description="暂无推荐内容"/>
      </section>

      <!-- 本周热门 -->
      <section class="discover__section">
        <Title title="本周热门"/>
        <div v-if="weekly.length" class="discover__grid">
          <AlbumCard v-for="(album, index) in weekly" :key="`weekly-${album.albumId}`" :album="album"
                     scene="discover" :position="index + 1"
                     :show-views-count="true" :show-subscription-count="true" @play="onPlay"/>
        </div>
        <van-empty v-else-if="!loading" image-size="4rem" description="暂无热门内容"/>
      </section>

      <!-- 好评精选 -->
      <section class="discover__section">
        <Title title="好评精选"/>
        <div v-if="positive.length" class="discover__grid">
          <AlbumCard v-for="(album, index) in positive" :key="`positive-${album.albumId}`" :album="album"
                     scene="discover" :position="index + 1"
                     :show-views-count="true" :show-subscription-count="true" @play="onPlay"/>
        </div>
        <van-empty v-else-if="!loading" image-size="4rem" description="暂无精选内容"/>
      </section>

      <!-- 猜你喜欢：滚动加载 -->
      <section class="discover__section">
        <Title title="猜你喜欢"/>
        <van-list v-model:loading="listLoading" :finished="finished" finished-text="没有更多了"
                  @load="loadMore">
          <div v-if="guess.length" class="discover__grid">
            <AlbumCard v-for="(album, index) in guess" :key="`guess-${album.albumId}`" :album="album"
                       scene="discover" :position="index + 1"
                       :show-views-count="true" :show-subscription-count="false" @play="onPlay"/>
          </div>
          <van-empty v-else-if="finished && !guess.length" image-size="4rem" description="还没有猜你喜欢的内容"/>
        </van-list>
      </section>
    </van-pull-refresh>
  </div>
</template>

<script setup lang="ts">
import {onMounted, ref} from "vue";
import {showToast} from "vant";
import AlbumCard from "@/components/common/AlbumCard.vue";
import AdSlot from "@/components/ad/AdSlot.vue";
import Title from "@/components/common/Title.vue";
import type {Album, AlbumForRecallResp} from "@/models/album.ts";
import {
  useGuessYouLikeRecommendAlbums,
  useMostPositiveReviewsRecommendAlbums,
  usePersonalRecommendAlbums,
  usePopularInWeekRecommend,
} from "@/api/recommend/recommend_api.ts";
import {useAudioPlayerStore} from "@/stores/audio_player_store.ts";

const player = useAudioPlayerStore();

const personal = ref<AlbumForRecallResp[]>([]);
const weekly = ref<AlbumForRecallResp[]>([]);
const positive = ref<AlbumForRecallResp[]>([]);
const guess = ref<AlbumForRecallResp[]>([]);
const loading = ref(true);
const refreshing = ref(false);
const listLoading = ref(false);
const finished = ref(false);
const pageNum = ref(1);
const PAGE_SIZE = 9;

// 推荐接口返回 Album（id/name/remark），AlbumCard 需要召回侧结构（albumId/albumTitle/albumDesc）
const toCardShape = (raw: Album | any): AlbumForRecallResp => ({
  ...raw,
  albumId: raw.albumId ?? raw.id,
  albumTitle: raw.albumTitle ?? raw.name,
  albumDesc: raw.albumDesc ?? raw.remark ?? "",
  categoryLevel1Name: raw.categoryLevel1Name ?? (raw.tagsName ? String(raw.tagsName).split(' ')[0] : ''),
}) as unknown as AlbumForRecallResp;

const loadSection = async (
    request: () => Promise<{ data: { list?: Album[] } }>,
    target: typeof personal,
) => {
  try {
    const {data} = await request();
    target.value = (data?.list ?? []).map(toCardShape);
  } catch (e) {
    target.value = [];
  }
};

const loadSections = async () => {
  loading.value = true;
  await Promise.all([
    loadSection(() => usePersonalRecommendAlbums(1, 6), personal),
    loadSection(() => usePopularInWeekRecommend('', 1, 6), weekly),
    loadSection(() => useMostPositiveReviewsRecommendAlbums(1, 6), positive),
  ]);
  loading.value = false;
};

const loadMore = async () => {
  listLoading.value = true;
  try {
    const {data} = await useGuessYouLikeRecommendAlbums(pageNum.value, PAGE_SIZE);
    const list = (data?.list ?? []).map(toCardShape);
    guess.value = guess.value.concat(list);
    if (list.length < PAGE_SIZE) {
      finished.value = true;
    } else {
      pageNum.value += 1;
    }
  } catch (e) {
    finished.value = true;
  } finally {
    listLoading.value = false;
  }
};

const onRefresh = async () => {
  pageNum.value = 1;
  finished.value = false;
  guess.value = [];
  await loadSections();
  await loadMore();
  refreshing.value = false;
};

const onPlay = (album: AlbumForRecallResp) => {
  if (!album?.albumId) return;
  void player.playAlbum({
    albumId: String(album.albumId),
    creatorMemberId: album.creatorMemberId ? String(album.creatorMemberId) : undefined,
    title: album.albumTitle || "未知专辑",
    cover: album.coverUrl || "",
    creator: "",
  });
  showToast(`开始播放：${album.albumTitle || "未知专辑"}`);
};

onMounted(() => {
  void loadSections();
});
</script>

<style lang="scss" scoped>
.discover {
  min-height: 100%;
  padding: 0.6rem 0.6rem 1rem;
  box-sizing: border-box;
  background: #f7f7f8;

  &__banner {
    position: relative;
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 0.9rem 1rem;
    margin-bottom: 0.6rem;
    border-radius: 0.9rem;
    color: #fff;
    background: linear-gradient(135deg, #ff9d5c 0%, #f7622f 100%);
    overflow: hidden;

    h3 {
      margin: 0 0 0.25rem;
      font-size: 1.05rem;
      font-weight: 700;
      letter-spacing: 0.02rem;
    }

    p {
      margin: 0;
      font-size: 0.7rem;
      opacity: 0.9;
    }
  }

  &__banner-icon {
    font-size: 2rem;
    opacity: 0.35;
  }

  &__section {
    margin-bottom: 0.6rem;
    padding: 0.6rem 0.6rem 0.1rem;
    background: #fff;
    border-radius: 0.8rem;
    box-shadow: 0 0.1rem 0.3rem rgba(0, 0, 0, 0.04);
  }

  &__grid {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 0.4rem;

    :deep(.album-card) {
      padding: 0.3rem;
      min-height: auto;
    }

    :deep(.album-card__header) {
      flex-direction: column;
      align-items: stretch;
      padding: 0.2rem;
      gap: 0.3rem;
    }

    :deep(.album-card__cover) {
      width: 100%;
      height: 5.6rem;
    }

    :deep(.album-card__info) {
      padding-left: 0;
    }

    :deep(.album-card__title),
    :deep(.album-card__desc),
    :deep(.album-card__stats) {
      margin-left: 0;
    }

    :deep(.album-card__desc) {
      font-size: 0.62rem;
      -webkit-line-clamp: 1;
    }

    :deep(.album-card__stats) {
      margin: 0.25rem 0 0.2rem;
      font-size: 0.6rem;
      flex-wrap: wrap;
    }
  }
}
</style>