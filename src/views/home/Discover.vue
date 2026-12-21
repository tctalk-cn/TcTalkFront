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
      <!-- 招商招募入口：入驻申请 / 达人专区都在这里进，关掉后 7 天内不再打扰 -->
      <div v-if="showRecruitBanner" class="recruit-banner">
        <div class="recruit-banner__main" @click="goRecruitApply">
          <div class="recruit-banner__badge">招募中</div>
          <div class="recruit-banner__text">
            <h4>成为入驻创作者</h4>
            <p>专属分成 · 搜推加权 · 达人标识</p>
          </div>
          <van-icon name="arrow" class="recruit-banner__arrow"/>
        </div>
        <div class="recruit-banner__actions">
          <button type="button" class="recruit-banner__link" @click="goCreators">看看达人专区</button>
          <button type="button" class="recruit-banner__close" aria-label="关闭招募入口" @click="closeRecruitBanner">
            <van-icon name="cross"/>
          </button>
        </div>
      </div>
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
import {useRouter} from "vue-router";
import {showToast} from "vant";
import AlbumCard from "@/components/common/AlbumCard.vue";
import AdSlot from "@/components/ad/AdSlot.vue";
import Title from "@/components/common/Title.vue";
import {Pages} from "@/router/pages.ts";
import type {Album, AlbumForRecallResp} from "@/models/album.ts";
import {
  useGuessYouLikeRecommendAlbums,
  useMostPositiveReviewsRecommendAlbums,
  usePersonalRecommendAlbums,
  usePopularInWeekRecommend,
} from "@/api/recommend/recommend_api.ts";
import {useAudioPlayerStore} from "@/stores/audio_player_store.ts";

const player = useAudioPlayerStore();
const router = useRouter();

/** 招募 banner：用户手动关闭后按 localStorage 记住，7 天内不再出现（避免每次进首页都弹） */
const RECRUIT_BANNER_KEY = 'recruit_banner_closed_at';
const RECRUIT_BANNER_QUIET_MS = 7 * 24 * 60 * 60 * 1000;
const showRecruitBanner = ref(false);
const checkRecruitBanner = () => {
  const closedAt = Number(localStorage.getItem(RECRUIT_BANNER_KEY) || 0);
  showRecruitBanner.value = !closedAt || Date.now() - closedAt > RECRUIT_BANNER_QUIET_MS;
};
const closeRecruitBanner = () => {
  showRecruitBanner.value = false;
  localStorage.setItem(RECRUIT_BANNER_KEY, String(Date.now()));
};
const goRecruitApply = () => router.push({name: Pages.recruitApply});
const goCreators = () => router.push({name: Pages.recruitCreators});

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
  checkRecruitBanner();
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

  /* 招募 banner：与上面"发现好声音"区分开，用深色卡片，避免两个橙色块糊成一片 */
  .recruit-banner {
    margin-bottom: 0.6rem;
    padding: 0.55rem 0.7rem;
    border-radius: 0.8rem;
    background: linear-gradient(135deg, #2f3542 0%, #4b5468 100%);
    color: #fff;
    box-shadow: 0 0.12rem 0.4rem rgba(47, 53, 66, 0.22);

    &__main {
      display: flex;
      align-items: center;
      gap: 0.5rem;
      cursor: pointer;
    }

    &__badge {
      flex-shrink: 0;
      padding: 0.1rem 0.35rem;
      font-size: 0.6rem;
      color: #4a2d00;
      background: #ffb020;
      border-radius: 0.25rem;
    }

    &__text {
      flex: 1;
      min-width: 0;

      h4 {
        margin: 0;
        font-size: 0.82rem;
        font-weight: 600;
      }

      p {
        margin: 0.12rem 0 0;
        font-size: 0.64rem;
        opacity: 0.75;
      }
    }

    &__arrow {
      opacity: 0.6;
    }

    &__actions {
      display: flex;
      align-items: center;
      justify-content: space-between;
      margin-top: 0.35rem;
    }

    &__link {
      padding: 0;
      font-size: 0.64rem;
      color: #ffb020;
      background: transparent;
      border: 0;
      cursor: pointer;
    }

    &__close {
      padding: 0.1rem;
      font-size: 0.7rem;
      color: rgba(255, 255, 255, 0.55);
      background: transparent;
      border: 0;
      cursor: pointer;
    }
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