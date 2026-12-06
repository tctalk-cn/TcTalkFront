<template>
  <div class="home">
    <div class="home-header">
      <!--search pop-->
      <div class="search" @click="goSearch">
        <van-search
            readonly
            placeholder="搜索有声书、主播、专辑"
            input-align="left"
            right-icon="audio"
            @search="goSearch"
        />
      </div>
      <!--top bar-->
      <div class="top-bar">
        <!-- 左侧图标 -->
        <van-icon name="apps-o" @click="showChannelSelectDialog=!showChannelSelectDialog" class="nav-icon"/>
        <!-- 中间 Tabs -->
        <div class="center-tabs-container">
          <van-tabs v-model:active="currentKey"
                    lazy-render
                    @click-tab="handleTabClick"
                    class="center-tabs">
            <van-tab v-for="(item) in allCustomizedChannels"
                     :name="`${item.urlPath},${item.channelId}`"
                     :title="item.channelName">
              <template #title>
                {{ item.channelName }}
              </template>
            </van-tab>
          </van-tabs>
        </div>

        <!-- 右侧图标 -->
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
            <van-grid-item v-for="(channel) in allChannels" :key="channel.id">
              <van-button
                  :type="isSelected( channel.id) ? 'danger' : 'default'"
                  :disabled="isDisabledSelect( channel.id)"
                  plain
                  class="w-full"
                  size="small"
                  @click="selectChannel(channel.id,channel.name,channel.urlPath)">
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
                      @click="finishedChannelSelect">
            完成
          </van-button>
        </div>
      </van-popup>
    </section>
  </div>
</template>
<script setup lang="ts">
import {onMounted, ref, watch} from "vue";

import {storeToRefs} from "pinia";
import {useRoute, useRouter} from "vue-router";
import {useChannelStore} from "@/stores/channel_store.ts";
import {CustomizedMediaChannelCreator} from "@/models/media_channel.ts";
import {Pages} from "@/router/pages.ts";

const {listAllChannel, listCustomizedChannels, createCustomizedChannels} = useChannelStore();
const {
  defaultCustomizedChannels,
  allChannels,
  selectedCustomizedChannels,
} = storeToRefs(useChannelStore());

const router = useRouter();
const route = useRoute();
// 首页搜索框：点击打开搜索页
const goSearch = () => router.push({name: Pages.search});
// 是否显示分类对话框
const showChannelSelectDialog = ref(false);
// 用户定制化的频道列表
const allCustomizedChannels = ref([]);
// 用户正在选择的频道列表
const allSelectingCustomizedChannels = ref([]);

const finishedChannelSelect = async () => {
  var chooseCustomizedChannels = [] as CustomizedMediaChannelCreator[];
  for (let index = 0; index < allSelectingCustomizedChannels.value.length; index++) {
    const channel = allSelectingCustomizedChannels.value[index];
    if (!isDisabledSelect(channel.channelId)) {
      chooseCustomizedChannels.push({
        channelId: channel.channelId,
        sort: index,
      });
    }
  }
  if (chooseCustomizedChannels.length > 0) {
    await createCustomizedChannels(chooseCustomizedChannels);
  }
  showChannelSelectDialog.value = false;
}

const currentKey = ref<string>("");
// 监听路由变化，动态更新 currentKey
watch(
    () => route.fullPath,
    () => {
      const channelId = (route.query.channelId as string) || "-1";
      const urlPath = route.path;

      currentKey.value = `${urlPath},${channelId}`;
    }
);

// tab点击切换页面
const handleTabClick = (tab) => {
  const [urlPath, channelId] = tab.name.split(',');
  currentKey.value = tab.name;
  router.push({path: urlPath, query: {channelId: channelId}});
}

onMounted(async () => {
  // currentKey.value = defaultSelectedTabName.value;
  // Use Promise.all to make both requests concurrently
  await Promise.all([
    listAllChannel(),
    listCustomizedChannels()
  ]);
  const customizedChannelsClone = defaultCustomizedChannels.value.slice();
  customizedChannelsClone.push(...selectedCustomizedChannels.value)
  allSelectingCustomizedChannels.value = customizedChannelsClone;
  allCustomizedChannels.value = customizedChannelsClone;

  const channelId = (route.query.channelId as string) || "-1";
  const urlPath = route.path;

  // 设置 currentKey 格式为 "urlPath,channelId"；无 channelId 时默认选中“推荐”
  currentKey.value = `${urlPath},${channelId}`;
})

const isSelected = (channelId: string): boolean => {
  // 判断 channelName 是否在 allCustomizedChannels 中
  return allCustomizedChannels.value.some(channel => {
    return channel.channelId === channelId
  });
}

const isDisabledSelect = (channelId: string) => {
  // 判断 channelName 是否在 defaultCustomizedChannels 中
  return defaultCustomizedChannels.value.some(channel => {
    return channel.channelId === channelId
  });
}

const findSelectedIndex = (channelId: string): number => {
  // 判断 channelName 是否在 allCustomizedChannels 中
  return allSelectingCustomizedChannels.value.findIndex(channel => channel.channelId === channelId);
}

// 选择频道
const selectChannel = (chooseChannelId: string, chooseChannelName: string, chooseChannelUrlPath: string) => {
  // 检查 chooseChannelId 在 allCustomizedChannels 中的索引
  const index = findSelectedIndex(chooseChannelId);
  if (index >= 0) {
    // 如果存在则取消选择
    allSelectingCustomizedChannels.value.splice(index, 1);
  } else {
    // 如果不存在则添加到选中数组
    allSelectingCustomizedChannels.value.push({
      channelId: chooseChannelId,
      channelName: chooseChannelName,
      url: chooseChannelUrlPath,
      sort: 0
    });
  }
}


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
      padding: 0.35rem 0.5rem 0.1rem;
      background-color: #fff;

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