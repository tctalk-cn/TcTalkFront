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
        <!-- 中间 Tabs -->
        <div class="center-tabs-container">
          <van-tabs v-model:active="currentKey"
                    lazy-render
                    @click-tab="handleTabClick"
                    class="center-tabs">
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
    <!-- 频道选择框 -->
    <section class="channel_select_info">
      <van-popup v-model:show="showChannelSelectDialog" round position="bottom" :style="{height:'45%'}">
        <div class="popup-header">
          <span>全部频道</span>
          <van-icon name="close" @click="showChannelSelectDialog = false" class="close-icon"/>
        </div>
        <div class="popup-content">
          <van-grid :column-num="4" :border="false">
            <!-- 导航频道：前端固定页面，不可取消 -->
            <van-grid-item v-for="(nav) in NAV_CHANNELS" :key="`nav-${nav.key}`">
              <van-button type="danger" disabled plain class="w-full" size="small">
                {{ nav.label }}
              </van-button>
            </van-grid-item>
            <!-- 真实频道：后端频道，可定制 -->
            <van-grid-item v-for="(channel) in realChannels" :key="`real-${channel.id}`">
              <van-button
                  :type="isSelectedReal(channel.id) ? 'danger' : 'default'"
                  plain
                  class="w-full"
                  size="small"
                  @click="toggleRealChannel(channel)">
                {{ channel.name }}
              </van-button>
            </van-grid-item>
          </van-grid>
        </div>
        <div>
          <van-button type="primary"
                      round
                      class="mt-2"
                      size="small"
                      block
                      :loading="savingChannels"
                      @click="finishedChannelSelect">
            完成
          </van-button>
        </div>
      </van-popup>
    </section>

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
import {CustomizedMediaChannel, CustomizedMediaChannelCreator, MediaChannel} from "@/models/media_channel.ts";
import {Pages} from "@/router/pages.ts";
import QuickAccessPanel from "@/views/home/QuickAccessPanel.vue";
import {
  DEFAULT_NAV_KEY,
  NAV_CHANNELS,
  NavChannel,
  REAL_CHANNEL_PATH,
  realTabName,
} from "@/constants/channels.ts";

const {listAllChannel, listCustomizedChannels, createCustomizedChannels} = useChannelStore();
const {realChannels, selectedRealChannels} = storeToRefs(useChannelStore());

const router = useRouter();
const route = useRoute();
// 首页搜索框：点击打开搜索页
const goSearch = () => router.push({name: Pages.search});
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
 * tab 列表 = 4 个固定导航频道 + 用户定制的真实频道。
 * tab name 用稳定 key（导航频道）或 `real-<id>`（真实频道），
 * 不再像以前那样把 `urlPath,channelId` 拼成一个字符串再 split。
 */
interface TabChannel {
  name: string;
  label: string;
  nav?: NavChannel;
  real?: CustomizedMediaChannel;
}

const tabChannels = computed<TabChannel[]>(() => [
  ...NAV_CHANNELS.map((nav) => ({name: nav.key, label: nav.label, nav})),
  ...selectedRealChannels.value.map((real) => ({
    name: realTabName(real.channelId),
    label: real.channelName,
    real,
  })),
]);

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

// tab 点击：导航频道直接跳页面；真实频道跳推荐页并带 channelId 筛选
const handleTabClick = (tab: { name: string }) => {
  const target = tabChannels.value.find((t) => t.name === tab.name);
  if (!target) return;
  if (target.nav) {
    router.push({path: target.nav.path});
    return;
  }
  if (target.real) {
    router.push({path: REAL_CHANNEL_PATH, query: {channelId: String(target.real.channelId)}});
  }
};

// ---- 频道定制弹窗：只能勾选真实频道（导航频道固定不可取消） ----
const selectingRealChannels = ref<CustomizedMediaChannel[]>([]);
const savingChannels = ref(false);
const realChannelsLoaded = ref(false);

const isSelectedReal = (channelId: string | number): boolean =>
    selectingRealChannels.value.some((c) => String(c.channelId) === String(channelId));

const toggleRealChannel = (channel: MediaChannel) => {
  const index = selectingRealChannels.value.findIndex((c) => String(c.channelId) === String(channel.id));
  if (index >= 0) {
    selectingRealChannels.value.splice(index, 1);
    return;
  }
  selectingRealChannels.value.push({
    channelId: String(channel.id),
    channelName: channel.name,
    urlPath: channel.urlPath ?? '',
    sort: 0,
  });
};

const finishedChannelSelect = async () => {
  // 真实频道没加载成功时不能提交，否则会把用户已保存的定制清空
  if (!realChannelsLoaded.value) {
    showChannelSelectDialog.value = false;
    return;
  }
  savingChannels.value = true;
  try {
    // 后端 batchCreate 是「先清空再逐条插入」，所以空数组表示清空定制，是合法语义
    const payload = selectingRealChannels.value
        .map((c, index) => ({channelId: c.channelId, sort: index})) as CustomizedMediaChannelCreator[];
    await createCustomizedChannels(payload);
    await listCustomizedChannels();
    selectingRealChannels.value = selectedRealChannels.value.slice();
  } catch (e) {
    console.error('保存定制频道失败', e);
  } finally {
    savingChannels.value = false;
    showChannelSelectDialog.value = false;
  }
};

onMounted(async () => {
  await Promise.all([listAllChannel(), listCustomizedChannels()]);
  realChannelsLoaded.value = true;
  selectingRealChannels.value = selectedRealChannels.value.slice();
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

          :deep(.van-tabs__nav) {
            padding: 0;
            justify-content: center;
          }

          :deep(.van-tab) {
            flex: 1 1 0;
            padding: 0 0.15rem;
            font-size: 0.82rem;
            line-height: 2.2rem;
            white-space: nowrap;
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

  .channel_select_info {
    .custom-popup {
      padding: 2rem;
    }

    .popup-header {
      display: flex;
      align-items: center;
      justify-content: center;
      position: relative;
      font-size: 1rem;
      font-weight: bold;
      padding: 0.5rem 0.2rem;
      border-bottom: 0.1rem solid #ebebeb;
    }

    .close-icon {
      position: absolute;
      right: 0.8rem;
      top: 50%;
      transform: translateY(-50%);
    }

    .popup-content {
      //margin-top: 1rem !important;
    }
  }
}
</style>