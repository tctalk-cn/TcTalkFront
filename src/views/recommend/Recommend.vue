<template>
  <div class="recommend-container">
    <!-- 真实频道视图：/home/recommend?channelId=<正数>，按频道筛选；版式按调性变体分发 -->
    <template v-if="channelId">
      <div class="channel-page" :class="[`channel-page--${channelVariant}`, `channel-page--c${channelId}`]">
      <div class="channel-header">
        <div class="channel-header__icon">
          <IconPark :icon="channelIcon" theme="filled" size="1.05rem" fill="#fff"/>
        </div>
        <div class="channel-header__text">
          <div class="channel-header__name">{{ channelName || '频道' }}</div>
          <div class="channel-header__tagline">{{ channelTagline }}</div>
        </div>
      </div>

      <!-- 二级分类宫格：首屏只取前两排题材，末位「全部」进入分类全量页（含三级分类） -->
      <section v-if="categories.length" class="channel-cats">
        <button type="button" class="channel-cats__item channel-cats__item--rank" @click="goRanking">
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
          <div class="channel-hot__head-text">
            <span class="channel-hot__title">{{ hotTitle }}</span>
            <span class="channel-hot__sub">{{ hotSub }}</span>
          </div>
          <span class="channel-hot__badge">热播中</span>
        </div>
        <div class="channel-hot__scroll">
          <ExploreAlbumCard
              v-for="(album, index) in hotList"
              :key="album.albumId"
              :album="album"
              :position="index + 1"
              scene="channel_hot"
              :show-author="channelVariant === 'wide'"
              :class="['channel-hot__item', `channel-hot__item--${channelVariant}`]"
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
        <div v-if="channelAlbums.length" class="explore-grid" :class="`explore-grid--${channelVariant}`">
          <ExploreAlbumCard v-for="(album, index) in channelAlbums" :key="album.albumId" :album="album"
                            :position="index + 1" scene="home_channel" :show-author="channelVariant === 'wide'"/>
        </div>
        <van-empty v-else-if="!channelLoading" description="该频道暂无内容"/>
      </van-list>
      </div>
    </template>

    <!-- 默认首页推荐 -->
    <template v-else>
      <!-- 所在位置：静默解析会员资料/收货地址/GPS，用户可随时切换 -->
      <LocationBar/>
      <!-- 时段化标题：早/午/晚/深夜随当前时间切换，右侧会员活动角标按会员身份定向投放 -->
      <div class="home-period">
        <div class="home-period__text">
          <h1 class="home-period__title">{{ period.title }}</h1>
          <p class="home-period__sub">{{ period.subtitle }}</p>
        </div>
        <MemberPromoBadge/>
      </div>
      <!-- 三卡素材运营位：素材图/标题/文案/跳转由广告后台 home_hero_cards 配置，无投放整块隐藏 -->
      <HeroPromoCards/>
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
import IconPark from "@/components/common/IconPark.vue";
import {
  Baby, BookOpen, Brain, Car, Finance, Game, Heart, Health, History,
  Music, School, Theater, ThinkingProblem, Voice,
} from "@icon-park/vue-next";
import AdSlot from "@/components/ad/AdSlot.vue";
import MemberPromoBadge from "@/components/ad/MemberPromoBadge.vue";
import HeroPromoCards from "@/components/ad/HeroPromoCards.vue";
import {getPeriodInfo} from "@/utils/period.ts";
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

// 首页时段化标题：进入页面时按本地小时计算一次，早/午/晚/深夜切换对应文案
const period = computed(() => getPeriodInfo());

// ---- 真实频道筛选：channelId 必须是后端真实频道 id（正数）----
// 负数/零是历史遗留的 magic id，后端不认（实测 total=0），这里一律视为无效。
const rawChannelId = computed(() => (route.query.channelId as string) || "");
const channelId = computed(() => (/^[1-9]\d*$/.test(rawChannelId.value) ? rawChannelId.value : ""));
const channelName = computed(() => {
  const matched = realChannels.value.find((c: any) => String(c.id) === channelId.value);
  return matched?.name ?? "";
});

// ---- 频道版式变体：按频道 id 映射调性，决定头部配色/标语、主列表列数、爆火卡片尺寸 ----
// variant 决定网格列数与爆火卡宽；头部渐变/标语/爆火标题按频道 id 单独映射，新增频道落 default 兜底。
type ChannelVariant = "novel" | "kids" | "music" | "wide" | "drama" | "default";

/** 频道 → 版式族：双列大卡/双列剧情/三列紧凑/三列大卡，剧情向与长篇连载走双列，信息密度高的走三列 */
const VARIANT_BY_CHANNEL_ID: Record<string, ChannelVariant> = {
  "2": "novel",   // 小说：连载长篇，双列大卡
  "4": "wide",    // 历史：通史细讲，三列大卡
  "12": "kids",   // 儿童：明亮卡通，双列大卡
  "13": "drama",  // 相声评书：名家演绎，双列剧情卡
  "14": "music",  // 音乐：精选合集，三列紧凑
  "15": "wide",   // 教育：系统课程，三列大卡
  "16": "default",// 情感生活：通用三列
  "17": "wide",   // 商业财经：财经洞察，三列大卡
  "18": "wide",   // 科技人文：科普思辨，三列大卡
  "19": "drama",  // 广播剧：原声剧场，双列剧情卡
  "20": "default",// 娱乐：通用三列
  "21": "drama",  // 悬疑：推理追凶，双列剧情卡
  "22": "default",// 健康：通用三列
  "23": "default",// 汽车：通用三列
};
const channelVariant = computed<ChannelVariant>(() => VARIANT_BY_CHANNEL_ID[channelId.value] || "default");

/** 频道头部副标题：按频道逐个给一句引导，兜底通用文案 */
const TAGLINE_BY_CHANNEL_ID: Record<string, string> = {
  "2": "热门连载 · 畅听全集",
  "4": "朝代风云 · 通史细讲",
  "12": "精选故事 · 陪伴成长",
  "13": "名家段子 · 经典评书",
  "14": "热门单曲 · 专辑精选",
  "15": "系统课程 · 干货进阶",
  "16": "情感故事 · 生活感悟",
  "17": "财经洞察 · 商业思维",
  "18": "科技前沿 · 人文思辨",
  "19": "原声剧场 · 沉浸演绎",
  "20": "热梗趣事 · 综艺笑料",
  "21": "悬念烧脑 · 推理追凶",
  "22": "养生科普 · 身心调理",
  "23": "车型评测 · 用车干货",
};
const channelTagline = computed(() => TAGLINE_BY_CHANNEL_ID[channelId.value] || "本频道精选内容");

/** 频道头部主题图标：按频道语义配一个 IconPark，兜底用书本；图标随头部同色底透出 */
const CHANNEL_ICON_BY_ID: Record<string, any> = {
  "2": BookOpen,       // 小说：书页
  "4": History,       // 历史：时光年轮
  "12": Baby,         // 儿童：亲子
  "13": Voice,        // 相声评书：播讲
  "14": Music,        // 音乐：音符
  "15": School,       // 教育：学堂
  "16": Heart,        // 情感生活：心意
  "17": Finance,       // 商业财经：金融
  "18": Brain,        // 科技人文：思辨
  "19": Theater,       // 广播剧：剧场
  "20": Game,         // 娱乐：玩乐
  "21": ThinkingProblem, // 悬疑：烧脑
  "22": Health,       // 健康：养生
  "23": Car,          // 汽车：座驾
};
const channelIcon = computed(() => CHANNEL_ICON_BY_ID[channelId.value] || BookOpen);

/** 爆火分区标题/副标题：按版式族换措辞，避免所有频道同一套文案 */
const hotTitle = computed(() => ({
  novel: "热门连载",
  kids: "热门故事",
  music: "精选专辑",
  wide: "热门精选",
  drama: "热播剧集",
  default: "正在爆火",
}[channelVariant.value]));
const hotSub = computed(() => ({
  novel: "更新不断 · 追更首选",
  kids: "孩子爱听的故事",
  music: "热门单曲合集",
  wide: "高分好评专辑",
  drama: "剧情演绎 · 一听入戏",
  default: "本频道热度飙升",
}[channelVariant.value]));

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

  /* 首页时段化标题行：左侧大标题 + 副标题，右侧会员活动角标 */
  .home-period {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 0.6rem;
    padding: 0.2rem 0.2rem 0.1rem;

    &__text {
      min-width: 0;
    }

    &__title {
      margin: 0;
      font-size: 1.15rem;
      font-weight: 700;
      line-height: 1.25;
      color: #1f2937;
    }

    &__sub {
      margin: 0.18rem 0 0;
      font-size: 0.68rem;
      color: #8d97a6;
    }
  }

  /* 频道页分区间距：必须挂在 .channel-page 自己身上。
     频道视图把所有分区包在 .channel-page 里，而外层 `.recommend-container > *` 的
     margin-bottom 只作用于 .channel-page 这一个孩子，于是头部/宫格/爆火/排序/广告/列表
     全都首尾相接，排序胶囊和广告卡、广告卡和列表之间几乎没有留白。 */
  .channel-page {
    display: flex;
    flex-direction: column;
    gap: 0.55rem;
  }

  .channel-header {
    position: relative;
    overflow: hidden;
    display: flex;
    align-items: center;
    gap: 0.6rem;
    padding: 0.8rem 0.9rem;
    border-radius: 0.8rem;
    background: linear-gradient(135deg, #ff7a45 0%, #ee5b3f 100%);
    color: #fff;

    /* 头部氛围光斑：两层半透明圆，只做浅色层次，不压过标题文字 */
    &::before {
      content: "";
      position: absolute;
      right: -1.2rem;
      top: -1.6rem;
      width: 3.6rem;
      height: 3.6rem;
      border-radius: 50%;
      background: rgba(255, 255, 255, 0.14);
    }

    &::after {
      content: "";
      position: absolute;
      right: 1.5rem;
      bottom: -1.8rem;
      width: 2.6rem;
      height: 2.6rem;
      border-radius: 50%;
      background: rgba(255, 255, 255, 0.1);
    }

    &__icon {
      position: relative;
      z-index: 1;
      flex: none;
      width: 2.3rem;
      height: 2.3rem;
      border-radius: 0.7rem;
      display: flex;
      align-items: center;
      justify-content: center;
      background: rgba(255, 255, 255, 0.18);
      backdrop-filter: blur(2px);
    }

    &__text {
      position: relative;
      z-index: 1;
      min-width: 0;
      flex: 1;
    }

    &__name {
      font-size: 1rem;
      font-weight: 700;
      line-height: 1.3;
    }

    &__tagline {
      margin-top: 0.18rem;
      font-size: 0.66rem;
      line-height: 1.3;
      opacity: 0.9;
    }
  }

  /* 频道头部配色：按频道 id 单独映射渐变与主题色变量（宫格/排序 chip 复用）；未命中兜底橙 */
  .channel-page--c2  { --channel-color: #4f46e5; --channel-tint: #eceafd; }
  .channel-page--c4  { --channel-color: #8a5a2b; --channel-tint: #f6ece2; }
  .channel-page--c12 { --channel-color: #ff7a45; --channel-tint: #ffefe7; }
  .channel-page--c13 { --channel-color: #8c2f22; --channel-tint: #f9e7e3; }
  .channel-page--c14 { --channel-color: #0ea5e9; --channel-tint: #e5f4fc; }
  .channel-page--c15 { --channel-color: #1d4ed8; --channel-tint: #e8effc; }
  .channel-page--c16 { --channel-color: #be3470; --channel-tint: #fbe9f1; }
  .channel-page--c17 { --channel-color: #155e75; --channel-tint: #e2f1f1; }
  .channel-page--c18 { --channel-color: #3730a3; --channel-tint: #eceafb; }
  .channel-page--c19 { --channel-color: #14532d; --channel-tint: #e3f2e9; }
  .channel-page--c20 { --channel-color: #be123c; --channel-tint: #fbe6ec; }
  .channel-page--c21 { --channel-color: #3b0764; --channel-tint: #ede3f8; }
  .channel-page--c22 { --channel-color: #0f766e; --channel-tint: #e0f4f1; }
  .channel-page--c23 { --channel-color: #1e293b; --channel-tint: #e8edf2; }

  .channel-page--c2  .channel-header { background: linear-gradient(135deg, #7c6cf0 0%, #4f46e5 100%); }
  .channel-page--c4  .channel-header { background: linear-gradient(135deg, #b8864a 0%, #8a5a2b 100%); }
  .channel-page--c12 .channel-header { background: linear-gradient(135deg, #ffb020 0%, #ff7a45 100%); }
  .channel-page--c13 .channel-header { background: linear-gradient(135deg, #c0563b 0%, #8c2f22 100%); }
  .channel-page--c14 .channel-header { background: linear-gradient(135deg, #17b897 0%, #0ea5e9 100%); }
  .channel-page--c15 .channel-header { background: linear-gradient(135deg, #3b82f6 0%, #1d4ed8 100%); }
  .channel-page--c16 .channel-header { background: linear-gradient(135deg, #ec6a9b 0%, #be3470 100%); }
  .channel-page--c17 .channel-header { background: linear-gradient(135deg, #0f766e 0%, #155e75 100%); }
  .channel-page--c18 .channel-header { background: linear-gradient(135deg, #6366f1 0%, #3730a3 100%); }
  .channel-page--c19 .channel-header { background: linear-gradient(135deg, #2f7d5b 0%, #14532d 100%); }
  .channel-page--c20 .channel-header { background: linear-gradient(135deg, #f43f5e 0%, #be123c 100%); }
  .channel-page--c21 .channel-header { background: linear-gradient(135deg, #6d28d9 0%, #3b0764 100%); }
  .channel-page--c22 .channel-header { background: linear-gradient(135deg, #22b8a6 0%, #0f766e 100%); }
  .channel-page--c23 .channel-header { background: linear-gradient(135deg, #475569 0%, #1e293b 100%); }

  /* 二级分类宫格：按宽度自适应列数，题材少时自动收窄，避免大片留白 */
  .channel-cats {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(4.4rem, 1fr));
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
      border: 1px solid color-mix(in srgb, var(--channel-color, #4a5563) 14%, #fff);
      border-radius: 0.6rem;
      background: var(--channel-tint, #fafbfc);
      color: var(--channel-color, #4a5563);
      font-size: 0.66rem;
      line-height: 1.2;
      white-space: nowrap;
      cursor: pointer;

      /* 排行榜首格：主题实底白字，强化频道入口 */
      &--rank {
        background: var(--channel-color, #ff7a45);
        border-color: var(--channel-color, #ff7a45);
        color: #fff;
        font-weight: 600;
      }

      &.is-active {
        background: var(--channel-color, #ff7a45);
        border-color: var(--channel-color, #ff7a45);
        color: #fff;
        font-weight: 600;
      }

      &:active {
        opacity: 0.88;
      }

      &--more {
        color: var(--channel-color, #ff7a45);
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
      align-items: center;
      justify-content: space-between;
      gap: 0.4rem;
      padding: 0 0.2rem 0.4rem;
    }

    &__head-text {
      display: flex;
      align-items: baseline;
      gap: 0.4rem;
      min-width: 0;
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

    /* 热播徽标：主题色浅底，跟随频道主色 */
    &__badge {
      flex: none;
      padding: 0.12rem 0.5rem;
      border-radius: 999px;
      background: var(--channel-tint, #fff3ee);
      color: var(--channel-color, #ff7a45);
      font-size: 0.6rem;
      font-weight: 600;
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
      position: relative;
      flex: 0 0 calc((100% - 0.8rem) / 3);
      scroll-snap-align: start;
    }

    /* 爆火前三卡名次角标：叠在封面右上角，避开左上 VIP 与右下播放键；TOP1 金色，2/3 灰阶 */
    &__item::before {
      content: "";
      position: absolute;
      top: 0.16rem;
      right: 0.16rem;
      z-index: 2;
      padding: 0.05rem 0.32rem;
      border-radius: 0.3rem;
      font-size: 0.56rem;
      font-weight: 700;
      letter-spacing: 0.02rem;
    }

    &__item:nth-child(1)::before {
      content: "TOP 1";
      background: linear-gradient(135deg, #f59e0b 0%, #ea580c 100%);
      color: #fff;
    }

    &__item:nth-child(2)::before {
      content: "TOP 2";
      background: #94a3b8;
      color: #fff;
    }

    &__item:nth-child(3)::before {
      content: "TOP 3";
      background: #94a3b8;
      color: #fff;
    }

    /* 爆火卡片宽度变体：小说走大横卡突出长篇连载，儿童/剧情向走两列大卡 */
    &__item--novel {
      flex: 0 0 62%;
    }

    &__item--kids,
    &__item--drama {
      flex: 0 0 46%;
    }
  }

  /* 排序切换：胶囊横排，仅全部分类时显示。
     纵向 padding 归零，行间距统一交给 .channel-page 的 gap，避免和相邻分区叠加后大小不一 */
  .channel-sort {
    display: flex;
    gap: 0.4rem;
    padding: 0 0.2rem;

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
        background: var(--channel-color, #ff7a45);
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

  /* 信息流区块：广告卡和「猜你喜欢」是同一个容器的两个兄弟，中间没有任何间距，
     只靠 Title 自带的 margin-top/padding-top 撑出一点白，看起来就是广告卡直接压着标题。
     这里给整块一个纵向 gap，与页面其它分区的 0.6rem 口径对齐。 */
  #feed-section {
    display: flex;
    flex-direction: column;
    gap: 0.6rem;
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

    /* 主列表列数变体：小说/儿童/剧情向双列大卡，音乐/宽屏/通用三列 */
    &--novel,
    &--kids,
    &--drama {
      grid-template-columns: repeat(2, minmax(0, 1fr));

      /* 双列族横版：封面在左、文字在右，信息更像列表，减少封面占位 */
      :deep(.explore-card) {
        flex-direction: row;
        gap: 0.5rem;
        align-items: flex-start;
      }

      :deep(.explore-card__cover) {
        flex: 0 0 36%;
        aspect-ratio: 1 / 1;
      }

      :deep(.explore-card__title) {
        min-height: 0;
        margin-top: 0;
      }
    }

    /* 宽屏族（历史/教育/财经/科技）：封面偏高的大图卡，突出内容质感；作者昵称由卡片 show-author 开启 */
    &--wide :deep(.explore-card__cover) {
      aspect-ratio: 4 / 5;
    }

    /* 音乐族：间距收紧、方形封面，走紧凑列表感 */
    &--music {
      gap: 0.32rem;
    }
  }
}
</style>
