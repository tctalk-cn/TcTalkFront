<template>
  <div class="discover">
    <!-- 发现页氛围头图：深色渐变，与首页橙色运营位区分；封面与标题同一行，搜索框独占整行避免被封面压住 -->
    <header class="discover__hero">
      <div class="discover__hero-row">
        <div class="discover__hero-main">
          <h1 class="discover__hero-title">发现</h1>
          <p class="discover__hero-subtitle">挑一本好书，遇见新声音</p>
        </div>
        <div v-if="heroAlbum" class="discover__hero-cover">
          <van-image :src="heroAlbum.coverUrl" :alt="heroAlbum.albumTitle" fit="cover"/>
        </div>
      </div>
      <div class="discover__hero-search" @click="goSearch">
        <van-search
            readonly
            placeholder="搜索有声书、专辑"
            input-align="left"
            right-icon="audio"
            @search="goSearch"
        />
      </div>
    </header>

    <van-pull-refresh v-model="refreshing" @refresh="onRefresh" class="discover__refresh">
      <!-- 分类入口：横滑胶囊，区别于首页的六格图标网格；点击进独立分类页，路由只带英文 code -->
      <nav class="discover__chips">
        <button
            v-for="cat in HOME_CATEGORIES"
            :key="cat.code"
            type="button"
            class="chip"
            @click="openCategory(cat.code)"
        >
          <span class="chip__dot" :style="{ background: cat.accent }"/>
          <span class="chip__name">{{ cat.name }}</span>
        </button>
      </nav>

      <!-- 热门精选：explore 召回，三列竖版网格，作为发现页首屏主视觉 -->
      <section v-if="feed?.explore?.length" class="discover__panel">
        <div class="panel-head">
          <span class="panel-head__title">热门精选</span>
          <span class="panel-head__sub">编辑为你挑的好节目</span>
        </div>
        <div class="pick-grid">
          <ExploreAlbumCard
              v-for="(album, index) in feed!.explore"
              :key="album.albumId"
              :album="album"
              :position="index + 1"
              scene="discover_pick"
          />
        </div>
      </section>

      <!-- 正在爆火：suddenPopular 召回，单列横卡列表，与首页三列横滑版式区分 -->
      <section v-if="feed?.suddenPopular?.length" class="discover__panel">
        <div class="panel-head">
          <span class="panel-head__title">正在爆火</span>
          <span class="panel-head__sub">近期起量的热门节目</span>
        </div>
        <div class="hot-list">
          <AlbumCard
              v-for="(album, index) in feed!.suddenPopular"
              :key="album.albumId"
              :album="album"
              :position="index + 1"
              :showViewsCount="true"
              :showSubscriptionCount="true"
              scene="discover_hot"
          />
        </div>
      </section>

      <!-- 同城热门：按定位/资料/地址解析出的城市召回本地创作者；无内容时组件自隐藏 -->
      <LocalRecommend :albums="feed?.local" :city="location.shortName" :source="feed?.localSource"/>

      <!-- 人气主播：按最新专辑聚合头部创作者 -->
      <StreamerRecommend/>

      <!-- 活动/权益入口：领券墙、限时福利、会员促销，承接拉新转化 -->
      <section class="discover__panel benefit">
        <button
            v-for="item in benefitEntries"
            :key="item.name"
            type="button"
            class="benefit__item"
            @click="router.push({ name: item.name })"
        >
          <span class="benefit__icon" :style="{ background: item.bg }">
            <van-icon :name="item.icon" size="1.1rem" color="#fff"/>
          </span>
          <span class="benefit__label">{{ item.label }}</span>
        </button>
      </section>

      <!-- 骨架屏：聚合流尚未返回时占位，避免首屏白屏跳动 -->
      <div v-if="loading" class="discover__skeleton">
        <div v-for="row in 2" :key="row" class="skeleton-row">
          <div v-for="col in 3" :key="col" class="skeleton-card">
            <div class="skeleton-card__cover van-skeleton"/>
            <div class="skeleton-card__line van-skeleton"/>
            <div class="skeleton-card__line skeleton-card__line--sm van-skeleton"/>
          </div>
        </div>
      </div>

      <template v-else>
        <!-- 广告位：发现页卡片 -->
        <AdSlot slot-code="home_discover_card" layout="card"/>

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

        <!-- 猜你喜欢：信息流，自带分页加载；个性化回流内容下沉到发现页底部 -->
        <RecommendForU :albums="(feed?.guessYouLike || []) as any"/>
      </template>
    </van-pull-refresh>
  </div>
</template>

<script setup lang="ts">
import {computed, onMounted, ref, watch} from "vue";
import {useRouter} from "vue-router";
import {storeToRefs} from "pinia";

import LocalRecommend from "@/views/recommend/LocalRecommend.vue";
import StreamerRecommend from "@/views/recommend/StreamerRecommend.vue";
import RecommendForU from "@/views/recommend/RecommendForU.vue";
import ExploreAlbumCard from "@/components/common/ExploreAlbumCard.vue";
import AlbumCard from "@/components/common/AlbumCard.vue";
import AdSlot from "@/components/ad/AdSlot.vue";

import {useRecallStore} from "@/stores/recall_store.ts";
import {useLocationStore} from "@/stores/location_store.ts";
import {HOME_CATEGORIES, categoryPath} from "@/constants/home_categories.ts";
import {Pages} from "@/router/pages.ts";
import type {HomeFeedData} from "@/api/recall/recall_for_album_api.ts";
import type {AlbumForRecallResp} from "@/models/album.ts";

const router = useRouter();
const recallStore = useRecallStore();
const location = useLocationStore();
const {cityName} = storeToRefs(location);

const feed = ref<HomeFeedData | null>(null);
const loading = ref(true);
const refreshing = ref(false);

/** 头图右侧装饰封面：优先精选，其次爆火；都为空时隐藏装饰位 */
const heroAlbum = computed<AlbumForRecallResp | undefined>(() =>
  feed.value?.explore?.[0] ?? feed.value?.suddenPopular?.[0],
);

/**
 * 拉取发现页聚合流（精选 / 爆火 / 猜你喜欢 / 同城）。
 * 与首页区分：发现页不喂「专属推荐 / 续听」个人回流位，个性化内容只保留在底部信息流。
 * 后端 homeFeed 已在各召回路之间按 albumId 跨区块去重，前端直接投喂对应分区，不再二次合并。
 * 城市解析是异步的，调用点有两个：挂载时 + cityName 变化时。
 */
const loadFeed = async () => {
  try {
    feed.value = await recallStore.homeFeed(9, cityName.value || undefined);
  } catch (e) {
    // homeFeed 内部已降级为空结构，这里兜底避免 feed 为 undefined 导致分区 render 抛错
    console.warn("discover homeFeed load failed", e);
    feed.value = null;
  } finally {
    loading.value = false;
    refreshing.value = false;
  }
};

/**
 * 进入搜索页：带上来源与 scope。
 * 发现页语境是"找内容"，与首页的全站搜索区分（搜索页按 scope 收敛默认面板文案与召回范围），
 * 取消时也要能回到发现页而不是被写死回首页推荐。
 */
const goSearch = () => router.push({name: Pages.search, query: {from: "discover", scope: "discover"}});

/** 分类胶囊点击：跳独立分类页 */
const openCategory = (code: string) => router.push(categoryPath(code));

/**
 * 活动/权益入口配置。
 * 这些页面均已存在（福利中心 / 领券墙 / 会员卡），这里只是把入口前置到发现页，便于拉新转化。
 */
const benefitEntries = [
  {label: "领券中心", icon: "coupon-o", name: Pages.couponCenter, bg: "linear-gradient(135deg,#ff9a44,#fc6076)"},
  {label: "限时福利", icon: "gift-o", name: Pages.welfareCenter, bg: "linear-gradient(135deg,#4facfe,#00c6ff)"},
  {label: "会员促销", icon: "diamond-o", name: Pages.vipCard, bg: "linear-gradient(135deg,#b39dff,#7a5cf0)"},
];

// ---- 招募 banner：用户手动关闭后按 localStorage 记住，7 天内不再出现 ----
const RECRUIT_BANNER_KEY = "recruit_banner_closed_at";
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

const onRefresh = async () => {
  refreshing.value = true;
  await loadFeed();
};

// 城市从「未解析/兜底」变成真实定位时，重新拉一次，让同城热门落到正确城市
watch(cityName, (city, prev) => {
  if (!city || city === prev) return;
  void loadFeed();
});

onMounted(async () => {
  checkRecruitBanner();
  // 发现页去掉了顶部定位条，这里主动静默解析一次城市（未授权前不会弹系统定位框），保证同城区块有城市口径
  await location.resolve();
  await loadFeed();
});
</script>

<style lang="scss" scoped>
.discover {
  min-height: 100%;
  padding: 0.6rem 0.6rem 1rem;
  box-sizing: border-box;
  // 冷灰底，分区白卡；与首页偏暖的连续流区分
  background: #f3f4f7;

  > * {
    margin-bottom: 0.7rem;
  }

  > *:last-child {
    margin-bottom: 0;
  }

  /* 下拉刷新包裹层：外层 `> *` 的 margin 只作用到这个包裹层自身，内部分区会贴在一起；
     插槽内容实际落在内部 `.van-pull-refresh__track`，故把纵向 flex 间隙挂到该层，统一各区块节奏，避免逐组件加 margin 叠加 */
  &__refresh {
    :deep(.van-pull-refresh__track) {
      display: flex;
      flex-direction: column;
      gap: 0.7rem;
    }
  }

  /* 深色氛围头图：区别于首页橙色运营位，承担发现页品牌感 */
  &__hero {
    position: relative;
    display: flex;
    flex-direction: column;
    gap: 0.65rem;
    padding: 0.95rem 0.9rem 0.85rem;
    border-radius: 0.9rem;
    background: linear-gradient(150deg, #23283a 0%, #3a3f58 60%, #4a4460 100%);
    overflow: hidden;
    box-shadow: 0 0.2rem 0.7rem rgba(35, 40, 58, 0.28);

    &-row {
      display: flex;
      align-items: center;
      gap: 0.6rem;
    }

    &-main {
      flex: 1;
      min-width: 0;
    }

    &-title {
      margin: 0;
      color: #fff;
      font-size: 1.35rem;
      font-weight: 700;
      letter-spacing: 0.02em;
      line-height: 1.25;
    }

    &-subtitle {
      margin: 0.25rem 0 0.7rem;
      color: rgba(255, 255, 255, 0.78);
      font-size: 0.72rem;
      line-height: 1.4;
    }

    &-search {
      // 搜索框独占一整行：之前和封面同一行，窄屏下封面会盖住输入框右端
      width: 100%;
      min-width: 0;

      :deep(.van-search) {
        padding: 0;
        background: #fff;
        border-radius: 0.8rem;
      }

      :deep(.van-search__content) {
        min-width: 0;
        overflow: hidden;
      }
    }

    &-cover {
      flex: 0 0 auto;
      width: 3.2rem;
      height: 3.2rem;
      transform: rotate(4deg);
      box-shadow: 0 0.3rem 0.8rem rgba(0, 0, 0, 0.35);

      :deep(.van-image) {
        width: 100%;
        height: 100%;
        border-radius: 0.5rem;
      }
    }
  }

  /* 分类胶囊：横向滚动，色点 + 文字，不与首页图标网格雷同 */
  &__chips {
    display: flex;
    gap: 0.45rem;
    overflow-x: auto;
    padding: 0.1rem 0.15rem;
    scrollbar-width: none;

    &::-webkit-scrollbar {
      display: none;
    }

    .chip {
      flex: 0 0 auto;
      display: inline-flex;
      align-items: center;
      gap: 0.32rem;
      padding: 0.42rem 0.75rem;
      border: 1px solid #e6e8ec;
      border-radius: 999px;
      background: #fff;
      color: #2c3138;
      font-size: 0.74rem;
      line-height: 1;
      cursor: pointer;
      white-space: nowrap;

      &:active {
        background: #f6f7f9;
      }

      &__dot {
        width: 0.5rem;
        height: 0.5rem;
        border-radius: 50%;
      }

      &__name {
        overflow: hidden;
        text-overflow: ellipsis;
      }
    }
  }

  /* 通用白卡面板 */
  &__panel {
    padding: 0.6rem 0.5rem 0.5rem;
    background: #fff;
    border-radius: 0.8rem;
    box-shadow: 0 0.1rem 0.3rem rgba(0, 0, 0, 0.05);
  }

  .panel-head {
    display: flex;
    align-items: baseline;
    gap: 0.45rem;
    padding: 0 0.1rem 0.5rem;

    &__title {
      position: relative;
      padding-left: 0.5rem;
      font-size: 1rem;
      font-weight: 700;
      color: #1f2329;
      line-height: 1.2;

      &::before {
        content: "";
        position: absolute;
        left: 0;
        top: 0.12rem;
        bottom: 0.12rem;
        width: 0.18rem;
        border-radius: 0.1rem;
        background: #ee5b3f;
      }
    }

    &__sub {
      font-size: 0.64rem;
      color: #9aa0aa;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
  }

  /* 精选三列网格 */
  .pick-grid {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 0.45rem;
  }

  /* 爆火横卡列表：AlbumCard 自身带间距，这里去掉面板内的重复边距 */
  .hot-list {
    :deep(.album-card) {
      margin-bottom: 0.5rem;
      box-shadow: none;
      background: #fafbfc;
      border: 1px solid #f0f1f4;
    }

    :deep(.album-card:last-child) {
      margin-bottom: 0;
    }
  }

  /* 权益三格 */
  .benefit {
    display: grid;
    grid-template-columns: repeat(3, 1fr);
    gap: 0.4rem;
    padding: 0.55rem 0.3rem;

    &__item {
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 0.3rem;
      border: 0;
      background: transparent;
      cursor: pointer;
    }

    &__icon {
      width: 2.6rem;
      height: 2.6rem;
      border-radius: 0.9rem;
      display: flex;
      align-items: center;
      justify-content: center;
      box-shadow: 0 0.2rem 0.5rem rgba(0, 0, 0, 0.12);
    }

    &__label {
      font-size: 0.68rem;
      color: #444;
    }
  }

  /* 聚合流骨架屏：两排三列卡片，尺寸与真实卡片一致 */
  .discover__skeleton {
    padding: 0.4rem 0.2rem;
    background: #fff;
    border-radius: 0.8rem;

    .skeleton-row {
      display: grid;
      grid-template-columns: repeat(3, minmax(0, 1fr));
      gap: 0.4rem;
      margin-bottom: 0.6rem;
    }

    .skeleton-card {
      .skeleton-card__cover {
        width: 100%;
        height: 5.6rem;
        border-radius: 0.6rem;
      }

      .skeleton-card__line {
        height: 0.7rem;
        margin-top: 0.4rem;
        border-radius: 0.3rem;
      }

      .skeleton-card__line--sm {
        width: 60%;
        height: 0.5rem;
      }
    }
  }

  /* 招募 banner：深色卡片，避免与上面浅色运营位糊成一片 */
  .recruit-banner {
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
}
</style>
