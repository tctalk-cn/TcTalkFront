<template>
  <div class="search-page">
    <!-- 顶部搜索栏：与首页保持同一套视觉（白底 + 灰胶囊输入框） -->
    <header class="search-header">
      <van-search
          v-model="realQuery"
          show-action
          :placeholder="searchPlaceholder"
          @input="onInput"
          @cancel="onCancel"
          @search="onSearch"
          @clear="onClear"
          input-align="left"
      >
        <!-- 右侧麦克风：唤起语音搜索面板（浏览器原生识别） -->
        <template #right-icon>
          <van-icon name="audio" class="search-voice" @click.stop="openVoiceSearch"/>
        </template>
        <template #action>
          <span class="search-cancel" @click="onCancel">取消</span>
        </template>
      </van-search>
    </header>

    <!-- ① 未输入关键词：历史 / 推荐 / 热搜榜 -->
    <div class="search-body" v-if="!realQuery">
      <section class="block" v-if="recentlySearchHistory.length">
        <div class="block__head">
          <h2>搜索历史</h2>
          <van-icon name="delete-o" class="block__action" @click="clearSearchHistory"/>
        </div>
        <div class="chips">
          <span v-for="item in recentlySearchHistory" :key="item" class="chip"
                @click="handleHistoryClick(item)">{{ item }}</span>
        </div>
      </section>

      <section class="block" v-if="suggestSearchHistory.length">
        <div class="block__head">
          <h2>推荐搜索</h2>
          <span class="block__sub">大家都在搜</span>
        </div>
        <div class="chips">
          <span v-for="item in suggestSearchHistory" :key="item" class="chip chip--suggest"
                @click="handleHistoryClick(item)">{{ item }}</span>
        </div>
      </section>

      <!-- 热门榜单只在全站搜索语境展示：发现页进来自的是"找内容"，直接给历史+推荐，避免把运营热搜塞进内容浏览路径 -->
      <section class="block block--board" v-if="!isDiscoverScope">
        <div class="block__head">
          <h2>热门榜单</h2>
          <span class="block__sub">实时热搜</span>
        </div>
        <van-tabs v-model:active="searchKey" class="search-tabs" shrink :border="false"
                  lazy-render @click-tab="onTabClick">
          <van-tab v-for="(item) in searchTab" :key="item.name" :name="item.name" :title="item.label"/>
        </van-tabs>
        <RouterView/>
      </section>
    </div>

    <!-- ② 输入中：直接搜索 + 自动补全（补全为空时也能发起搜索，避免一片空白） -->
    <div class="search-body" v-else-if="!doRealQuery">
      <div class="suggest-panel">
        <div class="suggest-row suggest-row--search" @click="onSearch(realQuery)">
          <van-icon name="search" class="suggest-row__icon"/>
          <span class="suggest-row__text">搜索「{{ realQuery }}」</span>
        </div>
        <div v-for="(item, index) in searchAutoCompleteResult" :key="item.id || index"
             class="suggest-row" @click="handleHistoryClick(item.name)">
          <van-icon name="search" class="suggest-row__icon"/>
          <span class="suggest-row__text">{{ item.name }}</span>
          <van-icon name="arrow" class="suggest-row__arrow"/>
        </div>
      </div>
    </div>

    <!-- ③ 结果页 -->
    <div class="search-body search-body--result" v-else-if="doRealQuery">
      <AdSlot slot-code="search_result_banner" layout="text"/>
      <!-- 专辑 / 作品两个维度：搜单集标题时命中在作品上，只给专辑会让用户以为"没搜到" -->
      <van-tabs v-model:active="resultTab" class="result-tabs" shrink :border="false" lazy-render
                @change="onResultTabChange">
        <van-tab name="album" :title="albumTabTitle">
          <SearchResult :do-real-query="doRealQuery" title="专辑" :channel-id="searchChannelId"
                        @total="onAlbumTotal"></SearchResult>
        </van-tab>
        <van-tab name="media" :title="mediaTabTitle">
          <MediaSearchResult :do-real-query="doRealQuery" :channel-id="searchChannelId"
                             @total="onMediaTotal"></MediaSearchResult>
        </van-tab>
      </van-tabs>
    </div>

    <!-- 语音搜索面板：识别结果直接填入搜索框并发起搜索 -->
    <VoiceSearchPopup v-model:show="voiceVisible" @confirm="onVoiceConfirm"/>
  </div>
</template>

<script setup lang="ts">
import {SearchHotDetail} from "@/models/search_hot_detail.ts";
import {computed, onMounted, ref, watch} from "vue";
import {useSearchStore} from "@/stores/search_store.ts";
import {useRoute, useRouter} from "vue-router";
import {Pages} from "@/router/pages.ts";
import {Album} from "@/models/album.ts";
import {debounce} from "lodash";
import {useProfileStore} from "@/stores/member_store.ts";
import SearchResult from "@/views/search/components/SearchResult.vue";
import MediaSearchResult from "@/views/search/components/MediaSearchResult.vue";
import {useSearchPublishedMedia} from "@/api/creation/media_search_api.ts";
import AdSlot from "@/components/ad/AdSlot.vue";
import VoiceSearchPopup from "@/views/search/components/VoiceSearchPopup.vue";

const {
  searchHotDetail,
  recentlySearchLog,
  suggestSearch,
  searchByKeyword,
  clearSearchLog,
} = useSearchStore();
const {addSearchLog} = useProfileStore();

const route = useRoute();
const router = useRouter();
const searchAutoCompleteResult = ref<Album[]>([]);
const realQuery = ref("");
const doRealQuery = ref("");

/**
 * 搜索语境：同一个搜索页要服务两个入口，限制条件不应一致。
 * - discover：从发现页进来，只当"内容搜索"用（只有专辑结果，面板不出热搜榜、placeholder 不提主播）
 * - 其它（首页/收藏页/直接打开）：全站搜索，保留热搜榜单
 */
const searchScope = computed(() => String(route.query.scope || ""));
const isDiscoverScope = computed(() => searchScope.value === "discover");
const searchPlaceholder = computed(() => isDiscoverScope.value
    ? "搜索有声书、专辑"
    : "搜索有声书、主播、专辑");
/** 可选频道限定：带 channelId 进入时只在该频道内召回（-1/空表示全站） */
const searchChannelId = computed(() => String(route.query.channelId || ""));

/**
 * 结果维度切换：专辑 / 作品。
 * 默认专辑，保持老用户习惯；搜单集标题时用户点"作品"，不会因为专辑页没有命中就以为搜不到。
 */
const resultTab = ref<'album' | 'media'>('album');
/** 专辑命中数（null 表示这一轮还没拿到，未拿到前不参与默认 tab 判断） */
const albumTotal = ref<number | null>(null);
/** 作品命中数（进入结果页时用 size=1 的探测请求拿，避免为拿数字渲染整个作品列表） */
const mediaTotal = ref<number | null>(null);
/** 用户手动切过 tab 之后不再自动跳，避免"我点了专辑又被弹走" */
const tabTouched = ref(false);

const albumTabTitle = computed(() => albumTotal.value ? `专辑（${albumTotal.value}）` : '专辑');
const mediaTabTitle = computed(() => mediaTotal.value ? `作品（${mediaTotal.value}）` : '作品');

/**
 * 默认维度决策：专辑一条都没命中、作品有命中 → 直接进作品。
 *
 * <p>只在"用户没手动切过"并且一侧结论已明确时执行：专辑结论来自 SearchResult 的 total 回调，
 * 作品结论来自探测请求，两个都到齐才判断，避免专辑接口慢返回时把用户先弹到作品又弹回来。</p>
 */
const maybeAutoFocusResult = () => {
  if (tabTouched.value) return;
  if (albumTotal.value === null || mediaTotal.value === null) return;
  if (albumTotal.value === 0 && mediaTotal.value > 0) {
    resultTab.value = 'media';
  }
};

const onResultTabChange = () => {
  // 用户手动切换后锁定，不再自动跳转（程序化赋值也会触发这里，但此时判断已无意义）
  tabTouched.value = true;
};

const onAlbumTotal = (value: number) => {
  albumTotal.value = Number(value) || 0;
  maybeAutoFocusResult();
};

const onMediaTotal = (value: number) => {
  mediaTotal.value = Number(value) || 0;
  maybeAutoFocusResult();
};

/**
 * 探测作品维度命中数（只取 1 条，够拿 total）。
 *
 * @param keyword 已确认执行搜索的关键词
 */
const probeMediaTotal = async (keyword: string) => {
  if (!keyword) {
    mediaTotal.value = 0;
    return;
  }
  try {
    const res = await useSearchPublishedMedia(keyword, 1, 1);
    mediaTotal.value = Number(res?.data?.total || 0);
  } catch {
    // 搜索服务不可用时按"无作品结果"处理，不影响专辑维度正常展示
    mediaTotal.value = 0;
  }
  maybeAutoFocusResult();
};

// 使用 lodash.debounce 创建一个防抖的搜索函数
const debouncedSearch = debounce(async () => {
  doRealQuery.value = "";
  searchAutoCompleteResult.value = await searchByKeyword(realQuery.value, "");
}, 500); // 500ms 延迟

const onInput = async () => {
  debouncedSearch();
}

const onSearch = async (event) => {
  const keyword = String(typeof event === 'string' && event ? event : realQuery.value).trim();
  if (!keyword) return;
  realQuery.value = keyword;
  searchAutoCompleteResult.value = [];
  doRealQuery.value = keyword;
  router.replace({path: route.path, query: {...route.query, keyword}});
  // 记录搜索日志（后端不可用时不影响搜索结果）
  try { await addSearchLog(keyword, "-1"); } catch { /* ignore */ }
}

const handleHistoryClick = async (item: string) => {
  realQuery.value = item;
  searchAutoCompleteResult.value = [];
  doRealQuery.value = item;
  router.replace({path: route.path, query: {...route.query, keyword: item}});
  try { await addSearchLog(item, "-1"); } catch { /* ignore */ }
}
const onClear = () => {
  realQuery.value = "";
  searchAutoCompleteResult.value = [];
  doRealQuery.value = "";
  router.replace({path: route.path, query: {...route.query, keyword: undefined}});
}

/**
 * 取消/返回：按来源回到原页面，而不是一律重置到首页推荐。
 * from 由入口传（home / discover）；没有来源时优先走浏览器返回，避免把用户从发现页踢到 /home/recommend。
 */
const onCancel = () => {
  realQuery.value = "";
  doRealQuery.value = "";
  searchAutoCompleteResult.value = [];
  const from = String(route.query.from || "");
  if (from === "discover") {
    router.replace({name: Pages.discover});
    return;
  }
  if (from === "home") {
    router.replace({name: Pages.home});
    return;
  }
  // 历史里还有上一页就退回去，否则兜底首页
  if (window.history.state?.back) {
    router.back();
    return;
  }
  router.replace({name: Pages.home});
}

/** 语音搜索面板开关 */
const voiceVisible = ref(false);
const openVoiceSearch = () => {
  voiceVisible.value = true;
};
/** 识别完成：把文字填进输入框并直接搜索（与手动回车搜索同一条链路） */
const onVoiceConfirm = async (keyword: string) => {
  const text = String(keyword || '').trim();
  if (!text) return;
  await onSearch(text);
};
const recentlySearchHistory = ref<string[]>([]);
const suggestSearchHistory = ref<string[]>([]);
const clearSearchHistory = () => {
  recentlySearchHistory.value = [];
  clearSearchLog();
}
const searchHot = ref<SearchHotDetail[]>([])

const searchKey = ref<string>(route.meta.menu as string);
const searchTab = [
  {id: 1, label: '热搜', name: 'hotSearch'},
  {id: 2, label: '热点', name: 'hotspotSearch'},
  {id: 3, label: '儿童', name: 'childSearch'},
  {id: 4, label: '有声书', name: 'audioBook'},
  {id: 5, label: '历史', name: 'historySearch'},
];

watch(
    () => route.meta.menu,
    (menu) => {
      searchKey.value = menu as string;
    }
);

/**
 * 新一轮搜索：重置两个维度的命中数与"用户已手动切 tab"标记，再探测作品命中数。
 *
 * @param keyword 新一轮关键词
 */
const resetResultDimension = (keyword: string) => {
  resultTab.value = 'album';
  tabTouched.value = false;
  albumTotal.value = null;
  mediaTotal.value = null;
  probeMediaTotal(keyword);
};

// 支持首页/外部带关键词进入：/search?keyword=xxx
watch(
    () => route.query.keyword,
    (value) => {
      const keyword = String(value || '').trim();
      if (keyword) {
        realQuery.value = keyword;
        doRealQuery.value = keyword;
        searchAutoCompleteResult.value = [];
        resetResultDimension(keyword);
      } else {
        // 从结果页返回热搜页时重置输入
        realQuery.value = '';
        doRealQuery.value = '';
        searchAutoCompleteResult.value = [];
        albumTotal.value = null;
        mediaTotal.value = null;
        tabTouched.value = false;
        resultTab.value = 'album';
      }
    },
    {immediate: true}
);
// tab 点击切换页面：Vant 4 的 click-tab 回参是 { name, title, event, disabled }
const onTabClick = (tab: any) => {
  const tabName = typeof tab === 'string' ? tab : tab?.name;
  if (!tabName || tabName === route.name) return;
  searchKey.value = tabName;
  router.push({name: tabName});
}

onMounted(async () => {
  // 三个接口互不影响，任一失败都不应让整页空白
  const [hot, suggest, recent] = await Promise.all([
    searchHotDetail("", "").catch(() => [] as SearchHotDetail[]),
    suggestSearch("", "").catch(() => [] as string[]),
    recentlySearchLog().catch(() => [] as string[]),
  ]);
  searchHot.value = hot || [];
  // 推荐词为空时用热搜词兜底，避免搜索页出现整块空白
  const suggestWords = suggest && suggest.length
      ? suggest
      : (searchHot.value || []).map((item: SearchHotDetail) => item.keywords).filter(Boolean);
  suggestSearchHistory.value = suggestWords.slice(0, 6);
  recentlySearchHistory.value = recent || [];
});
</script>

<style lang="scss" scoped>
.search-page {
  display: flex;
  flex-direction: column;
  width: 100%;
  height: 100vh;
  background: #f4f5f8;
}

/* 顶部搜索栏：白底吸顶，与首页一致 */
.search-header {
  flex: none;
  padding: 0.2rem 0 0.1rem;
  background: #fff;
  box-shadow: 0 1px 4px rgba(0, 0, 0, 0.04);

  :deep(.van-search) {
    padding: 0.3rem 0.6rem;
    background: transparent;
  }

  :deep(.van-search__content) {
    background: #f2f3f5;
    border-radius: 1rem;
    padding-left: 0.35rem;
    min-height: 2rem;
    align-items: center;
  }

  :deep(.van-field__control) {
    font-size: 0.78rem;
    color: #323233;
  }

  :deep(.van-field__right-icon) {
    color: #969799;
    font-size: 1rem;
    padding: 0 0.4rem 0 0;
  }

  .search-cancel {
    padding-left: 0.6rem;
    font-size: 0.78rem;
    color: #646566;
  }

  /* 语音入口：默认弱化，按下时给品牌色反馈 */
  .search-voice {
    display: block;
    padding: 0.15rem;
    font-size: 1.02rem;
    color: #6b7684;

    &:active {
      color: #ff7a1a;
    }
  }
}

.search-body {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  -webkit-overflow-scrolling: touch;
  padding: 0.6rem 0.7rem 1.4rem;
}

.search-body--result {
  padding-top: 0.2rem;
}

/* 结果维度切换：轻量文字 tab，和榜单 tabs 同一套视觉 */
.result-tabs {
  :deep(.van-tabs__wrap) {
    height: 2rem;
    margin-bottom: 0.45rem;
    border-radius: 1rem;
    background: #fff;
    box-shadow: 0 2px 10px rgba(23, 28, 38, 0.04);
  }

  :deep(.van-tabs__nav) {
    padding: 0 0.6rem;
    gap: 1.1rem;
    background: transparent;
  }

  :deep(.van-tab) {
    flex: none;
    padding: 0 0.05rem;
    font-size: 0.78rem;
    line-height: 2rem;
    color: #9aa4b2;
  }

  :deep(.van-tab--active) {
    font-size: 0.84rem;
    font-weight: 700;
    color: #1f2b3d;
  }

  :deep(.van-tabs__line) {
    bottom: 4px;
    width: 1.1rem;
    height: 3px;
    border-radius: 2px;
    background: linear-gradient(135deg, #ffb27a 0%, #ff7a1a 100%);
  }
}

/* 通用分区卡片 */
.block {
  margin-bottom: 0.65rem;
  padding: 0.7rem 0.8rem 0.8rem;
  border-radius: 1rem;
  background: #fff;
  box-shadow: 0 2px 10px rgba(23, 28, 38, 0.04);

  // 榜单：标题 + tabs + 列表同在一张卡里
  &--board {
    padding-bottom: 0.35rem;
  }

  &__head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    margin-bottom: 0.55rem;

    h2 {
      margin: 0;
      font-size: 0.84rem;
      font-weight: 700;
      color: #1f2b3d;
      letter-spacing: 0.01rem;
    }
  }

  &__sub {
    font-size: 0.64rem;
    color: #9aa4b2;
  }

  &__action {
    font-size: 0.95rem;
    color: #c3cad6;
    padding: 0.1rem;
  }
}

/* 标签：历史 / 推荐 */
.chips {
  display: flex;
  flex-wrap: wrap;
  gap: 0.45rem;
}

.chip {
  max-width: 100%;
  padding: 0.3rem 0.7rem;
  border: 1px solid #eef1f6;
  border-radius: 999px;
  background: #f8fafc;
  font-size: 0.72rem;
  line-height: 1.2;
  color: #4a5768;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;

  &:active {
    background: #fff2e8;
    border-color: #ffd6b8;
    color: #ff7a1a;
  }

  &--suggest {
    border-color: #ffe6d3;
    background: #fff7f1;
    color: #d9660e;
  }
}

/* 榜单 tabs */
.search-tabs {
  :deep(.van-tabs__wrap) {
    height: 1.9rem;
    margin-bottom: 0.5rem;
  }

  :deep(.van-tabs__nav) {
    padding: 0;
    gap: 0.9rem;
    background: transparent;
  }

  :deep(.van-tab) {
    flex: none;
    padding: 0 0.05rem;
    font-size: 0.74rem;
    line-height: 1.9rem;
    color: #9aa4b2;
  }

  :deep(.van-tab--active) {
    font-size: 0.8rem;
    font-weight: 700;
    color: #1f2b3d;
  }

  :deep(.van-tabs__line) {
    bottom: 3px;
    width: 1rem;
    height: 3px;
    border-radius: 2px;
    background: linear-gradient(135deg, #ffb27a 0%, #ff7a1a 100%);
  }
}

/* 自动补全面板 */
.suggest-panel {
  border-radius: 1rem;
  background: #fff;
  box-shadow: 0 2px 10px rgba(23, 28, 38, 0.04);
  overflow: hidden;
}

.suggest-row {
  display: flex;
  align-items: center;
  gap: 0.55rem;
  padding: 0.75rem 0.85rem;
  border-bottom: 1px solid #f4f6f9;
  font-size: 0.78rem;
  color: #2f3a4b;

  &:last-child {
    border-bottom: none;
  }

  &:active {
    background: #fafbfd;
  }

  &__icon {
    flex: none;
    font-size: 0.86rem;
    color: #c3cad6;
  }

  &__text {
    flex: 1;
    min-width: 0;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  &__arrow {
    flex: none;
    font-size: 0.7rem;
    color: #d5dbe4;
  }

  &--search {
    .suggest-row__text {
      color: #ff7a1a;
      font-weight: 600;
    }

    .suggest-row__icon {
      color: #ffb27a;
    }
  }
}
</style>