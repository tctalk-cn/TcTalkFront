<template>
  <div class="media-list-container">
    <van-pull-refresh v-model="refreshing" @refresh="onRefresh">
      <div class="media-list-header">
        <div class="media-list-header__left">
          <span class="media-list-header__title">视频列表</span>
          <span class="media-list-header__count">共 {{ totalCount }} 个视频</span>
        </div>
        <button type="button" class="media-list-header__sort" @click="toggleSortOrder">
          <van-icon :name="isAscending ? 'ascending' : 'descending'"/>
          <span>{{ isAscending ? '正序' : '倒序' }}</span>
        </button>
      </div>
      <van-list
          v-model:loading="loading"
          :finished="finished"
          finished-text="没有更多了"
          @load="loadMediaData('load')"
      >
        <div class="video-grid">
          <template v-for="(item, index) in sortedList" :key="item.id">
            <Show :title="item.title"
                  :description="item.description"
                  :cover-url="item.coverUrl"
                  :media-type="item.mediaType ?? 0"
                  :pay-auth-type="item.payAuthType"
                  :duration-in-ms="item.durationInMs"
                  :play-count="item.playCount"
                  :comment-count="item.commentCount"
                  show-play-count
                  show-comment-count
                  readonly
                  layout="card"
                  :on-play="() => router.push({path: '/sound/soundDetail', query:{albumId:route.query.albumId as string,mediaId:item.id,creatorMemberId:item.creatorMemberId}})"
            />
            <!-- 广告位：列表第二位后插入整行广告卡片 -->
            <AdSlot v-if="index === adIndex"
                    slot-code="album_detail_bottom"
                    layout="card"
                    class="video-grid__ad"/>
          </template>
        </div>
        <!-- 音频专辑没有视频是正常情况，说明去「节目」看，而不是留一片空白 -->
        <p v-if="finished && !sortedList.length" class="video-list-empty">
          本专辑还没有视频，音频作品在「节目」里
        </p>
      </van-list>
    </van-pull-refresh>
  </div>
</template>

<script setup lang="ts">
import {computed, ref} from "vue";
import {useAlbumStore} from "@/stores/album_store.js";
import {useRoute, useRouter} from "vue-router";
import Show from "@/components/common/Show.vue";
import AdSlot from "@/components/ad/AdSlot.vue";

const {listMediaByAlbum} = useAlbumStore();
const refreshing = ref(false);
const loading = ref(false);
const finished = ref(false);
const route = useRoute();
const router = useRouter();
// 防止并发标志
const loadingInProgress = ref(false);

const searchParam = {
  albumId: route.query.albumId as string,
  beginMediaId: "0",
  pageSize: 6,
};

/** 后端 media_type：0=视频，1=音频。本页只要视频 */
const MEDIA_TYPE_VIDEO = 0;

// 媒体数据列表
const mediaList = ref([]);
// 总数量
const totalCount = ref(0);
// 排序状态
const isAscending = ref(false);
// 加载专辑数据
const loadMediaData = async (type = 'refresh') => {
  // 如果有请求正在进行中，直接返回
  if (loadingInProgress.value) {
    return;
  }
  // 开始加载
  loadingInProgress.value = true;
  if (type === 'refresh') {
    // 刷新时重置所有数据和状态
    mediaList.value = [];
    searchParam.beginMediaId = "0";
    finished.value = false;
    loading.value = false;
  }

  // 本页只负责视频：音频归「节目」Tab（ShowList 里过滤 mediaType !== 0）。
  // 之前这里传 null 拿全部作品，音频（如「千千阙歌」）就混进了「视频」列表，看着像被识别成了视频。
  const medias = await listMediaByAlbum(route.query.albumId as string, searchParam.beginMediaId, searchParam.pageSize, MEDIA_TYPE_VIDEO);
  const list = medias?.list || [];
  if (list.length > 0) {
    if (type === 'refresh') {
      mediaList.value = list; // 刷新时替换数据
    } else {
      const merged = new Map();
      [...mediaList.value, ...list].forEach((m: any) => merged.set(m.id, m));
      mediaList.value = [...merged.values()];
    }

    // 后端按 id 倒序 + id < beginMediaId 分页，下一页起点必须取本页最小 id
    searchParam.beginMediaId = String(Math.min(...list.map((m: any) => m.id)));

    // 仅在首次加载或数据变化时更新 `totalCount`
    if (type === 'refresh' || totalCount.value === 0) {
      totalCount.value = medias?.total || list.length;
    }
  }
  // 判断是否没有更多数据了
  finished.value = list.length < searchParam.pageSize;
  // 每次加载完成后更新排序
  updateSortedList();

  // 完成加载操作
  loading.value = false;
  refreshing.value = false;
  loadingInProgress.value = false;
}

// 刷新
const onRefresh = () => {
  // 清空数据
  finished.value = false;
  // 重新加载
  loading.value = false;
  // 刷新
  refreshing.value = true;
  loadMediaData();
}
// 切换排序时重新计算排序列表
const toggleSortOrder = () => {
  isAscending.value = !isAscending.value;
  updateSortedList();
};

const sortedList = ref([]); // 用 ref 存储已排序的列表

// 广告插入位置：第二条内容之后；列表只有一条时插在第一条之后
const adIndex = computed(() => (sortedList.value.length > 1 ? 1 : 0));

// 更新排序后的列表
const updateSortedList = () => {
  sortedList.value = mediaList.value.slice().sort((a, b) => {
    // 置顶的项始终在前面
    // 先按 position 降序排序
    if (a.position !== b.position) {
      return b.position - a.position; // position 越大，越靠前
    }
    return isAscending.value ? a.id - b.id : b.id - a.id;
  });
};


</script>

<style lang="scss" scoped>
/* 本项目 1rem = 16px，统一用 px */
.media-list-container {
  padding: 0 0 24px;

  .video-grid {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(148px, 1fr));
    gap: 10px;
    padding: 0 12px;
    box-sizing: border-box;

    :deep(.show-card) {
      margin: 0;
    }

    /* 广告卡片横跨整行 */
    .video-grid__ad {
      grid-column: 1 / -1;
    }
  }

  .video-list-empty {
    padding: 40px 0 56px;
    margin: 0;
    text-align: center;
    font-size: 13px;
    color: #9aa0aa;
  }

  .media-list-header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 10px;
    padding: 4px 12px 12px;

    &__left {
      display: flex;
      align-items: baseline;
      gap: 8px;
      min-width: 0;
    }

    &__title {
      font-size: 15px;
      font-weight: 700;
      color: #1f2329;
    }

    &__count {
      font-size: 12px;
      color: #9aa0aa;
    }

    &__sort {
      flex: none;
      display: inline-flex;
      align-items: center;
      gap: 4px;
      height: 28px;
      padding: 0 12px;
      border: 1px solid #eceef2;
      border-radius: 999px;
      background: #fff;
      font-size: 12px;
      color: #4e5461;
      cursor: pointer;
      box-shadow: 0 1px 4px rgba(17, 35, 60, 0.05);
      -webkit-tap-highlight-color: transparent;

      .van-icon {
        font-size: 13px;
        color: #ee5b3f;
      }

      &:active {
        background: #f7f8fa;
      }
    }
  }
}
</style>
