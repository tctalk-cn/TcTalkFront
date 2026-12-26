<template>
  <div class="home">
    <div class="home-header">
      <!--search pop-->
      <div class="search">
        <div class="search__field" @click="goSearch">
          <van-search
              readonly
              placeholder="搜索有声书、主播、专辑"
              input-align="left"
              right-icon="audio"
              @search="goSearch"
          />
        </div>
        <!-- 上传入口：视频或音频，默认落到上次使用的专辑 -->
        <button class="search__plus" aria-label="上传作品" @click.stop="showUploadSheet = true">
          <van-icon name="plus" size="0.95rem"/>
        </button>
      </div>
      <!--top bar-->
      <div class="top-bar">
        <!-- 左侧：快捷入口面板（扫一扫 / 钱包 / 券码 / 消息 / 常用功能） -->
        <van-icon name="apps-o" @click="showQuickPanel = true" class="nav-icon"/>
        <!-- 中间 Tabs：Tab 数超过 5 个时改成横向滚动，否则窄屏上每个 Tab 不足 3 个字宽 -->
        <div class="center-tabs-container">
          <van-tabs v-model:active="currentKey"
                    lazy-render
                    :scrollable="isScrollableTabs"
                    @click-tab="handleTabClick"
                    class="center-tabs"
                    :class="{'center-tabs--fixed': !isScrollableTabs}">
            <van-tab v-for="(item) in tabChannels"
                     :key="item.name"
                     :name="item.name"
                     :title="item.label">
              <template #title>
                {{ item.label }}
              </template>
            </van-tab>
          </van-tabs>
        </div>

        <!-- 右侧图标：频道管理 -->
        <van-icon name="setting-o" @click="showChannelSelectDialog=!showChannelSelectDialog" class="nav-icon"/>
      </div>
    </div>
    <!-- 内容页 -->
    <div class="main">
      <div class="content">
        <!-- 按需缓存需要缓存的页面，在router中设置router的元信息meta的keepAlive -->
        <RouterView/>
      </div>
    </div>
    <!-- 频道管理面板：固定频道 / 我的频道 / 更多频道 三段式，选中顺序即 Tab 顺序 -->
    <ChannelManagePopup v-model:show="showChannelSelectDialog"/>

    <!-- 左侧快捷入口面板 -->
    <QuickAccessPanel v-model:show="showQuickPanel"/>

    <!-- 上传作品选择 -->
    <van-action-sheet
        v-model:show="showUploadSheet"
        :actions="uploadActions"
        title="上传作品"
        cancel-text="取消"
        close-on-click-action
        @select="onSelectUpload"
    />
  </div>
</template>
<script setup lang="ts">
import {computed, onMounted, ref, watch} from "vue";

import {storeToRefs} from "pinia";
import {useRoute, useRouter} from "vue-router";
import {useChannelStore} from "@/stores/channel_store.ts";
import {useSearchStore} from "@/stores/search_store.ts";
import {CustomizedMediaChannel} from "@/models/media_channel.ts";
import {Pages} from "@/router/pages.ts";
import QuickAccessPanel from "@/views/home/QuickAccessPanel.vue";
import ChannelManagePopup from "@/views/home/ChannelManagePopup.vue";
import {
  DEFAULT_NAV_KEY,
  FIXED_TAB_LIMIT,
  NAV_CHANNELS,
  NavChannel,
  REAL_CHANNEL_PATH,
  realTabName,
} from "@/constants/channels.ts";

const {listAllChannel, listCustomizedChannels} = useChannelStore();
const {selectedRealChannels} = storeToRefs(useChannelStore());
const searchStore = useSearchStore();

const router = useRouter();
const route = useRoute();
// 首页搜索框：点击打开搜索页，带 from=home 让搜索页取消时回到首页推荐而不是重置到首页
const goSearch = () => router.push({name: Pages.search, query: {from: "home"}});
// 上传入口：视频/音频，进入统一上传页
const showUploadSheet = ref(false);
const uploadActions: any[] = [
  {name: "上传视频", subname: "支持 mp4 / mov 等常见格式，200MB 内", type: "video"},
  {name: "上传音频", subname: "支持 mp3 / m4a / wav 等常见格式，200MB 内", type: "audio"},
];
const onSelectUpload = (action: { type?: string }) => {
  router.push({name: Pages.quickUpload, query: {type: action?.type || "video"}});
};
// 是否显示分类对话框
const showChannelSelectDialog = ref(false);
// 左侧快捷入口面板
const showQuickPanel = ref(false);

/**
 * tab 列表 = 4 个固定导航频道 + 用户定制的真实频道 + 热搜词专题入口。
 * tab name 用稳定 key（导航频道）、`real-<id>`（真实频道）或 `hot-<index>`（热词），
 * 不再像以前那样把 `urlPath,channelId` 拼成一个字符串再 split。
 */
interface TabChannel {
  name: string;
  label: string;
  nav?: NavChannel;
  real?: CustomizedMediaChannel;
  /** 热词 tab：非空时点击跳搜索结果页，按关键词召回 */
  hotWord?: string;
}

/** 顶部 Tab 混入的热搜词数量：窄屏空间有限，取前若干个热门搜索词做专题入口 */
const HOT_TAB_LIMIT = 3;
/** 热搜词 tab（来自后端热搜榜单，空 keyword 时按搜索次数+时间衰减排序） */
const hotWords = ref<string[]>([]);

const tabChannels = computed<TabChannel[]>(() => {
  const navTabs = NAV_CHANNELS.map((nav) => ({name: nav.key, label: nav.label, nav}));
  const realTabs = selectedRealChannels.value.map((real) => ({
    name: realTabName(real.channelId),
    label: real.channelName,
    real,
  }));
  // 热词与已有频道重名时跳过，避免顶部出现两个同名 Tab
  const names = new Set([...navTabs, ...realTabs].map((t) => t.label));
  const hotTabs = hotWords.value
    .filter((w) => w && !names.has(w))
    .slice(0, HOT_TAB_LIMIT)
    .map((w, index) => ({name: `hot-${index}`, label: w, hotWord: w}));
  return [...navTabs, ...realTabs, ...hotTabs];
});

// 由当前路由反推高亮 tab；真实频道要求它确实在 tab 列表里，否则回落到推荐
const currentKey = ref<string>(DEFAULT_NAV_KEY);
const syncCurrentKey = () => {
  const channelId = route.query.channelId as string | undefined;
  if (channelId && tabChannels.value.some((t) => t.name === realTabName(channelId))) {
    currentKey.value = realTabName(channelId);
    return;
  }
  const nav = NAV_CHANNELS.find((c) => c.path === route.path);
  currentKey.value = nav?.key ?? DEFAULT_NAV_KEY;
};
watch(() => route.fullPath, syncCurrentKey);
watch(tabChannels, syncCurrentKey);

// tab 点击：导航频道直接跳页面；真实频道跳推荐页并带 channelId；热词跳搜索结果页
const handleTabClick = (tab: { name: string }) => {
  const target = tabChannels.value.find((t) => t.name === tab.name);
  if (!target) return;
  if (target.nav) {
    router.push({path: target.nav.path});
    return;
  }
  if (target.hotWord) {
    router.push({name: Pages.hotSearch, query: {keyword: target.hotWord, from: 'home'}});
    return;
  }
  if (target.real) {
    router.push({path: REAL_CHANNEL_PATH, query: {channelId: String(target.real.channelId)}});
  }
};

/** 拉取热搜榜单前 N 个词作为顶部专题入口；接口失败静默留空，不影响频道 Tab */
const loadHotWords = async () => {
  try {
    const list = await searchStore.searchHotDetail('', '');
    hotWords.value = (list ?? [])
      .map((item: any) => item?.keywords)
      .filter(Boolean)
      .slice(0, HOT_TAB_LIMIT);
  } catch {
    hotWords.value = [];
  }
};

// Tab 数超过阈值就横向滚动：等宽铺满在 6 个以上时每个 Tab 挤成一行竖排文字
const isScrollableTabs = computed(() => tabChannels.value.length > FIXED_TAB_LIMIT);

onMounted(async () => {
  // tab 依赖定制频道与热搜词，接口回来后再同步高亮；频道管理的明细状态归 ChannelManagePopup 自己管
  await Promise.all([listAllChannel(), listCustomizedChannels(), loadHotWords()]);
  syncCurrentKey();
});
</script>
<style lang="scss" scoped>
.home {

  .home-header {
    position: sticky;
    top: 0;
    z-index: 100;
    background-color: #fff;
    box-shadow: 0 1px 4px rgba(0, 0, 0, 0.04);

    .search {
      display: flex;
      align-items: center;
      gap: 0.4rem;
      padding: 0.35rem 0.5rem 0.1rem;
      background-color: #fff;

      &__field {
        flex: 1;
        min-width: 0;
      }

      &__plus {
        flex-shrink: 0;
        width: 1.85rem;
        height: 1.85rem;
        border: 0;
        border-radius: 50%;
        background: linear-gradient(135deg, #ff7a45 0%, #d9432c 100%);
        color: #fff;
        display: flex;
        align-items: center;
        justify-content: center;
        box-shadow: 0 0.12rem 0.3rem rgba(255, 122, 26, 0.35);
        cursor: pointer;

        &:active {
          transform: scale(0.94);
        }
      }

      :deep(.van-search) {
        padding: 0;
        background: transparent;
      }

      :deep(.van-search__content) {
        background-color: #f2f3f5;
        border-radius: 1rem;
        padding-left: 0.6rem;
        min-height: 2rem;
        align-items: center;
      }

      :deep(.van-field__control) {
        font-size: 0.78rem;
        color: #969799;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
        /* 全局 input{width:100%} 会把输入框顶到图标上，这里回到 flex 正常流 */
        flex: 1;
        width: auto;
      }

      :deep(.van-field__body) {
        display: flex;
        align-items: center;
        gap: 0.3rem;
      }

      :deep(.van-field__left-icon) {
        margin-right: 0;
        flex-shrink: 0;
      }

      :deep(.van-field__right-icon) {
        padding: 0 0.5rem 0 0;
        color: #969799;
        font-size: 1rem;
        line-height: 2rem;
      }
    }

    .top-bar {
      display: flex;
      align-items: center;
      padding: 0 0.25rem;
      background-color: #fff;

      .nav-icon {
        flex-shrink: 0;
        cursor: pointer;
        padding: 0.4rem;
        font-size: 1.05rem;
        color: #323233;
      }

      .center-tabs-container {
        flex: 1;
        min-width: 0;
        display: flex;
        justify-content: center;
        overflow: hidden;


        .center-tabs {
          width: 100%;
          font-size: 0.88rem;
          font-weight: 500;

          :deep(.van-tabs__wrap) {
            height: 2.2rem;
          }

          :deep(.van-tab) {
            padding: 0 0.45rem;
            font-size: 0.82rem;
            line-height: 2.2rem;
            white-space: nowrap;
          }

          /* 只有 Tab 数没超阈值时才等宽铺满 + 居中；滚动模式下由 Vant 按内容宽度排布 */
          &--fixed {
            :deep(.van-tabs__nav) {
              padding: 0;
              justify-content: center;
            }

            :deep(.van-tab) {
              flex: 1 1 0;
              padding: 0 0.15rem;
            }
          }

          :deep(.van-tabs__line) {
            width: 1.1rem;
            height: 3px;
            bottom: 3px;
            border-radius: 2px;
            background-color: #ee5b3f;
          }
        }
      }
    }

  }

  /* 频道管理弹窗的样式已经全部下沉到 ChannelManagePopup.vue，这里不再保留 .channel_select_info */
}
</style>